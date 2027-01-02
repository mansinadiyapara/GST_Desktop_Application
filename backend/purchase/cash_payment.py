"""
Cash purchase -> Payment voucher, shown in the Cash ledger.

No Local / Interstate Purchase ledger is created or posted.
"""
from decimal import Decimal

from ledger.models import Ledger, LedgerGroup
from Payment.models import LedgerEntry, Payment, PaymentAllocation, PaymentMode

# names that already count as the cash ledger
CASH_NAMES = ["Cash", "Cash A/c", "Cash-in-Hand", "Cash in Hand"]


def _voucher_no(purchase):
    # one fixed voucher per purchase, so an edit updates the same payment
    return f"CASHPUR-{purchase.pk}"


def _cash_ledger(purchase):
    """Use the existing Cash ledger, or create it the first time."""
    ledgers = Ledger.objects.filter(company=purchase.company, is_deleted=False)

    for name in CASH_NAMES:
        ledger = ledgers.filter(name__iexact=name).first()
        if ledger:
            return ledger

    group = LedgerGroup.objects.filter(
        company=purchase.company,
        name__iexact="Cash-in-Hand",
        is_deleted=False,
    ).first() or LedgerGroup.objects.create(
        company=purchase.company, name="Cash-in-Hand"
    )

    return Ledger.objects.create(
        company=purchase.company,
        group=group,
        name="Cash",
        balance_type="Dr",
    )


def _clear_lines(payment):
    payment.entries.all().delete()
    payment.modes.all().delete()
    payment.allocations.all().delete()


def remove_cash_payment(purchase):
    """Purchase deleted, or changed from cash to credit."""
    payment = Payment.objects.filter(voucher_no=_voucher_no(purchase)).first()

    if payment:
        _clear_lines(payment)
        payment.is_deleted = True
        payment.save()


def delete_cash_payment(purchase):
    """Purchase permanently deleted."""
    payment = Payment.objects.filter(voucher_no=_voucher_no(purchase)).first()

    if payment:
        payment.delete()


def sync_cash_payment(purchase):
    """Create or update the payment for a saved purchase."""
    amount = Decimal(str((purchase.totals or {}).get("net") or 0)).quantize(
        Decimal("0.01")
    )

    if not purchase.cash or purchase.deleted or amount <= 0:
        remove_cash_payment(purchase)
        return

    cash = _cash_ledger(purchase)
    company = purchase.company
    narration = f"Cash purchase - Invoice {purchase.invoice_no}"[:255]

    # Payment needs a party ledger, so Cash is used for both party and bank
    payment, _ = Payment.objects.update_or_create(
        voucher_no=_voucher_no(purchase),
        defaults={
            "company": company,
            "against": "Purchase Invoices",
            "party": cash,
            "bank": cash,
            "date": purchase.date,
            "remark": narration,
            "total_paid": amount,
            "total_allocated": amount,
            "is_deleted": False,
        },
    )

    # rebuild the lines, so edits never create duplicates
    _clear_lines(payment)

    PaymentMode.objects.create(
        company=company, payment=payment, mode="Cash",
        ledger=cash, amount=amount, date=purchase.date,
    )
    PaymentAllocation.objects.create(
        company=company, payment=payment, invoice=purchase, amount=amount,
    )
    LedgerEntry.objects.create(
        company=company, payment=payment, ledger=cash,
        date=purchase.date, credit=amount, narration=narration,
    )