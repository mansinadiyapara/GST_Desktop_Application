from rest_framework import serializers
from .models import KeyboardShortcut

from .models import (
    PurchaseEntrySettings,
    PurchaseReturnSettings,
    SalesEntrySettings,
    SalesReturnSettings,
    ReceiptVoucherSettings,
    PaymentVoucherSettings,
)


class PurchaseEntrySettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = PurchaseEntrySettings
        fields = [
            "show_sku",
            "show_batch",
            "show_expiry",
            "show_remark",
            "merge_similar",
            "allow_same_invoice",
            "inward_prefix",
            "inward_start_sequence",
            "number_series",
            "updated_at",
        ]
        read_only_fields = ["updated_at"]


class PurchaseReturnSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = PurchaseReturnSettings
        fields = [
            "show_sku",
            "show_batch",
            "show_expiry",
            "show_remark",
            "debit_note_prefix",
            "number_series",
            "updated_at",
        ]
        read_only_fields = ["updated_at"]


class SalesEntrySettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SalesEntrySettings
        fields = [
            "show_sku",
            "show_batch",
            "show_expiry",
            "show_remark",
            "merge_similar",
            "invoice_prefix",
            "invoice_start_sequence",
            "number_series",
            "updated_at",
        ]
        read_only_fields = ["updated_at"]


class SalesReturnSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SalesReturnSettings
        fields = "__all__"
        read_only_fields = ("id", "updated_at")


class ReceiptVoucherSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReceiptVoucherSettings
        fields = "__all__"
        read_only_fields = ("id", "updated_at")


class PaymentVoucherSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentVoucherSettings
        fields = "__all__"
        read_only_fields = ("id", "updated_at")


class KeyboardShortcutSerializer(serializers.ModelSerializer):
    class Meta:
        model = KeyboardShortcut
        fields = ["id", "code", "shift", "ctrl", "alt", "label", "page", "action"]
        read_only_fields = ["action"]

    def validate(self, data):
        # screen shortcuts (not the built-in actions)
        if not (self.instance and self.instance.action):
            if not data.get("page"):
                raise serializers.ValidationError("Choose a screen.")
            if not (data.get("ctrl") or data.get("alt")):
                raise serializers.ValidationError("Use Ctrl or Alt for a screen shortcut.")
        return data