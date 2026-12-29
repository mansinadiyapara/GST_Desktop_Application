
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .access import (
    allowed_companies,
    can,
    MODULES,
    field_options,
    visible_fields,
)
from .models import User
from company.models import Company


VALID_MODULES = set(MODULES.values())
VALID_ACTIONS = {"view", "add", "edit", "delete"}


# =====================================================
# MongoDB ObjectId support
# =====================================================

class ObjectIdPrimaryKeyRelatedField(
    serializers.PrimaryKeyRelatedField
):
    def to_representation(self, value):
        if hasattr(value, "pk"):
            value = value.pk

        if value is None:
            return None

        return str(value)

    def to_internal_value(self, data):
        return super().to_internal_value(data)


# =====================================================
# Sub Admin Serializer
# =====================================================

class SubAdminSerializer(serializers.ModelSerializer):

    id = serializers.CharField(read_only=True)

    companies = ObjectIdPrimaryKeyRelatedField(
        many=True,
        queryset=Company.objects.all(),
        required=False
    )

    password = serializers.CharField(
        write_only=True,
        min_length=8,
        required=False
    )

    class Meta:
        model = User

        fields = [
            "id",
            "first_name",
            "last_name",
            "username",
            "email",
            "phone",
            "password",
            "companies",
            "module_permissions",
            "field_permissions",
            "is_active",
        ]

    # -------------------------------------------------
    # Company validation
    # -------------------------------------------------

    def validate_companies(self, companies):

        allowed = allowed_companies(
            self.context["request"].user
        )

        for company in companies:

            if not allowed.filter(pk=company.pk).exists():

                raise serializers.ValidationError(
                    "You cannot give access to this company."
                )

        return companies

    # -------------------------------------------------
    # Module permission validation
    # -------------------------------------------------

    def validate_module_permissions(self, value):

        me = self.context["request"].user

        for module, actions in value.items():

            if (
                module not in VALID_MODULES
                or not set(actions) <= VALID_ACTIONS
            ):

                raise serializers.ValidationError(
                    f"Invalid permission for '{module}'."
                )

            for action_name in actions:

                if not can(me, module, action_name):

                    raise serializers.ValidationError(
                        f"You cannot give '{action_name}' "
                        f"on '{module}'."
                    )

        return value

    # -------------------------------------------------
    # Field permission validation
    # -------------------------------------------------

    def validate_field_permissions(self, value):

        me = self.context["request"].user

        for module, fields in value.items():

            keys = {
                option["key"]
                for option in field_options(module)
            }

            if not keys or not set(fields) <= keys:

                raise serializers.ValidationError(
                    f"Invalid fields for '{module}'."
                )

            if not set(fields) <= visible_fields(
                me,
                module,
                keys
            ):

                raise serializers.ValidationError(
                    "You cannot give a field you cannot see."
                )

        return value

    # -------------------------------------------------
    # General validation
    # -------------------------------------------------

    def validate(self, data):

        if not self.instance and not data.get("password"):

            raise serializers.ValidationError({
                "password": "Password is required."
            })

        return data

    # -------------------------------------------------
    # Create Sub Admin
    # -------------------------------------------------

    def create(self, validated_data):

        companies = validated_data.pop(
            "companies",
            []
        )

        user = User.objects.create_user(
            parent=self.context["request"].user,
            **validated_data
        )

        user.companies.set(companies)

        return user

    # -------------------------------------------------
    # Update Sub Admin
    # -------------------------------------------------

    def update(self, instance, validated_data):

        password = validated_data.pop(
            "password",
            None
        )

        companies = validated_data.pop(
            "companies",
            None
        )

        user = super().update(
            instance,
            validated_data
        )

        if companies is not None:
            user.companies.set(companies)

        if password:

            user.set_password(password)

            user.save(
                update_fields=["password"]
            )

        return user


# =====================================================
# Deactivate Sub Admin and Child Users
# =====================================================

def deactivate(user):

    user.is_active = False

    user.save(
        update_fields=["is_active"]
    )

    for child in user.children.all():

        deactivate(child)


# =====================================================
# Sub Admin ViewSet
# =====================================================

class SubAdminViewSet(viewsets.ModelViewSet):

    serializer_class = SubAdminSerializer

    def get_queryset(self):

        return (
            User.objects
            .filter(parent=self.request.user)
            .order_by("id")
        )

    def perform_destroy(self, instance):

        deactivate(instance)

    # -------------------------------------------------
    # Field Options API
    # -------------------------------------------------

    @action(
        detail=False,
        methods=["get"],
        url_path="field-options"
    )
    def field_options_list(self, request):

        data = {
            module: field_options(module)
            for module in VALID_MODULES
        }

        return Response({
            module: options
            for module, options in data.items()
            if options
        })
