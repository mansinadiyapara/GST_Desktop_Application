
import json

from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from . import services
from .models import Expense


# =====================================================
# OBJECT ID CONVERSION
# =====================================================

def json_id(value):
    if value is None:
        return None

    return str(value)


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
# SERIALIZE EXPENSE
# =====================================================

def serialize(e):

    return {
        "id": json_id(e.pk),

        "voucherNo": e.voucher_no,

        "date": format_date(e.date),

        "paidTo": e.paid_to,

        "billNo": e.bill_no,

        "remark": e.remark,

        "total": str(e.total),

        "totalPaid": str(e.total_paid),

        "status": (
            "PAID"
            if e.total_paid >= e.total
            else "PARTIAL"
            if e.total_paid
            else "UNPAID"
        ),

        "lines": [
            {
                "id": json_id(l.pk),

                "ledgerId": json_id(l.ledger_id),

                "ledgerName": (
                    l.ledger.name
                    if l.ledger else ""
                ),

                "description": l.description,

                "taxable": str(l.taxable),

                "gstRate": str(l.gst_rate)
            }
            for l in e.lines.select_related("ledger").all()
        ],

        "payments": [
            {
                "id": json_id(p.pk),

                "ledgerId": json_id(p.ledger_id),

                "mode": p.mode,

                "amount": str(p.amount),

                "ref": p.ref,

                "date": format_date(p.date)
            }
            for p in e.payments.all()
        ],
    }


# =====================================================
# SERIALIZE LEDGERS
# =====================================================

def named(rows):

    return [
        {
            "id": json_id(l.pk),

            "name": l.name,

            "groupName": (
                l.group.name
                if l.group else ""
            )
        }
        for l in rows
    ]


# =====================================================
# EXPENSE MASTERS
# =====================================================

@csrf_exempt
@require_http_methods(["GET"])
def masters(request):

    banks = list(
        services.bank_ledgers()
    )

    categories = list(
        services.expense_ledgers()
    )

    skip = {
        l.pk
        for l in banks + categories
    }

    vendors = [
        l
        for l in services.active_ledgers()
        if l.pk not in skip
    ]

    return JsonResponse({
        "success": True,

        "expenseLedgers": named(categories),

        "bankLedgers": named(banks),

        "vendors": named(vendors),

        "nextVoucherNo": services.next_voucher_no()
    })


# =====================================================
# SAVE EXPENSE
# =====================================================

def save(request, expense=None, status=200):

    try:

        data = json.loads(
            request.body.decode("utf-8") or "{}"
        )

        expense = services.save_expense(
            data,
            expense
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
        ArithmeticError,
        KeyError
    ) as exc:

        return error(
            str(exc) or "Invalid data."
        )

    return JsonResponse({
        "success": True,
        "expense": serialize(expense)
    }, status=status)


# =====================================================
# EXPENSE LIST / CREATE
# =====================================================

@csrf_exempt
@require_http_methods(["GET", "POST"])
def expense_list(request):

    if request.method == "POST":

        return save(
            request,
            status=201
        )

    deleted = request.GET.get("deleted") == "1"

    rows = (
        Expense.objects
        .filter(is_deleted=deleted)
        .prefetch_related(
            "lines__ledger",
            "payments"
        )
        .order_by("id")
    )

    return JsonResponse({
        "success": True,

        "expenses": [
            serialize(e)
            for e in rows
        ]
    })


# =====================================================
# EXPENSE DETAIL / UPDATE / DELETE
# =====================================================

@csrf_exempt
@require_http_methods(["PUT", "DELETE"])
def expense_detail(request, pk):

    expense = Expense.objects.filter(
        pk=pk
    ).first()

    if not expense:

        return error(
            "Voucher not found.",
            404
        )

    if request.method == "PUT":

        return save(
            request,
            expense
        )

    if request.GET.get("permanent") == "1":

        if not expense.is_deleted:

            return error(
                "Delete the voucher first."
            )

        expense.delete()

    else:

        services.set_deleted(
            expense,
            True
        )

    return JsonResponse({
        "success": True
    })


# =====================================================
# RESTORE EXPENSE
# =====================================================

@csrf_exempt
@require_http_methods(["POST"])
def expense_restore(request, pk):

    expense = Expense.objects.filter(
        pk=pk
    ).first()

    if not expense:

        return error(
            "Voucher not found.",
            404
        )

    services.set_deleted(
        expense,
        False
    )

    return JsonResponse({
        "success": True
    })
