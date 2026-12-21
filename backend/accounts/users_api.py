from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .access import (allowed_companies, can, MODULES,
                     field_options, visible_fields)
from .models import User

VALID_MODULES = set(MODULES.values())
VALID_ACTIONS = {"view", "add", "edit", "delete"}


class SubAdminSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8, required=False)

    class Meta:
        model = User
        fields = ["id", "first_name", "last_name", "username", "email", "phone",
                  "password", "companies", "module_permissions",
                  "field_permissions", "is_active"]

    def validate_companies(self, companies):
        allowed = allowed_companies(self.context["request"].user)
        if any(not allowed.filter(pk=c.pk).exists() for c in companies):
            raise serializers.ValidationError("You cannot give access to this company.")
        return companies

    def validate_module_permissions(self, value):
        me = self.context["request"].user
        for module, actions in value.items():
            if module not in VALID_MODULES or not set(actions) <= VALID_ACTIONS:
                raise serializers.ValidationError(f"Invalid permission for '{module}'.")
            for a in actions:
                if not can(me, module, a):
                    raise serializers.ValidationError(
                        f"You cannot give '{a}' on '{module}'.")
        return value

    def validate_field_permissions(self, value):
        me = self.context["request"].user
        for module, fields in value.items():
            keys = {o["key"] for o in field_options(module)}
            if not keys or not set(fields) <= keys:
                raise serializers.ValidationError(f"Invalid fields for '{module}'.")
            if not set(fields) <= visible_fields(me, module, keys):
                raise serializers.ValidationError(
                    "You cannot give a field you cannot see.")
        return value

    def validate(self, data):
        if not self.instance and not data.get("password"):
            raise serializers.ValidationError({"password": "Password is required."})
        return data

    def create(self, validated_data):
        companies = validated_data.pop("companies", [])
        user = User.objects.create_user(parent=self.context["request"].user,
                                        **validated_data)
        user.companies.set(companies)
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        user = super().update(instance, validated_data)
        if password:
            user.set_password(password)
            user.save()
        return user


def deactivate(user):
    user.is_active = False
    user.save(update_fields=["is_active"])
    for child in user.children.all():
        deactivate(child)


class SubAdminViewSet(viewsets.ModelViewSet):
    serializer_class = SubAdminSerializer

    def get_queryset(self):
        return User.objects.filter(parent=self.request.user).order_by("id")

    def perform_destroy(self, instance):
        deactivate(instance)

    @action(detail=False, methods=["get"], url_path="field-options")
    def field_options_list(self, request):
        data = {m: field_options(m) for m in VALID_MODULES}
        return Response({m: o for m, o in data.items() if o})