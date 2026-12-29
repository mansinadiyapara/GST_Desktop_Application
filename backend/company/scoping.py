
from contextvars import ContextVar
from django.db import models
from .models import Company
from bson import ObjectId


# Stores the currently opened company for the current request.
current_company = ContextVar("current_company", default=None)


class CompanyManager(models.Manager):
    def get_queryset(self):
        queryset = super().get_queryset()

        company_id = current_company.get()

        # Never show company records if no company is selected.
        if company_id is None:
            return queryset.none()

        # MongoDB-compatible company filtering.
        return queryset.filter(company_id=company_id)


class CompanyModel(models.Model):
    company = models.ForeignKey(
        Company,
        on_delete=models.PROTECT,
        null=True,
        editable=False,
        related_name="%(app_label)s_%(class)s_rows",
    )

    objects = CompanyManager()
    all_objects = models.Manager()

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
        value = request.headers.get("X-Company-ID")

        company_id = None

        if value:
            try:
                company_id = ObjectId(value.strip())
            except (ValueError, TypeError):
                company_id = None

        token = current_company.set(company_id)

        try:
            return self.get_response(request)
        finally:
            current_company.reset(token)
