from decimal import Decimal, InvalidOperation
from datetime import datetime, date

from django.core.exceptions import ValidationError
# django.db.transaction does nothing on MongoDB
from django_mongodb_backend import transaction

from ledger.models import Ledger
from sale.models import SalesReturn

from .models import (
    Payment,
    PaymentMode,
    PaymentAllocation,
    LedgerEntry,
)

from .ledger_types import active_ledgers, parties
from .purchases import (
    valid_purchase_invoices,
    invoice_outstanding,
    invoice_party_id,
)


ZERO = Decimal("0.00")

def is_money_ledger(ledger):
    """Decided by the group, not by Dr/Cr."""
    group = ledger.group.name if ledger.group else ""
    group = group.strip().lower()

    if "charge" in group:  # e.g. "Bank Charges" is an expense
        return False

    return any(word in group for word in ("credit card", "bank", "cash"))


def money(value, label="amount"):
    try:
        result = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        raise ValidationError(f"Invalid {label}.")

    if not result.is_finite() or result <= 0:
        raise ValidationError(
            f"{label.capitalize()} must be greater than zero."
        )

    result = result.quantize(Decimal("0.01"))

    if result <= ZERO:
        raise ValidationError(
            f"{label.capitalize()} must be greater than zero."
        )

    return result


def convert_date(value):
    if isinstance(value, date):
        return value

    if not value:
        raise ValidationError("Payment date is required.")

    value = str(value)

    for date_format in ("%Y-%m-%d", "%d-%m-%Y"):
        try:
            return datetime.strptime(value, date_format).date()
        except ValueError:
            continue

    raise ValidationError("Invalid date format. Use YYYY-MM-DD.")


def _get_ledger(ledger_id):
    try:
        return active_ledgers().get(pk=ledger_id)
    except (Ledger.DoesNotExist, ValueError, TypeError):
        raise ValidationError(
            f"Ledger {ledger_id} does not exist or is inactive."
        )


def get_party_ledger(party_id, against):
    if not party_id:
        raise ValidationError("Please select a Party/Supplier ledger.")

    try:
        ledger = active_ledgers().get(pk=party_id)
    except (Ledger.DoesNotExist, ValueError, TypeError):
        raise ValidationError("Select a valid Party/Supplier ledger.")

    if against == "Purchase Invoices":
        if ledger.balance_type.lower() != "cr":
            raise ValidationError(
                "For Purchase Invoices, select a Credit (Cr) Supplier ledger."
            )

        if not parties().filter(pk=ledger.pk).exists():
            raise ValidationError(
                "Select a valid Supplier/Creditor ledger."
            )

    elif against == "Credit Notes":
        if str(ledger.balance_type).lower() != "dr":
            raise ValidationError(
                "For Credit Notes, select a Debit (Dr) Customer ledger."
            )

    return ledger


def _validate_and_make_modes(mode_rows):
    if not isinstance(mode_rows, list) or not mode_rows:
        raise ValidationError("Add at least one payment mode.")

    total = ZERO
    rows = []

    for row in mode_rows:
        ledger_id = row.get("ledgerId", row.get("ledger_id"))

        if not ledger_id:
            raise ValidationError(
                "Select a ledger for every payment mode."
            )

        ledger = _get_ledger(ledger_id)

        if not is_money_ledger(ledger):
            raise ValidationError(
                f"{ledger} is not a Bank/Cash ledger."
            )

        amount = money(row.get("amount"))
        total += amount

        rows.append({
            "mode": row.get("mode", "Bank Transfer"),
            "ledger": ledger,
            "amount": amount,
            "ref": row.get("ref", ""),
            "date": convert_date(row["date"]) if row.get("date") else None,
            "bank_name": row.get("bank", ""),
        })

    return rows, total.quantize(Decimal("0.01"))


def _sales_return_party_id(sales_return):
    """
    customer_ref is used as the customer ledger reference in this project.
    It holds the ledger ID as text.
    """
    customer_ref = getattr(sales_return, "customer_ref", None)

    if customer_ref not in (None, ""):
        try:
            return active_ledgers().get(pk=customer_ref).pk
        except Exception:
            # old number or free text: match by name below
            pass

    # Fallback: match customer name with Ledger name.
    customer_name = str(
        getattr(sales_return, "customer_name", "") or ""
    ).strip()

    if customer_name:
        match = active_ledgers().filter(
            name__iexact=customer_name
        ).first()

        if match:
            return match.pk

    return None


def valid_sales_returns():
    return SalesReturn.objects.filter(
        deleted=False
    ).order_by("return_date", "id")


def sales_return_total(sales_return):
    return Decimal(
        str(getattr(sales_return, "return_amount", 0) or 0)
    ).quantize(Decimal("0.01"))


def sales_return_outstanding(sales_return, exclude_payment_id=None):
    """
    Return amount minus active payments already allocated to this Credit Note.
    Excludes the current payment during edit.
    """
    already_allocated = PaymentAllocation.objects.filter(
        sales_return=sales_return,
        payment__is_deleted=False,
    )

    if exclude_payment_id:
        already_allocated = already_allocated.exclude(
            payment_id=exclude_payment_id
        )

    allocated = sum(
        (row.amount for row in already_allocated),
        ZERO,
    )

    outstanding = sales_return_total(sales_return) - allocated

    return max(outstanding, ZERO).quantize(Decimal("0.01"))


def _validate_purchase_allocations(
    party,
    allocation_rows,
    total,
    payment=None,
):
    if not isinstance(allocation_rows, list) or not allocation_rows:
        raise ValidationError("Select at least one purchase invoice.")

    allocated_total = ZERO
    clean = []
    seen = set()

    for row in allocation_rows:
        invoice_id = row.get("invoiceId", row.get("invoice_id"))

        if not invoice_id:
            raise ValidationError("Invoice ID is required.")

        if str(invoice_id) in seen:
            raise ValidationError(
                "An invoice cannot be added more than once."
            )

        seen.add(str(invoice_id))

        try:
            invoice = valid_purchase_invoices().get(pk=invoice_id)
        except Exception:
            raise ValidationError(
                f"Purchase invoice {invoice_id} was not found."
            )

        if invoice_party_id(invoice) != party.pk:
            raise ValidationError(
                "Selected invoice does not belong to the selected party."
            )

        amount = money(row.get("amount"))

        outstanding = invoice_outstanding(
            invoice,
            payment.pk if payment else None,
        )

        if amount > outstanding:
            raise ValidationError(
                f"Allocation exceeds purchase invoice outstanding "
                f"amount ({outstanding})."
            )

        allocated_total += amount
        clean.append((invoice, amount))

    if allocated_total > total:
        raise ValidationError(
            "Allocated amount cannot exceed total payment."
        )

    return allocated_total, clean


def _validate_credit_note_allocations(
    party,
    allocation_rows,
    total,
    payment=None,
):
    if not isinstance(allocation_rows, list) or not allocation_rows:
        raise ValidationError("Select at least one Sales Return Credit Note.")

    allocated_total = ZERO
    clean = []
    seen = set()

    for row in allocation_rows:
        return_id = row.get(
            "salesReturnId",
            row.get("sales_return_id", row.get("invoiceId")),
        )

        if not return_id:
            raise ValidationError("Credit Note ID is required.")

        if str(return_id) in seen:
            raise ValidationError(
                "A Credit Note cannot be added more than once."
            )

        seen.add(str(return_id))

        try:
            sales_return = valid_sales_returns().get(pk=return_id)
        except Exception:
            raise ValidationError(
                f"Sales Return Credit Note {return_id} was not found."
            )

        return_party_id = _sales_return_party_id(sales_return)

        if return_party_id != party.pk:
            raise ValidationError(
                "Selected Credit Note does not belong to the selected party. "
                "Check the Sales Return customer reference."
            )

        amount = money(row.get("amount"))

        outstanding = sales_return_outstanding(
            sales_return,
            payment.pk if payment else None,
        )

        if amount > outstanding:
            raise ValidationError(
                f"Allocation exceeds Credit Note outstanding "
                f"amount ({outstanding})."
            )

        allocated_total += amount
        clean.append((sales_return, amount))

    if allocated_total > total:
        raise ValidationError(
            "Allocated amount cannot exceed total payment."
        )

    return allocated_total, clean


def _validate_allocations(
    against,
    party,
    allocations,
    total,
    payment=None,
):
    if against == "Advance Payment":
        if allocations:
            raise ValidationError(
                "Advance Payment cannot contain invoice allocations."
            )
        return ZERO, [], []

    if against == "Purchase Invoices":
        allocated_total, purchase_rows = _validate_purchase_allocations(
            party,
            allocations,
            total,
            payment,
        )
        return allocated_total, purchase_rows, []

    if against == "Credit Notes":
        allocated_total, return_rows = _validate_credit_note_allocations(
            party,
            allocations,
            total,
            payment,
        )
        return allocated_total, [], return_rows

    raise ValidationError("Invalid Payment Against value.")


@transaction.atomic
def save_payment(data, payment=None):
    voucher_no = str(
        data.get("voucherNo", data.get("voucher_no", ""))
    ).strip()

    if not voucher_no:
        raise ValidationError("Voucher number is required.")

    against = data.get("against")

    if against not in (
        "Purchase Invoices",
        "Credit Notes",
        "Advance Payment",
    ):
        raise ValidationError("Invalid Against value.")

    party_id = data.get("partyId", data.get("party_id"))
    party_obj = get_party_ledger(party_id, against)

    mode_rows, total = _validate_and_make_modes(
        data.get("modes", [])
    )

    bank_id = data.get(
        "bankLedgerId",
        data.get("bankId", data.get("bank_id")),
    )

    if bank_id:
        bank_obj = _get_ledger(bank_id)

        if not is_money_ledger(bank_obj):
            raise ValidationError(
                "Selected ledger is not a valid Bank/Cash ledger."
            )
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

    allocated_total, purchase_rows, return_rows = _validate_allocations(
        against,
        party_obj,
        data.get("allocations", []),
        total,
        payment,
    )

    payment.total_allocated = allocated_total
    payment.save()

    payment.modes.all().delete()

    PaymentMode.objects.bulk_create([
        PaymentMode(
            payment=payment,
            company_id=payment.company_id,  # bulk_create skips save()
            **row,
        )
        for row in mode_rows
    ])

    payment.allocations.all().delete()

    allocation_objects = []

    for invoice, amount in purchase_rows:
        allocation_objects.append(
            PaymentAllocation(
                payment=payment,
                company_id=payment.company_id,
                invoice=invoice,
                sales_return=None,
                amount=amount,
            )
        )

    for sales_return, amount in return_rows:
        allocation_objects.append(
            PaymentAllocation(
                payment=payment,
                company_id=payment.company_id,
                invoice=None,
                sales_return=sales_return,
                amount=amount,
            )
        )

    PaymentAllocation.objects.bulk_create(allocation_objects)

    post_ledger(payment)

    return payment


def post_ledger(payment):
    payment.entries.all().delete()

    narration = f"Payment {payment.voucher_no}"

    # Party / Supplier / Customer: Debit
    LedgerEntry.objects.create(
        payment=payment,
        company_id=payment.company_id,
        ledger=payment.party,
        date=payment.date,
        debit=payment.total_paid,
        credit=ZERO,
        narration=narration,
    )

    # Bank / Cash: Credit
    for mode in payment.modes.select_related("ledger").all():
        LedgerEntry.objects.create(
            payment=payment,
            company_id=payment.company_id,
            ledger=mode.ledger,
            date=payment.date,
            debit=ZERO,
            credit=mode.amount,
            narration=f"{narration} - {mode.mode}",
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

    # Validate that the party ledger is still active and valid.
    party = get_party_ledger(
        payment.party_id,
        payment.against,
    )

    # Validate existing payment modes.
    existing_modes = list(
        payment.modes.select_related("ledger").all()
    )

    if not existing_modes:
        raise ValidationError(
            "Cannot restore payment without payment modes."
        )

    mode_total = ZERO

    for mode in existing_modes:
        if not is_money_ledger(mode.ledger):
            raise ValidationError(
                f"Payment mode ledger '{mode.ledger}' is not an active Bank/Cash ledger."
            )

        if mode.amount <= ZERO:
            raise ValidationError(
                "Payment mode amount must be greater than zero."
            )

        mode_total += mode.amount

    mode_total = mode_total.quantize(Decimal("0.01"))

    if mode_total != payment.total_paid:
        raise ValidationError(
            "Payment mode total does not match the payment amount."
        )

    # Recheck all existing allocations.
    allocation_rows = []

    for allocation in payment.allocations.select_related(
        "invoice",
        "sales_return",
    ):
        if allocation.invoice_id:
            allocation_rows.append({
                "invoiceId": allocation.invoice_id,
                "amount": str(allocation.amount),
            })

        elif allocation.sales_return_id:
            allocation_rows.append({
                "salesReturnId": allocation.sales_return_id,
                "amount": str(allocation.amount),
            })

    allocated_total, purchase_rows, return_rows = _validate_allocations(
        payment.against,
        party,
        allocation_rows,
        payment.total_paid,
        payment=None,
    )

    payment.total_allocated = allocated_total
    payment.is_deleted = False
    payment.save(
        update_fields=[
            "is_deleted",
            "total_allocated",
            "updated_at",
        ]
    )

    post_ledger(payment)

    return payment