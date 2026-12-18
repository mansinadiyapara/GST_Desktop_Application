from contextvars import ContextVar

from django.db import models
from django.db.models import Expression

from .models import Company

current_company = ContextVar("current_company", default=None)


class CurrentCompany(Expression):
    """Reads the company ID when the query actually runs."""
    output_field = models.BigIntegerField()

    def as_sql(self, compiler, connection):
        return "%s", [current_company.get()]


class CompanyManager(models.Manager):
    def get_queryset(self):
        return super().get_queryset().filter(company_id=CurrentCompany())


class CompanyModel(models.Model):
    company = models.ForeignKey(
        Company, on_delete=models.PROTECT, null=True, editable=False,
        related_name="%(app_label)s_%(class)s_rows",
    )

    objects = CompanyManager()       # opened company only
    all_objects = models.Manager()   # everything

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        if self.company_id is None:
            company_id = current_company.get()
            if company_id is None:
                raise ValueError("Open a company first")
            self.company_id = company_id
        super().save(*args, **kwargs)


class CompanyMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        value = request.headers.get("X-Company-ID", "1")
        token = current_company.set(int(value) if value.isdigit() else None)
        try:
            return self.get_response(request)
        finally:
            current_company.reset(token)