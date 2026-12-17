from datetime import datetime
from decimal import Decimal, InvalidOperation

from django.core.exceptions import ValidationError
from django.db import transaction

from .ledger_types import active_ledgers, banks, customers
from .models import LedgerEntry, Receipt, ReceiptAllocation, ReceiptMode
from .sales import invoice_outstanding, invoice_party_id, valid_sales_invoices


def money(value):
    try:
        result = Decimal(str(value)).quantize(Decimal("0.01"))
    except (InvalidOperation, TypeError, ValueError):
        raise ValidationError("Invalid amount.")
    if not result.is_finite() or result <= 0:
        raise ValidationError("Amount must be greater than zero.")
    return result


def convert_date(value):
    for date_format in ("%Y-%m-%d", "%d-%m-%Y"):
        try:
            return datetime.strptime(str(value), date_format).date()
        except ValueError:
            continue
    raise ValidationError("Invalid date.")


def bank_ledger(ledger_id):
    ledger = banks().filter(pk=ledger_id).first() if str(ledger_id).isdigit() else None
    if not ledger:
        raise ValidationError("Select a valid Bank/Cash ledger.")
    return ledger


def make_modes(rows, default_ledger_id):
    modes = []
    for row in rows or []:
        modes.append(ReceiptMode(
            mode=row.get("mode", "Bank Transfer"),
            ledger=bank_ledger(row.get("ledgerId") or default_ledger_id),
            amount=money(row.get("amount")),
            ref=row.get("ref", ""),
            date=convert_date(row["date"]) if row.get("date") else None,
            bank_name=row.get("bank", ""),
        ))
    if not modes:
        raise ValidationError("Add at least one receipt mode.")
    return modes


def check_allocations(receipt, rows):
    """rows = [(invoice_id, amount)]. Invoice row lock thay chhe."""
    ledgers = list(active_ledgers())
    clean, seen = [], set()
    for invoice_id, amount in rows:
        if str(invoice_id) in seen:
            raise ValidationError("An invoice cannot be added more than once.")
        seen.add(str(invoice_id))
        invoice = (valid_sales_invoices().select_for_update().filter(pk=invoice_id).first()
                   if str(invoice_id).isdigit() else None)
        if not invoice:
            raise ValidationError(f"Sales invoice {invoice_id} was not found.")
        if str(invoice_party_id(invoice, ledgers)) != str(receipt.party_id):
            raise ValidationError("Selected invoice does not belong to the selected customer.")
        outstanding = invoice_outstanding(invoice, receipt.pk)
        if amount > outstanding:
            raise ValidationError(f"Allocation exceeds invoice outstanding amount ({outstanding}).")
        clean.append((invoice, amount))
    return clean


def post_ledger(receipt):
    """Receipt: Bank/Cash Dr, Customer Cr."""
    receipt.entries.all().delete()
    narration = f"Receipt {receipt.voucher_no}"
    for mode in receipt.modes.select_related("ledger"):
        LedgerEntry.objects.create(
            receipt=receipt, ledger=mode.ledger, date=receipt.date,
            debit=mode.amount, narration=f"{narration} - {mode.mode}")
    LedgerEntry.objects.create(
        receipt=receipt, ledger=receipt.party, date=receipt.date,
        credit=receipt.total_received, narration=narration)


@transaction.atomic
def save_receipt(data, receipt=None):
    receipt = receipt or Receipt()
    if receipt.is_deleted:
        raise ValidationError("Restore the receipt before editing.")

    voucher_no = str(data.get("voucherNo", "")).strip()
    if not voucher_no:
        raise ValidationError("Voucher number is required.")
    if Receipt.objects.filter(voucher_no__iexact=voucher_no).exclude(pk=receipt.pk).exists():
        raise ValidationError("This Voucher No. already exists.")

    against = data.get("against")
    if against not in ("Sales Invoices", "Advance Receipt"):
        raise ValidationError("Invalid Against value.")

    party = next((l for l in customers() if str(l.pk) == str(data.get("partyId"))), None)
    if not party:
        raise ValidationError("Select a valid Customer ledger.")

    modes = make_modes(data.get("modes"), data.get("bankLedgerId"))
    total = sum((m.amount for m in modes), Decimal("0"))

    receipt.voucher_no, receipt.against, receipt.party = voucher_no, against, party
    receipt.bank = bank_ledger(data.get("bankLedgerId") or modes[0].ledger_id)
    receipt.date = convert_date(data.get("date"))
    receipt.remark = data.get("remark", "")
    receipt.total_received = total

    rows = [(a.get("invoiceId"), money(a.get("amount"))) for a in data.get("allocations") or []]
    if against == "Advance Receipt" and rows:
        raise ValidationError("Advance Receipt cannot contain invoice allocations.")
    if against == "Sales Invoices" and not rows:
        raise ValidationError("Select at least one sales invoice.")
    allocations = check_allocations(receipt, rows)
    receipt.total_allocated = sum((a for _, a in allocations), Decimal("0"))
    if receipt.total_allocated > total:
        raise ValidationError("Allocated amount cannot exceed total received.")
    receipt.save()

    receipt.modes.all().delete()
    receipt.allocations.all().delete()
    for mode in modes:
        mode.receipt = receipt
        mode.save()
    for invoice, amount in allocations:
        ReceiptAllocation.objects.create(receipt=receipt, invoice=invoice, amount=amount)

    post_ledger(receipt)
    return receipt


@transaction.atomic
def delete_receipt(receipt):
    receipt.entries.all().delete()
    receipt.is_deleted = True
    receipt.save(update_fields=["is_deleted", "updated_at"])


@transaction.atomic
def restore_receipt(receipt):
    if not receipt.is_deleted:
        return
    check_allocations(receipt, [(a.invoice_id, a.amount) for a in receipt.allocations.all()])
    receipt.is_deleted = False
    receipt.save(update_fields=["is_deleted", "updated_at"])
    post_ledger(receipt)
