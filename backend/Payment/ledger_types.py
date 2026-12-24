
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
            status__iexact="Active",
            group__is_deleted=False,
            group__status__iexact="Active"
        )
        .select_related("group")
        .order_by("name")
    )


# Credit nature ledgers: Party / Supplier
def parties():
    return (
        active_ledgers()
        .filter(balance_type__iexact="Cr")
        .order_by("name")
    )


# Debit nature Bank / Cash ledgers
def banks():
    return (
        active_ledgers()
        .filter(
            balance_type__iexact="Dr"
        )
        .filter(
            Q(group__name__icontains="Bank") |
            Q(group__name__icontains="Cash")
        )
        .distinct()
    )

# All active ledgers with their Dr/Cr nature
def all_ledgers():
    return active_ledgers()
