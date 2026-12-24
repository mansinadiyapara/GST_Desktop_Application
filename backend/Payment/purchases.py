
from decimal import Decimal
from django.core.exceptions import FieldDoesNotExist
from purchase.models import Purchase
from .models import PaymentAllocation


def purchase_model():
    return Purchase


def _first(invoice, names, default=None):
    for name in names:
        try:
            value = getattr(invoice, name, None)
            if value is not None:
                return value
        except Exception:
            continue
    return default



def purchase_total(invoice):
    # First priority: totals JSON field
    totals = getattr(invoice, "totals", None)

    if isinstance(totals, dict):
        for key in ("net", "grand_total", "grandTotal", "net_total", "total"):
            if totals.get(key) is not None:
                return Decimal(str(totals[key] or 0))

    # Check direct model fields
    direct = _first(
        invoice,
        (
            "grand_total",
            "total_amount",
            "net_amount",
            "invoice_total",
            "physical_total",
        )
    )

    if direct is not None:
        return Decimal(str(direct or 0))

    return Decimal("0")


def purchase_invoice_id(invoice):
    return invoice.pk


def invoice_number(invoice):
    return str(_first(
        invoice,
        ("invoice_no", "inward_no", "voucher_no", "bill_no"),
        invoice.pk
    ))


def invoice_date(invoice):
    return _first(
        invoice,
        ("date", "purchase_date", "invoice_date")
    )


def invoice_party_id(invoice):
    for name in ("party_ledger_id", "party_id", "ledger_id"):
        value = getattr(invoice, name, None)
        if value is not None:
            return value

    party = getattr(invoice, "party", None)
    return getattr(party, "pk", None)



def valid_purchase_invoices(party_id=None):
    qs = Purchase.objects.filter(deleted=False)

    qs = qs.exclude(status__iexact="Draft")

    if party_id is not None:
        qs = qs.filter(party_ledger_id=party_id)

    return qs


def invoice_outstanding(invoice, exclude_payment_id=None):
    allocated = PaymentAllocation.objects.filter(
        invoice=invoice,
        payment__is_deleted=False,
    )

    if exclude_payment_id:
        allocated = allocated.exclude(
            payment_id=exclude_payment_id
        )

    paid = sum(
        (row.amount for row in allocated),
        Decimal("0.00"),
    )

    outstanding = purchase_total(invoice) - paid

    return max(
        outstanding,
        Decimal("0.00"),
    ).quantize(Decimal("0.01"))


