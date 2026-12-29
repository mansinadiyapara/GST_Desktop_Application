
from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from .models import Sale, SaleItem, SalesReturn, SalesReturnItem


class NestedItemsSerializer(serializers.ModelSerializer):
    """Shared create / update for a document with a list of item lines."""

    item_model = None
    parent_field = None

    id = serializers.CharField(read_only=True)
    company = serializers.CharField(
        source="company_id",
        read_only=True,
        allow_null=True
    )

    def validate_items(self, items):
        if not any(
            Decimal(str(item.get("qty", 0))) > 0
            for item in items
        ):
            raise serializers.ValidationError(
                "Add at least one item with quantity greater than zero."
            )
        return items

    @transaction.atomic
    def create(self, validated_data):
        items = validated_data.pop("items")
        parent = self.Meta.model.objects.create(**validated_data)

        self.item_model.objects.bulk_create([
            self.item_model(**{self.parent_field: parent}, **item)
            for item in items
        ])

        return parent

    @transaction.atomic
    def update(self, instance, validated_data):
        items = validated_data.pop("items", None)

        for field, value in validated_data.items():
            setattr(instance, field, value)

        instance.save()

        if items is not None:
            instance.items.all().delete()

            self.item_model.objects.bulk_create([
                self.item_model(**{self.parent_field: instance}, **item)
                for item in items
            ])

        return instance


# ---------- Sales ----------

class SaleItemSerializer(serializers.ModelSerializer):
    id = serializers.CharField(read_only=True)

    class Meta:
        model = SaleItem
        exclude = ("sale",)


class SaleSerializer(NestedItemsSerializer):
    item_model = SaleItem
    parent_field = "sale"

    items = SaleItemSerializer(many=True)

    class Meta:
        model = Sale
        fields = "__all__"
        read_only_fields = (
            "deleted",
            "deleted_at",
            "created_at",
            "updated_at",
        )


# ---------- Sales returns ----------

class SalesReturnItemSerializer(serializers.ModelSerializer):
    id = serializers.CharField(read_only=True)

    class Meta:
        model = SalesReturnItem
        exclude = ("sales_return",)


class SalesReturnSerializer(NestedItemsSerializer):
    item_model = SalesReturnItem
    parent_field = "sales_return"

    items = SalesReturnItemSerializer(many=True)

    class Meta:
        model = SalesReturn
        fields = "__all__"
        read_only_fields = (
            "deleted",
            "deleted_at",
            "created_at",
            "updated_at",
        )
