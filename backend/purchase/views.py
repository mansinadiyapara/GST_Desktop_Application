from django.apps import apps
from django.db import transaction
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .cash_payment import (
    delete_cash_payment,
    remove_cash_payment,
    sync_cash_payment,
)
from .models import Purchase
from .serializers import PurchaseSerializer


class PurchaseViewSet(viewsets.ModelViewSet):

    serializer_class = PurchaseSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = Purchase.objects.all()
        deleted = self.request.query_params.get("deleted", "false")

        if deleted == "all":
            return queryset

        if deleted == "true":
            return queryset.filter(deleted=True)

        return queryset.filter(deleted=False)

    # atomic: if the payment fails, the purchase is not saved either
    @transaction.atomic
    def perform_create(self, serializer):
        sync_cash_payment(serializer.save())

    @transaction.atomic
    def perform_update(self, serializer):
        sync_cash_payment(serializer.save())

    @transaction.atomic
    def perform_destroy(self, instance):
        instance.deleted = True
        instance.deleted_at = timezone.now()
        instance.save()
        remove_cash_payment(instance)

    @action(detail=True, methods=["post"])
    @transaction.atomic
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
        sync_cash_payment(purchase)

        return Response(
            PurchaseSerializer(purchase).data,
            status=status.HTTP_200_OK
        )

    @action(detail=True, methods=["delete"], url_path="permanent-delete")
    @transaction.atomic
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

        # the allocation protects the purchase, so delete the payment first
        delete_cash_payment(purchase)
        purchase.delete()

        return Response(
            {"message": "Purchase permanently deleted."},
            status=status.HTTP_200_OK
        )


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


def _get_group_name(ledger):
    """
    Get the related Ledger Group name.
    Supports common group relationship and name fields.
    """

    possible_fields = (
        "group",
        "ledger_group",
        "under_group",
        "group_id",
    )

    for field_name in possible_fields:

        try:
            value = getattr(ledger, field_name, None)
        except Exception:
            continue

        if value is None:
            continue

        # If group is a related model object
        if not isinstance(value, (str, int)):

            for name_field in (
                "group_name",
                "under_group_name",
                "name",
                "ledger_group_name",
            ):
                name = getattr(value, name_field, None)

                if name:
                    return str(name).strip()

        # If group is stored as text
        elif isinstance(value, str) and value.strip():
            return value.strip()

    return ""


# GET /api/purchase-lookups/
@api_view(["GET"])
@permission_classes([AllowAny])
def purchase_lookups(request):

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
    ).select_related("group").order_by("name")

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
                # item's own HSN, otherwise its Item Group's HSN
                "hsn": item.hsn or (item.group.hsn if item.group else ""),
                "unit": item.uom,
                "price": _number(item.purchase_price),
                "tax": _number(item.gst_rate),
            }
            for item in items
        ],

    })