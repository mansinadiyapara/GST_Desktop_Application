from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=20, blank=True)

    # tree: main admin has parent=None, sub admins point to who created them
    parent = models.ForeignKey("self", null=True, blank=True,
                               on_delete=models.CASCADE, related_name="children")

    # {"company": ["view","add"], "item": ["view"], ...}
    module_permissions = models.JSONField(default=dict, blank=True)

    # {"item": ["short_name", "sku", ...], ...}
    # a module missing from this dict means "all fields visible"
    field_permissions = models.JSONField(default=dict, blank=True)

    # companies this sub admin may open (besides the ones they created)
    companies = models.ManyToManyField("company.Company", blank=True,
                                       related_name="assigned_users")

    @property
    def is_main_admin(self):
        return self.parent_id is None