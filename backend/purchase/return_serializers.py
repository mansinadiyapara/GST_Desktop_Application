# purchase/return_serializers.py   (new file)

from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from .models import PurchaseReturn, PurchaseReturnItem


class PurchaseReturnItemSerializer(serializers.ModelSerializer):

    id = serializers.CharField(read_only=True)

    class Meta:
        model = PurchaseReturnItem
        exclude = ("purchase_return",)


class PurchaseReturnSerializer(serializers.ModelSerializer):

    id = serializers.CharField(read_only=True)

    company = serializers.CharField(
        source="company_id",
        read_only=True,
        allow_null=True
    )


    items = PurchaseReturnItemSerializer(many=True)

    class Meta:
        model = PurchaseReturn
        fields = "__all__"
        read_only_fields = ("deleted", "deleted_at", "created_at", "updated_at")

    def validate_items(self, items):
        if not any(Decimal(str(item.get("qty", 0))) > 0 for item in items):
            raise serializers.ValidationError(
                "Add at least one item with return quantity greater than zero."
            )
        return items

    @transaction.atomic
    def create(self, validated_data):
        items = validated_data.pop("items")
        purchase_return = PurchaseReturn.objects.create(**validated_data)
        PurchaseReturnItem.objects.bulk_create(
            [PurchaseReturnItem(purchase_return=purchase_return, **item) for item in items]
        )
        return purchase_return

    @transaction.atomic
    def update(self, instance, validated_data):
        items = validated_data.pop("items", None)

        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()

        if items is not None:
            # replace all lines with the submitted ones
            instance.items.all().delete()
            PurchaseReturnItem.objects.bulk_create(
                [PurchaseReturnItem(purchase_return=instance, **item) for item in items]
            )

        return instance
