
from django.db.models import Q
from ledger.models import Ledger


def ledger_model():
    return Ledger


def ledger_name(ledger):
    return ledger.name if ledger else ""


def active_ledgers():
    return (
        Ledger.objects
        .filter(
            is_deleted=False,
            status__iexact="Active"
        )
        .select_related("group")
        .order_by("name")
    )

def parties():
    return Ledger.objects.filter(
        balance_type="Cr",
        status="Active",
        is_deleted=False,
        group__status="Active",
        group__is_deleted=False
    ).select_related("group").order_by("name")

def banks():
    return (
        active_ledgers()
        .filter(
            Q(group__name__icontains="Bank") |
            Q(group__name__icontains="Cash")
        )
        .distinct()
    )


def all_ledgers():
    return Ledger.objects.filter(
        status="Active",
        is_deleted=False
    ).select_related("group").order_by("name")
