from django.db import models
from company.scoping import CompanyModel


# =====================================================
#  SALES (invoices)
# =====================================================

class Sale(CompanyModel):
    invoice_ref = models.CharField(max_length=50)      # e.g. S-1001
    invoice_no = models.CharField(max_length=50)       # e.g. SAL-10001
    invoice_date = models.DateField()

    customer_name = models.CharField(max_length=200)
    cash_invoice = models.BooleanField(default=False)
    sales_ledger = models.CharField(max_length=100, blank=True, default="Local Sales")
    place_of_supply = models.CharField(max_length=100, blank=True, default="")
    address = models.TextField(blank=True, default="")
    customer_ref = models.CharField(max_length=100, blank=True, default="")
    remark = models.TextField(blank=True, default="")

    auto_round_off = models.BooleanField(default=True)
    round_off = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    taxable_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    tax_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)

    status = models.CharField(max_length=20, default="Saved")

    # soft delete
    deleted = models.BooleanField(default=False)
    deleted_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-invoice_date", "-id"]
        constraints = [
            models.UniqueConstraint(fields=["company", "invoice_ref"],
                                    name="uniq_company_sale_invoice_ref"),
            models.UniqueConstraint(fields=["company", "invoice_no"],
                                    name="uniq_company_sale_invoice_no"),
        ]

    def __str__(self):
        return self.invoice_no


class SaleItem(models.Model):
    sale = models.ForeignKey(Sale, related_name="items", on_delete=models.CASCADE)
    item_name = models.CharField(max_length=200)
    qty = models.DecimalField(max_digits=12, decimal_places=3, default=1)
    unit = models.CharField(max_length=20, blank=True, default="NOS")
    price = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    hsn_code = models.CharField(max_length=20, blank=True, default="")

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.sale.invoice_no} - {self.item_name}"


# =====================================================
#  SALES RETURNS (credit notes)
# =====================================================

class SalesReturn(CompanyModel):
    credit_note_no = models.CharField(max_length=50)
    return_date = models.DateField()

    # the sale this return is against (text, so manual returns also work)
    original_invoice_no = models.CharField(max_length=50, blank=True, default="")
    sale_invoice_no = models.CharField(max_length=50, blank=True, default="")

    customer_name = models.CharField(max_length=200)
    cash_invoice = models.BooleanField(default=False)
    sales_ledger = models.CharField(max_length=100, blank=True, default="Local Sales")
    place_of_supply = models.CharField(max_length=100, blank=True, default="")
    address = models.TextField(blank=True, default="")
    customer_ref = models.CharField(max_length=100, blank=True, default="")
    remark = models.TextField(blank=True, default="")

    auto_round_off = models.BooleanField(default=True)
    round_off = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    taxable_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    tax_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    return_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)

    status = models.CharField(max_length=20, default="Saved")

    deleted = models.BooleanField(default=False)
    deleted_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-return_date", "-id"]
        constraints = [
            models.UniqueConstraint(fields=["company", "credit_note_no"],
                                    name="uniq_company_salesreturn_credit_note_no"),
        ]

    def __str__(self):
        return self.credit_note_no


class SalesReturnItem(models.Model):
    sales_return = models.ForeignKey(
        SalesReturn, related_name="items", on_delete=models.CASCADE
    )
    item_name = models.CharField(max_length=200)
    sku = models.CharField(max_length=100, blank=True, default="")
    batch = models.CharField(max_length=100, blank=True, default="")
    expiry = models.DateField(null=True, blank=True)
    item_remark = models.CharField(max_length=255, blank=True, default="")
    qty = models.DecimalField(max_digits=12, decimal_places=3, default=1)
    unit = models.CharField(max_length=20, blank=True, default="NOS")
    price = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    hsn_code = models.CharField(max_length=20, blank=True, default="")
    return_reason = models.CharField(max_length=255, blank=True, default="")

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.sales_return.credit_note_no} - {self.item_name}"