import re
from bson import ObjectId
from django.apps import apps
from rest_framework.permissions import BasePermission
from django.db.models import Q
from company.models import Company

# first part of the URL after /api/  ->  permission name
# Check these against your urls.py. Unknown URLs are blocked for sub admins.
MODULES = {
    "companies": "company",
    "items": "item",
    "groups": "item_group",
    "ledgers": "ledger",
    "ledger-groups": "ledger_group",
    "purchases": "purchase",
    "purchase-returns": "purchase_return",
    "sales": "sales",
    "sale-lookups": "sales",
    "sales-returns": "sales_return",
    "settings": "settings",
    "users": "users",
    "payment": "payment",
    "receipt": "receipt",
    "expense": "expense",
    "units": "unit",
}

ACTIONS = {"GET": "view", "HEAD": "view", "OPTIONS": "view", "POST": "add",
           "PUT": "edit", "PATCH": "edit", "DELETE": "delete"}


def chain(user):
    """The user, then their parent, up to the main admin."""
    while user:
        yield user
        user = user.parent


def can(user, module, action):
    if not module:                       # unknown URL
        return user.parent_id is None
    return all(u.parent_id is None or action in u.module_permissions.get(module, [])
               for u in chain(user))


def allowed_companies(user):
    """Companies this user created + companies assigned to them."""
    return Company.objects.filter(deleted=False).filter(
        Q(created_by=user) | Q(pk__in=user.companies.values("pk"))
    ).distinct()


def check_access(user, path, method, company_id):
    parts = path.strip("/").split("/")
    name = next((p for p in parts if p in MODULES), "")
    module = MODULES.get(name)

    # Business data needs a valid company ID.
    if name not in ("companies", "users"):
        company_id = str(company_id or "").strip()

        if not company_id:
            return False

        # MongoDB ObjectId validation
        try:
            company_id = ObjectId(company_id)
        except (ValueError, TypeError):
            return False

        if not allowed_companies(user).filter(pk=company_id).exists():
            return False

    action = "delete" if "restore" in parts else ACTIONS.get(method)

    # Everyone may list their companies and read settings
    if action == "view" and name in ("companies", "settings"):
        return True

    return can(user, module, action)




class CompanyAccess(BasePermission):
    message = "You do not have permission for this."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        return check_access(user, request.path, request.method,
                            request.headers.get("X-Company-ID", ""))


# ---------- FIELD PERMISSIONS ----------
FIELD_REGISTRY = {}
NEVER_LISTED = {"id", "company", "deleted", "is_deleted",
                "created_at", "updated_at", "created_by", "created_by_name"}


def _label(name):
    return re.sub(r"(?<!^)(?=[A-Z])", " ", name.replace("_", " ")).title()


# modules whose views have no serializer: module name -> model class name
MODEL_NAMES = {"item": "Item"}

# extra keys that belong to one field in the JSON (e.g. the group's name)
EXTRA_KEYS = {("item", "group"): ["group_name"]}


def _model(module):
    name = MODEL_NAMES.get(module)
    if not name:
        return None
    for m in apps.get_models():
        if m.__name__ == name:
            return m
    return None


def field_options(module):
    """Every field of a module, for the permissions screen."""
    cls = FIELD_REGISTRY.get(module)
    if cls:
        try:
            fields = cls().fields
        except Exception:
            return []
        return [
            {"key": name,
             "label": str(f.label or _label(name)),
             "required": bool(f.required and not f.read_only)}
            for name, f in fields.items() if name not in NEVER_LISTED
        ]

    model = _model(module)
    if model:
        out = []
        for f in model._meta.concrete_fields:
            if f.name in NEVER_LISTED or f.name.endswith("_ptr"):
                continue
            out.append({"key": f.name,
                        "label": _label(f.name),
                        "required": not (f.blank or f.null or f.has_default())})
        return out
    return []


def visible_fields(user, module, optional):
    visible = set(optional)
    for u in chain(user):
        if u.parent_id is None:
            continue
        allowed = u.field_permissions.get(module)
        if allowed is not None:
            visible &= set(allowed)
    return visible


class FieldAccessMixin:
    field_module = None

    def __init_subclass__(cls, **kwargs):
        super().__init_subclass__(**kwargs)
        if cls.field_module:
            FIELD_REGISTRY[cls.field_module] = cls

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get("request")
        if request and request.user.is_authenticated and self.field_module:
            optional = [k for k in fields if k not in NEVER_LISTED]
            show = visible_fields(request.user, self.field_module, optional)
            for k in optional:
                if k not in show:
                    fields.pop(k)
        return fields

def hidden_keys(user, module):
    """JSON keys this sub admin must not receive for that module."""
    names = [o["key"] for o in field_options(module)]
    if not names:
        return set()
    show = visible_fields(user, module, names)
    hide = set()
    for n in names:
        if n not in show:
            hide.add(n)
            hide.update(EXTRA_KEYS.get((module, n), []))
    return hide


def strip_keys(data, hide):
    """Remove the hidden keys from any JSON data (lists, dicts, nested)."""
    if isinstance(data, list):
        return [strip_keys(x, hide) for x in data]
    if isinstance(data, dict):
        return {k: strip_keys(v, hide) for k, v in data.items() if k not in hide}
    return data