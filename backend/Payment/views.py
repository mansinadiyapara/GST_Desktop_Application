from django.shortcuts import render

# Create your views here.
import json
from decimal import Decimal
from datetime import date, datetime
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods
from django.views.decorators.csrf import csrf_exempt
from django.core.exceptions import ValidationError
from django.db import IntegrityError
from .models import Payment
from .services import save_payment, delete_payment, restore_payment
from .ledger_types import parties, banks, all_ledgers, ledger_name
from .purchases import valid_purchase_invoices, purchase_total, invoice_number, invoice_date, invoice_outstanding


def read_json(request):
    try:
        return json.loads(request.body.decode("utf-8") or "{}")
    except json.JSONDecodeError:
        raise ValidationError("Request body must contain valid JSON.")


def error(message, status=400):
    return JsonResponse({"success": False, "message": str(message)}, status=status)


def serialize_payment(payment):
    return {
        "id": payment.pk,
        "voucherNo": payment.voucher_no,
        "against": payment.against,
        "partyId": payment.party_id,
        "partyName": ledger_name(payment.party),
        "bankLedgerId": payment.bank_id,
        "bankLedger": ledger_name(payment.bank),
        "date": format_date(payment.date),
        "remark": payment.remark,
        "totalPaid": str(payment.total_paid),
        "totalAllocated": str(payment.total_allocated),
        "modes": [{
            "id": m.pk, "mode": m.mode, "ledgerId": m.ledger_id,
            "ledgerName": ledger_name(m.ledger), "amount": str(m.amount),
            "ref": m.ref, "date": format_date(m.date) if m.date else "",
            "bank": m.bank_name,
        } for m in payment.modes.select_related("ledger").all()],
        "allocations": [{
            "id": a.pk, "invoiceId": a.invoice_id,
            "invoiceNo": invoice_number(a.invoice), "amount": str(a.amount)
        } for a in payment.allocations.select_related("invoice").all()],
    }

def format_date(value):
    if not value:
        return ""

    if isinstance(value, (date, datetime)):
        return value.isoformat()

    return str(value)



@csrf_exempt
@require_http_methods(["GET"])
def masters(request):

    # 1. Payment Against options
    payment_against = [
        {
            "value": value,
            "label": label
        }
        for value, label in Payment.AGAINST_CHOICES
    ]

    # 2. All Party / Ledger (Cr Side)
    party_rows = [
        {
            "id": ledger.id,
            "name": ledger.name,
            "group": ledger.group.name,
            "balance_type": ledger.balance_type,
        }
        for ledger in parties()
    ]

    # 3. Bank / Cash Ledger (Dr Side)
    bank_rows = [
        {
            "id": ledger.pk,
            "name": ledger_name(ledger)
        }
        for ledger in banks()
    ]

    # 4. All Ledgers
    ledger_rows = [
        {
            "id": ledger.pk,
            "name": ledger_name(ledger)
        }
        for ledger in all_ledgers()
    ]

    # 5. Purchase Invoices
    invoices = []

    for inv in valid_purchase_invoices():

        party_id = getattr(inv,"party_ledger_id",getattr(inv, "party_id", None))

        invoices.append({
            "id": inv.pk,
            "invoiceNo": invoice_number(inv),
            "date": (
                invoice_date(inv).isoformat()
                if invoice_date(inv) else ""
            ),
            "partyId": party_id,
            "total": str(purchase_total(inv)),
            "outstanding": str(invoice_outstanding(inv)),
        })

    return JsonResponse({"success": True, "ledgers": party_rows, "bankLedgers": bank_rows, "allLedgers": ledger_rows, "invoices": invoices })

@csrf_exempt
@require_http_methods(["GET", "POST"])
def payment_list(request):
    if request.method == "GET":
        qs = Payment.objects.filter(is_deleted=False).select_related("party", "bank")
        return JsonResponse({"success": True, "payments": [serialize_payment(p) for p in qs]})
    try:
        payment = save_payment(read_json(request))
        return JsonResponse({"success": True, "payment": serialize_payment(payment)}, status=201)
    except (ValidationError, IntegrityError, ValueError, TypeError) as exc:
        return error(getattr(exc, "message", str(exc)))


@csrf_exempt
@require_http_methods(["GET", "PUT", "DELETE"])
def payment_detail(request, pk):
    try:
        payment = Payment.objects.get(pk=pk)
    except Payment.DoesNotExist:
        return error("Payment not found.", 404)
    if request.method == "GET":
        return JsonResponse({"success": True, "payment": serialize_payment(payment)})
    if request.method == "DELETE":
        delete_payment(payment)
        return JsonResponse({"success": True, "message": "Payment deleted."})
    try:
        updated = save_payment(read_json(request), payment)
        return JsonResponse({"success": True, "payment": serialize_payment(updated)})
    except (ValidationError, IntegrityError, ValueError, TypeError) as exc:
        return error(getattr(exc, "message", str(exc)))


@csrf_exempt
@require_http_methods(["POST"])
def payment_restore(request, pk):
    try:
        payment = Payment.objects.get(pk=pk)
        restore_payment(payment)
        return JsonResponse({"success": True, "payment": serialize_payment(payment)})
    except Payment.DoesNotExist:
        return error("Payment not found.", 404)
    except (ValidationError, IntegrityError) as exc:
        return error(getattr(exc, "message", str(exc)))


@csrf_exempt
@require_http_methods(["GET"])
def ledger_statement(request, pk):
    from .models import LedgerEntry
    from ledger.models import Ledger

    try:
        ledger = Ledger.objects.get(
            pk=pk,
            is_deleted=False,
            status__iexact="Active"
        )
    except Ledger.DoesNotExist:
        return error("Ledger not found.", 404)

    entries = LedgerEntry.objects.filter(
        ledger=ledger,
        payment__is_deleted=False
    ).select_related("payment")

    rows = [{
        "id": e.pk,
        "date": e.date.isoformat(),
        "narration": e.narration,
        "debit": str(e.debit),
        "credit": str(e.credit),
        "voucherNo": e.payment.voucher_no,
    } for e in entries]

    debit = sum(
        (Decimal(x["debit"]) for x in rows),
        Decimal("0")
    )

    credit = sum(
        (Decimal(x["credit"]) for x in rows),
        Decimal("0")
    )

    opening = Decimal("0")

    if hasattr(ledger, "opening_balance"):
        opening = Decimal(str(ledger.opening_balance or 0))

        if str(getattr(ledger, "balance_type", "")).lower() == "credit":
            opening = -opening

    return JsonResponse({
        "success": True,
        "ledgerId": ledger.pk,
        "ledgerName": ledger_name(ledger),
        "openingBalance": str(opening),
        "entries": rows,
        "totalDebit": str(debit),
        "totalCredit": str(credit),
        "closingBalance": str(opening + debit - credit),
    })