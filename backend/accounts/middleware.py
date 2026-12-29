
import json
import logging

from django.http import JsonResponse
from rest_framework_simplejwt.authentication import JWTAuthentication

from .access import MODULES, check_access, hidden_keys, strip_keys

logger = logging.getLogger(__name__)

# Paths that need no login or no company
SKIP = (
    "/api/auth/",
    "/admin/",
    "/media/",
    "/static/",
)


class AccessMiddleware:

    def __init__(self, get_response):
        self.get_response = get_response
        self.jwt = JWTAuthentication()

    def __call__(self, request):

        path = request.path

        # Allow OPTIONS and public URLs
        if request.method == "OPTIONS" or path.startswith(SKIP):
            return self.get_response(request)

        # ==================================
        # JWT AUTHENTICATION DEBUG
        # ==================================

        auth_header = request.META.get("HTTP_AUTHORIZATION")

        print("\n========== JWT DEBUG ==========")
        print("REQUEST PATH:", path)
        print("REQUEST METHOD:", request.method)
        print("AUTH HEADER EXISTS:", bool(auth_header))

        print(
            "AUTH HEADER TYPE:",
            auth_header.split(" ")[0] if auth_header else "MISSING"
        )

        try:
            result = self.jwt.authenticate(request)

            print(
                "JWT AUTH RESULT:",
                "SUCCESS" if result else "NO TOKEN"
            )

        except Exception as e:

            logger.exception("JWT authentication error")

            print(
                "JWT AUTH ERROR:",
                type(e).__name__,
                str(e)
            )

            result = None

        print("================================\n")

        # ==================================
        # LOGIN CHECK
        # ==================================

        if not result:
            return JsonResponse(
                {"message": "Login required."},
                status=401
            )

        user = result[0]

        # ==================================
        # USER PERMISSION CHECK
        # ==================================

        if not user.is_active:
            return JsonResponse(
                {"message": "User account is inactive."},
                status=403
            )

        company_id = request.headers.get("X-Company-ID", "")

        if not check_access(
            user,
            path,
            request.method,
            company_id
        ):
            return JsonResponse(
                {"message": "You do not have permission for this."},
                status=403
            )

        # Set authenticated user
        request.user = user

        # ==================================
        # PROCESS REQUEST
        # ==================================

        response = self.get_response(request)

        # Hide restricted fields for sub-admins
        return self.hide_fields(user, path, response)

    # ==================================
    # HIDE RESTRICTED JSON FIELDS
    # ==================================

    def hide_fields(self, user, path, response):

        # Main admin can see everything
        if user.parent_id is None:
            return response

        # Only process JSON responses
        if "application/json" not in response.get(
            "Content-Type", ""
        ):
            return response

        parts = path.strip("/").split("/")

        name = next(
            (p for p in parts if p in MODULES),
            ""
        )

        module = MODULES.get(name)

        hide = hidden_keys(user, module) if module else set()

        if not hide:
            return response

        try:
            data = json.loads(response.content)

        except (ValueError, TypeError):
            return response

        response.content = json.dumps(strip_keys(data, hide))

        response["Content-Length"] = str(len(response.content))

        return response
