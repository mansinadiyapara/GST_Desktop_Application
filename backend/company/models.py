from django.db import models
from django.conf import settings

class Company(models.Model):

    REGISTRATION_CHOICES = [
        ('Regular', 'Regular'),
        ('Composition', 'Composition'),
        ('Unregistered', 'Unregistered'),
        ('SEZ', 'SEZ'),
    ]
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True,
                                   on_delete=models.PROTECT,
                                   related_name="created_companies")
    company_name = models.CharField(max_length=255)
    address = models.TextField(blank=True)
    pincode = models.CharField(max_length=10, blank=True)
    city = models.CharField(max_length=100, blank=True)
    state = models.CharField(max_length=100, blank=True)

    contact = models.CharField(max_length=15, blank=True)
    email = models.EmailField(blank=True)

    registration_type = models.CharField(
        max_length=30,
        choices=REGISTRATION_CHOICES,
        default='Regular'
    )

    gstin = models.CharField(max_length=15,blank=True,null=True)
    state_code = models.CharField(max_length=50, blank=True)
    pan = models.CharField(max_length=10, blank=True)

    valid_from = models.DateField(null=True, blank=True)
    valid_to = models.DateField(null=True, blank=True)

    logo = models.ImageField(
        upload_to='companies/logos/',
        null=True,
        blank=True
    )

    stamp = models.ImageField(
        upload_to='companies/stamps/',
        null=True,
        blank=True
    )

    signature = models.ImageField(
        upload_to='companies/signatures/',
        null=True,
        blank=True
    )

    status = models.CharField(
        max_length=20,
        default='Active'
    )

    deleted = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.company_name

