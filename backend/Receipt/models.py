
from django.db import models

from ledger.models import Ledger
from sale.models import Sale
from purchase.models import PurchaseReturn
from company.scoping import CompanyModel


class Receipt(CompanyModel):

    AGAINST_CHOICES = [
        ("Sales Invoices", "Sales Invoices"),
        ("Advance Receipt", "Advance Receipt"),
        ("Debit Notes", "Debit Notes"),
    ]

    voucher_no = models.CharField(
        max_length=30,
        unique=True
    )

    against = models.CharField(
        max_length=30,
        choices=AGAINST_CHOICES
    )

    party = models.ForeignKey(
        Ledger,
        on_delete=models.PROTECT,
        related_name="receipts"
    )

    bank = models.ForeignKey(
        Ledger,
        on_delete=models.PROTECT,
        related_name="receipt_vouchers"
    )

    date = models.DateField()

    remark = models.TextField(blank=True)

    total_received = models.DecimalField(
        max_digits=14,
        decimal_places=2
    )

    total_allocated = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0
    )

    is_deleted = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self):
        return self.voucher_no


class ReceiptMode(CompanyModel):

    receipt = models.ForeignKey(
        Receipt,
        on_delete=models.CASCADE,
        related_name="modes"
    )

    mode = models.CharField(max_length=30)

    ledger = models.ForeignKey(
        Ledger,
        on_delete=models.PROTECT,
        related_name="receipt_mode_entries"
    )

    amount = models.DecimalField(
        max_digits=14,
        decimal_places=2
    )

    ref = models.CharField(
        max_length=100,
        blank=True
    )

    date = models.DateField(
        null=True,
        blank=True
    )

    bank_name = models.CharField(
        max_length=100,
        blank=True
    )


class ReceiptAllocation(CompanyModel):

    DOCUMENT_CHOICES = [
        ("Sales Invoices", "Sales Invoices"),
        ("Debit Notes", "Debit Notes"),
    ]

    receipt = models.ForeignKey(
        Receipt,
        on_delete=models.CASCADE,
        related_name="allocations"
    )

    document_type = models.CharField(
        max_length=30,
        choices=DOCUMENT_CHOICES,
        default="Sales Invoices"
    )

    invoice = models.ForeignKey(
        Sale,
        on_delete=models.PROTECT,
        related_name="receipt_allocations",
        null=True,
        blank=True
    )

    purchase_return = models.ForeignKey(
        PurchaseReturn,
        on_delete=models.PROTECT,
        related_name="receipt_allocations",
        null=True,
        blank=True
    )

    amount = models.DecimalField(
        max_digits=14,
        decimal_places=2
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(
                        document_type="Sales Invoices",
                        invoice__isnull=False,
                        purchase_return__isnull=True
                    )
                    |
                    models.Q(
                        document_type="Debit Notes",
                        invoice__isnull=True,
                        purchase_return__isnull=False
                    )
                ),
                name="receipt_allocation_document_valid"
            )
        ]

    def __str__(self):
        return f"{self.document_type} - {self.amount}"


class LedgerEntry(CompanyModel):

    ledger = models.ForeignKey(
        Ledger,
        on_delete=models.PROTECT,
        related_name="receipt_ledger_entries"
    )

    receipt = models.ForeignKey(
        Receipt,
        on_delete=models.CASCADE,
        related_name="entries"
    )

    date = models.DateField()

    debit = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0
    )

    credit = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0
    )

    narration = models.CharField(
        max_length=255,
        blank=True
    )

    class Meta:
        ordering = ["date", "id"]

    def __str__(self):
        return self.narration
