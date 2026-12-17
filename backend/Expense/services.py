from datetime import datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Q

from ledger.models import Ledger

from .models import Expense, ExpenseLine, ExpensePayment, LedgerEntry

ZERO = Decimal("0.00")
GST_RATES = [Decimal(x) for x in ("0", "5", "12", "18", "28", "40")]


def active_ledgers():
    return Ledger.objects.filter(
        is_deleted=False, status__iexact="Active").select_related("group").order_by("name")


def expense_ledgers():
    """Group naam ma "Expense" (athva parent group ma)."""
    result = []
    for ledger in active_ledgers():
        group, seen = ledger.group, set()
        while group and group.pk not in seen:
            seen.add(group.pk)
            if "expense" in group.name.lower():
                result.append(ledger)
                break
            group = group.parent
    return result


def bank_ledgers():
    return active_ledgers().filter(Q(group__name__icontains="Bank") | Q(group__name__icontains="Cash"))


def gst_ledger():
    return active_ledgers().filter(Q(name__iexact="Input GST") | Q(name__iexact="GST Input")).first()


def next_voucher_no():
    numbers = [int(v[4:]) for v in Expense.objects.values_list("voucher_no", flat=True)
               if v.upper().startswith("EXP-") and v[4:].isdigit()]
    return f"EXP-{max(numbers, default=26000) + 1}"


def money(value):
    try:
        result = Decimal(str(value)).quantize(Decimal("0.01"), ROUND_HALF_UP)
    except (InvalidOperation, ValueError, TypeError):
        raise ValidationError("Invalid amount.")
    if not result.is_finite() or result <= 0:
        raise ValidationError("Amount must be greater than zero.")
    return result


def to_date(value):
    try:
        return datetime.strptime(str(value), "%Y-%m-%d").date()
    except ValueError:
        raise ValidationError("Invalid date.")


def pick(ledgers, ledger_id, message):
    ledger = next((l for l in ledgers if str(l.pk) == str(ledger_id)), None)
    if not ledger:
        raise ValidationError(message)
    return ledger


def post_ledger(expense):
    """
    Expense : Expense ledger Dr, Input GST Dr, Vendor Cr
    Payment : Vendor Dr, Bank/Cash Cr
    Vendor ledger na hoy (fakt full paid) to: Expense Dr, Bank/Cash Cr
    """
    expense.entries.all().delete()
    narration = f"Expense {expense.voucher_no}"

    def add(ledger, date, debit=ZERO, credit=ZERO, text=narration):
        if debit or credit:
            LedgerEntry.objects.create(expense=expense, ledger=ledger, date=date,
                                       debit=debit, credit=credit, narration=text[:255])

    tax_ledger = gst_ledger()
    for line in expense.lines.select_related("ledger"):
        add(line.ledger, expense.date, debit=line.taxable + (ZERO if tax_ledger else line.tax))
        if tax_ledger:
            add(tax_ledger, expense.date, debit=line.tax)

    if expense.vendor:
        add(expense.vendor, expense.date, credit=expense.total)

    for pay in expense.payments.select_related("ledger"):
        text = f"{narration} - {pay.mode}"
        if expense.vendor:
            add(expense.vendor, pay.date, debit=pay.amount, text=text)
        add(pay.ledger, pay.date, credit=pay.amount, text=text)


@transaction.atomic
def save_expense(data, expense=None):
    expense = expense or Expense()
    if expense.is_deleted:
        raise ValidationError("Restore the voucher before editing.")

    voucher_no = str(data.get("voucherNo", "")).strip()
    if not voucher_no:
        raise ValidationError("Voucher number is required.")
    if Expense.objects.filter(voucher_no__iexact=voucher_no).exclude(pk=expense.pk).exists():
        raise ValidationError("This Voucher No. already exists.")

    categories, banks = expense_ledgers(), list(bank_ledgers())

    lines = []
    for row in data.get("lines") or []:
        ledger = pick(categories, row.get("ledgerId"), "Select an Expense Ledger in every line.")
        taxable = money(row.get("taxable"))
        rate = Decimal(str(row.get("gstRate") or 0))
        if rate not in GST_RATES:
            raise ValidationError("Invalid GST rate.")
        tax = (taxable * rate / 100).quantize(Decimal("0.01"), ROUND_HALF_UP)
        lines.append(ExpenseLine(ledger=ledger, description=row.get("description", ""),
                                 taxable=taxable, gst_rate=rate, tax=tax))
    if not lines:
        raise ValidationError("Add at least one expense line.")

    payments = []
    for row in data.get("payments") or []:
        payments.append(ExpensePayment(
            ledger=pick(banks, row.get("ledgerId"), "Select a Bank/Cash ledger in every payment line."),
            mode=row.get("mode") or "Cash", amount=money(row.get("amount")),
            ref=row.get("ref", ""), date=to_date(row.get("date") or data.get("date"))))

    total = sum((l.taxable + l.tax for l in lines), ZERO)
    paid = sum((p.amount for p in payments), ZERO)
    if paid > total:
        raise ValidationError("Paid amount cannot be more than total expense.")

    paid_to = str(data.get("paidTo", "")).strip()
    vendor = active_ledgers().filter(name__iexact=paid_to).first() if paid_to else None
    # bank/cash/expense ledger vendor na thai shake
    if vendor and (vendor in banks or vendor in categories):
        vendor = None
    if not vendor and paid < total:
        raise ValidationError("For unpaid / part paid expense, 'Paid To' must be a vendor ledger.")

    expense.voucher_no, expense.date = voucher_no, to_date(data.get("date"))
    expense.paid_to, expense.vendor = paid_to, vendor
    expense.bill_no, expense.remark = data.get("billNo", ""), data.get("remark", "")
    expense.total, expense.total_paid = total, paid
    expense.save()

    expense.lines.all().delete()
    expense.payments.all().delete()
    for row in lines + payments:
        row.expense = expense
        row.save()

    post_ledger(expense)
    return expense


@transaction.atomic
def set_deleted(expense, deleted):
    if expense.is_deleted == deleted:
        return
    expense.is_deleted = deleted
    expense.save(update_fields=["is_deleted", "updated_at"])
    if deleted:
        expense.entries.all().delete()
    else:
        post_ledger(expense)
