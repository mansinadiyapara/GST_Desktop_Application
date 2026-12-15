
from rest_framework import serializers
from .models import PurchaseEntrySettings,PurchaseReturnSettings,SalesEntrySettings,SalesReturnSettings,ReceiptVoucherSettings,PaymentVoucherSettings


class PurchaseEntrySettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = PurchaseEntrySettings
        fields = [
            "show_sku",
            "show_batch",
            "show_expiry",
            "show_remark",
            "allow_negative_stock",
            "negative_stock_warning",
            "merge_similar",
            "auto_open_details",
            "inward_prefix",
            "inward_start_sequence",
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
            "updated_at",
        ]
        read_only_fields = ["updated_at"]

class SalesEntrySettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SalesEntrySettings
        fields = "__all__"
        read_only_fields = ("id", "updated_at")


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

