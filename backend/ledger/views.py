import json
from django.db.models import ProtectedError
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from .models import LedgerGroup, Ledger
from decimal import Decimal
from purchase.models import Purchase, PurchaseReturn
from django.views.decorators.http import require_GET
from Payment.models import LedgerEntry as PaymentLedgerEntry
from Receipt.models import LedgerEntry as ReceiptLedgerEntry
from Expense.models import LedgerEntry as ExpenseLedgerEntry
from sale.models import Sale, SalesReturn


def group_to_dict(g):
    return {
        "id": str(g.id),
        "name": g.name,
        "parent": str(g.parent_id) if g.parent_id else None,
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


TEXT_FIELDS = (
    "account_no", "ifsc_code", "upi_id", "branch_address",
    "bank_contact_person", "bank_mobile", "reg_type", "gstin", "pan_no",
    "enterprise_type", "udyam_reg_no", "major_activity", "address",
    "city", "state", "party_mobile", "party_contact_person", "email",
)


def ledger_to_dict(l):
    data = {
        "id": str(l.id),
        "group": str(l.group_id),
        "group_name": l.group.name,
        "short_code": l.short_code,
        "name": l.name,
        "opening_balance": float(l.opening_balance),
        "balance_type": l.balance_type,
        "status": l.status,
        "is_deleted": l.is_deleted,
        "credit_limit": float(l.credit_limit),
        "credit_days": l.credit_days,
    }

    for field in TEXT_FIELDS:
        data[field] = getattr(l, field)

    return data


def check_ledger(data, ledger_id=None):
    """Returns an error message, or None if everything is OK."""
    name = data.get("name", "").strip()
    short_code = data.get("short_code", "").strip()

    if not data.get("group_name", "").strip():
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


def get_group(name):
    """Find the group by name, or create it."""
    group = LedgerGroup.objects.filter(name__iexact=name, is_deleted=False).first()
    return group or LedgerGroup.objects.create(name=name)


def fill_ledger(ledger, data):
    ledger.group = get_group(data["group_name"].strip())
    ledger.short_code = data.get("short_code", "").strip()
    ledger.name = data["name"].strip()
    ledger.opening_balance = data.get("opening_balance") or 0
    ledger.balance_type = data.get("balance_type", "Dr")
    ledger.status = data.get("status", "Active")
    ledger.credit_limit = data.get("credit_limit") or 0
    ledger.credit_days = data.get("credit_days") or 0

    for field in TEXT_FIELDS:
        setattr(ledger, field, data.get(field, ""))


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



def purchase_total_amount(purchase):
    if purchase.physical_total is not None:
        return Decimal(str(purchase.physical_total))

    totals = purchase.totals or {}

    possible_keys = [
        "net",
        "grandTotal",
        "grand_total",
        "grand_total_amount",
        "totalAmount",
        "total_amount",
        "netAmount",
        "net_amount",
        "total",
    ]

    for key in possible_keys:
        value = totals.get(key)
        if value not in (None, ""):
            return Decimal(str(value))

    return Decimal("0.00")


@require_GET
def ledger_statement(request, ledger_id):
    try:
        ledger = Ledger.objects.select_related("group").get(
            id=ledger_id,
            is_deleted=False
        )
    except Ledger.DoesNotExist:
        return JsonResponse({
            "success": False,
            "message": "Ledger not found"
        }, status=404)

    company_id = ledger.company_id
    transactions = []

    # =====================================
    # 1. PURCHASE - SUPPLIER LEDGER CREDIT
    # =====================================
    purchases = Purchase.objects.filter(
        company_id=company_id,
        party_name__iexact=ledger.name,
        deleted=False,
        status__iexact="POSTED"
    ).order_by("date", "id")

    for purchase in purchases:
        amount = purchase_total_amount(purchase)

        if amount <= 0:
            continue

        transactions.append({
            "date": purchase.date.isoformat(),
            "voucherNo": purchase.invoice_no or purchase.inward_no,
            "type": "Purchase",
            "narration": purchase.remark or purchase.party_name,
            "debit": Decimal("0.00"),
            "credit": amount,
            "sortId": str(purchase.id),
        })

    # =====================================
    # 2. PURCHASE RETURN - SUPPLIER DEBIT
    # =====================================
    # Current PurchaseReturn model has party_name,
    # not a Ledger ForeignKey. Match exact ledger name.
    purchase_returns = PurchaseReturn.objects.filter(
        company_id=company_id,
        party_name__iexact=ledger.name,
        deleted=False
    ).order_by("return_date", "id")

    for item in purchase_returns:
        amount = Decimal(str(item.return_amount or 0))

        if amount <= 0:
            continue

        transactions.append({
            "date": item.return_date.isoformat(),
            "voucherNo": item.debit_note_no,
            "type": "Purchase Return",
            "narration": (
                item.remark
                or item.original_invoice_no
                or item.party_name
            ),
            "debit": amount,
            "credit": Decimal("0.00"),
            "sortId": item.id,
        })

    # =====================================
    # 3. PAYMENT LEDGER ENTRIES
    # =====================================
    payment_entries = PaymentLedgerEntry.objects.filter(
        company_id=company_id,
        ledger_id=ledger.id,
        payment__is_deleted=False
    ).select_related("payment").order_by("date", "id")

    for entry in payment_entries:
        transactions.append({
            "date": entry.date.isoformat(),
            "voucherNo": entry.payment.voucher_no,
            "type": "Payment",
            "narration": entry.narration or entry.payment.remark,
            "debit": Decimal(str(entry.debit or 0)),
            "credit": Decimal(str(entry.credit or 0)),
            "sortId": entry.id,
        })

    # =====================================
    # 4. RECEIPT LEDGER ENTRIES
    # =====================================
    receipt_entries = ReceiptLedgerEntry.objects.filter(
        company_id=company_id,
        ledger_id=ledger.id,
        receipt__is_deleted=False
    ).select_related("receipt").order_by("date", "id")

    for entry in receipt_entries:
        transactions.append({
            "date": entry.date.isoformat(),
            "voucherNo": entry.receipt.voucher_no,
            "type": "Receipt",
            "narration": entry.narration or entry.receipt.remark,
            "debit": Decimal(str(entry.debit or 0)),
            "credit": Decimal(str(entry.credit or 0)),
            "sortId": entry.id,
        })

    # =====================================
    # 5. EXPENSE LEDGER ENTRIES
    # =====================================

    expense_entries = ExpenseLedgerEntry.objects.filter(
            company_id=company_id,
            ledger_id=ledger.id,
            expense__is_deleted=False
    ).select_related(
            "expense"
    ).order_by("date", "id")

    for entry in expense_entries:

            transactions.append({
                "date": entry.date.isoformat(),
                "type": "Expense",
                "voucherNo": entry.expense.voucher_no,
                "narration": (
                    entry.narration
                    or f"Expense - {entry.expense.voucher_no}"
                ),
                "debit": Decimal(str(entry.debit or 0)),
                "credit": Decimal(str(entry.credit or 0)),
                "sortId": entry.id,
            })

    # =====================================
    # SALES - CUSTOMER LEDGER DEBIT
    # =====================================
    sales = Sale.objects.filter(
        company_id=company_id,
        customer_name__iexact=ledger.name,
        deleted=False,
        status__iexact="Saved"
    ).order_by("invoice_date", "id")

    for sale in sales:
        amount = Decimal(str(sale.total_amount or 0))

        if amount <= 0:
            continue

        transactions.append({
            "date": sale.invoice_date.isoformat(),
            "voucherNo": sale.invoice_no,
            "type": "Sales",
            "narration": sale.remark or sale.customer_name,
            "debit": amount,
            "credit": Decimal("0.00"),
            "sortId": sale.id,
        })


    # =====================================
    # SALES RETURN - CUSTOMER LEDGER CREDIT
    # =====================================
    sales_returns = SalesReturn.objects.filter(
        company_id=company_id,
        customer_name__iexact=ledger.name,
        deleted=False
    ).order_by("return_date", "id")

    for item in sales_returns:
        amount = Decimal(str(item.return_amount or 0))

        if amount <= 0:
            continue

        transactions.append({
            "date": item.return_date.isoformat(),
            "voucherNo": item.credit_note_no,
            "type": "Sales Return",
            "narration": (
                item.remark
                or item.original_invoice_no
                or item.customer_name
            ),
            "debit": Decimal("0.00"),
            "credit": amount,
            "sortId": item.id,
        })

    # =====================================
    # SORT ALL TRANSACTIONS BY DATE
    # (after every type has been added)
    # =====================================
    transactions.sort(
        key=lambda row: (row["date"], str(row["sortId"]))
    )

    # =====================================
    # 6. OPENING BALANCE
    # =====================================
    opening_balance = Decimal(str(ledger.opening_balance or 0))
    opening_type = ledger.balance_type or "Dr"

    # Dr = positive, Cr = negative
    opening_signed = (
        opening_balance
        if opening_type == "Dr"
        else -opening_balance
    )

    running_balance = opening_signed

    # =====================================
    # 7. RUNNING BALANCE + TOTALS
    # =====================================

    total_debit = Decimal("0.00")
    total_credit = Decimal("0.00")

    response_transactions = []

    for row in transactions:

        debit = Decimal(str(row["debit"] or 0))
        credit = Decimal(str(row["credit"] or 0))

        total_debit += debit
        total_credit += credit

        running_balance += debit - credit

        balance_type = "Dr" if running_balance >= 0 else "Cr"

        response_transactions.append({
            "date": row["date"],
            "voucherNo": row["voucherNo"],
            "type": row["type"],
            "narration": row["narration"],
            "debit": float(debit),
            "credit": float(credit),
            "runningBalance": float(abs(running_balance)),
            "runningBalanceType": balance_type,
        })

    # =====================================
    # 8. CLOSING BALANCE
    # =====================================
    closing_type = "Dr" if running_balance >= 0 else "Cr"
    closing_balance = abs(running_balance)

    return JsonResponse({
    "success": True,

    "ledger": {
        "id": str(ledger.id),
        "name": ledger.name,
        "group": ledger.group.name,
        "openingBalance": float(opening_balance),
        "openingBalanceType": opening_type,
    },

    "transactions": response_transactions,

    "summary": {
        "totalDebit": float(total_debit),
        "totalCredit": float(total_credit),
        "closingBalance": float(closing_balance),
        "closingBalanceType": closing_type,
    }
})