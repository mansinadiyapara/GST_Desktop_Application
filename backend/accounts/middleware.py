import json

from django.http import JsonResponse
from rest_framework_simplejwt.authentication import JWTAuthentication

from .access import MODULES, check_access, hidden_keys, strip_keys

# paths that need no login or no company
SKIP = ("/api/auth/", "/admin/", "/media/", "/static/")


class AccessMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response
        self.jwt = JWTAuthentication()

    def __call__(self, request):
        path = request.path
        if request.method == "OPTIONS" or path.startswith(SKIP):
            return self.get_response(request)

        try:
            result = self.jwt.authenticate(request)
        except Exception:
            result = None
        if not result:
            return JsonResponse({"message": "Login required."}, status=401)

        user = result[0]
        if not user.is_active or not check_access(
                user, path, request.method, request.headers.get("X-Company-ID", "")):
            return JsonResponse({"message": "You do not have permission for this."},
                                status=403)

        request.user = user
        response = self.get_response(request)
        return self.hide_fields(user, path, response)

    def hide_fields(self, user, path, response):
        """Remove the fields a sub admin may not see from any JSON answer."""
        if user.parent_id is None:                       # main admin sees everything
            return response
        if "application/json" not in response.get("Content-Type", ""):
            return response

        parts = path.strip("/").split("/")
        name = next((p for p in parts if p in MODULES), "")
        module = MODULES.get(name)
        hide = hidden_keys(user, module) if module else set()
        if not hide:
            return response

        try:
            data = json.loads(response.content)
        except ValueError:
            return response
        response.content = json.dumps(strip_keys(data, hide))
        response["Content-Length"] = str(len(response.content))
        return response