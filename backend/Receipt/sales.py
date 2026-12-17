from decimal import Decimal
from .models import Sale, ReceiptAllocation


def _first(invoice, names, default=None):
    for name in names:
        value = getattr(invoice, name, None)
        if value not in (None, ""):
            return value
    return default


def valid_sales_invoices():
    fields = {f.name for f in Sale._meta.get_fields()}
    qs = Sale.objects.all()
    for flag in ("deleted", "is_deleted"):
        if flag in fields:
            qs = qs.filter(**{flag: False})
    if "status" in fields:
        qs = qs.exclude(status__iexact="Draft")
    return qs


def sale_total(invoice):
    totals = getattr(invoice, "totals", None)
    if isinstance(totals, dict):
        for key in ("net", "grand_total", "grandTotal", "net_total", "total"):
            if totals.get(key) is not None:
                return Decimal(str(totals[key] or 0))
    return Decimal(str(_first(invoice, (
        "grand_total", "total_amount", "net_amount", "invoice_total", "physical_total"), 0)))


def invoice_number(invoice):
    return str(_first(invoice, ("invoice_no", "voucher_no", "bill_no", "sales_no"), invoice.pk))


def invoice_date(invoice):
    return _first(invoice, ("date", "invoice_date", "sale_date", "voucher_date"))


def party_name_of(invoice):
    return str(_first(invoice, ("party_name", "customer_name"), "")).strip()


def invoice_party_id(invoice, ledgers):
    value = _first(invoice, ("party_ledger_id", "customer_ledger_id", "party_id", "customer_id", "ledger_id"))
    if value is not None:
        return value
    name = party_name_of(invoice).lower()
    return next((l.pk for l in ledgers if l.name.strip().lower() == name), None)


def invoice_outstanding(invoice, exclude_receipt_id=None):
    rows = ReceiptAllocation.objects.filter(invoice=invoice, receipt__is_deleted=False)
    if exclude_receipt_id:
        rows = rows.exclude(receipt_id=exclude_receipt_id)
    received = sum((r.amount for r in rows), Decimal("0"))
    return max(sale_total(invoice) - received, Decimal("0"))
