from django.db.models import Q

from ledger.models import Ledger

from .sales import invoice_party_id, valid_sales_invoices


def active_ledgers():
    return Ledger.objects.filter(
        is_deleted=False, status__iexact="Active").select_related("group").order_by("name")


def customers():
    """Debtor/Customer group + je ledger par sales bill hoy."""
    ledgers = list(active_ledgers())
    used = {str(invoice_party_id(s, ledgers)) for s in valid_sales_invoices()}
    ids = set(active_ledgers().filter(
        Q(group__name__icontains="Debtor") | Q(group__name__icontains="Customer")
    ).values_list("pk", flat=True))
    return [l for l in ledgers if l.pk in ids or str(l.pk) in used]


def banks():
    return active_ledgers().filter(
        Q(group__name__icontains="Bank") | Q(group__name__icontains="Cash"))
