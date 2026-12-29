import json
from functools import wraps

from django.db import IntegrityError
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken

from .models import Unit


def login_required_jwt(view):
    """Allow the request only with a valid login token."""
    @wraps(view)
    def wrapper(request, *args, **kwargs):
        try:
            result = JWTAuthentication().authenticate(request)
        except (InvalidToken, AuthenticationFailed):
            result = None
        if result is None:
            return JsonResponse({"error": "Please log in again."}, status=401)
        request.user = result[0]
        return view(request, *args, **kwargs)
    return csrf_exempt(wrapper)


def to_dict(unit):
    return {
        "id": str(unit.id),
        "code": unit.code,
        "name": unit.name,
        "decimal_places": unit.decimal_places,
        "status": unit.status,
        "is_deleted": unit.is_deleted,
    }


def error(message, status=400):
    return JsonResponse({"error": message}, status=status)


def save_unit(request, unit):
    """Validate the request body and save it into unit."""
    try:
        data = json.loads(request.body)
        code = str(data.get("code", "")).strip().upper()
        name = str(data.get("name", "")).strip()
        places = int(data.get("decimal_places", 0))
        status = data.get("status", "Active")
    except (ValueError, TypeError, AttributeError):
        return error("Invalid data.")

    if not code or not name:
        return error("UQC code and unit name are required.")
    if len(code) > 10 or len(name) > 100:
        return error("Code or name is too long.")
    if not 0 <= places <= 6:
        return error("Decimal places must be 0 to 6.")
    if status not in ("Active", "Inactive"):
        return error("Invalid status.")

    duplicate = Unit.objects.filter(code=code).exclude(pk=unit.pk).first()
    if duplicate:
        if duplicate.is_deleted:
            return error(f"{code} is in Deleted Units. Restore it instead.")
        return error("This UQC code already exists.")

    created = unit.pk is None
    unit.code, unit.name = code, name
    unit.decimal_places, unit.status = places, status

    try:
        unit.save()
    except IntegrityError:
        return error("This UQC code already exists.")

    return JsonResponse(to_dict(unit), status=201 if created else 200)


# VIEW (display all, including deleted)
@require_http_methods(["GET"])
@login_required_jwt
def unit_list(request):
    return JsonResponse([to_dict(u) for u in Unit.objects.all()], safe=False)


# INSERT
@require_http_methods(["POST"])
@login_required_jwt
def unit_add(request):
    return save_unit(request, Unit())


# UPDATE
@require_http_methods(["POST"])
@login_required_jwt
def unit_update(request, pk):
    return save_unit(request, get_object_or_404(Unit, pk=pk, is_deleted=False))


def set_deleted(pk, value):
    unit = get_object_or_404(Unit, pk=pk)
    unit.is_deleted = value
    unit.save(update_fields=["is_deleted"])
    return JsonResponse(to_dict(unit))


# DELETE (move to Deleted Units)
@require_http_methods(["POST"])
@login_required_jwt
def unit_trash(request, pk):
    return set_deleted(pk, True)


# RESTORE
@require_http_methods(["POST"])
@login_required_jwt
def unit_restore(request, pk):
    return set_deleted(pk, False)


# PERMANENT DELETE (only from Deleted Units)
@require_http_methods(["POST"])
@login_required_jwt
def unit_delete(request, pk):
    get_object_or_404(Unit, pk=pk, is_deleted=True).delete()
    return JsonResponse({"success": True})
