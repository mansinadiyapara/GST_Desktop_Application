import json
from django.db.models import ProtectedError
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from .models import LedgerGroup, Ledger


def group_to_dict(g):
    return {
        "id": g.id,
        "name": g.name,
        "parent": g.parent_id,
        "parent_name": g.parent.name if g.parent else "",
        "status": g.status,
        "is_deleted": g.is_deleted,
    }


# 1. DISPLAY all groups (active + deleted)
def get_groups(request):
    groups = LedgerGroup.objects.select_related("parent").order_by("id")
    return JsonResponse([group_to_dict(g) for g in groups], safe=False)


# 2. ADD group
@csrf_exempt
def add_group(request):
    data = json.loads(request.body)
    name = data.get("name", "").strip()

    if not name:
        return JsonResponse({"error": "Please enter a group name."}, status=400)

    if LedgerGroup.objects.filter(name__iexact=name, is_deleted=False).exists():
        return JsonResponse({"error": "This Ledger Group already exists."}, status=400)

    group = LedgerGroup.objects.create(
        name=name,
        parent_id=data.get("parent") or None,
        status=data.get("status", "Active"),
    )
    return JsonResponse(group_to_dict(group))


# 3. UPDATE group
@csrf_exempt
def update_group(request, id):
    data = json.loads(request.body)
    group = LedgerGroup.objects.get(id=id)
    name = data.get("name", "").strip()

    if not name:
        return JsonResponse({"error": "Please enter a group name."}, status=400)

    if LedgerGroup.objects.filter(
        name__iexact=name, is_deleted=False
    ).exclude(id=id).exists():
        return JsonResponse({"error": "This Ledger Group already exists."}, status=400)

    if data.get("parent") == id:
        return JsonResponse({"error": "A group cannot be its own parent."}, status=400)

    group.name = name
    group.parent_id = data.get("parent") or None
    group.status = data.get("status", group.status)
    group.save()
    return JsonResponse(group_to_dict(group))


# 4. TRASH (move to Deleted Groups)
@csrf_exempt
def trash_group(request, id):
    group = LedgerGroup.objects.get(id=id)

    # block if this group has active sub-groups
    if LedgerGroup.objects.filter(parent=group, is_deleted=False).exists():
        return JsonResponse(
            {"error": "This group has active sub-groups. Move or delete them first."},
            status=400,
        )

    # block if this group has active ledgers
    if Ledger.objects.filter(group=group, is_deleted=False).exists():
        return JsonResponse(
            {"error": "This group has active ledgers. Move or delete them first."},
            status=400,
        )

    group.is_deleted = True
    group.save()
    return JsonResponse({"message": "Moved to deleted"})


# 5. RESTORE
@csrf_exempt
def restore_group(request, id):
    group = LedgerGroup.objects.get(id=id)

    if LedgerGroup.objects.filter(
        name__iexact=group.name, is_deleted=False
    ).exclude(id=id).exists():
        return JsonResponse(
            {"error": "A group with the same name already exists."}, status=400
        )

    if group.parent and group.parent.is_deleted:
        return JsonResponse(
            {"error": "Restore the parent group first."}, status=400
        )

    group.is_deleted = False
    group.save()
    return JsonResponse({"message": "Restored"})


# 6. DELETE permanently
@csrf_exempt
def delete_group(request, id):
    group = LedgerGroup.objects.get(id=id)

    try:
        group.delete()
    except ProtectedError:
        return JsonResponse(
            {"error": "Cannot delete. Sub-groups are linked to this group."},
            status=400,
        )

    return JsonResponse({"message": "Deleted"})


def ledger_to_dict(l):
    return {
        "id": l.id,
        "group": l.group_id,
        "group_name": l.group.name,
        "short_code": l.short_code,
        "name": l.name,
        "opening_balance": float(l.opening_balance),
        "balance_type": l.balance_type,
        "status": l.status,
        "is_deleted": l.is_deleted,
    }


def check_ledger(data, ledger_id=None):
    """Returns an error message, or None if everything is OK."""
    name = data.get("name", "").strip()
    short_code = data.get("short_code", "").strip()

    if not LedgerGroup.objects.filter(id=data.get("group")).exists():
        return "Please select Under Group."

    if not name:
        return "Please enter Ledger Name."

    others = Ledger.objects.filter(is_deleted=False)
    if ledger_id:
        others = others.exclude(id=ledger_id)

    if others.filter(name__iexact=name).exists():
        return "This Ledger Name already exists."

    if short_code and others.filter(short_code__iexact=short_code).exists():
        return "This Short Code already exists."

    return None


def fill_ledger(ledger, data):
    ledger.group_id = data["group"]
    ledger.short_code = data.get("short_code", "").strip()
    ledger.name = data["name"].strip()
    ledger.opening_balance = data.get("opening_balance") or 0
    ledger.balance_type = data.get("balance_type", "Dr")
    ledger.status = data.get("status", "Active")


# 1. DISPLAY all ledgers (active + deleted)
def get_ledgers(request):
    ledgers = Ledger.objects.select_related("group").order_by("id")
    return JsonResponse([ledger_to_dict(l) for l in ledgers], safe=False)


# 2. ADD ledger
@csrf_exempt
def add_ledger(request):
    data = json.loads(request.body)

    error = check_ledger(data)
    if error:
        return JsonResponse({"error": error}, status=400)

    ledger = Ledger()
    fill_ledger(ledger, data)
    ledger.save()
    return JsonResponse(ledger_to_dict(ledger))


# 3. UPDATE ledger
@csrf_exempt
def update_ledger(request, id):
    data = json.loads(request.body)
    ledger = Ledger.objects.get(id=id)

    error = check_ledger(data, ledger_id=id)
    if error:
        return JsonResponse({"error": error}, status=400)

    fill_ledger(ledger, data)
    ledger.save()
    return JsonResponse(ledger_to_dict(ledger))


# 4. TRASH (move to Deleted Ledgers)
@csrf_exempt
def trash_ledger(request, id):
    ledger = Ledger.objects.get(id=id)
    ledger.is_deleted = True
    ledger.save()
    return JsonResponse({"message": "Moved to deleted"})


# 5. RESTORE
@csrf_exempt
def restore_ledger(request, id):
    ledger = Ledger.objects.get(id=id)

    others = Ledger.objects.filter(is_deleted=False).exclude(id=id)

    duplicate = others.filter(name__iexact=ledger.name).exists()
    if ledger.short_code:
        duplicate = duplicate or others.filter(
            short_code__iexact=ledger.short_code
        ).exists()

    if duplicate:
        return JsonResponse(
            {"error": "A ledger with the same name or short code already exists."},
            status=400,
        )

    if ledger.group.is_deleted:
        return JsonResponse(
            {"error": "Restore the ledger group first."}, status=400
        )

    ledger.is_deleted = False
    ledger.save()
    return JsonResponse({"message": "Restored"})


# 6. DELETE permanently
@csrf_exempt
def delete_ledger(request, id):
    Ledger.objects.get(id=id).delete()
    return JsonResponse({"message": "Deleted"})