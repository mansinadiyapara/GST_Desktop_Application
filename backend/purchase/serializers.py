from django.apps import apps
from django.db import transaction
from rest_framework import serializers

from .models import Purchase, PurchaseItem


def _find_model(name):
    """Finds your Ledger / Item model whatever app it lives in."""
    for model in apps.get_models():
        if model.__name__ == name:
            return model
    return None


def _allow_same_invoice():
    """Reads the Purchase Entry setting from whichever model has the field."""
    for model in apps.get_models():
        if any(f.name == "allow_same_invoice" for f in model._meta.fields):
            setting = model.objects.first()
            return bool(setting and setting.allow_same_invoice)
    return False


class PurchaseItemSerializer(serializers.ModelSerializer):
    id = serializers.CharField(read_only=True)
    key = serializers.SerializerMethodField()

    itemId = serializers.CharField(
        source="item_master_id",
        required=False,
        allow_null=True
    )

    class Meta:
        model = PurchaseItem
        fields = [
            "id",
            "key",
            "itemId",
            "name",
            "qty",
            "unit",
            "price",
            "tax",
        ]
        # send numbers (18) instead of strings ("18.00")
        extra_kwargs = {
            "qty": {"coerce_to_string": False},
            "price": {"coerce_to_string": False},
            "tax": {"coerce_to_string": False},
        }

    def get_key(self, obj):
        return str(obj.id)


class PurchaseSerializer(serializers.ModelSerializer):

    id = serializers.CharField(read_only=True)

    partyLedgerId = serializers.CharField(
        source="party_ledger_id",
        required=False,
        allow_null=True,
        allow_blank=True
    )

    # party_name = the Party Ledger's name. Django fills it in from the ledger.
    partyName = serializers.CharField(
        source="party_name",
        required=False,
        allow_blank=True
    )

    stateOfSupply = serializers.CharField(
        source="state_of_supply"
    )

    purchaseLedger = serializers.CharField(
        source="purchase_ledger"
    )

    invoiceNo = serializers.CharField(
        source="invoice_no"
    )

    inwardNo = serializers.CharField(
        source="inward_no"
    )

    creditDays = serializers.IntegerField(
        source="credit_days",
        required=False,
        min_value=0
    )

    dueDate = serializers.DateField(
        source="due_date",
        required=False,
        allow_null=True
    )

    physicalTotal = serializers.DecimalField(
        source="physical_total",
        max_digits=15,
        decimal_places=2,
        required=False,
        allow_null=True,
        coerce_to_string=False
    )

    autoRound = serializers.BooleanField(
        source="auto_round",
        required=False
    )

    deletedAt = serializers.DateTimeField(
        source="deleted_at",
        read_only=True
    )

    createdAt = serializers.DateTimeField(
        source="created_at",
        read_only=True
    )

    updatedAt = serializers.DateTimeField(
        source="updated_at",
        read_only=True
    )

    items = PurchaseItemSerializer(many=True)

    class Meta:
        model = Purchase
        fields = [
            "id",
            "inwardNo",
            "invoiceNo",
            "date",
            "cash",
            "partyLedgerId",
            "partyName",
            "address",
            "stateOfSupply",
            "purchaseLedger",
            "hsn",
            "creditDays",
            "dueDate",
            "remark",
            "physicalTotal",
            "autoRound",
            "totals",
            "status",
            "deleted",
            "deletedAt",
            "createdAt",
            "updatedAt",
            "items",
        ]
        read_only_fields = ["status", "deleted"]

    # The form sends "" for an empty due date / physical total
    def to_internal_value(self, data):
        data = data.copy()
        for key in ("dueDate", "physicalTotal"):
            if data.get(key) == "":
                data[key] = None
        return super().to_internal_value(data)

    # ---------- checks ----------

    def validate_inwardNo(self, value):
        value = value.strip()
        clash = Purchase.objects.filter(inward_no__iexact=value)
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("This Inward No. already exists.")
        return value

    def validate_items(self, items):
        if not items:
            raise serializers.ValidationError(
                "Please add at least one item."
            )

        for row in items:
            if row["qty"] <= 0:
                raise serializers.ValidationError(
                    "Quantity must be greater than zero."
                )

        # Validate selected Item Master IDs.
        Item = _find_model("Item")

        ids = [
            str(row["item_master_id"]).strip()
            for row in items
            if row.get("item_master_id")
        ]

        if Item is not None and ids:
            item_queryset = Item.objects.filter(
                is_deleted=False
            )

            # Compare IDs as strings because MongoDB uses ObjectId.
            found_ids = {
                str(item_id)
                for item_id in item_queryset.filter(
                    pk__in=ids
                ).values_list("pk", flat=True)
            }

            missing_ids = [
                item_id for item_id in ids
                if item_id not in found_ids
            ]

            if missing_ids:
                raise serializers.ValidationError({
                    "items": [
                        "Selected item was not found. Please refresh Item Master and select the item again."
                    ],
                    "missing_item_ids": missing_ids,
                })

        return items
    
    def validate(self, attrs):
        inst = self.instance
        cash = attrs.get("cash", inst.cash if inst else False)

        # ----- party ledger -> party_name -----
        if cash:
            ledger_id = None
            attrs["party_ledger_id"] = None
            attrs["party_name"] = "Cash Purchase"
        else:
            ledger_id = attrs.get(
                "party_ledger_id", inst.party_ledger_id if inst else None
            )
            if not ledger_id:
                raise serializers.ValidationError("Please select Party Ledger.")
            attrs["party_ledger_id"] = ledger_id

            if inst and ledger_id == inst.party_ledger_id:
                # ledger not changed: keep the name saved with the purchase
                attrs["party_name"] = inst.party_name
            else:
                Ledger = _find_model("Ledger")
                if Ledger is not None:
                    ledger = Ledger.objects.filter(pk=ledger_id, is_deleted=False).first()
                    if ledger is None:
                        raise serializers.ValidationError(
                            "The selected Party Ledger was not found."
                        )
                    attrs["party_name"] = ledger.name      # party_name = ledger name
                elif not attrs.get("party_name"):
                    raise serializers.ValidationError("Party name is required.")

        # ----- same invoice number for the same ledger -----
        # blocked unless "Allow Same Invoice Number" is ticked in Settings
        if not _allow_same_invoice():
            invoice_no = attrs.get("invoice_no", inst.invoice_no if inst else "")
            duplicate = Purchase.objects.filter(
                deleted=False,
                party_ledger_id=ledger_id,
                invoice_no__iexact=invoice_no,
            )
            if inst:
                duplicate = duplicate.exclude(pk=inst.pk)
            if duplicate.exists():
                raise serializers.ValidationError(
                    "This Invoice No. already exists for the selected ledger."
                )

        return attrs

    # ---------- save ----------

    @transaction.atomic
    def create(self, validated_data):
        items_data = validated_data.pop("items")
        purchase = Purchase.objects.create(**validated_data)

        PurchaseItem.objects.bulk_create(
            [PurchaseItem(purchase=purchase, **item_data) for item_data in items_data]
        )

        return purchase

    @transaction.atomic
    def update(self, instance, validated_data):
        items_data = validated_data.pop("items", None)

        for field, value in validated_data.items():
            setattr(instance, field, value)

        instance.save()

        # Replace the purchase items when items are supplied
        if items_data is not None:
            instance.items.all().delete()
            PurchaseItem.objects.bulk_create(
                [PurchaseItem(purchase=instance, **item_data) for item_data in items_data]
            )

        return instance