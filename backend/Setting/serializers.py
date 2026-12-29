
from rest_framework import serializers

from .models import (
    KeyboardShortcut,
    PurchaseEntrySettings,
    PurchaseReturnSettings,
    SalesEntrySettings,
    SalesReturnSettings,
    ReceiptVoucherSettings,
    PaymentVoucherSettings,
)


class ObjectIdModelSerializer(serializers.ModelSerializer):
    id = serializers.CharField(read_only=True)
    company = serializers.CharField(
        source="company_id",
        read_only=True,
        allow_null=True
    )


class PurchaseEntrySettingsSerializer(ObjectIdModelSerializer):
    class Meta:
        model = PurchaseEntrySettings
        fields = "__all__"
        read_only_fields = ("id", "company", "updated_at")


class PurchaseReturnSettingsSerializer(ObjectIdModelSerializer):
    class Meta:
        model = PurchaseReturnSettings
        fields = "__all__"
        read_only_fields = ("id", "company", "updated_at")


class SalesEntrySettingsSerializer(ObjectIdModelSerializer):
    class Meta:
        model = SalesEntrySettings
        fields = "__all__"
        read_only_fields = ("id", "company", "updated_at")


class SalesReturnSettingsSerializer(ObjectIdModelSerializer):
    class Meta:
        model = SalesReturnSettings
        fields = "__all__"
        read_only_fields = ("id", "company", "updated_at")


class ReceiptVoucherSettingsSerializer(ObjectIdModelSerializer):
    class Meta:
        model = ReceiptVoucherSettings
        fields = "__all__"
        read_only_fields = ("id", "company", "updated_at")


class PaymentVoucherSettingsSerializer(ObjectIdModelSerializer):
    class Meta:
        model = PaymentVoucherSettings
        fields = "__all__"
        read_only_fields = ("id", "company", "updated_at")


class KeyboardShortcutSerializer(serializers.ModelSerializer):
    id = serializers.CharField(read_only=True)

    class Meta:
        model = KeyboardShortcut
        fields = [
            "id",
            "code",
            "shift",
            "ctrl",
            "alt",
            "label",
            "page",
            "action",
        ]
        read_only_fields = ["id", "action"]

    def validate(self, data):
        if not (self.instance and self.instance.action):
            if not data.get("page"):
                raise serializers.ValidationError("Choose a screen.")
            if not (data.get("ctrl") or data.get("alt")):
                raise serializers.ValidationError(
                    "Use Ctrl or Alt for a screen shortcut."
                )
        return data
