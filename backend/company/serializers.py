
from rest_framework import serializers
from .models import Company
from accounts.access import FieldAccessMixin

class CompanySerializer(FieldAccessMixin, serializers.ModelSerializer):

    id = serializers.CharField(read_only=True)
    # Convert Django snake_case fields to React camelCase

    companyName = serializers.CharField(
        source="company_name",
        required=True
    )

    registrationType = serializers.CharField(
        source="registration_type",
        required=False
    )

    gstin = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True
    )

    stateCode = serializers.CharField(
        source="state_code",
        required=False,
        allow_blank=True
    )

    validFrom = serializers.DateField(
        source="valid_from",
        required=False,
        allow_null=True
    )

    validTo = serializers.DateField(
        source="valid_to",
        required=False,
        allow_null=True
    )

    class Meta:
        model = Company

        fields = [
            "id",
            "companyName",
            "address",
            "pincode",
            "city",
            "state",
            "contact",
            "email",
            "registrationType",
            "gstin",
            "stateCode",
            "pan",
            "validFrom",
            "validTo",
            "status",
            "deleted",
            "logo",
            "stamp",
            "signature",
        ]

        read_only_fields = [
            "id",
        ]
