# sale/views.py   (replace the whole file)

from django.apps import apps
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import Sale, SalesReturn
from .serializers import SaleSerializer, SalesReturnSerializer


class SoftDeleteViewSet(viewsets.ModelViewSet):
    """list / create / retrieve / update  +  soft delete, restore, permanent delete."""

    permission_classes = [AllowAny]     # change to [IsAuthenticated] once login works everywhere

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
        # Soft delete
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

        return Response(self.get_serializer(obj).data, status=status.HTTP_200_OK)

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
#  DROPDOWN DATA  (outside the classes, no indentation)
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
    # uses whichever selling-price field your Item model has
    for field in ("sale_price", "selling_price", "sales_price", "mrp"):
        value = getattr(item, field, None)
        if value not in (None, ""):
            return _number(value)
    return 0


# GET /api/sale-lookups/ -> ledgers + items for the sale form
@api_view(["GET"])
@permission_classes([AllowAny])
def sale_lookups(request):
    Ledger = _find_model("Ledger")
    Item = _find_model("Item")

    if Ledger is None or Item is None:
        return Response(
            {"message": "Ledger or Item model was not found in the project."},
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
                "id": str(l.id),
                "name": l.name,
                "address": getattr(l, "address", "") or "",
            }
            for l in ledgers
        ],
        "items": [
            {
                "id": str(i.id),
                "name": i.name,
                "unit": getattr(i, "uom", "") or "NOS",
                "price": _sale_price(i),
                "tax": _number(getattr(i, "gst_rate", 0)),
                "sku": getattr(i, "sku", "") or "",
                "batch": getattr(i, "batch", "") or "",
                "expiry": (
                    i.expiry.isoformat()
                    if getattr(i, "expiry", None) else None
                ),
            }
            for i in items
        ],
    })


