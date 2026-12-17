from django.shortcuts import render

# Create your views here.
import json

from django.apps import apps
from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from ledger.models import Ledger

from .ledger_types import active_ledgers, banks, customers
from .models import Receipt
from .sales import invoice_date, invoice_number, invoice_party_id, sale_total, valid_sales_invoices
from .services import delete_receipt, restore_receipt, save_receipt


def error(message, status=400):
    return JsonResponse({"success": False, "message": str(message)}, status=status)


def serialize(r):
    return {
        "id": r.pk, "voucherNo": r.voucher_no, "against": r.against,
        "partyId": r.party_id, "partyName": r.party.name,
        "bankLedgerId": r.bank_id, "date": r.date.isoformat(), "remark": r.remark,
        "totalReceived": float(r.total_received), "totalAllocated": float(r.total_allocated),
        "unallocated": float(r.total_received - r.total_allocated),
        "modes": [{"mode": m.mode, "ledgerId": m.ledger_id, "amount": str(m.amount), "ref": m.ref,
                   "date": m.date.isoformat() if m.date else "", "bank": m.bank_name}
                  for m in r.modes.all()],
        "allocations": [{"invoiceId": a.invoice_id, "invoiceNo": invoice_number(a.invoice),
                         "amount": float(a.amount)} for a in r.allocations.all()],
    }


def named(rows):
    return [{"id": l.pk, "name": l.name} for l in rows]


@require_http_methods(["GET"])
def masters(request):
    ledgers = list(active_ledgers())
    names = {str(l.pk): l.name for l in ledgers}
    invoices = []
    for inv in valid_sales_invoices():
        party_id = invoice_party_id(inv, ledgers)
        if str(party_id) not in names:
            continue
        day = invoice_date(inv)
        invoices.append({
            "id": inv.pk, "invoiceNo": invoice_number(inv),
            "date": day.isoformat()[:10] if day else "",
            "partyId": party_id, "partyName": names[str(party_id)],
            "remark": getattr(inv, "remark", ""), "total": float(sale_total(inv))})
    return JsonResponse({
        "success": True, "ledgers": named(customers()), "bankLedgers": named(banks()),
        "allLedgers": named(ledgers), "invoices": invoices})


def save(request, receipt=None, status=200):
    try:
        receipt = save_receipt(json.loads(request.body), receipt)
    except ValidationError as exc:
        return error(exc.messages[0])
    except (IntegrityError, ValueError, TypeError, AttributeError, KeyError):
        return error("Invalid data.")
    return JsonResponse({"success": True, "receipt": serialize(receipt)}, status=status)


@csrf_exempt
@require_http_methods(["GET", "POST"])
def receipt_list(request):
    if request.method == "POST":
        return save(request, status=201)
    rows = (Receipt.objects.filter(is_deleted=request.GET.get("deleted") == "1")
            .select_related("party").order_by("id"))
    return JsonResponse({"success": True, "receipts": [serialize(r) for r in rows]})


@csrf_exempt
@require_http_methods(["PUT", "DELETE"])
def receipt_detail(request, pk):
    receipt = Receipt.objects.filter(pk=pk).first()
    if not receipt:
        return error("Receipt not found.", 404)
    if request.method == "PUT":
        return save(request, receipt)
    if request.GET.get("permanent") == "1":
        if not receipt.is_deleted:
            return error("Delete the receipt first.")
        receipt.delete()
    else:
        delete_receipt(receipt)
    return JsonResponse({"success": True})


@csrf_exempt
@require_http_methods(["POST"])
def receipt_restore(request, pk):
    receipt = Receipt.objects.filter(pk=pk).first()
    if not receipt:
        return error("Receipt not found.", 404)
    try:
        restore_receipt(receipt)
    except ValidationError as exc:
        return error(exc.messages[0])
    return JsonResponse({"success": True})


@require_http_methods(["GET"])
def ledger_statement(request, pk):
    """Badha LedgerEntry table (payment + receipt) bhega kare chhe."""
    ledger = Ledger.objects.filter(pk=pk, is_deleted=False).first()
    if not ledger:
        return error("Ledger not found.", 404)
    rows = []
    for model in apps.get_models():
        if model.__name__ == "LedgerEntry":
            rows += model.objects.filter(ledger=ledger).values("date", "narration", "debit", "credit")
    rows.sort(key=lambda r: r["date"])
    opening = float(ledger.opening_balance or 0)
    return JsonResponse({
        "success": True,
        "openingBalance": -opening if str(ledger.balance_type).lower().startswith("cr") else opening,
        "entries": [{"date": r["date"].isoformat(), "narration": r["narration"],
                     "debit": float(r["debit"]), "credit": float(r["credit"])} for r in rows],
        "totalDebit": float(sum(r["debit"] for r in rows)),
        "totalCredit": float(sum(r["credit"] for r in rows))})
