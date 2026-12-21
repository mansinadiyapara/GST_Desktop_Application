from django.db.models import Q
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Company
from .serializers import CompanySerializer


class CompanyViewSet(viewsets.ModelViewSet):

    serializer_class = CompanySerializer

    def mine(self):
        """All companies this user created or was given, including deleted ones."""
        user = self.request.user
        return Company.objects.filter(
            Q(created_by=user) | Q(pk__in=user.companies.values("pk"))
        ).distinct()

    def get_queryset(self):
        queryset = self.mine()

        # Show deleted records when requested
        deleted = self.request.query_params.get("deleted")

        if deleted == "true":
            return queryset.filter(deleted=True)

        if deleted == "all":
            return queryset

        return queryset.filter(deleted=False)

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    # Soft delete
    def destroy(self, request, *args, **kwargs):
        company = self.get_object()

        company.deleted = True
        company.save()

        return Response(
            {"message": "Company moved to deleted list."},
            status=status.HTTP_200_OK
        )

    # Restore deleted company
    @action(detail=True, methods=["post"])
    def restore(self, request, pk=None):
        company = self.mine().get(pk=pk)

        company.deleted = False
        company.save()

        return Response({"message": "Company restored successfully."})

    # Permanently delete company
    @action(detail=True, methods=["delete"])
    def permanent_delete(self, request, pk=None):
        company = self.mine().get(pk=pk)
        company.delete()

        return Response(
            {"message": "Company permanently deleted."},
            status=status.HTTP_200_OK
        )