from django.db import models
from ledger.models import Ledger
from company.scoping import CompanyModel


class Expense(CompanyModel):
    voucher_no = models.CharField(max_length=30, unique=True)
    date = models.DateField()
    paid_to = models.CharField(max_length=200, blank=True)
    vendor = models.ForeignKey(Ledger, null=True, blank=True, on_delete=models.PROTECT,related_name="expense_vendor")
    bill_no = models.CharField(max_length=100, blank=True)
    remark = models.TextField(blank=True)
    total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    total_paid = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    is_deleted = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date", "-id"]


class ExpenseLine(CompanyModel):
    expense = models.ForeignKey(Expense, on_delete=models.CASCADE, related_name="lines")
    ledger = models.ForeignKey(Ledger, on_delete=models.PROTECT, related_name="expense_lines")
    description = models.CharField(max_length=255, blank=True)
    taxable = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    gst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    tax = models.DecimalField(max_digits=14, decimal_places=2, default=0)


class ExpensePayment(CompanyModel):
    expense = models.ForeignKey(Expense, on_delete=models.CASCADE, related_name="payments")
    ledger = models.ForeignKey(Ledger, on_delete=models.PROTECT, related_name="expense_payments")
    mode = models.CharField(max_length=30)
    amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    ref = models.CharField(max_length=100, blank=True)
    date = models.DateField()


class LedgerEntry(CompanyModel):
    ledger = models.ForeignKey(Ledger, on_delete=models.PROTECT, related_name="expense_ledger_entries")
    expense = models.ForeignKey(Expense, on_delete=models.CASCADE, related_name="entries")
    date = models.DateField()
    debit = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    credit = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    narration = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["date", "id"]
