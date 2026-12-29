
from django.apps import apps
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import Sale, SalesReturn
from .serializers import SaleSerializer, SalesReturnSerializer


class SoftDeleteViewSet(viewsets.ModelViewSet):
    """List, create, retrieve, update, soft delete, restore and permanent delete."""

    permission_classes = [AllowAny]

    model = None
    label = "record"

    def get_queryset(self):
        queryset = self.model.objects.prefetch_related("items")
        deleted = self.request.query_params.get("deleted", "false")

        if deleted == "all":
            return queryset

        if deleted == "true":
            return queryset.filter(deleted=True)

        return queryset.filter(deleted=False)

    def perform_destroy(self, instance):
        instance.deleted = True
        instance.deleted_at = timezone.now()
        instance.save()

    @action(detail=True, methods=["post"])
    def restore(self, request, pk=None):
        obj = self.model.objects.filter(pk=pk, deleted=True).first()

        if not obj:
            return Response(
                {"message": f"Deleted {self.label} not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        obj.deleted = False
        obj.deleted_at = None
        obj.save()

        return Response(
            self.get_serializer(obj).data,
            status=status.HTTP_200_OK
        )

    @action(detail=True, methods=["delete"], url_path="permanent-delete")
    def permanent_delete(self, request, pk=None):
        obj = self.model.objects.filter(pk=pk, deleted=True).first()

        if not obj:
            return Response(
                {"message": f"Deleted {self.label} not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        obj.delete()

        return Response(
            {"message": f"{self.label.capitalize()} permanently deleted."},
            status=status.HTTP_200_OK
        )


class SaleViewSet(SoftDeleteViewSet):
    model = Sale
    label = "sale"
    serializer_class = SaleSerializer


class SalesReturnViewSet(SoftDeleteViewSet):
    model = SalesReturn
    label = "sales return"
    serializer_class = SalesReturnSerializer


# =====================================================
# DROPDOWN DATA
# =====================================================

def _find_model(name):
    for model in apps.get_models():
        if model.__name__ == name:
            return model
    return None


def _number(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return 0


def _sale_price(item):
    for field in ("sale_price", "selling_price", "sales_price", "mrp"):
        value = getattr(item, field, None)

        if value not in (None, ""):
            return _number(value)

    return 0


def _get_group_name(ledger):
    """
    Get the ledger's group name from its related group field.
    """

    possible_fields = (
        "group",
        "ledger_group",
        "under_group",
    )

    for field_name in possible_fields:
        try:
            value = getattr(ledger, field_name, None)
        except Exception:
            continue

        if value is None:
            continue

        if isinstance(value, str):
            if value.strip():
                return value.strip()
            continue

        for name_field in (
            "group_name",
            "under_group_name",
            "name",
            "ledger_group_name",
        ):
            name = getattr(value, name_field, None)

            if name:
                return str(name).strip()

    return ""


# GET /api/sale-lookups/
@api_view(["GET"])
@permission_classes([AllowAny])
def sale_lookups(request):

    Ledger = _find_model("Ledger")
    Item = _find_model("Item")

    if Ledger is None or Item is None:
        return Response(
            {
                "message": "Ledger or Item model was not found in the project."
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

    ledgers = Ledger.objects.filter(
        is_deleted=False,
        status__iexact="Active"
    ).order_by("name")

    items = Item.objects.filter(
        is_deleted=False,
        status__iexact="Active"
    ).order_by("name")

    return Response({

        "ledgers": [
            {
                "id": str(ledger.id),
                "name": ledger.name,
                "address": getattr(ledger, "address", "") or "",
                "group_name": _get_group_name(ledger),
            }
            for ledger in ledgers
        ],

        "items": [
            {
                "id": str(item.id),
                "name": item.name,
                "unit": getattr(item, "uom", "") or "NOS",
                "price": _sale_price(item),
                "tax": _number(getattr(item, "gst_rate", 0)),
                "sku": getattr(item, "sku", "") or "",
                "batch": getattr(item, "batch", "") or "",
                "expiry": (
                    item.expiry.isoformat()
                    if getattr(item, "expiry", None) else None
                ),
            }
            for item in items
        ],

    })
