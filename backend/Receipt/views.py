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


def error(message, status=400):
    return JsonResponse(
        {
            "success": False,
            "message": str(message)
        },
        status=status
    )


def serialize(receipt):

    allocations = []

    for allocation in receipt.allocations.select_related(
        "invoice",
        "purchase_return"
    ).all():

        if allocation.document_type == "Debit Notes":
            document = allocation.purchase_return

            invoice_id = (
                document.pk if document else None
            )

            invoice_no = (
                document.debit_note_no if document else ""
            )

        else:
            document = allocation.invoice

            invoice_id = (
                document.pk if document else None
            )

            invoice_no = (
                invoice_number(document) if document else ""
            )

        allocations.append({
            "invoiceId": invoice_id,
            "invoiceNo": invoice_no,
            "documentType": allocation.document_type,
            "amount": float(allocation.amount)
        })

    return {
        "id": receipt.pk,
        "voucherNo": receipt.voucher_no,
        "against": receipt.against,

        "partyId": receipt.party_id,
        "partyName": receipt.party.name,

        "bankLedgerId": receipt.bank_id,

        "date": receipt.date.isoformat(),
        "remark": receipt.remark,

        "totalReceived": float(receipt.total_received),
        "totalAllocated": float(receipt.total_allocated),

        "unallocated": float(
            receipt.total_received - receipt.total_allocated
        ),

        "modes": [
            {
                "mode": mode.mode,
                "ledgerId": mode.ledger_id,
                "amount": str(mode.amount),
                "ref": mode.ref,
                "date": (
                    mode.date.isoformat()
                    if mode.date else ""
                ),
                "bank": mode.bank_name
            }
            for mode in receipt.modes.all()
        ],

        "allocations": allocations
    }


def group_name(ledger):
    """Return the "Under Group" name of a ledger."""

    for field in ("under_group", "group", "ledger_group", "group_name", "under"):
        value = getattr(ledger, field, None)

        if value:
            display = getattr(ledger, f"get_{field}_display", None)

            if display:
                value = display()

            name = str(getattr(value, "name", value))
            return name.replace("_", " ").replace("-", " ")

    return ""


def named(rows):
    return [
        {
            "id": ledger.pk,
            "name": ledger.name,
            "group_name": group_name(ledger)
        }
        for ledger in rows
    ]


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
            "id": invoice.pk,
            "invoiceNo": invoice_number(invoice),

            "date": (
                day.isoformat()[:10]
                if day else ""
            ),

            "partyId": party_id,
            "partyName": ledger_names[str(party_id)],

            "remark": getattr(invoice, "remark", ""),

            "total": float(sale_total(invoice))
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
            "id": ret.pk,

            "invoiceNo": ret.debit_note_no,

            "date": (
                ret.return_date.isoformat()
                if ret.return_date else ""
            ),

            "partyId": party.pk,
            "partyName": party.name,

            "remark": ret.remark or "",

            "total": float(
                ret.return_amount or 0
            )
        })

    return JsonResponse({
        "success": True,

        "ledgers": named(customers()),

        "bankLedgers": named(banks()),

        "allLedgers": named(ledgers),

        "invoices": invoices,

        "purchaseReturns": purchase_returns
    })


def save(request, receipt=None, status=200):

    try:
        data = json.loads(request.body or "{}")

        receipt = save_receipt(
            data,
            receipt
        )

    except ValidationError as exc:
        return error(
            exc.messages[0] if exc.messages else str(exc)
        )

    except (IntegrityError, ValueError, TypeError, AttributeError, KeyError) as exc:
        return error(str(exc) or "Invalid data.")

    return JsonResponse({
        "success": True,
        "receipt": serialize(receipt)
    }, status=status)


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
            exc.messages[0] if exc.messages else str(exc)
        )

    return JsonResponse({
        "success": True
    })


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

    if str(ledger.balance_type).lower().startswith("cr"):
        opening = -opening

    return JsonResponse({
        "success": True,

        "openingBalance": opening,

        "entries": [
            {
                "date": row["date"].isoformat(),
                "narration": row["narration"],
                "debit": float(row["debit"]),
                "credit": float(row["credit"])
            }
            for row in rows
        ],

        "totalDebit": float(
            sum(row["debit"] for row in rows)
        ),

        "totalCredit": float(
            sum(row["credit"] for row in rows)
        )
    })