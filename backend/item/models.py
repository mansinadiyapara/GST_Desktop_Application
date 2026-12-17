from django.db import models
from company.scoping import CompanyModel


class ItemGroup(CompanyModel):
    group_name = models.CharField(max_length=100)
    parent = models.ForeignKey("self", null=True, blank=True,
                               on_delete=models.SET_NULL, related_name="children")
    hsn = models.CharField(max_length=8, blank=True)
    gst = models.CharField(max_length=5)
    status = models.CharField(max_length=10, default="Active")
    is_deleted = models.BooleanField(default=False)


class Item(CompanyModel):
    name = models.CharField(max_length=200)
    short_name = models.CharField(max_length=100, blank=True)
    sku = models.CharField(max_length=100, blank=True)
    group = models.ForeignKey(ItemGroup, on_delete=models.PROTECT, related_name="items")
    uom = models.CharField(max_length=20)
    hsn = models.CharField(max_length=8)
    gst_rate = models.CharField(max_length=5, default="18")   # "18", "0.25" ...
    sales_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    purchase_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    sales_tax_inclusive = models.BooleanField(default=False)
    purchase_tax_inclusive = models.BooleanField(default=False)
    opening_qty = models.DecimalField(max_digits=12, decimal_places=3, default=0)
    valuation_rate = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    reorder_level = models.DecimalField(max_digits=12, decimal_places=3, default=0)
    maintain_batch = models.BooleanField(default=False)
    maintain_expiry = models.BooleanField(default=False)
    status = models.CharField(max_length=10, default="Active")
    is_deleted = models.BooleanField(default=False)

    def __str__(self):
        return self.name