
from django.db.models import Q
from ledger.models import Ledger


def ledger_model():
    return Ledger


def ledger_name(obj):
    return obj.name


def active_ledgers():
    return Ledger.objects.filter(
        is_deleted=False,
        status__iexact="Active"
    ).select_related("group").order_by("name")


def parties():
    return active_ledgers().filter(
        Q(group__name__icontains="Sundry Creditor") |
        Q(group__name__icontains="Creditor") |
        Q(group__name__icontains="Supplier") |
        Q(group__name__icontains="Party")
    ).distinct()


def banks():
    return active_ledgers().filter(
        Q(group__name__icontains="Bank") |
        Q(group__name__icontains="Cash")
    ).distinct()


def all_ledgers():
    return active_ledgers()
