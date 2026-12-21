from django.shortcuts import render

# Create your views here.
import json

from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from . import services
from .models import Expense

# NOTE: csrf_exempt fakt development mate. Live karta pehla login lagavo.


def error(message, status=400):
    return JsonResponse({"success": False, "message": str(message)}, status=status)


def serialize(e):
    return {
        "id": e.pk, "voucherNo": e.voucher_no, "date": e.date.isoformat(), "paidTo": e.paid_to,
        "billNo": e.bill_no, "remark": e.remark,
        "total": float(e.total), "totalPaid": float(e.total_paid),
        "status": "PAID" if e.total_paid >= e.total else "PARTIAL" if e.total_paid else "UNPAID",
        "lines": [{"ledgerId": l.ledger_id, "ledgerName": l.ledger.name, "description": l.description,
                   "taxable": float(l.taxable), "gstRate": float(l.gst_rate)}
                  for l in e.lines.all()],
        "payments": [{"ledgerId": p.ledger_id, "mode": p.mode, "amount": float(p.amount),
                      "ref": p.ref, "date": p.date.isoformat()} for p in e.payments.all()],
    }


def named(rows):
    return [
        {
            "id": l.pk,
            "name": l.name,
            "groupName": l.group.name if l.group else ""
        }
        for l in rows
    ]


@require_http_methods(["GET"])
def masters(request):
    banks = list(services.bank_ledgers())
    categories = services.expense_ledgers()

    skip = {l.pk for l in banks + categories}

    return JsonResponse({
        "success": True,

        "expenseLedgers": named(categories),

        "bankLedgers": named(banks),

        "vendors": named(
            l for l in services.active_ledgers()
            if l.pk not in skip
        ),

        "nextVoucherNo": services.next_voucher_no()
    })

def save(request, expense=None, status=200):
    try:
        expense = services.save_expense(json.loads(request.body), expense)
    except ValidationError as exc:
        return error(exc.messages[0])
    except (IntegrityError, ValueError, TypeError, AttributeError, ArithmeticError):
        return error("Invalid data.")
    return JsonResponse({"success": True, "expense": serialize(expense)}, status=status)


@csrf_exempt
@require_http_methods(["GET", "POST"])
def expense_list(request):
    if request.method == "POST":
        return save(request, status=201)
    rows = (Expense.objects.filter(is_deleted=request.GET.get("deleted") == "1")
            .prefetch_related("lines__ledger", "payments").order_by("id"))
    return JsonResponse({"success": True, "expenses": [serialize(e) for e in rows]})


@csrf_exempt
@require_http_methods(["PUT", "DELETE"])
def expense_detail(request, pk):
    expense = Expense.objects.filter(pk=pk).first()
    if not expense:
        return error("Voucher not found.", 404)
    if request.method == "PUT":
        return save(request, expense)
    if request.GET.get("permanent") == "1":
        if not expense.is_deleted:
            return error("Delete the voucher first.")
        expense.delete()
    else:
        services.set_deleted(expense, True)
    return JsonResponse({"success": True})


@csrf_exempt
@require_http_methods(["POST"])
def expense_restore(request, pk):
    expense = Expense.objects.filter(pk=pk).first()
    if not expense:
        return error("Voucher not found.", 404)
    services.set_deleted(expense, False)
    return JsonResponse({"success": True})
