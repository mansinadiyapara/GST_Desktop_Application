from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from company.scoping import current_company
from purchase.models import Purchase, PurchaseReturn
from sale.models import Sale, SalesReturn


def item_row(name, qty, unit, price, tax):
    return {"name": name, "qty": qty, "unit": unit, "price": price, "tax": tax}


def return_items(entry):
    # Sale, PurchaseReturn and SalesReturn items use the same field names
    return [
        item_row(i.item_name, i.qty, i.unit, i.price, i.tax_rate)
        for i in entry.items.all()
    ]


# type -> (model, number field, date field, party field, amount, items)
SOURCES = {
    "purchase": (
        Purchase, "invoice_no", "date", "party_name",
        lambda e: (e.totals or {}).get("net", 0),
        lambda e: [
            item_row(i.name, i.qty, i.unit, i.price, i.tax)
            for i in e.items.all()
        ],
    ),
    "purchase_return": (
        PurchaseReturn, "debit_note_no", "return_date", "party_name",
        lambda e: e.return_amount,
        return_items,
    ),
    "sale": (
        Sale, "invoice_no", "invoice_date", "customer_name",
        lambda e: e.total_amount,
        return_items,
    ),
    "sales_return": (
        SalesReturn, "credit_note_no", "return_date", "customer_name",
        lambda e: e.return_amount,
        return_items,
    ),
}


class TransactionListAPI(APIView):
    """GET /api/transactions/            -> all entries
    GET /api/transactions/?type=sale     -> only one type"""

    def get(self, request):
        if current_company.get() is None:
            raise ValidationError({"detail": "Open a company first"})

        wanted = request.query_params.get("type")
        if wanted and wanted not in SOURCES:
            raise ValidationError({"detail": "Unknown transaction type"})

        rows = []

        for kind, (model, number, date, party, amount, items) in SOURCES.items():
            if wanted and kind != wanted:
                continue

            for entry in model.objects.filter(deleted=False).prefetch_related("items"):
                rows.append({
                    "id": entry.id,
                    "type": kind,
                    "number": getattr(entry, number),
                    "date": getattr(entry, date),
                    "party": getattr(entry, party),
                    "amount": float(amount(entry) or 0),
                    "items": items(entry),
                })

        # newest first
        rows.sort(key=lambda r: (r["date"], r["id"]), reverse=True)

        return Response(rows)