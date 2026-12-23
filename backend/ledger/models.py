from django.db import models
from company.scoping import CompanyModel


class LedgerGroup(CompanyModel):
    name = models.CharField(max_length=100)
    parent = models.ForeignKey("self", null=True, blank=True,
                               on_delete=models.PROTECT, related_name="children")
    status = models.CharField(max_length=10, default="Active")
    is_deleted = models.BooleanField(default=False)

    def __str__(self):
        return self.name


class Ledger(CompanyModel):
    group = models.ForeignKey(LedgerGroup, on_delete=models.PROTECT, related_name="ledgers")
    short_code = models.CharField(max_length=50, blank=True)
    name = models.CharField(max_length=200)
    opening_balance = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    balance_type = models.CharField(max_length=2, default="Dr")   # Dr / Cr
    status = models.CharField(max_length=10, default="Active")
    is_deleted = models.BooleanField(default=False)

    # bank fields
    account_no = models.CharField(max_length=30, blank=True, default="")
    ifsc_code = models.CharField(max_length=11, blank=True, default="")
    upi_id = models.CharField(max_length=100, blank=True, default="")
    branch_address = models.TextField(blank=True, default="")
    bank_contact_person = models.CharField(max_length=100, blank=True, default="")
    bank_mobile = models.CharField(max_length=10, blank=True, default="")

    # tax / msme / party fields
    reg_type = models.CharField(max_length=20, blank=True, default="")
    gstin = models.CharField(max_length=15, blank=True, default="")
    pan_no = models.CharField(max_length=10, blank=True, default="")
    enterprise_type = models.CharField(max_length=10, blank=True, default="")
    udyam_reg_no = models.CharField(max_length=19, blank=True, default="")
    major_activity = models.CharField(max_length=100, blank=True, default="")
    address = models.TextField(blank=True, default="")
    city = models.CharField(max_length=100, blank=True, default="")
    state = models.CharField(max_length=100, blank=True, default="")
    party_mobile = models.CharField(max_length=10, blank=True, default="")
    party_contact_person = models.CharField(max_length=100, blank=True, default="")
    email = models.EmailField(blank=True, default="")

    # financials
    credit_limit = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    credit_days = models.PositiveIntegerField(default=0)

    def __str__(self):
        return self.name