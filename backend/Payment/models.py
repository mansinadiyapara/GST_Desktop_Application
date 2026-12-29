
from django.db import models
from ledger.models import Ledger
from purchase.models import Purchase
from sale.models import SalesReturn
from company.scoping import CompanyModel


class Payment(CompanyModel):
    AGAINST_CHOICES = [
        ("Credit Notes", "Credit Notes"),
        ("Purchase Invoices", "Purchase Invoices"),
        ("Advance Payment", "Advance Payment"),
    ]

    voucher_no = models.CharField(max_length=30, unique=True)
    against = models.CharField(max_length=30, choices=AGAINST_CHOICES)

    party = models.ForeignKey(
        Ledger,
        on_delete=models.PROTECT,
        related_name="payments",
    )

    bank = models.ForeignKey(
        Ledger,
        on_delete=models.PROTECT,
        related_name="payment_vouchers",
    )

    date = models.DateField()
    remark = models.TextField(blank=True)

    total_paid = models.DecimalField(max_digits=14, decimal_places=2)
    total_allocated = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )

    is_deleted = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self):
        return self.voucher_no


class PaymentMode(CompanyModel):
    MODE_CHOICES = [
        ("Bank Transfer", "Bank Transfer"),
        ("Cash", "Cash"),
        ("Cheque", "Cheque"),
        ("UPI", "UPI"),
        ("Debit Card", "Debit Card"),
        ("Credit Card", "Credit Card"),
    ]

    payment = models.ForeignKey(
        Payment,
        on_delete=models.CASCADE,
        related_name="modes",
    )

    mode = models.CharField(max_length=30, choices=MODE_CHOICES)

    ledger = models.ForeignKey(
        Ledger,
        on_delete=models.PROTECT,
        related_name="payment_mode_entries",
    )

    amount = models.DecimalField(max_digits=14, decimal_places=2)
    ref = models.CharField(max_length=100, blank=True)
    date = models.DateField(null=True, blank=True)
    bank_name = models.CharField(max_length=100, blank=True)

    def __str__(self):
        return f"{self.mode} - {self.amount}"


class PaymentAllocation(CompanyModel):
    """
    One allocation row can belong to either:
    1. Purchase Invoice
    2. Sales Return / Credit Note

    Exactly one document FK must be selected.
    """

    payment = models.ForeignKey(
        Payment,
        on_delete=models.CASCADE,
        related_name="allocations",
    )

    invoice = models.ForeignKey(
        Purchase,
        on_delete=models.PROTECT,
        related_name="payment_allocations",
        null=True,
        blank=True,
    )

    sales_return = models.ForeignKey(
        SalesReturn,
        on_delete=models.PROTECT,
        related_name="payment_allocations",
        null=True,
        blank=True,
    )

    amount = models.DecimalField(max_digits=14, decimal_places=2)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(invoice__isnull=False, sales_return__isnull=True)
                    | models.Q(invoice__isnull=True, sales_return__isnull=False)
                ),
                name="payment_allocation_exactly_one_document",
            ),
        ]

    def __str__(self):
        document = self.invoice or self.sales_return
        return f"{self.payment.voucher_no} - {document} - {self.amount}"


class LedgerEntry(CompanyModel):
    ledger = models.ForeignKey(
        Ledger,
        on_delete=models.PROTECT,
        related_name="payment_ledger_entries",
    )

    payment = models.ForeignKey(
        Payment,
        on_delete=models.CASCADE,
        related_name="entries",
    )

    date = models.DateField()
    debit = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    credit = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    narration = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["date", "id"]

    def __str__(self):
        return f"{self.ledger} - {self.payment.voucher_no}"
