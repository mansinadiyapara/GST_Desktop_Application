from django.contrib.auth import authenticate
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from .models import User
from .serializers import SignupSerializer, UserSerializer

def tokens_for(user):
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh)}

@api_view(["POST"])
@permission_classes([AllowAny])
def signup(request):
    serializer = SignupSerializer(data=request.data)
    if not serializer.is_valid():
        # return the first error as a simple message for your auth-error box
        first = next(iter(serializer.errors.values()))[0]
        return Response({"message": str(first)}, status=400)
    user = serializer.save()
    return Response({"user": UserSerializer(user).data, **tokens_for(user)}, status=201)

@api_view(["POST"])
@permission_classes([AllowAny])
def login(request):
    email = request.data.get("email", "").strip()
    password = request.data.get("password", "")
    try:
        u = User.objects.get(email__iexact=email)
    except User.DoesNotExist:
        return Response({"message": "Invalid email or password."}, status=401)
    user = authenticate(username=u.username, password=password)
    if not user:
        return Response({"message": "Invalid email or password."}, status=401)
    return Response({"user": UserSerializer(user).data, **tokens_for(user)})

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def me(request):
    return Response(UserSerializer(request.user).data)