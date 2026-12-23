# backend/sale/eway.py
# Builds the JSON file for the e-way bill website: e-Waybill > Generate Bulk
import json
import re
from decimal import Decimal, ROUND_HALF_UP

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from company.models import Company
from company.scoping import current_company
from item.models import Item
from ledger.models import Ledger

from .models import Sale

# GST state codes
STATE_CODES = {
    "jammu and kashmir": 1, "himachal pradesh": 2, "punjab": 3, "chandigarh": 4,
    "uttarakhand": 5, "haryana": 6, "delhi": 7, "rajasthan": 8, "uttar pradesh": 9,
    "bihar": 10, "sikkim": 11, "arunachal pradesh": 12, "nagaland": 13, "manipur": 14,
    "mizoram": 15, "tripura": 16, "meghalaya": 17, "assam": 18, "west bengal": 19,
    "jharkhand": 20, "odisha": 21, "chhattisgarh": 22, "madhya pradesh": 23,
    "gujarat": 24, "dadra and nagar haveli and daman and diu": 26, "maharashtra": 27,
    "karnataka": 29, "goa": 30, "lakshadweep": 31, "kerala": 32, "tamil nadu": 33,
    "puducherry": 34, "andaman and nicobar islands": 35, "telangana": 36,
    "andhra pradesh": 37, "ladakh": 38,
}

# app unit -> e-way bill unit code
UNITS = {"PCS": "PCS", "NOS": "NOS", "KG": "KGS", "GRAM": "GMS", "LTR": "LTR",
         "ML": "MLT", "BOX": "BOX", "SET": "SET", "MTR": "MTR", "DOZEN": "DOZ"}


def rupees(value):
    return Decimal(str(value)).quantize(Decimal("0.01"), ROUND_HALF_UP)


def text(value, size):
    return " ".join(str(value or "").split())[:size]


def build_bill(sale, company, customer, data, hsn_by_name):
    """Returns (bill, None) or (None, error message)."""
    gstin = (company.gstin or "").strip().upper()
    if len(gstin) != 15:
        return None, "Add your 15-character GSTIN in Company Master."

    from_state = STATE_CODES.get((company.state or "").strip().lower())
    to_state = STATE_CODES.get((sale.place_of_supply or "").strip().lower())
    if not from_state:
        return None, "Select your State in Company Master."
    if not to_state:
        return None, "Select Place of Supply in this sale."

    from_pin = str(company.pincode or "").strip()
    to_pin = str(data.get("toPincode") or "").strip()
    if not re.fullmatch(r"\d{6}", from_pin):
        return None, "Add a 6-digit Pincode in Company Master."
    if not re.fullmatch(r"\d{6}", to_pin):
        return None, "Enter the customer's 6-digit Pincode."

    distance = str(data.get("distance") or "").strip()
    if not distance.isdigit() or int(distance) > 4000:
        return None, "Enter the distance in km (0 to 4000)."

    vehicle = re.sub(r"[^A-Z0-9]", "", str(data.get("vehicleNo") or "").upper())
    transporter_id = str(data.get("transporterId") or "").strip().upper()
    if not vehicle and not transporter_id:
        return None, "Enter a Vehicle No. or a Transporter ID."

    doc_no = sale.invoice_no.strip()
    if not re.fullmatch(r"[A-Za-z0-9/-]{1,16}", doc_no):
        return None, "Invoice No. can have only letters, numbers, / and - (max 16)."

    intra = from_state == to_state
    items = []
    total = cgst_total = sgst_total = igst_total = Decimal("0.00")

    for number, row in enumerate(sale.items.all(), start=1):
        hsn = (row.hsn_code or hsn_by_name.get(row.item_name.strip().lower(), "")).strip()
        if not hsn.isdigit():
            return None, f'Add an HSN code for "{row.item_name}".'

        taxable = rupees(row.qty * row.price)
        tax = rupees(taxable * row.tax_rate / 100)
        rate = float(row.tax_rate)
        cgst = rupees(tax / 2) if intra else Decimal("0.00")
        sgst = tax - cgst if intra else Decimal("0.00")
        igst = Decimal("0.00") if intra else tax

        total += taxable
        cgst_total += cgst
        sgst_total += sgst
        igst_total += igst

        items.append({
            "itemNo": number,
            "productName": text(row.item_name, 100),
            "productDesc": text(row.item_name, 100),
            "hsnCode": hsn,
            "quantity": float(row.qty),
            "qtyUnit": UNITS.get((row.unit or "").strip().upper(), "OTH"),
            "taxableAmount": float(taxable),
            "cgstRate": rate / 2 if intra else 0,
            "sgstRate": rate / 2 if intra else 0,
            "igstRate": 0 if intra else rate,
            "cessRate": 0,
            "cessNonAdvol": 0,
        })

    if not items:
        return None, "This sale has no items."

    buyer_gstin = (customer.gstin if customer else "").strip().upper()
    main_hsn = max(items, key=lambda i: i["taxableAmount"])["hsnCode"]
    other = sale.total_amount - (total + cgst_total + sgst_total + igst_total)  # round off

    bill = {
        "userGstin": gstin,
        "supplyType": "O",          # outward
        "subSupplyType": 1,         # supply
        "subSupplyDesc": "",
        "docType": "INV",
        "docNo": doc_no,
        "docDate": sale.invoice_date.strftime("%d/%m/%Y"),
        "transType": 1,             # regular
        "fromGstin": gstin,
        "fromTrdName": text(company.company_name, 100),
        "fromAddr1": text(company.address, 120),
        "fromAddr2": "",
        "fromPlace": text(company.city, 50),
        "fromPincode": int(from_pin),
        "fromStateCode": from_state,
        "actualFromStateCode": from_state,
        "toGstin": buyer_gstin if len(buyer_gstin) == 15 else "URP",
        "toTrdName": text(sale.customer_name, 100),
        "toAddr1": text(sale.address or (customer.address if customer else ""), 120),
        "toAddr2": "",
        "toPlace": text(data.get("toPlace"), 50),
        "toPincode": int(to_pin),
        "toStateCode": to_state,
        "actualToStateCode": to_state,
        "totalValue": float(total),
        "cgstValue": float(cgst_total),
        "sgstValue": float(sgst_total),
        "igstValue": float(igst_total),
        "cessValue": 0,
        "TotNonAdvolVal": 0,
        "OthValue": float(rupees(other)),
        "totInvValue": float(sale.total_amount),
        "transMode": int(data.get("transMode") or 1),
        "transDistance": int(distance),
        "transporterName": text(data.get("transporterName"), 100),
        "transporterId": transporter_id,
        "transDocNo": "",
        "transDocDate": "",
        "vehicleNo": vehicle,
        "vehicleType": "R",
        "mainHsnCode": main_hsn,
        "itemList": items,
    }
    return bill, None


@csrf_exempt
@require_POST
def eway_json(request, pk):
    def error(message, status=400):
        return JsonResponse({"message": message}, status=status)

    sale = Sale.objects.filter(pk=pk, deleted=False).first()
    company = Company.objects.filter(pk=current_company.get()).first()
    if not sale or not company:
        return error("Sale not found in the opened company.", 404)

    try:
        data = json.loads(request.body)
        customer = Ledger.objects.filter(
            name__iexact=sale.customer_name, is_deleted=False).first()
        hsn_by_name = {i.name.strip().lower(): i.hsn
                       for i in Item.objects.filter(is_deleted=False)}
        bill, message = build_bill(sale, company, customer, data, hsn_by_name)
    except (ValueError, TypeError, AttributeError):
        return error("Invalid data.")

    if message:
        return error(message)
    return JsonResponse({"version": "1.0.0621", "billLists": [bill]})