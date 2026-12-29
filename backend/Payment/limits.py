"""Debit card (bank balance) and credit card (limit) checks. Save as Payment/limits.py"""
from decimal import Decimal

from django.apps import apps
from django.db.models import QuerySet
from django.http import JsonResponse
from rest_framework.decorators import api_view


def rows(app, model):
    # plain QuerySet, so old rows with an empty company are still counted
    return QuerySet(apps.get_model(app, model))


def total(queryset):
    return sum(queryset.values_list("amount", flat=True), Decimal("0"))


def balance(ledger, exclude_payment=None):
    """Opening balance + receipts - payments - expense payments."""
    opening = ledger.opening_balance or Decimal("0")
    if ledger.balance_type == "Cr":
        opening = -opening

    received = rows("Receipt", "ReceiptMode").filter(
        ledger_id=ledger.pk, receipt__is_deleted=False)
    paid = rows("Payment", "PaymentMode").filter(
        ledger_id=ledger.pk, payment__is_deleted=False)
    if exclude_payment:
        paid = paid.exclude(payment_id=exclude_payment)
    expenses = rows("Expense", "ExpensePayment").filter(
        ledger_id=ledger.pk, expense__is_deleted=False)

    return opening + total(received) - total(paid) - total(expenses)


def is_credit_card(ledger):
    return "credit card" in ledger.group.name.lower()


def available(ledger, exclude_payment=None):
    value = balance(ledger, exclude_payment)
    if is_credit_card(ledger):
        # limit minus what is already spent on the card
        value = ledger.credit_limit - max(-value, Decimal("0"))
    return max(value, Decimal("0"))


def card_limit_error(modes, exclude_payment=None):
    """modes = the list sent by React. Returns an error message, or None."""
    used, card_modes = {}, {}
    for m in modes:
        key = str(m.get("ledgerId") or "")
        used[key] = used.get(key, Decimal("0")) + Decimal(str(m.get("amount") or 0))
        if m.get("mode") in ("Debit Card", "Credit Card"):
            card_modes[key] = m["mode"]

    for key, mode in card_modes.items():
        ledger = rows("ledger", "Ledger").select_related("group").get(pk=key)
        if is_credit_card(ledger) != (mode == "Credit Card"):
            return f"{ledger.name} cannot be used for {mode}."
        limit = available(ledger, exclude_payment)
        if used[key] > limit:
            label = ("Insufficient bank balance" if mode == "Debit Card"
                     else "Credit card limit exceeded")
            return f"{label} in {ledger.name}. Available Rs {limit:.2f}."
    return None


@api_view(["GET"])
def card_limits(request):
    company = request.headers.get("X-Company-ID")
    exclude = request.GET.get("exclude")
    result = {"success": True, "bank": [], "card": []}

    ledgers = rows("ledger", "Ledger").filter(
        company_id=company, is_deleted=False).select_related("group")

    for ledger in ledgers:
        if is_credit_card(ledger):
            kind = "card"
        elif "bank" in ledger.group.name.lower():
            kind = "bank"
        else:
            continue
        result[kind].append({
            "id": str(ledger.pk),
            "name": ledger.name,
            "available": float(available(ledger, exclude)),
        })

    return JsonResponse(result)