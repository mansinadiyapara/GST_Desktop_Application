
from django.db import models


class Purchase(models.Model):

    # Invoice details
    inward_no = models.CharField(max_length=50, unique=True)
    invoice_no = models.CharField(max_length=100)
    date = models.DateField()

    # Supplier details
    cash = models.BooleanField(default=False)
    party_ledger_id = models.PositiveIntegerField(
        null=True,
        blank=True
    )
    party_name = models.CharField(max_length=200)
    address = models.TextField(blank=True)

    # GST details
    state_of_supply = models.CharField(max_length=100)
    purchase_ledger = models.CharField(max_length=100)
    hsn = models.CharField(max_length=8, blank=True)

    # Payment details
    credit_days = models.PositiveIntegerField(default=0)
    due_date = models.DateField(null=True, blank=True)

    # Other details
    remark = models.TextField(blank=True)
    physical_total = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        null=True,
        blank=True
    )
    auto_round = models.BooleanField(default=True)

    # Store calculated totals
    totals = models.JSONField(default=dict, blank=True)

    # Record status
    status = models.CharField(
        max_length=20,
        default="POSTED"
    )
    deleted = models.BooleanField(default=False)
    deleted_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self):
        return f"{self.inward_no} - {self.party_name}"


class PurchaseItem(models.Model):

    purchase = models.ForeignKey(
        Purchase,
        on_delete=models.CASCADE,
        related_name="items"
    )

    # Item master reference
    item_master_id = models.PositiveIntegerField(
        null=True,
        blank=True
    )

    # Save item details as they were at purchase time
    name = models.CharField(max_length=200)
    qty = models.DecimalField(
        max_digits=15,
        decimal_places=3,
        default=1
    )
    unit = models.CharField(max_length=30, default="NOS")

    price = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=0
    )
    tax = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=0
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name
<<<<<<< HEAD
=======


# =====================================================
#  ADD THIS TO THE BOTTOM OF  purchase/models.py
#  (keep your existing Purchase / PurchaseItem models above it)
# =====================================================

from django.db import models


class PurchaseReturn(models.Model):
    debit_note_no = models.CharField(max_length=50, unique=True)
    return_date = models.DateField()

    # the purchase this return is against (text, so it also works for manual returns)
    original_invoice_no = models.CharField(max_length=50, blank=True, default="")
    supplier_invoice_no = models.CharField(max_length=100, blank=True, default="")

    party_name = models.CharField(max_length=200)
    cash = models.BooleanField(default=False)
    purchase_ledger = models.CharField(max_length=100, blank=True, default="Local Purchase")
    hsn_code = models.CharField(max_length=20, blank=True, default="")
    address = models.TextField(blank=True, default="")
    state_of_supply = models.CharField(max_length=100, blank=True, default="")
    remark = models.TextField(blank=True, default="")

    auto_round_off = models.BooleanField(default=True)
    round_off = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    taxable_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    tax_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    return_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)

    status = models.CharField(max_length=20, default="Saved")

    # soft delete
    deleted = models.BooleanField(default=False)
    deleted_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-return_date", "-id"]

    def __str__(self):
        return self.debit_note_no


class PurchaseReturnItem(models.Model):
    purchase_return = models.ForeignKey(
        PurchaseReturn, related_name="items", on_delete=models.CASCADE
    )
    item_name = models.CharField(max_length=200)
    sku = models.CharField(max_length=100, blank=True, default="")
    batch = models.CharField(max_length=100, blank=True, default="")
    expiry = models.DateField(null=True, blank=True)
    item_remark = models.CharField(max_length=255, blank=True, default="")
    qty = models.DecimalField(max_digits=12, decimal_places=3, default=1)
    unit = models.CharField(max_length=20, blank=True, default="PCS")
    price = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    hsn_code = models.CharField(max_length=20, blank=True, default="")
    return_reason = models.CharField(max_length=255, blank=True, default="")

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.purchase_return.debit_note_no} - {self.item_name}"
>>>>>>> origin/feature-branch
