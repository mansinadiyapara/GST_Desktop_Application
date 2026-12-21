from rest_framework import serializers
from .models import User

class SignupSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ["id", "first_name", "last_name", "username", "email", "phone", "password"]

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)  # hashes password

class UserSerializer(serializers.ModelSerializer):
    is_main_admin = serializers.BooleanField(read_only=True)

    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name",
                  "phone", "module_permissions", "field_permissions",
                  "is_main_admin"]