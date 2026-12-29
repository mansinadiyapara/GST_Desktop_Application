import json
from decimal import Decimal
from datetime import date, datetime

from django.http import JsonResponse
from django.views.decorators.http import require_http_methods
from django.views.decorators.csrf import csrf_exempt
from django.core.exceptions import ValidationError
from django.db import IntegrityError

from ledger.models import Ledger

from .models import Payment, PaymentAllocation, LedgerEntry

from .services import (
    save_payment,
    delete_payment,
    restore_payment,
    valid_sales_returns,
    sales_return_total,
    sales_return_outstanding,
    _sales_return_party_id,
)

from .ledger_types import all_ledgers, ledger_name

from .purchases import (
    valid_purchase_invoices,
    purchase_total,
    invoice_number,
    invoice_date,
    invoice_outstanding,
    invoice_party_id,
)

from .limits import card_limit_error


# =====================================================
# OBJECT ID CONVERSION
# =====================================================

def json_id(value):
    """
    Convert MongoDB ObjectId and other IDs to JSON-safe strings.
    Preserve None values.
    """
    if value is None:
        return None

    return str(value)


# =====================================================
# OBJECT ID CONVERSION
# =====================================================

def json_id(value):
    """
    Convert MongoDB ObjectId and other IDs to JSON-safe strings.
    Preserve None values.
    """
    if value is None:
        return None

    return str(value)


# =====================================================
# READ JSON
# =====================================================

def read_json(request):
    try:
        return json.loads(request.body.decode("utf-8") or "{}")
    except json.JSONDecodeError:
        raise ValidationError(
            "Request body must contain valid JSON."
        )


# =====================================================
# ERROR RESPONSE
# =====================================================

def error(message, status=400):
    return JsonResponse(
        {
            "success": False,
            "message": str(message),
        },
        status=status,
    )


# =====================================================
# DATE FORMAT
# =====================================================

def format_date(value):
    if not value:
        return ""

    if isinstance(value, (date, datetime)):
        return value.isoformat()

    return str(value)


# =====================================================
# LEDGER BALANCE TYPE
# =====================================================

def get_balance_type(ledger):
    value = str(
        getattr(ledger, "balance_type", "") or ""
    ).strip().upper()

    if value in ("CR", "CREDIT"):
        return "CR"

    if value in ("DR", "DEBIT"):
        return "DR"

    return ""


# =====================================================
# SERIALIZE PAYMENT
# =====================================================

def serialize_payment(payment):

    allocations = []

    for allocation in payment.allocations.select_related(
        "invoice",
        "sales_return",
    ).all():

        if allocation.invoice_id:

            allocations.append({
                "id": json_id(allocation.pk),
                "documentType": "Purchase Invoices",
                "invoiceId": json_id(allocation.invoice_id),
                "salesReturnId": None,
                "invoiceNo": invoice_number(
                    allocation.invoice
                ),
                "amount": str(allocation.amount),
            })

        elif allocation.sales_return_id:

            sales_return = allocation.sales_return

            allocations.append({
                "id": json_id(allocation.pk),
                "documentType": "Credit Notes",
                "invoiceId": None,
                "salesReturnId": json_id(sales_return.pk),
                "invoiceNo": sales_return.credit_note_no,
                "amount": str(allocation.amount),
            })

    modes = []

    for mode in payment.modes.select_related("ledger").all():

        modes.append({
            "id": json_id(mode.pk),
            "mode": mode.mode,
            "ledgerId": json_id(mode.ledger_id),
            "ledgerName": ledger_name(mode.ledger),
            "amount": str(mode.amount),
            "ref": mode.ref,
            "date": (
                format_date(mode.date)
                if mode.date else ""
            ),
            "bank": mode.bank_name,
        })

    return {
        "id": json_id(payment.pk),

        "voucherNo": payment.voucher_no,
        "against": payment.against,

        "partyId": json_id(payment.party_id),
        "partyName": ledger_name(payment.party),

        "bankLedgerId": json_id(payment.bank_id),
        "bankLedger": ledger_name(payment.bank),

        "date": format_date(payment.date),
        "remark": payment.remark,

        "totalPaid": str(payment.total_paid),
        "totalAllocated": str(payment.total_allocated),

        "modes": modes,

        "allocations": allocations,
    }


# =====================================================
# PAYMENT MASTERS
# =====================================================

@csrf_exempt
@require_http_methods(["GET"])
def masters(request):

    payment_against = [
        {
            "value": value,
            "label": label,
        }
        for value, label in Payment.AGAINST_CHOICES
    ]

    # -------------------------------------------------
    # GET ALL ACTIVE LEDGERS
    # -------------------------------------------------

    active_ledger_list = list(all_ledgers())

    # -------------------------------------------------
    # GET PURCHASE INVOICES
    # -------------------------------------------------

    purchase_invoice_list = list(
        valid_purchase_invoices()
    )

    # -------------------------------------------------
    # GET PURCHASE INVOICE PARTY LEDGER IDS
    # -------------------------------------------------

    purchase_party_ids = {
        invoice_party_id(invoice)
        for invoice in purchase_invoice_list
        if invoice_party_id(invoice) is not None
    }

    # -------------------------------------------------
    # PARTY / LEDGER (CR SIDE)
    # -------------------------------------------------

    party_rows = [
        {
            "id": json_id(ledger.pk),
            "name": ledger_name(ledger),
            "group": (
                ledger.group.name
                if ledger.group else ""
            ),
            "balance_type": get_balance_type(ledger),
        }
        for ledger in active_ledger_list
        if (
            get_balance_type(ledger) == "CR"
            or ledger.pk in purchase_party_ids
        )
    ]

    # -------------------------------------------------
    # BANK / CASH (DR SIDE)
    # -------------------------------------------------

    bank_rows = [
        {
            "id": json_id(ledger.pk),
            "name": ledger_name(ledger),
            "group": (
                ledger.group.name
                if ledger.group else ""
            ),
            "balance_type": get_balance_type(ledger),
        }
        for ledger in active_ledger_list
        if get_balance_type(ledger) == "DR"
    ]

    # -------------------------------------------------
    # ALL ACTIVE LEDGERS
    # -------------------------------------------------

    ledger_rows = [
        {
            "id": json_id(ledger.pk),
            "name": ledger_name(ledger),
            "group": (
                ledger.group.name
                if ledger.group else ""
            ),
            "balance_type": get_balance_type(ledger),
        }
        for ledger in active_ledger_list
    ]

    # =================================================
    # PURCHASE INVOICES
    # =================================================

    invoices = []

    for invoice in purchase_invoice_list:

        party_id = invoice_party_id(invoice)

        inv_date = invoice_date(invoice)

        invoices.append({
            "id": json_id(invoice.pk),
            "invoiceNo": invoice_number(invoice),

            "date": (
                format_date(inv_date)
                if inv_date else ""
            ),

            "partyId": json_id(party_id),

            "total": str(
                purchase_total(invoice)
            ),

            "outstanding": str(
                invoice_outstanding(invoice)
            ),
        })

    # =================================================
    # SALES RETURNS / CREDIT NOTES
    # =================================================

    sales_returns = []

    for sales_return in valid_sales_returns():

        return_party_id = _sales_return_party_id(
            sales_return
        )

        sales_returns.append({
            "id": json_id(sales_return.pk),

            "invoiceId": json_id(sales_return.pk),

            "invoiceNo": sales_return.credit_note_no,

            "creditNoteNo": sales_return.credit_note_no,

            "date": format_date(
                sales_return.return_date
            ),

            "returnDate": format_date(
                sales_return.return_date
            ),

            "partyId": json_id(return_party_id),

            "partyName": (
                sales_return.customer_name or ""
            ),

            "total": str(
                sales_return_total(sales_return)
            ),

            "pending": str(
                sales_return_outstanding(sales_return)
            ),

            "outstanding": str(
                sales_return_outstanding(sales_return)
            ),
        })

    # =================================================
    # API RESPONSE
    # =================================================

    return JsonResponse({
        "success": True,

        "paymentAgainst": payment_against,

        "ledgers": party_rows,

        "bankLedgers": bank_rows,

        "allLedgers": ledger_rows,

        "invoices": invoices,

        "purchaseReturns": [],

        "salesReturns": sales_returns,
    })


# =====================================================
# PAYMENT LIST / CREATE
# =====================================================

@csrf_exempt
@require_http_methods(["GET", "POST"])
def payment_list(request):

    if request.method == "GET":

        payments = (
            Payment.objects
            .filter(is_deleted=False)
            .select_related("party", "bank")
        )

        return JsonResponse({
            "success": True,

            "payments": [
                serialize_payment(payment)
                for payment in payments
            ],
        })

    try:

        data = read_json(request)

        # debit card: bank balance, credit card: card limit
        limit_message = card_limit_error(data.get("modes", []))

        if limit_message:
            return error(limit_message)

        payment = save_payment(data)

        return JsonResponse({
            "success": True,
            "payment": serialize_payment(payment),
        }, status=201)

    except (
        ValidationError,
        IntegrityError,
        ValueError,
        TypeError,
    ) as exc:

        return error(
            getattr(exc, "message", str(exc))
        )


# =====================================================
# PAYMENT DETAIL / UPDATE / DELETE
# =====================================================

@csrf_exempt
@require_http_methods(["GET", "PUT", "DELETE"])
def payment_detail(request, pk):

    try:

        payment = Payment.objects.get(pk=pk)

    except Payment.DoesNotExist:

        return error(
            "Payment not found.",
            404,
        )

    if request.method == "GET":

        return JsonResponse({
            "success": True,
            "payment": serialize_payment(payment),
        })

    if request.method == "DELETE":

        delete_payment(payment)

        return JsonResponse({
            "success": True,
            "message": "Payment deleted.",
        })

    try:

        data = read_json(request)

        # ignore this voucher's old amount while checking
        limit_message = card_limit_error(
            data.get("modes", []),
            exclude_payment=payment.pk,
        )

        if limit_message:
            return error(limit_message)

        updated = save_payment(data, payment)

        return JsonResponse({
            "success": True,
            "payment": serialize_payment(updated),
        })

    except (
        ValidationError,
        IntegrityError,
        ValueError,
        TypeError,
    ) as exc:

        return error(
            getattr(exc, "message", str(exc))
        )


# =====================================================
# RESTORE PAYMENT
# =====================================================

@csrf_exempt
@require_http_methods(["POST"])
def payment_restore(request, pk):

    try:

        payment = Payment.objects.get(pk=pk)

        restore_payment(payment)

        return JsonResponse({
            "success": True,
            "payment": serialize_payment(payment),
        })

    except Payment.DoesNotExist:

        return error(
            "Payment not found.",
            404,
        )

    except (
        ValidationError,
        IntegrityError,
    ) as exc:

        return error(
            getattr(exc, "message", str(exc))
        )


# =====================================================
# LEDGER STATEMENT
# =====================================================

@csrf_exempt
@require_http_methods(["GET"])
def ledger_statement(request, pk):

    try:

        ledger = Ledger.objects.get(
            pk=pk,
            is_deleted=False,
            status__iexact="Active",
        )

    except Ledger.DoesNotExist:

        return error(
            "Ledger not found.",
            404,
        )

    entries = list(
        LedgerEntry.objects
        .filter(
            ledger=ledger,
            payment__is_deleted=False,
        )
        .select_related("payment")
        .order_by("date", "id")
    )

    rows = [
        {
            "id": json_id(entry.pk),
            "date": format_date(entry.date),
            "narration": entry.narration,
            "debit": str(entry.debit),
            "credit": str(entry.credit),
            "voucherNo": entry.payment.voucher_no,
        }
        for entry in entries
    ]

    debit = sum(
        (
            entry.debit
            for entry in entries
        ),
        Decimal("0.00"),
    )

    credit = sum(
        (
            entry.credit
            for entry in entries
        ),
        Decimal("0.00"),
    )

    opening = Decimal("0.00")

    if hasattr(ledger, "opening_balance"):

        opening = Decimal(
            str(ledger.opening_balance or 0)
        )

        if get_balance_type(ledger) == "CR":
            opening = -opening

    closing = opening + debit - credit

    return JsonResponse({
        "success": True,

        "ledgerId": json_id(ledger.pk),

        "ledgerName": ledger_name(ledger),

        "openingBalance": str(opening),

        "entries": rows,

        "totalDebit": str(debit),

        "totalCredit": str(credit),

        "closingBalance": str(closing),
    })