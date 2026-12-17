from rest_framework.permissions import BasePermission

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
}

ACTIONS = {"GET": "view", "HEAD": "view", "OPTIONS": "view", "POST": "add",
           "PUT": "edit", "PATCH": "edit", "DELETE": "delete"}


def chain(user):
    """The user, then their parent, up to the main admin."""
    while user:
        yield user
        user = user.parent


def can(user, module, action):
    # a sub admin never gets more than the people above them
    return all(u.parent_id is None or action in u.module_permissions.get(module, [])
               for u in chain(user))


def allowed_companies(user):
    owner = list(chain(user))[-1]
    companies = Company.objects.filter(owner=owner)
    for u in chain(user):
        if u.parent_id:
            companies = companies.filter(pk__in=u.companies.values("pk"))
    return companies


class CompanyAccess(BasePermission):
    message = "You do not have permission for this."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False

        parts = request.path.strip("/").split("/")
        name = next((p for p in parts if p in MODULES), "")
        module = MODULES.get(name)

        # business data needs a company that this user may open
        if name not in ("companies", "users"):
            company_id = request.headers.get("X-Company-ID", "")
            if not company_id.isdigit():
                return False
            if not allowed_companies(user).filter(pk=company_id).exists():
                return False

        action = "delete" if "restore" in parts else ACTIONS.get(request.method)

        # everyone may list their companies and read settings
        if action == "view" and name in ("companies", "settings"):
            return True

        return can(user, module, action)