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

    def __str__(self):
        return self.name