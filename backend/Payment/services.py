from decimal import Decimal, InvalidOperation
from django.db import transaction
from django.core.exceptions import ValidationError
from .models import Payment, PaymentMode, PaymentAllocation, LedgerEntry
from .ledger_types import active_ledgers, banks, parties
from .purchases import valid_purchase_invoices, invoice_outstanding, invoice_party_id
from datetime import datetime, date


def money(value, label="amount"):
    try:
        result = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        raise ValidationError(f"Invalid {label}.")
    if result <= 0:
        raise ValidationError(f"{label.capitalize()} must be greater than zero.")
    return result.quantize(Decimal("0.01"))


def _get_ledger(ledger_id):
    try:
        return active_ledgers().get(pk=ledger_id)
    except Exception:
        raise ValidationError(f"Ledger {ledger_id} does not exist or is inactive.")


def convert_date(value):
    if isinstance(value, date):
        return value

    if not value:
        raise ValueError("Payment date is required.")

    value = str(value)

    for date_format in ("%Y-%m-%d", "%d-%m-%Y"):
        try:
            return datetime.strptime(value, date_format).date()
        except ValueError:
            continue

    raise ValueError("Invalid date format. Use YYYY-MM-DD.")


def _validate_and_make_modes(payment, mode_rows):
    if not isinstance(mode_rows, list) or not mode_rows:
        raise ValidationError("Add at least one payment mode.")
    total = Decimal("0")
    rows = []
    for row in mode_rows:
        ledger_id = row.get("ledgerId", row.get("ledger_id"))
        if not ledger_id:
            raise ValidationError("Select a ledger for every payment mode.")
        ledger = _get_ledger(ledger_id)
        if ledger not in banks():
            raise ValidationError(f"{ledger} is not a Bank/Cash ledger.")
        amount = money(row.get("amount"))
        total += amount
        rows.append({
            "mode": row.get("mode", "Bank Transfer"),
            "ledger": ledger,
            "amount": amount,
            "ref": row.get("ref", ""),
            "date": row.get("date") or None,
            "bank_name": row.get("bank", ""),
        })
    return rows, total


def _validate_allocations(against, party, allocations, total, payment=None):
    if against == "Advance Payment":
        if allocations:
            raise ValidationError("Advance Payment cannot contain invoice allocations.")
        return Decimal("0"), []
    if against != "Purchase Invoices":
        raise ValidationError("Against must be Purchase Invoices or Advance Payment.")
    if not isinstance(allocations, list) or not allocations:
        raise ValidationError("Select at least one purchase invoice.")
    allocated_total = Decimal("0")
    clean = []
    seen = set()
    for row in allocations:
        invoice_id = row.get("invoiceId", row.get("invoice_id"))
        if not invoice_id:
            raise ValidationError("Invoice ID is required.")
        if str(invoice_id) in seen:
            raise ValidationError("An invoice cannot be added more than once.")
        seen.add(str(invoice_id))
        try:
            invoice = valid_purchase_invoices().get(pk=invoice_id)
        except Exception:
            raise ValidationError(f"Purchase invoice {invoice_id} was not found.")
        if invoice_party_id(invoice) != party.pk:
            raise ValidationError("Selected invoice does not belong to the selected party.")
        amount = money(row.get("amount"))
        outstanding = invoice_outstanding(invoice, payment.pk if payment else None)
        if amount > outstanding:
            raise ValidationError(f"Allocation exceeds invoice outstanding amount ({outstanding}).")
        allocated_total += amount
        clean.append((invoice, amount))
    if allocated_total > total:
        raise ValidationError("Allocated amount cannot exceed total payment.")
    return allocated_total, clean


@transaction.atomic
def save_payment(data, payment=None):
    voucher_no = str(data.get("voucherNo", data.get("voucher_no", ""))).strip()
    if not voucher_no:
        raise ValidationError("Voucher number is required.")
    against = data.get("against")
    if against not in ("Purchase Invoices", "Advance Payment"):
        raise ValidationError("Invalid Against value.")
    try:
        party = parties()
        party_id = data.get("partyId", data.get("party_id"))
        party_obj = next(item for item in party if str(item.pk) == str(party_id))
    except Exception:
        raise ValidationError("Select a valid Party/Supplier ledger.")

    mode_rows, total = _validate_and_make_modes(payment, data.get("modes", []))
    bank_id = data.get("bankLedgerId", data.get("bankId", data.get("bank_id")))
    if bank_id:
        bank_obj = _get_ledger(bank_id)
    else:
        bank_obj = mode_rows[0]["ledger"]

    if payment is None:
        payment = Payment()
    payment.voucher_no = voucher_no
    payment.against = against
    payment.party = party_obj
    payment.bank = bank_obj
    payment.date = convert_date(data.get("date"))
    payment.remark = data.get("remark", "")
    payment.total_paid = total

    allocated_total, allocations = _validate_allocations(
        against, party_obj, data.get("allocations", []), total, payment
    )
    payment.total_allocated = allocated_total
    payment.save()

    payment.modes.all().delete()
    PaymentMode.objects.bulk_create([
        PaymentMode(payment=payment, **row) for row in mode_rows
    ])
    payment.allocations.all().delete()
    PaymentAllocation.objects.bulk_create([
        PaymentAllocation(payment=payment, invoice=invoice, amount=amount)
        for invoice, amount in allocations
    ])
    post_ledger(payment)
    return payment


def post_ledger(payment):
    payment.entries.all().delete()
    narration = f"Payment {payment.voucher_no}"
    # Supplier/party is debited by the total amount paid.
    LedgerEntry.objects.create(
        payment=payment, ledger=payment.party, date=payment.date,
        debit=payment.total_paid, credit=0, narration=narration
    )
    # Every payment-mode ledger is credited separately.
    for mode in payment.modes.select_related("ledger").all():
        LedgerEntry.objects.create(
            payment=payment, ledger=mode.ledger, date=payment.date,
            debit=0, credit=mode.amount,
            narration=f"{narration} - {mode.mode}"
        )


@transaction.atomic
def delete_payment(payment):
    payment.entries.all().delete()
    payment.is_deleted = True
    payment.save(update_fields=["is_deleted", "updated_at"])


@transaction.atomic
def restore_payment(payment):
    if not payment.is_deleted:
        return payment
    payment.is_deleted = False
    payment.save(update_fields=["is_deleted", "updated_at"])
    post_ledger(payment)
    return payment
