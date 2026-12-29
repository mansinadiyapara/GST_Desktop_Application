import json
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from django.db.models import ProtectedError
from .models import Item, ItemGroup
from purchase.models import Purchase, PurchaseItem, PurchaseReturn, PurchaseReturnItem
from sale.models import Sale, SaleItem, SalesReturn, SalesReturnItem

def group_to_dict(g):
    return {
        "id": str(g.id),
        "group_name": g.group_name,
        "parent": str(g.parent_id) if g.parent_id else None,
        "parent_name": g.parent.group_name if g.parent else "",
        "hsn": g.hsn,
        "gst": g.gst,
        "status": g.status,
        "is_deleted": g.is_deleted,
    }

# 1. DISPLAY all groups
def get_groups(request):
    groups = ItemGroup.objects.all().order_by("id")
    data = [group_to_dict(g) for g in groups]
    return JsonResponse(data, safe=False)


# 2. ADD a group
@csrf_exempt
def add_group(request):
    data = json.loads(request.body)

    if ItemGroup.objects.filter(group_name__iexact=data["group_name"], is_deleted=False).exists():
        return JsonResponse({"error": "This group name already exists."}, status=400)

    group = ItemGroup.objects.create(
        group_name=data["group_name"],
        parent_id=data.get("parent") or None,
        hsn=data.get("hsn", ""),
        gst=data["gst"],
        status=data.get("status", "Active"),
    )
    return JsonResponse(group_to_dict(group))


# 3. UPDATE a group (edit, disable/enable, soft delete, restore)
@csrf_exempt
def update_group(request, id):
    data = json.loads(request.body)
    group = ItemGroup.objects.get(id=id)

    if "group_name" in data:
        group.group_name = data["group_name"]
    if "parent" in data:
        group.parent_id = data["parent"] or None
    if "hsn" in data:
        group.hsn = data["hsn"]
    if "gst" in data:
        group.gst = data["gst"]
    if "status" in data:
        group.status = data["status"]
    if "is_deleted" in data:
        group.is_deleted = data["is_deleted"]

    group.save()
    return JsonResponse(group_to_dict(group))

# 4. DELETE (move to Deleted Groups)
@csrf_exempt
def trash_group(request, id):
    group = ItemGroup.objects.get(id=id)

    # block if this group has active sub-groups
    if ItemGroup.objects.filter(parent=group, is_deleted=False).exists():
        return JsonResponse(
            {"error": "This group has active sub-groups. Move or delete them first."},
            status=400,
        )

    # block if this group has active items
    if Item.objects.filter(group=group, is_deleted=False).exists():
        return JsonResponse(
            {"error": "This group has active items. Move or delete those items first."},
            status=400,
        )

    group.is_deleted = True
    group.save()
    return JsonResponse({"message": "Moved to deleted"})


# 5. RESTORE
@csrf_exempt
def restore_group(request, id):
    group = ItemGroup.objects.get(id=id)

    if ItemGroup.objects.filter(
        group_name__iexact=group.group_name, is_deleted=False
    ).exclude(id=id).exists():
        return JsonResponse(
            {"error": "A group with the same name already exists."},
            status=400,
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
    group = ItemGroup.objects.get(id=id)

    try:
        group.delete()
    except ProtectedError:
        return JsonResponse(
            {"error": "Cannot delete. Items are linked to this group."},
            status=400,
        )

    return JsonResponse({"message": "Deleted"})


def item_to_dict(i, inward=0, outward=0):
    opening_qty = float(i.opening_qty)
    inward = float(inward)
    outward = float(outward)

    return {
        "id": str(i.id),
        "name": i.name,
        "short_name": i.short_name,
        "sku": i.sku,
        "group": str(i.group_id),
        "group_name": i.group.group_name if i.group else "",
        "uom": i.uom,
        "hsn": i.hsn,
        "gst_rate": i.gst_rate,
        "sales_price": float(i.sales_price),
        "purchase_price": float(i.purchase_price),
        "sales_tax_inclusive": i.sales_tax_inclusive,
        "purchase_tax_inclusive": i.purchase_tax_inclusive,
        "opening_qty": opening_qty,
        "inward": inward,
        "outward": outward,
        "stock": opening_qty + inward - outward,
        "valuation_rate": float(i.valuation_rate),
        "reorder_level": float(i.reorder_level),
        "maintain_batch": i.maintain_batch,
        "maintain_expiry": i.maintain_expiry,
        "status": i.status,
        "is_deleted": i.is_deleted,
    }


def check_item(data, item_id=None):
    """Returns an error message, or None if everything is OK."""
    name = data.get("name", "").strip()
    sku = data.get("sku", "").strip()

    if not name:
        return "Please enter Item Name."

    if not ItemGroup.objects.filter(id=data.get("group")).exists():
        return "Please select a valid Item Group."

    others = Item.objects.filter(is_deleted=False)
    if item_id:
        others = others.exclude(id=item_id)

    if others.filter(name__iexact=name).exists():
        return "This Item Name already exists."

    if sku and others.filter(sku__iexact=sku).exists():
        return "This SKU already exists."

    return None


def fill_item(item, data):
    item.name = data["name"].strip()
    item.short_name = data.get("short_name", "").strip()
    item.sku = data.get("sku", "").strip()
    item.group_id = data["group"]
    item.uom = data.get("uom", "")
    item.hsn = data.get("hsn", "")
    item.gst_rate = data.get("gst_rate", "18")
    item.sales_price = data.get("sales_price") or 0
    item.purchase_price = data.get("purchase_price") or 0
    item.sales_tax_inclusive = data.get("sales_tax_inclusive", False)
    item.purchase_tax_inclusive = data.get("purchase_tax_inclusive", False)
    item.opening_qty = data.get("opening_qty") or 0
    item.valuation_rate = data.get("valuation_rate") or 0
    item.reorder_level = data.get("reorder_level") or 0
    item.maintain_batch = data.get("maintain_batch", False)
    item.maintain_expiry = data.get("maintain_expiry", False)
    item.status = data.get("status", "Active")


def stock_movement(items):
    """Returns two dicts per item id: inward and outward quantity.
    inward  = purchases + sales returns
    outward = sales + purchase returns
    """
    # sale and return rows store only the item name, so match them by name
    ids_by_name = {i.name.strip().lower(): i.id for i in items if not i.is_deleted}
    inward, outward = {}, {}

    # purchases store the item id
    rows = (PurchaseItem.objects
            .filter(purchase__in=Purchase.objects.filter(deleted=False, status__iexact="POSTED"))
            .values_list("item_master_id", "qty"))
    for item_id, qty in rows:
        inward[item_id] = inward.get(item_id, 0) + qty

    # Sale.objects etc. return only the opened company's vouchers
    sources = (
        (SaleItem.objects.filter(
            sale__in=Sale.objects.filter(deleted=False, status__iexact="Saved")), outward),
        (SalesReturnItem.objects.filter(
            sales_return__in=SalesReturn.objects.filter(deleted=False)), inward),
        (PurchaseReturnItem.objects.filter(
            purchase_return__in=PurchaseReturn.objects.filter(deleted=False)), outward),
    )
    for queryset, total in sources:
        for name, qty in queryset.values_list("item_name", "qty"):
            item_id = ids_by_name.get(name.strip().lower())
            if item_id:
                total[item_id] = total.get(item_id, 0) + qty

    return inward, outward


# 1. DISPLAY all items (active + deleted)
def get_items(request):
    items = list(Item.objects.select_related("group").order_by("id"))
    inward, outward = stock_movement(items)
    return JsonResponse(
        [item_to_dict(i, inward.get(i.id, 0), outward.get(i.id, 0)) for i in items],
        safe=False,
    )


# 2. ADD item
@csrf_exempt
@require_POST
def add_item(request):
    data = json.loads(request.body)

    error = check_item(data)
    if error:
        return JsonResponse({"error": error}, status=400)

    item = Item()
    fill_item(item, data)
    item.save()
    return JsonResponse(item_to_dict(item))


# 3. UPDATE item
@csrf_exempt
@require_POST
def update_item(request, id):
    item = Item.objects.get(id=id)
    # fields that were not sent keep their old values
    data = {**item_to_dict(item), **json.loads(request.body)}

    error = check_item(data, item_id=id)
    if error:
        return JsonResponse({"error": error}, status=400)

    fill_item(item, data)
    item.save()
    return JsonResponse(item_to_dict(item))


# 4. DELETE (move to Deleted Items)
@csrf_exempt
@require_POST
def trash_item(request, id):
    item = Item.objects.get(id=id)
    item.is_deleted = True
    item.save()
    return JsonResponse({"message": "Moved to deleted"})


# 5. RESTORE
@csrf_exempt
@require_POST
def restore_item(request, id):
    item = Item.objects.get(id=id)

    others = Item.objects.filter(is_deleted=False).exclude(id=id)

    duplicate = others.filter(name__iexact=item.name).exists()
    if item.sku:
        duplicate = duplicate or others.filter(sku__iexact=item.sku).exists()

    if duplicate:
        return JsonResponse(
            {"error": "An item with the same name or SKU already exists."},
            status=400,
        )

    if item.group.is_deleted:
        return JsonResponse(
            {"error": "Restore the item group first."}, status=400
        )

    item.is_deleted = False
    item.save()
    return JsonResponse({"message": "Restored"})


# 6. DELETE permanently
@csrf_exempt
@require_POST
def delete_item(request, id):
    Item.objects.get(id=id).delete()
    return JsonResponse({"message": "Deleted"})