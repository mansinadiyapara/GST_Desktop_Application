
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from company.scoping import current_company

from purchase.models import Purchase, PurchaseReturn
from sale.models import Sale, SalesReturn


# =====================================================
# JSON SAFE HELPERS
# =====================================================

def json_id(value):
    if value is None:
        return None

    return str(value)


def format_date(value):
    if value is None:
        return None

    if hasattr(value, "isoformat"):
        return value.isoformat()

    return str(value)


# =====================================================
# ITEM ROW
# =====================================================

def item_row(name, qty, unit, price, tax):
    return {
        "name": name,
        "qty": float(qty or 0),
        "unit": unit,
        "price": float(price or 0),
        "tax": float(tax or 0),
    }


# =====================================================
# RETURN ITEMS
# =====================================================

def return_items(entry):

    return [
        item_row(
            i.item_name,
            i.qty,
            i.unit,
            i.price,
            i.tax_rate
        )
        for i in entry.items.all()
    ]


# =====================================================
# TRANSACTION SOURCES
# =====================================================

SOURCES = {

    "purchase": (
        Purchase,
        "invoice_no",
        "date",
        "party_name",
        lambda e: (e.totals or {}).get("net", 0),

        lambda e: [
            item_row(
                i.name,
                i.qty,
                i.unit,
                i.price,
                i.tax
            )
            for i in e.items.all()
        ],
    ),

    "purchase_return": (
        PurchaseReturn,
        "debit_note_no",
        "return_date",
        "party_name",
        lambda e: e.return_amount,
        return_items,
    ),

    "sale": (
        Sale,
        "invoice_no",
        "invoice_date",
        "customer_name",
        lambda e: e.total_amount,
        return_items,
    ),

    "sales_return": (
        SalesReturn,
        "credit_note_no",
        "return_date",
        "customer_name",
        lambda e: e.return_amount,
        return_items,
    ),
}


# =====================================================
# TRANSACTION LIST API
# =====================================================

class TransactionListAPI(APIView):

    """
    GET /api/transactions/
    GET /api/transactions/?type=sale
    GET /api/transactions/?type=purchase
    """

    def get(self, request):

        if current_company.get() is None:
            raise ValidationError({
                "detail": "Open a company first"
            })

        wanted = request.query_params.get("type")

        if wanted and wanted not in SOURCES:
            raise ValidationError({
                "detail": "Unknown transaction type"
            })

        rows = []

        for (
            kind,
            (model, number, date_field, party, amount, items)
        ) in SOURCES.items():

            if wanted and kind != wanted:
                continue

            queryset = (
                model.objects
                .filter(deleted=False)
                .prefetch_related("items")
            )

            for entry in queryset:

                transaction_date = getattr(
                    entry,
                    date_field
                )

                rows.append({

                    "id": json_id(entry.pk),

                    "type": kind,

                    "number": getattr(
                        entry,
                        number
                    ),

                    "date": format_date(
                        transaction_date
                    ),

                    "party": getattr(
                        entry,
                        party
                    ),

                    "amount": float(
                        amount(entry) or 0
                    ),

                    "items": items(entry),

                })

        # Newest first.
        # Use string ID instead of raw MongoDB ObjectId.
        rows.sort(
            key=lambda r: (
                r["date"] or "",
                r["id"] or ""
            ),
            reverse=True
        )

        return Response(rows)
