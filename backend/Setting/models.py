from django.db import models
from company.scoping import CompanyModel


class PurchaseEntrySettings(CompanyModel):
    show_sku = models.BooleanField(default=False)
    show_batch = models.BooleanField(default=False)
    show_expiry = models.BooleanField(default=False)
    show_remark = models.BooleanField(default=False)
    merge_similar = models.BooleanField(default=False)
    allow_same_invoice = models.BooleanField(default=False)
    inward_prefix = models.CharField(max_length=20, default="P-")
    inward_start_sequence = models.PositiveIntegerField(default=1001)
    number_series = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return "Purchase Entry Settings"


class PurchaseReturnSettings(CompanyModel):
    show_sku = models.BooleanField(default=False)
    show_batch = models.BooleanField(default=False)
    show_expiry = models.BooleanField(default=False)
    show_remark = models.BooleanField(default=False)
    debit_note_prefix = models.CharField(max_length=20, default="DN-")
    number_series = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return "Purchase Return Settings"


class SalesEntrySettings(CompanyModel):

    # Item Grid Settings
    show_sku = models.BooleanField(default=False)
    show_batch = models.BooleanField(default=False)
    show_expiry = models.BooleanField(default=False)
    show_remark = models.BooleanField(default=False)

    # Duplicate Item Settings
    merge_similar = models.BooleanField(default=False)

    # Invoice Number Settings
    invoice_prefix = models.CharField(max_length=20, default="SAL-")
    invoice_start_sequence = models.PositiveIntegerField(default=10001)
    number_series = models.JSONField(default=list, blank=True)

    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return "Sales Entry Settings"


class SalesReturnSettings(CompanyModel):
    show_sku = models.BooleanField(default=False)
    show_batch = models.BooleanField(default=False)
    show_expiry = models.BooleanField(default=False)
    show_remark = models.BooleanField(default=False)

    credit_note_prefix = models.CharField(max_length=20, default="CN-")
    credit_note_start_sequence = models.PositiveIntegerField(default=1001)
    number_series = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return "Sales Return Settings"


class ReceiptVoucherSettings(CompanyModel):
    receipt_prefix = models.CharField(max_length=20, default="RCT-")
    receipt_start_sequence = models.PositiveIntegerField(default=26001)
    number_series = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return "Receipt Voucher Settings"


class PaymentVoucherSettings(CompanyModel):
    payment_prefix = models.CharField(max_length=20, default="PMT-")
    payment_start_sequence = models.PositiveIntegerField(default=27001)
    number_series = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return "Payment Voucher Settings"


class KeyboardShortcut(models.Model):
    code = models.CharField(max_length=30)
    shift = models.BooleanField(default=False)
    ctrl = models.BooleanField(default=False)
    alt = models.BooleanField(default=True)
    label = models.CharField(max_length=60)
    page = models.CharField(max_length=60, blank=True, default="")
    action = models.CharField(max_length=20, blank=True, default="")

    class Meta:
        ordering = ["id"]
        unique_together = ("code", "shift", "ctrl", "alt")