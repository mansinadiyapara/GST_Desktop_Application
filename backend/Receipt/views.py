
import json

from django.apps import apps
from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from ledger.models import Ledger
from purchase.models import PurchaseReturn

from .ledger_types import active_ledgers, banks, customers
from .models import Receipt
from .sales import (
    invoice_date,
    invoice_number,
    invoice_party_id,
    sale_total,
    valid_sales_invoices,
)
from .services import (
    delete_receipt,
    restore_receipt,
    save_receipt,
)


# =====================================================
# OBJECT ID CONVERSION
# =====================================================

def json_id(value):
    """
    Convert MongoDB ObjectId to JSON-safe string.
    Preserve None values.
    """
    if value is None:
        return None

    return str(value)


# =====================================================
# ERROR RESPONSE
# =====================================================

def error(message, status=400):
    return JsonResponse(
        {
            "success": False,
            "message": str(message)
        },
        status=status
    )


# =====================================================
# DATE FORMAT
# =====================================================

def format_date(value):
    if not value:
        return ""

    if hasattr(value, "isoformat"):
        return value.isoformat()

    return str(value)


# =====================================================
# SERIALIZE RECEIPT
# =====================================================

def serialize(receipt):

    allocations = []

    for allocation in receipt.allocations.select_related(
        "invoice",
        "purchase_return"
    ).all():

        if allocation.document_type == "Debit Notes":

            document = allocation.purchase_return

            invoice_id = (
                json_id(document.pk)
                if document else None
            )

            invoice_no = (
                document.debit_note_no
                if document else ""
            )

        else:

            document = allocation.invoice

            invoice_id = (
                json_id(document.pk)
                if document else None
            )

            invoice_no = (
                invoice_number(document)
                if document else ""
            )

        allocations.append({
            "id": json_id(allocation.pk),
            "invoiceId": invoice_id,
            "invoiceNo": invoice_no,
            "documentType": allocation.document_type,
            "amount": str(allocation.amount)
        })

    modes = []

    for mode in receipt.modes.all():

        modes.append({
            "id": json_id(mode.pk),
            "mode": mode.mode,
            "ledgerId": json_id(mode.ledger_id),
            "amount": str(mode.amount),
            "ref": mode.ref,
            "date": format_date(mode.date),
            "bank": mode.bank_name
        })

    return {
        "id": json_id(receipt.pk),

        "voucherNo": receipt.voucher_no,
        "against": receipt.against,

        "partyId": json_id(receipt.party_id),

        "partyName": (
            receipt.party.name
            if receipt.party else ""
        ),

        "bankLedgerId": json_id(receipt.bank_id),

        "date": format_date(receipt.date),
        "remark": receipt.remark,

        "totalReceived": str(receipt.total_received),
        "totalAllocated": str(receipt.total_allocated),

        "unallocated": str(
            receipt.total_received - receipt.total_allocated
        ),

        "modes": modes,

        "allocations": allocations
    }


# =====================================================
# GROUP NAME
# =====================================================

def group_name(ledger):
    """Return the Under Group name of a ledger."""

    for field in (
        "under_group",
        "group",
        "ledger_group",
        "group_name",
        "under"
    ):

        value = getattr(ledger, field, None)

        if value:

            display = getattr(
                ledger,
                f"get_{field}_display",
                None
            )

            if display:
                value = display()

            name = str(
                getattr(value, "name", value)
            )

            return name.replace(
                "_", " "
            ).replace("-", " ")

    return ""


# =====================================================
# SERIALIZE LEDGERS
# =====================================================

def named(rows):

    return [
        {
            "id": json_id(ledger.pk),
            "name": ledger.name,
            "group_name": group_name(ledger)
        }
        for ledger in rows
    ]


# =====================================================
# RECEIPT MASTERS
# =====================================================

@csrf_exempt
@require_http_methods(["GET"])
def masters(request):

    ledgers = list(active_ledgers())

    ledger_names = {
        str(ledger.pk): ledger.name
        for ledger in ledgers
    }

    # -------------------------------------------------
    # SALES INVOICES
    # -------------------------------------------------

    invoices = []

    for invoice in valid_sales_invoices():

        party_id = invoice_party_id(
            invoice,
            ledgers
        )

        if str(party_id) not in ledger_names:
            continue

        day = invoice_date(invoice)

        invoices.append({
            "id": json_id(invoice.pk),

            "invoiceNo": invoice_number(invoice),

            "date": (
                format_date(day)[:10]
                if day else ""
            ),

            "partyId": json_id(party_id),

            "partyName": ledger_names[str(party_id)],

            "remark": getattr(invoice, "remark", ""),

            "total": str(sale_total(invoice))
        })

    # -------------------------------------------------
    # PURCHASE RETURN = DEBIT NOTES
    # -------------------------------------------------

    purchase_returns = []

    for ret in PurchaseReturn.objects.filter(
        deleted=False
    ).order_by("return_date", "id"):

        return_party_name = (
            ret.party_name or ""
        ).strip().lower()

        party = next(
            (
                ledger
                for ledger in ledgers
                if ledger.name.strip().lower()
                == return_party_name
            ),
            None
        )

        if not party:
            continue

        purchase_returns.append({
            "id": json_id(ret.pk),

            "invoiceNo": ret.debit_note_no,

            "date": format_date(ret.return_date),

            "partyId": json_id(party.pk),

            "partyName": party.name,

            "remark": ret.remark or "",

            "total": str(
                ret.return_amount or 0
            )
        })

    # -------------------------------------------------
    # API RESPONSE
    # -------------------------------------------------

    return JsonResponse({
        "success": True,

        "ledgers": named(customers()),

        "bankLedgers": named(banks()),

        "allLedgers": named(ledgers),

        "invoices": invoices,

        "purchaseReturns": purchase_returns
    })


# =====================================================
# SAVE RECEIPT
# =====================================================

def save(request, receipt=None, status=200):

    try:

        data = json.loads(
            request.body.decode("utf-8") or "{}"
        )

        receipt = save_receipt(
            data,
            receipt
        )

    except ValidationError as exc:

        return error(
            exc.messages[0]
            if exc.messages
            else str(exc)
        )

    except (
        IntegrityError,
        ValueError,
        TypeError,
        AttributeError,
        KeyError
    ) as exc:

        return error(
            str(exc) or "Invalid data."
        )

    return JsonResponse({
        "success": True,
        "receipt": serialize(receipt)
    }, status=status)


# =====================================================
# RECEIPT LIST / CREATE
# =====================================================

@csrf_exempt
@require_http_methods(["GET", "POST"])
def receipt_list(request):

    if request.method == "POST":

        return save(
            request,
            status=201
        )

    deleted = request.GET.get("deleted") == "1"

    rows = (
        Receipt.objects
        .filter(is_deleted=deleted)
        .select_related("party", "bank")
        .prefetch_related(
            "modes",
            "allocations"
        )
        .order_by("id")
    )

    return JsonResponse({
        "success": True,

        "receipts": [
            serialize(receipt)
            for receipt in rows
        ]
    })


# =====================================================
# RECEIPT DETAIL / UPDATE / DELETE
# =====================================================

@csrf_exempt
@require_http_methods(["PUT", "DELETE"])
def receipt_detail(request, pk):

    receipt = (
        Receipt.objects
        .filter(pk=pk)
        .select_related("party", "bank")
        .first()
    )

    if not receipt:

        return error(
            "Receipt not found.",
            404
        )

    if request.method == "PUT":

        return save(
            request,
            receipt
        )

    if request.GET.get("permanent") == "1":

        if not receipt.is_deleted:

            return error(
                "Delete the receipt first."
            )

        receipt.delete()

    else:

        delete_receipt(receipt)

    return JsonResponse({
        "success": True
    })


# =====================================================
# RESTORE RECEIPT
# =====================================================

@csrf_exempt
@require_http_methods(["POST"])
def receipt_restore(request, pk):

    receipt = Receipt.objects.filter(
        pk=pk
    ).first()

    if not receipt:

        return error(
            "Receipt not found.",
            404
        )

    try:

        restore_receipt(receipt)

    except ValidationError as exc:

        return error(
            exc.messages[0]
            if exc.messages
            else str(exc)
        )

    return JsonResponse({
        "success": True
    })


# =====================================================
# LEDGER STATEMENT
# =====================================================

@csrf_exempt
@require_http_methods(["GET"])
def ledger_statement(request, pk):

    ledger = Ledger.objects.filter(
        pk=pk,
        is_deleted=False
    ).first()

    if not ledger:

        return error(
            "Ledger not found.",
            404
        )

    rows = []

    for model in apps.get_models():

        if model.__name__ == "LedgerEntry":

            rows.extend(
                list(
                    model.objects.filter(
                        ledger=ledger
                    ).values(
                        "date",
                        "narration",
                        "debit",
                        "credit"
                    )
                )
            )

    rows.sort(
        key=lambda row: row["date"]
    )

    opening = float(
        ledger.opening_balance or 0
    )

    if str(
        ledger.balance_type
    ).lower().startswith("cr"):

        opening = -opening

    total_debit = sum(
        float(row["debit"] or 0)
        for row in rows
    )

    total_credit = sum(
        float(row["credit"] or 0)
        for row in rows
    )

    return JsonResponse({
        "success": True,

        "ledgerId": json_id(ledger.pk),

        "ledgerName": ledger.name,

        "openingBalance": str(opening),

        "entries": [
            {
                "date": format_date(row["date"]),
                "narration": row["narration"],
                "debit": str(row["debit"]),
                "credit": str(row["credit"])
            }
            for row in rows
        ],

        "totalDebit": str(total_debit),

        "totalCredit": str(total_credit),

        "closingBalance": str(
            opening + total_debit - total_credit
        )
    })
