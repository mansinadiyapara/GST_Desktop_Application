"""Automatically adjust advance payments against later invoices.
Save as Payment/advances.py"""
from decimal import Decimal

from django.db.models import QuerySet
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from django_mongodb_backend import transaction

from .models import Payment, PaymentAllocation
from .purchases import invoice_outstanding, valid_purchase_invoices

ZERO = Decimal("0.00")


def same_name(a, b):
    return str(a or "").strip().lower() == str(b or "").strip().lower()


@transaction.atomic
def adjust_advances():
    # oldest advance first
    vouchers = sorted(
        Payment.objects.filter(against="Advance Payment").select_related("party"),
        key=lambda v: (v.date, str(v.pk)),
    )
    # oldest invoice first; cash invoices are already paid
    invoices = sorted(
        (i for i in valid_purchase_invoices() if not i.cash),
        key=lambda i: (i.date, str(i.pk)),
    )
    changed = 0

    for voucher in vouchers:
        # plain QuerySet: also sees rows with an empty company
        rows = QuerySet(PaymentAllocation).filter(payment_id=voucher.pk)

        # free the money if the voucher or the invoice was deleted
        for row in list(rows.select_related("invoice")):
            if voucher.is_deleted or (row.invoice and row.invoice.deleted):
                rows.filter(pk=row.pk).delete()

        used = sum((row.amount for row in rows.all()), ZERO)
        left = ZERO if voucher.is_deleted else voucher.total_paid - used

        for invoice in invoices:
            if left <= ZERO:
                break

            if invoice.company_id != voucher.company_id:
                continue

            if not same_name(invoice.party_name, voucher.party.name):
                continue

            pending = Decimal(str(invoice_outstanding(invoice, None)))
            amount = min(left, pending)

            if amount <= ZERO:
                continue

            old = rows.filter(invoice_id=invoice.pk).first()

            if old:
                rows.filter(pk=old.pk).update(amount=old.amount + amount)
            else:
                PaymentAllocation.objects.create(
                    payment=voucher,
                    company_id=voucher.company_id,
                    invoice=invoice,
                    amount=amount,
                )

            left -= amount
            used += amount
            changed += 1

        total = ZERO if voucher.is_deleted else used

        if voucher.total_allocated != total:
            QuerySet(Payment).filter(pk=voucher.pk).update(total_allocated=total)

    return changed


@csrf_exempt
@require_POST
def apply_advances(request):
    return JsonResponse({"success": True, "adjusted": adjust_advances()})