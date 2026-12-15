from django.apps import apps
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import Purchase
from .serializers import PurchaseSerializer


class PurchaseViewSet(viewsets.ModelViewSet):

    serializer_class = PurchaseSerializer
    permission_classes = [AllowAny]     # change to [IsAuthenticated] once login works everywhere

    def get_queryset(self):
        queryset = Purchase.objects.all()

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
        purchase = Purchase.objects.filter(
            pk=pk,
            deleted=True
        ).first()

        if not purchase:
            return Response(
                {"message": "Deleted purchase not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        purchase.deleted = False
        purchase.deleted_at = None
        purchase.save()

        return Response(
            PurchaseSerializer(purchase).data,
            status=status.HTTP_200_OK
        )

    @action(detail=True, methods=["delete"], url_path="permanent-delete")
    def permanent_delete(self, request, pk=None):
        purchase = Purchase.objects.filter(
            pk=pk,
            deleted=True
        ).first()

        if not purchase:
            return Response(
                {"message": "Deleted purchase not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        purchase.delete()

        return Response(
            {"message": "Purchase permanently deleted."},
            status=status.HTTP_200_OK
        )


# =====================================================
#  DROPDOWN DATA  (outside the class, no indentation)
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


# GET /api/purchase-lookups/  -> ledgers + items for the purchase form dropdowns
@api_view(["GET"])
@permission_classes([AllowAny])
def purchase_lookups(request):
    Ledger = _find_model("Ledger")
    Item = _find_model("Item")

    if Ledger is None or Item is None:
        return Response(
            {"message": "Ledger or Item model was not found in the project."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

    ledgers = Ledger.objects.filter(
        is_deleted=False, status__iexact="Active"
    ).order_by("name")

    items = Item.objects.filter(
        is_deleted=False, status__iexact="Active"
    ).order_by("name")

    return Response({
        "ledgers": [
            {
                "id": l.id,
                "name": l.name,
                "address": getattr(l, "address", "") or "",
            }
            for l in ledgers
        ],
        "items": [
            {
                "id": i.id,
                "name": i.name,
                "unit": i.uom,
                "price": _number(i.purchase_price),
                "tax": _number(i.gst_rate),
            }
            for i in items
        ],
    })