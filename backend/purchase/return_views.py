# purchase/return_views.py   (new file)

from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import PurchaseReturn
from .return_serializers import PurchaseReturnSerializer


class PurchaseReturnViewSet(viewsets.ModelViewSet):

    serializer_class = PurchaseReturnSerializer
    permission_classes = [AllowAny]     # change to [IsAuthenticated] once login works everywhere

    def get_queryset(self):
        queryset = PurchaseReturn.objects.prefetch_related("items")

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
        purchase_return = PurchaseReturn.objects.filter(pk=pk, deleted=True).first()

        if not purchase_return:
            return Response(
                {"message": "Deleted purchase return not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        purchase_return.deleted = False
        purchase_return.deleted_at = None
        purchase_return.save()

        return Response(
            PurchaseReturnSerializer(purchase_return).data,
            status=status.HTTP_200_OK
        )

    @action(detail=True, methods=["delete"], url_path="permanent-delete")
    def permanent_delete(self, request, pk=None):
        purchase_return = PurchaseReturn.objects.filter(pk=pk, deleted=True).first()

        if not purchase_return:
            return Response(
                {"message": "Deleted purchase return not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        purchase_return.delete()

        return Response(
            {"message": "Purchase return permanently deleted."},
            status=status.HTTP_200_OK
        )
