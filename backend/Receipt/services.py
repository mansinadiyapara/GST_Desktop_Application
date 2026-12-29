from datetime import datetime
from decimal import Decimal, InvalidOperation

from django.core.exceptions import ValidationError
from django.db.models import Sum
# django.db.transaction does nothing on MongoDB
from django_mongodb_backend import transaction

from ledger.models import Ledger
from purchase.models import PurchaseReturn

from .ledger_types import active_ledgers
from .models import (
    LedgerEntry,
    Receipt,
    ReceiptAllocation,
    ReceiptMode
)
from .sales import (
    invoice_outstanding,
    invoice_party_id,
    valid_sales_invoices
)


# =====================================================
# MONEY
# =====================================================

def money(value):

    try:
        result = Decimal(
            str(value)
        ).quantize(
            Decimal("0.01")
        )

    except (
        InvalidOperation,
        TypeError,
        ValueError
    ):
        raise ValidationError(
            "Invalid amount."
        )

    if not result.is_finite() or result <= 0:
        raise ValidationError(
            "Amount must be greater than zero."
        )

    return result


# =====================================================
# DATE
# =====================================================

def convert_date(value):

    for date_format in (
        "%Y-%m-%d",
        "%d-%m-%Y"
    ):

        try:
            return datetime.strptime(
                str(value),
                date_format
            ).date()

        except (ValueError, TypeError):
            continue

    raise ValidationError(
        "Invalid date."
    )


# =====================================================
# BANK / CASH LEDGER
# =====================================================

def find_row(rows, ledger_id):
    """Works whether rows is a list or a QuerySet."""
    return next(
        (row for row in rows if str(row.pk) == str(ledger_id)),
        None,
    )


def is_money_ledger(ledger):
    """Bank, cash and credit card groups can hold money."""
    group = ledger.group.name if ledger.group else ""
    group = group.strip().lower()

    if "charge" in group:  # e.g. "Bank Charges" is an expense
        return False

    return any(word in group for word in ("credit card", "bank", "cash"))


def bank_ledger(ledger_id):

    ledger = find_row(active_ledgers(), ledger_id)

    if not ledger or not is_money_ledger(ledger):
        raise ValidationError(
            "Select a valid Bank/Cash ledger."
        )

    return ledger


# =====================================================
# RECEIPT MODES
# =====================================================

def make_modes(rows, default_ledger_id):

    modes = []

    for row in rows or []:

        modes.append(
            ReceiptMode(
                mode=row.get(
                    "mode",
                    "Bank Transfer"
                ),

                ledger=bank_ledger(
                    row.get("ledgerId")
                    or default_ledger_id
                ),

                amount=money(
                    row.get("amount")
                ),

                ref=row.get("ref", ""),

                date=(
                    convert_date(row["date"])
                    if row.get("date")
                    else None
                ),

                bank_name=row.get(
                    "bank",
                    ""
                )
            )
        )

    if not modes:
        raise ValidationError(
            "Add at least one receipt mode."
        )

    return modes


# =====================================================
# PURCHASE RETURN OUTSTANDING
# =====================================================

def purchase_return_outstanding(
    purchase_return,
    exclude_receipt_id=None
):

    allocations = ReceiptAllocation.objects.filter(
        purchase_return=purchase_return,
        document_type="Debit Notes",
        receipt__is_deleted=False
    )

    if exclude_receipt_id:

        allocations = allocations.exclude(
            receipt_id=exclude_receipt_id
        )

    allocated = (
        allocations.aggregate(
            total=Sum("amount")
        )["total"]
        or Decimal("0")
    )

    total = Decimal(
        str(purchase_return.return_amount or 0)
    )

    return max(
        Decimal("0"),
        total - allocated
    )


# =====================================================
# CHECK ALLOCATIONS
# =====================================================

def check_allocations(receipt, rows):

    ledgers = list(
        active_ledgers()
    )

    clean = []
    seen = set()

    for document_type, invoice_id, amount in rows:

        key = (
            document_type,
            str(invoice_id)
        )

        if key in seen:
            raise ValidationError(
                "An invoice cannot be added more than once."
            )

        seen.add(key)

        if not invoice_id:
            raise ValidationError(
                "Invalid invoice ID."
            )

        # ---------------------------------------------
        # SALES INVOICE
        # ---------------------------------------------

        if document_type == "Sales Invoices":

            # MongoDB ignores select_for_update, so it isn't needed
            invoice = find_row(valid_sales_invoices(), invoice_id)

            if not invoice:
                raise ValidationError(
                    f"Sales invoice {invoice_id} was not found."
                )

            invoice_party = invoice_party_id(
                invoice,
                ledgers
            )

            if str(invoice_party) != str(receipt.party_id):
                raise ValidationError(
                    "Selected Sales Invoice does not belong "
                    "to the selected customer."
                )

            outstanding = invoice_outstanding(
                invoice,
                receipt.pk
            )

            clean.append((
                "Sales Invoices",
                invoice,
                amount,
                outstanding
            ))

        # ---------------------------------------------
        # PURCHASE RETURN / DEBIT NOTE
        # ---------------------------------------------

        elif document_type == "Debit Notes":

            purchase_return = (
                PurchaseReturn.objects
                .select_for_update()
                .filter(
                    pk=invoice_id,
                    deleted=False
                )
                .first()
            )

            if not purchase_return:
                raise ValidationError(
                    f"Debit Note {invoice_id} was not found."
                )

            return_party_name = (
                purchase_return.party_name or ""
            ).strip().lower()

            receipt_party_name = (
                receipt.party.name or ""
            ).strip().lower()

            if return_party_name != receipt_party_name:
                raise ValidationError(
                    "Selected Debit Note does not belong "
                    "to the selected party."
                )

            outstanding = purchase_return_outstanding(
                purchase_return,
                receipt.pk
            )

            clean.append((
                "Debit Notes",
                purchase_return,
                amount,
                outstanding
            ))

        else:

            raise ValidationError(
                "Invalid allocation document type."
            )

        # ---------------------------------------------
        # OUTSTANDING VALIDATION
        # ---------------------------------------------

        if amount > outstanding:

            raise ValidationError(
                "Allocation exceeds invoice outstanding "
                f"amount ({outstanding})."
            )

    return clean


# =====================================================
# POST LEDGER ENTRIES
# =====================================================

def post_ledger(receipt):

    receipt.entries.all().delete()

    narration = (
        f"Receipt {receipt.voucher_no}"
    )

    # Bank / Cash Dr
    for mode in receipt.modes.select_related("ledger"):

        LedgerEntry.objects.create(
            receipt=receipt,
            ledger=mode.ledger,
            date=receipt.date,
            debit=mode.amount,
            credit=Decimal("0.00"),
            narration=(
                f"{narration} - {mode.mode}"
            )
        )

    # Party Cr
    LedgerEntry.objects.create(
        receipt=receipt,
        ledger=receipt.party,
        date=receipt.date,
        debit=Decimal("0.00"),
        credit=receipt.total_received,
        narration=narration
    )


# =====================================================
# SAVE RECEIPT
# =====================================================

@transaction.atomic
def save_receipt(data, receipt=None):

    receipt = receipt or Receipt()

    if receipt.is_deleted:
        raise ValidationError(
            "Restore the receipt before editing."
        )

    # ---------------------------------------------
    # VOUCHER NUMBER
    # ---------------------------------------------

    voucher_no = str(
        data.get("voucherNo", "")
    ).strip()

    if not voucher_no:
        raise ValidationError(
            "Voucher number is required."
        )

    if (
        Receipt.objects
        .filter(voucher_no__iexact=voucher_no)
        .exclude(pk=receipt.pk)
        .exists()
    ):

        raise ValidationError(
            "This Voucher No. already exists."
        )

    # ---------------------------------------------
    # AGAINST
    # ---------------------------------------------

    against = data.get("against")

    if against not in (
        "Sales Invoices",
        "Advance Receipt",
        "Debit Notes"
    ):

        raise ValidationError(
            "Invalid Against value."
        )

    # ---------------------------------------------
    # PARTY VALIDATION
    # ---------------------------------------------

    party_id = data.get("partyId")

    party = (
        Ledger.objects
        .select_related("group")
        .filter(pk=party_id, is_deleted=False)
        .first()
        if party_id
        else None
    )

    if not party:
        raise ValidationError(
            "Party ledger was not found in this company."
        )

    if str(party.status).lower() != "active":
        raise ValidationError(
            f"{party.name} is Inactive. Enable it in Ledger Master."
        )

    # same groups the React dropdown shows
    group = party.group.name.lower() if party.group else ""

    if "debtor" not in group and "creditor" not in group:
        raise ValidationError(
            f"{party.name} must be under Sundry Debtors or Sundry Creditors."
        )

    # ---------------------------------------------
    # RECEIPT MODES
    # ---------------------------------------------

    modes = make_modes(
        data.get("modes"),
        data.get("bankLedgerId")
    )

    total = sum(
        (
            mode.amount
            for mode in modes
        ),
        Decimal("0.00")
    )

    # ---------------------------------------------
    # BANK / CASH
    # ---------------------------------------------

    selected_bank = bank_ledger(
        data.get("bankLedgerId")
        or modes[0].ledger_id
    )

    # ---------------------------------------------
    # RECEIPT BASIC DETAILS
    # ---------------------------------------------

    receipt.voucher_no = voucher_no
    receipt.against = against
    receipt.party = party
    receipt.bank = selected_bank

    receipt.date = convert_date(
        data.get("date")
    )

    receipt.remark = data.get(
        "remark",
        ""
    )

    receipt.total_received = total

    # ---------------------------------------------
    # ALLOCATION ROWS
    # ---------------------------------------------

    rows = []

    for allocation in data.get("allocations") or []:

        document_type = (
            allocation.get("documentType")
            or against
        )

        # the React screen sends SALE / PURCHASE_RETURN
        document_type = {
            "SALE": "Sales Invoices",
            "PURCHASE_RETURN": "Debit Notes",
        }.get(document_type, document_type)

        rows.append((
            document_type,

            allocation.get("invoiceId")
            or allocation.get("purchaseReturnId"),

            money(
                allocation.get("amount")
            )
        ))

    # ---------------------------------------------
    # ADVANCE RECEIPT
    # ---------------------------------------------

    if against == "Advance Receipt" and rows:

        raise ValidationError(
            "Advance Receipt cannot contain invoice allocations."
        )

    # ---------------------------------------------
    # SALES / DEBIT NOTES
    # ---------------------------------------------

    if against in (
        "Sales Invoices",
        "Debit Notes"
    ) and not rows:

        raise ValidationError(
            "Select at least one invoice."
        )

    # ---------------------------------------------
    # DOCUMENT TYPE VALIDATION
    # ---------------------------------------------

    for document_type, _, _ in rows:

        if document_type != against:

            raise ValidationError(
                "Allocation type does not match Against selection."
            )

    # ---------------------------------------------
    # VALIDATE ALLOCATIONS
    # ---------------------------------------------

    allocations = check_allocations(
        receipt,
        rows
    )

    receipt.total_allocated = sum(
        (
            amount
            for _, _, amount, _ in allocations
        ),
        Decimal("0.00")
    )

    if receipt.total_allocated > total:

        raise ValidationError(
            "Allocated amount cannot exceed total received."
        )

    # ---------------------------------------------
    # SAVE RECEIPT
    # ---------------------------------------------

    receipt.save()

    # Remove previous modes and allocations.
    receipt.modes.all().delete()
    receipt.allocations.all().delete()

    # ---------------------------------------------
    # SAVE MODES
    # ---------------------------------------------

    for mode in modes:

        mode.receipt = receipt
        mode.save()

    # ---------------------------------------------
    # SAVE ALLOCATIONS
    # ---------------------------------------------

    for (
        document_type,
        document,
        amount,
        outstanding
    ) in allocations:

        if document_type == "Sales Invoices":

            ReceiptAllocation.objects.create(
                receipt=receipt,
                document_type="Sales Invoices",
                invoice=document,
                purchase_return=None,
                amount=amount
            )

        elif document_type == "Debit Notes":

            ReceiptAllocation.objects.create(
                receipt=receipt,
                document_type="Debit Notes",
                invoice=None,
                purchase_return=document,
                amount=amount
            )

    # ---------------------------------------------
    # POST LEDGER
    # ---------------------------------------------

    post_ledger(receipt)

    return receipt


# =====================================================
# DELETE RECEIPT
# =====================================================

@transaction.atomic
def delete_receipt(receipt):

    receipt.entries.all().delete()

    receipt.is_deleted = True

    receipt.save(
        update_fields=[
            "is_deleted",
            "updated_at"
        ]
    )


# =====================================================
# RESTORE RECEIPT
# =====================================================

@transaction.atomic
def restore_receipt(receipt):

    if not receipt.is_deleted:
        return

    rows = []

    for allocation in receipt.allocations.all():

        if allocation.document_type == "Sales Invoices":

            invoice_id = allocation.invoice_id

        else:

            invoice_id = allocation.purchase_return_id

        rows.append((
            allocation.document_type,
            invoice_id,
            allocation.amount
        ))

    # Recheck outstanding before restoring.
    check_allocations(
        receipt,
        rows
    )

    receipt.is_deleted = False

    receipt.save(
        update_fields=[
            "is_deleted",
            "updated_at"
        ]
    )

    post_ledger(receipt)