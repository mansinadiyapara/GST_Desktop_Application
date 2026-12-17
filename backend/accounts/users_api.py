from rest_framework import serializers, viewsets

from .access import allowed_companies
from .models import User


class SubAdminSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8, required=False)

    class Meta:
        model = User
        fields = ["id", "first_name", "last_name", "username", "email", "phone",
                  "password", "companies", "module_permissions", "is_active"]

    def validate_companies(self, companies):
        allowed = allowed_companies(self.context["request"].user)
        if any(not allowed.filter(pk=c.pk).exists() for c in companies):
            raise serializers.ValidationError("You cannot give access to this company.")
        return companies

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
        deactivate(instance)   # also blocks the users below them