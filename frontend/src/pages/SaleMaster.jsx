import React, { useEffect, useMemo, useRef, useState } from "react";
import api from "../api/axios";
import { toast } from "react-toastify";
import EWayBillModal from "./EWayBillModal";
import { useCompany } from "../context/CompanyContext";
import "../css/SaleMaster.css";

/* =====================================================
   GST CONFIGURATION
===================================================== */

const COMPANY_STATE = "Gujarat";

const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar",
  "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh",
  "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh",
  "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland",
  "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi",
  "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];

/* =====================================================
   COMMON HELPERS
===================================================== */

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const round2 = (value) =>
  Number(Number(value || 0).toFixed(2));

const today = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

const asList = (data) =>
  Array.isArray(data) ? data : data?.results || [];

const showDate = (iso) => {
  if (!iso) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return `${d}/${m}/${y.slice(2)}`;
};

const toISODate = (text) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(text || "");
  if (!match) return "";

  const [, d, m, y] = match;
  const date = new Date(Date.UTC(2000 + Number(y), m - 1, d));

  return date.getUTCDate() === Number(d) &&
    date.getUTCMonth() === m - 1
    ? `20${y}-${m}-${d}`
    : "";
};

const maskDate = (value) => {
  const digits = value.replace(/\D/g, "").slice(0, 6);

  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
    .filter(Boolean)
    .join("/");
};

const addDays = (iso, days) => {
  if (!iso) return "";

  const d = new Date(iso);
  d.setUTCDate(d.getUTCDate() + Number(days || 0));

  return d.toISOString().slice(0, 10);
};

const daysBetween = (from, to) =>
  Math.round((new Date(to) - new Date(from)) / 86400000);

function nextNumber(prefix, start, pad, values) {
  const highest = values.reduce((max, value) => {
    const number = parseInt(String(value).replace(/\D/g, ""), 10);

    return Number.isNaN(number) ? max : Math.max(max, number);
  }, start - 1);

  return `${prefix}${String(highest + 1).padStart(pad, "0")}`;
}

/* =====================================================
   GST CALCULATION
===================================================== */

function getTaxType(placeOfSupply) {
  if (!placeOfSupply) return "NONE";

  return placeOfSupply.trim().toLowerCase() ===
    COMPANY_STATE.trim().toLowerCase()
    ? "INTRA"
    : "INTER";
}

function calculateLine(item, taxType = "NONE") {
  const qty = Number(item.qty || 0);
  const price = Number(item.price || 0);
  const rate = Number(item.taxRate || 0);

  const taxable = round2(qty * price);
  const tax = round2(taxable * rate / 100);

  let cgst = 0;
  let sgst = 0;
  let igst = 0;

  if (taxType === "INTRA") {
    cgst = round2(tax / 2);
    sgst = round2(tax - cgst);
  } else if (taxType === "INTER") {
    igst = tax;
  }

  return {
    taxable,
    tax,
    cgst,
    sgst,
    igst,
    total: round2(taxable + tax),
  };
}

function computeTotals(items, taxType = "NONE") {
  return items.reduce(
    (acc, item) => {
      const line = calculateLine(item, taxType);

      acc.taxable += line.taxable;
      acc.tax += line.tax;
      acc.cgst += line.cgst;
      acc.sgst += line.sgst;
      acc.igst += line.igst;
      acc.total += line.total;

      if (item.itemName.trim() && Number(item.qty) > 0) {
        acc.count += 1;
      }

      return acc;
    },
    {
      taxable: 0,
      tax: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      total: 0,
      count: 0,
    }
  );
}

const roundOffOf = (form, totals) =>
  form.autoRoundOff
    ? Math.round(totals.total) - totals.total
    : Number(form.roundOff || 0);

const blankItem = (defaultRate = 0) => ({
  id: `new-${Date.now()}-${Math.random()}`,
  itemName: "",
  qty: 1,
  unit: "NOS",
  price: 0,
  taxRate: defaultRate,
  hsnCode: "",
});

const errorText = (error, fallback) => {
  const data = error.response?.data;

  if (data && typeof data === "object") {
    const message = Object.entries(data)
      .map(([field, messages]) => {
        const text = Array.isArray(messages)
          ? messages.map((m) =>
              typeof m === "object" ? JSON.stringify(m) : m
            ).join(", ")
          : typeof messages === "object"
            ? JSON.stringify(messages)
            : messages;

        return field === "message" || field === "detail"
          ? text
          : `${field}: ${text}`;
      })
      .filter(Boolean)
      .join(" | ");

    return message || fallback;
  }

  return error.message || fallback;
};

// Supports both flat and nested ledger-group fields returned by Django.
const getGroupLabel = (value) => {
  if (value == null) return "";

  if (typeof value === "object") {
    return (
      value.group_name ??
      value.ledger_group_name ??
      value.name ??
      value.title ??
      value.label ??
      value.group?.group_name ??
      value.group?.name ??
      value.ledger_group?.group_name ??
      value.ledger_group?.name ??
      ""
    );
  }

  return value;
};

const groupName = (ledger) => {
  if (!ledger || typeof ledger !== "object") return "";

  const group =
    ledger.ledger_group_name ??
    ledger.group_name ??
    ledger.groupName ??
    ledger.under_group_name ??
    ledger.under_group ??
    ledger.underGroup ??
    ledger.ledger_group ??
    ledger.under ??
    ledger.group ??
    "";

  return String(getGroupLabel(group))
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
};

// Match only the actual Sale/Sales group, not Sales Return or other groups.
const isSalesLedger = (ledger) => {
  const group = groupName(ledger);
  return group === "sale" || group === "sales";
};

// Party Ledger dropdown: show only Sundry Creditors and Sundry Debtors.
const isPartyLedger = (ledger) => {
  const group = groupName(ledger);
  return group === "sundry creditors" || group === "sundry debtors";
};

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

/* =====================================================
   DJANGO API MAPPING
===================================================== */

const itemFromApi = (i) => ({
  id: i.id,
  itemName: i.item_name,
  qty: Number(i.qty),
  unit: i.unit || "NOS",
  price: Number(i.price),
  taxRate: Number(i.tax_rate),
  hsnCode: i.hsn_code || "",
});

const itemToApi = (item, taxType) => {
  const line = calculateLine(item, taxType);

  return {
    item_name: item.itemName.trim(),
    qty: Number(item.qty || 0),
    unit: item.unit || "NOS",
    price: round2(item.price),
    tax_rate: round2(item.taxRate),
    hsn_code: item.hsnCode || "",
    taxable_amount: line.taxable,
    tax_amount: line.tax,
    cgst_amount: line.cgst,
    sgst_amount: line.sgst,
    igst_amount: line.igst,
    total_amount: line.total,
  };
};

const saleFromApi = (r) => ({
  id: r.id,
  date: r.invoice_date,
  invoiceRef: r.invoice_ref,
  invoiceNo: r.invoice_no,
  customer: r.customer_name,
  amount: Number(r.total_amount || 0),
  customerRef: r.customer_ref || "",
  status: r.status || "Saved",
  deleted: r.deleted,

  form: {
    invoiceRef: r.invoice_ref,
    invoiceNo: r.invoice_no,
    invoiceDate: r.invoice_date,
    creditDays: String(r.credit_days ?? 0),
    dueDate: r.due_date || "",
    customer: r.customer_name,
    cashInvoice: r.cash_invoice,
    salesLedger: r.sales_ledger || "Local Sales",
    placeOfSupply: r.place_of_supply || "",
    address: r.address || "",
    customerRef: r.customer_ref || "",
    remark: r.remark || "",
    autoRoundOff: r.auto_round_off,
    roundOff: Number(r.round_off || 0),
    items: (r.items || []).map(itemFromApi),
  },
});

const saleToApi = (form, totals, roundOff, grandTotal, taxType) => ({
  invoice_ref: form.invoiceRef.trim(),
  invoice_no: form.invoiceNo.trim(),
  invoice_date: form.invoiceDate,
  credit_days: Number(form.creditDays || 0),
  due_date: form.dueDate || null,
  customer_name: form.customer.trim(),
  cash_invoice: form.cashInvoice,
  sales_ledger: form.salesLedger,
  place_of_supply: form.placeOfSupply,
  address: form.address || "",
  customer_ref: form.customerRef || "",
  remark: form.remark || "",
  auto_round_off: form.autoRoundOff,
  round_off: round2(roundOff),
  taxable_amount: round2(totals.taxable),
  tax_amount: round2(totals.tax),
  cgst_amount: round2(totals.cgst),
  sgst_amount: round2(totals.sgst),
  igst_amount: round2(totals.igst),
  total_amount: round2(grandTotal),
  status: "Saved",

  items: form.items
    .filter((item) => item.itemName.trim())
    .map((item) => itemToApi(item, taxType)),
});

// server field name -> form field
const API_FIELDS = {
  customer_name: "customer",
  place_of_supply: "placeOfSupply",
  invoice_date: "invoiceDate",
  invoice_no: "invoiceNo",
  invoice_ref: "invoiceRef",
  credit_days: "creditDays",
  due_date: "dueDate",
  customer_ref: "customerRef",
  round_off: "roundOff",
};

const ERROR_WORDS = [
  [/invoice no.*(exist|unique)/i, "invoiceNo"],
  [/invoice ref.*(exist|unique)/i, "invoiceRef"],
];

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

// finds which inputs a server error message is about
const serverFieldErrors = (message) => {
    const found = {};

    String(message)
        .split(" | ")
        .forEach((part) => {
            const name = /^(\w+):/.exec(part)?.[1];
            if (API_FIELDS[name]) found[API_FIELDS[name]] = true;

            ERROR_WORDS.forEach(([pattern, field]) => {
                if (pattern.test(part)) found[field] = true;
            });
        });

    return found;
};

/* =====================================================
   PRINT INVOICE
===================================================== */

// 1234.5 -> "Rupees One Thousand Two Hundred Thirty Four and Fifty Paise Only"
function amountInWords(amount) {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen",
    "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (n) =>
    n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]} ${ones[n % 10]}`.trim();

  // Indian system: crore, lakh, thousand, hundred
  const words = (n) => {
    const parts = [];
    if (n >= 10000000) parts.push(`${words(Math.floor(n / 10000000))} Crore`);
    if (n % 10000000 >= 100000) parts.push(`${two(Math.floor((n % 10000000) / 100000))} Lakh`);
    if (n % 100000 >= 1000) parts.push(`${two(Math.floor((n % 100000) / 1000))} Thousand`);
    if (n % 1000 >= 100) parts.push(`${ones[Math.floor((n % 1000) / 100)]} Hundred`);
    if (n % 100) parts.push(two(n % 100));
    return parts.join(" ");
  };

  const paise = Math.round(Math.abs(amount) * 100);
  const rupees = Math.floor(paise / 100);
  const rest = paise % 100;

  return `Rupees ${words(rupees) || "Zero"}${rest ? ` and ${two(rest)} Paise` : ""} Only`;
}

// one row per HSN code + GST rate
function hsnSummary(items, taxType) {
  const rows = {};

  items.forEach((item) => {
    const line = calculateLine(item, taxType);
    const key = `${item.hsnCode || "-"}|${item.taxRate}`;
    const row = (rows[key] ||= {
      hsn: item.hsnCode || "-", rate: item.taxRate,
      taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0,
    });

    ["taxable", "cgst", "sgst", "igst", "tax"].forEach((k) => {
      row[k] += line[k];
    });
  });

  return Object.values(rows);
}

async function printSale(sale, companyId) {
  // open first: a window opened after "await" gets blocked
  const win = window.open("", "_blank");

  if (!win) {
    toast.error("Please allow pop-ups to print the invoice.");
    return;
  }

  win.document.write("<p>Preparing invoice...</p>");

  let company = {};

  try {
    if (companyId) {
      company = (await api.get(`companies/${companyId}/`)).data;
    }
  } catch (error) {
    console.error("Company load error:", error);
    toast.error("Company details could not be loaded. Seller details may be missing.");
  }

  const f = sale.form;
  const e = escapeHtml;
  const taxType = getTaxType(f.placeOfSupply);
  const t = computeTotals(f.items, taxType);
  const roundOff = sale.amount - t.total;

  const title =
    company.registrationType === "Composition" ? "Bill of Supply"
      : company.registrationType === "Unregistered" ? "Invoice"
        : "Tax Invoice";

  const taxHeads =
    taxType === "INTRA" ? [["CGST", "cgst"], ["SGST", "sgst"]]
      : taxType === "INTER" ? [["IGST", "igst"]]
        : [];

  const image = (src, cls) =>
    src ? `<img class="${cls}" src="${e(src)}" alt="" />` : "";

  const itemRows = f.items.map((item, index) => {
    const line = calculateLine(item, taxType);

    return `
      <tr>
        <td><span class="num">${index + 1}</span></td>
        <td><b>${e(item.itemName)}</b><small>HSN ${e(item.hsnCode || "-")}</small></td>
        <td class="r">${e(item.qty)} ${e(item.unit)}</td>
        <td class="r">${money(item.price)}</td>
        <td class="r">${e(item.taxRate)}%</td>
        <td class="r">${money(line.taxable)}</td>
        <td class="r"><b>${money(line.total)}</b></td>
      </tr>`;
  }).join("");

  const summaryRows = hsnSummary(f.items, taxType).map((row) => `
    <tr>
      <td>${e(row.hsn)}</td>
      <td class="r">${e(row.rate)}%</td>
      <td class="r">${money(row.taxable)}</td>
      ${taxHeads.map(([, key]) => `<td class="r">${money(row[key])}</td>`).join("")}
      <td class="r">${money(row.tax)}</td>
    </tr>`).join("");

  const totalRow = (label, value) =>
    `<div class="line"><span>${label}</span><span>${money(value)}</span></div>`;

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title} ${e(sale.invoiceNo)}</title>
  <style>
    @page { size: A4; margin: 8mm; }
    * { box-sizing: border-box; margin: 0; padding: 0;
        -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: "Segoe UI", Arial, sans-serif; font-size: 12px; color: #1f2937; }
    .sheet { border-left: 10px solid #0f766e; padding: 4px 0 4px 18px; }

    .head { display: flex; justify-content: space-between; gap: 16px; }
    .seller { display: flex; gap: 12px; }
    .logo { max-width: 80px; max-height: 70px; object-fit: contain; }
    .seller h1 { font-size: 22px; color: #0f766e; }
    .muted { color: #6b7280; line-height: 1.6; }

    .ticket { background: #0f766e; color: #fff; border-radius: 0 0 0 28px;
              padding: 12px 20px; text-align: right; min-width: 210px; }
    .ticket span { display: block; font-size: 10px; letter-spacing: 3px; text-transform: uppercase; }
    .ticket strong { display: block; font-size: 20px; margin: 2px 0; }

    .cards { display: flex; gap: 10px; margin: 16px 0; }
    .card { flex: 1; background: #f0fdfa; border-radius: 10px; padding: 10px 12px; line-height: 1.6; }
    .card h3 { font-size: 10px; letter-spacing: 2px; color: #0f766e; text-transform: uppercase; }

    table { width: 100%; border-collapse: collapse; }
    th { text-align: left; font-size: 10px; letter-spacing: 1px; text-transform: uppercase;
         color: #0f766e; border-top: 2px solid #0f766e; border-bottom: 2px solid #0f766e; padding: 7px 6px; }
    td { padding: 7px 6px; border-bottom: 1px dashed #cbd5e1; vertical-align: top; }
    tr { break-inside: avoid; }
    td small { display: block; color: #6b7280; }
    .r { text-align: right; }
    .num { display: inline-block; width: 20px; height: 20px; border-radius: 50%;
           background: #ccfbf1; text-align: center; line-height: 20px; font-size: 10px; }

    .bottom { display: flex; gap: 20px; margin-top: 16px; align-items: flex-start; break-inside: avoid; }
    .left { flex: 1; }
    .summary th, .summary td { font-size: 10px; padding: 4px 6px; }
    .words { margin-top: 10px; border: 1px dashed #0f766e; border-radius: 8px; padding: 8px 10px; }
    .totals { width: 250px; }
    .line { display: flex; justify-content: space-between; padding: 4px 10px; }
    .grand { background: #0f766e; color: #fff; border-radius: 10px; padding: 10px;
             display: flex; justify-content: space-between; font-size: 17px; font-weight: 700; margin-top: 6px; }

    .sign { display: flex; justify-content: space-between; align-items: flex-end;
            margin-top: 28px; break-inside: avoid; }
    .stamp, .signature { max-width: 110px; max-height: 70px; object-fit: contain; }
    .signbox { text-align: center; min-width: 200px; }
    .signbox p { border-top: 1px solid #1f2937; padding-top: 4px; margin-top: 4px; }
    .thanks { text-align: center; margin-top: 18px; color: #0f766e; letter-spacing: 3px; font-size: 11px; }
  </style>
</head>
<body>
  <div class="sheet">

    <div class="head">
      <div class="seller">
        ${image(company.logo, "logo")}
        <div>
          <h1>${e(company.companyName)}</h1>
          <div class="muted">
            ${e([company.address, company.city, company.state, company.pincode].filter(Boolean).join(", "))}<br />
            ${e([company.contact, company.email].filter(Boolean).join(" | "))}<br />
            ${company.gstin ? `GSTIN: <b>${e(company.gstin)}</b>` : ""}
          </div>
        </div>
      </div>

      <div class="ticket">
        <span>${title}</span>
        <strong>${e(sale.invoiceNo)}</strong>
        ${e(showDate(sale.date))}
      </div>
    </div>

    <div class="cards">
      <div class="card">
        <h3>Billed To</h3>
        <b>${e(f.customer)}</b><br />
        ${e(f.address).replace(/\n/g, "<br />")}
      </div>
      <div class="card">
        <h3>Supply</h3>
        Place: <b>${e(f.placeOfSupply)}</b><br />
        Payment: ${f.cashInvoice ? "Cash" : "Credit"}
        ${f.dueDate ? `<br />Due Date: ${e(showDate(f.dueDate))}` : ""}
      </div>
      <div class="card">
        <h3>Reference</h3>
        Ref: ${e(sale.invoiceRef)}
        ${f.customerRef ? `<br />PO No: ${e(f.customerRef)}` : ""}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>#</th><th>Item</th><th class="r">Qty</th><th class="r">Price</th>
          <th class="r">GST</th><th class="r">Taxable</th><th class="r">Amount</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>

    <div class="bottom">
      <div class="left">
        <table class="summary">
          <thead>
            <tr>
              <th>HSN</th><th class="r">Rate</th><th class="r">Taxable</th>
              ${taxHeads.map(([label]) => `<th class="r">${label}</th>`).join("")}
              <th class="r">Tax</th>
            </tr>
          </thead>
          <tbody>${summaryRows}</tbody>
        </table>

        <div class="words">${amountInWords(sale.amount)}</div>
        ${f.remark ? `<p class="muted">Note: ${e(f.remark)}</p>` : ""}
        ${company.registrationType === "Composition"
          ? `<p class="muted">Composition taxable person, not eligible to collect tax on supplies.</p>`
          : ""}
      </div>

      <div class="totals">
        ${totalRow("Taxable", t.taxable)}
        ${taxHeads.map(([label, key]) => totalRow(label, t[key])).join("")}
        ${totalRow("Round Off", roundOff)}
        <div class="grand"><span>Total</span><span>₹ ${money(sale.amount)}</span></div>
      </div>
    </div>

    <div class="sign">
      <div class="signbox">${image(company.stamp, "stamp")}<p>Company Stamp</p></div>
      <div class="signbox">
        ${image(company.signature, "signature")}
        <p>Authorised Signatory<br />for ${e(company.companyName)}</p>
      </div>
    </div>

    <div class="thanks">THANK YOU FOR YOUR BUSINESS</div>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();

  // wait for logo, stamp and signature before printing
  await Promise.all(
    Array.from(win.document.images).map((img) =>
      img.complete
        ? null
        : new Promise((done) => { img.onload = img.onerror = done; })
    )
  );

  setTimeout(() => {
    try {
      win.print();
      toast.success("Invoice is ready to print.");
    } catch (error) {
      console.error("Print error:", error);
      toast.error("Unable to print invoice.");
    }
  }, 300);
}

/* =====================================================
   SVG ICONS
===================================================== */

const svgProps = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

const IconEye = () => (
  <svg {...svgProps}>
    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const IconPrint = () => (
  <svg {...svgProps}>
    <path d="M6 9V2h12v7" />
    <path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2" />
    <path d="M6 14h12v8H6z" />
  </svg>
);

const IconTruck = () => (
  <svg {...svgProps}>
    <path d="M1 3h15v13H1z" />
    <path d="M16 8h4l3 3v5h-7V8z" />
    <circle cx="5.5" cy="18.5" r="2.5" />
    <circle cx="18.5" cy="18.5" r="2.5" />
  </svg>
);

const IconPencil = () => (
  <svg {...svgProps}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
  </svg>
);

const IconTrash = () => (
  <svg {...svgProps}>
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M19 6l-1 14H6L5 6" />
    <path d="M10 11v6M14 11v6" />
  </svg>
);

const IconRestore = () => (
  <svg {...svgProps}>
    <path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

/* =====================================================
   DATE BOX (dd/mm/yy)
===================================================== */

function DateInput({ value, onChange, disabled, hasError }) {
  const [text, setText] = useState(showDate(value));
  const picker = useRef(null);

  useEffect(() => {
    setText((current) =>
      toISODate(current) === (value || "") ? current : showDate(value)
    );
  }, [value]);

  return (
    <span style={{ display: "flex", alignItems: "center", gap: 4, position: "relative" }}>
      <input
        type="text"
        inputMode="numeric"
        placeholder="dd/mm/yy"
        value={text}
        disabled={disabled}
        style={{
          flex: 1,
          minWidth: 0,
          ...(text.length === 8 && !toISODate(text)
            ? { borderColor: "#dc2626" }
            : {}),
          ...errorBorder(hasError),
        }}
        onChange={(e) => {
          const next = maskDate(e.target.value);
          setText(next);
          onChange(toISODate(next));
        }}
      />

      {!disabled && (
        <button
          type="button"
          title="Open calendar"
          style={{
            background: "none",
            border: "none",
            padding: 0,
            cursor: "pointer",
            display: "inline-flex",
            color: "#64748b",
          }}
          onClick={() => picker.current?.showPicker()}
        >
          <svg {...svgProps}>
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
        </button>
      )}

      <input
        ref={picker}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        style={{
          position: "absolute",
          right: 0,
          bottom: 0,
          width: 1,
          height: 1,
          minHeight: 0,
          padding: 0,
          border: 0,
          opacity: 0,
          pointerEvents: "none",
        }}
      />
    </span>
  );
}

function SaleHistory({ hover, sales, customer, invoiceNo }) {
  const { name, rect } = hover;
  const key = name.trim().toLowerCase();

  // every earlier sale of this item, newest first
  const all = sales
    .filter((s) => s.invoiceNo !== invoiceNo)
    .map((s) => ({
      sale: s,
      line: s.form.items.find((i) => i.itemName.trim().toLowerCase() === key),
    }))
    .filter((e) => e.line)
    .sort((a, b) =>
      String(b.sale.date).localeCompare(String(a.sale.date)) || b.sale.id - a.sale.id
    );

  const own = all.filter((e) => e.sale.customer === customer);
  const entries = (own.length ? own : all).slice(0, 3);

  const heading = own.length
    ? `Last sales to ${customer}`
    : customer
      ? `No sales to ${customer}. Last sales to others`
      : "Last sales";

  const width = 320;
  const left = rect.right + width + 8 > window.innerWidth
    ? Math.max(8, rect.left - width - 4)
    : rect.right + 4;
  // grow upwards from the hovered line; go down only when there is no room above
  const position = rect.bottom > 250
    ? { bottom: Math.max(8, window.innerHeight - rect.bottom) }
    : { top: Math.max(8, rect.top) };

  return (
    <div
      style={{
        position: "fixed", left, ...position, width, zIndex: 2000,
        background: "#fcfcfc", color: "#1f1f1f", padding: 6,
        border: "1px solid #e5e5e5", borderRadius: 8,
        boxShadow: "0 8px 24px rgba(0,0,0,.14)",
        pointerEvents: "none", textAlign: "left",
      }}
    >
      <div style={{ padding: "6px 10px", fontSize: 12, color: "#666", borderBottom: "1px solid #eee" }}>
        <strong>{name}</strong><br />{heading}
      </div>

      {entries.length === 0 && (
        <div style={{ padding: 10, fontSize: 13 }}>No previous sale.</div>
      )}

      {entries.map(({ sale, line }) => (
        <div key={sale.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 10px" }}>
          <div>
            <div style={{ fontSize: 14 }}>{sale.customer}</div>
            <div style={{ fontSize: 12, color: "#666" }}>
              {showDate(sale.date)} · {sale.invoiceNo}
            </div>
          </div>
          <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
            <div style={{ fontSize: 14 }}>₹{money(line.price)}</div>
            <div style={{ fontSize: 12, color: "#666" }}>
              Qty {line.qty} · {line.taxRate}% GST
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* =====================================================
   ITEMS TABLE
===================================================== */

function ItemsTable({
  items,
  readOnly,
  onChange,
  onNameChange,
  onRemove,
  itemOptions,
  taxType,
  gstRateOptions,
  sales,
  customer,
  invoiceNo,
  errors,
}) {
  const [hover, setHover] = useState(null); // history popup: { name, rect }
  const [search, setSearch] = useState(null); // open item list: { index, rect, active }

  const matches = search
    ? itemOptions.filter((option) =>
        option.name
          .toLowerCase()
          .includes((items[search.index]?.itemName || "").trim().toLowerCase())
      )
    : [];

  const showHistory = (event, name) =>
    setHover({ name, rect: event.currentTarget.getBoundingClientRect() });

  const openSearch = (event, index) => {
    setHover(null);
    const input = event.target;
    setSearch({ index, input, rect: input.getBoundingClientRect(), active: -1 });
  };

  const closeSearch = () => {
    setSearch(null);
    setHover(null);
  };

  const pickItem = (name) => {
    onNameChange(search.index, name);
    closeSearch();
  };

  // arrow keys move in the list, Enter selects, Escape closes
  const onSearchKey = (event) => {
    if (!search || !matches.length) return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const active = Math.max(0, Math.min(search.active + step, matches.length - 1));
      setSearch({ ...search, active });
      document.getElementById(`sr-option-${active}`)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      // the highlighted item, or else the best match for the typed text
      const typed = (items[search.index]?.itemName || "").trim().toLowerCase();
      const option =
        matches[search.active] ||
        (typed && (matches.find((m) => m.name.toLowerCase() === typed) || matches[0]));

      if (option) {
        event.preventDefault();
        event.nativeEvent.itemPicked = true;
        pickItem(option.name);
      }
    } else if (event.key === "Escape") {
      event.stopPropagation();
      closeSearch();
    }
  };

  // the list is position: fixed, so move it along when the page scrolls
  useEffect(() => {
    if (!search) return;

    const onScroll = (event) => {
      if (event.target.id === "sr-item-list") return;

      setHover(null);
      setSearch((current) =>
        current && { ...current, rect: current.input.getBoundingClientRect() }
      );
    };

    window.addEventListener("scroll", onScroll, true);
    return () => window.removeEventListener("scroll", onScroll, true);
  }, [Boolean(search)]);

  // open the list upwards (downwards only when there is almost no room above)
  const openUp = search && search.rect.top > 130;

  return (
    <div className="sr-table-wrap sr-items-wrap">
      <table className="sr-table sr-items-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Item Name</th>
            <th>Qty</th>
            <th>Unit</th>
            <th>Price/Unit</th>
            <th>GST %</th>
            <th>Taxable</th>
            {taxType === "INTRA" && (
              <>
                <th>CGST</th>
                <th>SGST</th>
              </>
            )}
            {taxType === "INTER" && <th>IGST</th>}
            <th>Amount</th>
            {!readOnly && <th>Remove</th>}
          </tr>
        </thead>

        <tbody>
          {items.map((item, index) => {
            const line = calculateLine(item, taxType);

            return (
              <tr key={item.id}>
                <td>{index + 1}</td>

                <td
                  onMouseEnter={(e) =>
                    !search && item.itemName.trim() && showHistory(e, item.itemName)
                  }
                  onMouseLeave={() => setHover(null)}
                >
                  <input
                    className="sr-cell-input sr-item-name"
                    autoComplete="off"
                    value={item.itemName}
                    disabled={readOnly}
                    style={{
                      ...(readOnly && { pointerEvents: "none" }),
                      ...errorBorder(errors[`itemName-${item.id}`]),
                    }}
                    onFocus={(e) => !item.itemName.trim() && openSearch(e, index)}
                    onClick={(e) => openSearch(e, index)}
                    onBlur={closeSearch}
                    onKeyDown={onSearchKey}
                    onChange={(e) => {
                      openSearch(e, index);
                      onNameChange(index, e.target.value);
                    }}
                    placeholder="Search Item..."
                  />
                </td>

                <td>
                  <input
                    className="sr-cell-input sr-number"
                    type="number"
                    min="0"
                    step="0.001"
                    value={item.qty}
                    style={errorBorder(errors[`qty-${item.id}`])}
                    disabled={readOnly}
                    onChange={(e) => onChange(index, "qty", e.target.value)}
                  />
                </td>

                <td>
                  <input
                    className="sr-cell-input sr-unit"
                    value={item.unit}
                    disabled={readOnly}
                    onChange={(e) => onChange(index, "unit", e.target.value)}
                  />
                </td>

                <td>
                  <input
                    className="sr-cell-input sr-number"
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.price}
                    style={errorBorder(errors[`price-${item.id}`])}
                    disabled={readOnly}
                    onChange={(e) => onChange(index, "price", e.target.value)}
                  />
                </td>

                <td>
                  <select
                    className="sr-cell-input"
                    value={item.taxRate}
                    style={errorBorder(errors[`taxRate-${item.id}`])}
                    disabled={readOnly}
                    onChange={(e) => onChange(index, "taxRate", Number(e.target.value))}
                  >
                    {gstRateOptions.map((rate) => (
                      <option key={rate} value={rate}>
                        {rate}%
                      </option>
                    ))}
                  </select>
                </td>

                <td className="sr-muted-number">{money(line.taxable)}</td>

                {taxType === "INTRA" && (
                  <>
                    <td className="sr-muted-number">{money(line.cgst)}</td>
                    <td className="sr-muted-number">{money(line.sgst)}</td>
                  </>
                )}

                {taxType === "INTER" && (
                  <td className="sr-muted-number">{money(line.igst)}</td>
                )}

                <td className="sr-blue-number">{money(line.total)}</td>

                {!readOnly && (
                  <td>
                    <button
                      type="button"
                      className="sr-icon-btn"
                      onClick={() => onRemove(index)}
                      title="Remove item"
                    >
                      ×
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      {search && matches.length > 0 && (
        <ul
          id="sr-item-list"
          onMouseDown={(e) => e.preventDefault()}
          style={{
            position: "fixed",
            left: search.rect.left,
            ...(openUp
              ? { bottom: window.innerHeight - search.rect.top + 4 }
              : { top: search.rect.bottom + 4 }),
            width: Math.max(search.rect.width, 280),
            maxHeight: openUp ? Math.min(260, search.rect.top - 12) : 260,
            overflowY: "auto",
            zIndex: 1500,
            margin: 0,
            padding: 4,
            listStyle: "none",
            background: "#fff",
            color: "#1f1f1f",
            border: "1px solid #e5e5e5",
            borderRadius: 8,
            boxShadow: "0 8px 24px rgba(0,0,0,.14)",
            textAlign: "left",
          }}
        >
          {matches.map((option, i) => (
            <li
              key={option.id}
              id={`sr-option-${i}`}
              onMouseEnter={(e) => {
                setSearch({ ...search, active: i });
                showHistory(e, option.name);
              }}
              onMouseLeave={() => setHover(null)}
              onClick={() => pickItem(option.name)}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                padding: "8px 10px",
                borderRadius: 6,
                cursor: "pointer",
                background: search.active === i ? "#f0f0f0" : "transparent",
              }}
            >
              <span>{option.name}</span>
              <small style={{ color: "#666", whiteSpace: "nowrap" }}>
                ₹{money(option.price)} / {option.unit}
              </small>
            </li>
          ))}
        </ul>
      )}

      {hover && (
        <SaleHistory
          hover={hover}
          sales={sales}
          customer={customer}
          invoiceNo={invoiceNo}
        />
      )}
    </div>
  );
}

/* =====================================================
   BOTTOM TOTAL PANEL
===================================================== */

function BottomPanel({
  form,
  totals,
  roundOff,
  grandTotal,
  readOnly,
  onChange,
  taxType,
  errors,
}) {
  return (
    <div className="sr-bottom-panel">
      <div className="sr-left-bottom">
        <div style={{ display: "flex", gap: 12, marginBottom: 10 }}>
          <label style={{ flex: 1 }}>
            Credit Days

            <input
              type="number"
              min="0"
              value={form.creditDays}
              style={errorBorder(errors.creditDays)}
              disabled={readOnly}
              onChange={(e) => onChange("creditDays", e.target.value)}
            />
          </label>

          <label style={{ flex: 1 }}>
            Due Date

            <DateInput
              value={form.dueDate}
              hasError={errors.dueDate}
              disabled={readOnly}
              onChange={(value) => onChange("dueDate", value)}
            />
          </label>
        </div>

        <label>
          Overall Sales Remark

          <textarea
            value={form.remark}
            disabled={readOnly}
            onChange={(e) => onChange("remark", e.target.value)}
            placeholder="Add notes here..."
          />
        </label>
      </div>

      <div className="sr-totals">
        <div>
          <span>Total Items:</span>
          <strong>{totals.count}</strong>
        </div>

        <div>
          <span>Total Taxable:</span>
          <strong>{money(totals.taxable)}</strong>
        </div>

        {taxType === "INTRA" && (
          <>
            <div>
              <span>CGST:</span>
              <strong>{money(totals.cgst)}</strong>
            </div>
            <div>
              <span>SGST:</span>
              <strong>{money(totals.sgst)}</strong>
            </div>
          </>
        )}

        {taxType === "INTER" && (
          <div>
            <span>IGST:</span>
            <strong>{money(totals.igst)}</strong>
          </div>
        )}

        <div>
          <span>Total Tax:</span>
          <strong>{money(totals.tax)}</strong>
        </div>

        <div className="sr-round-row">
          <label>
            <input
              type="checkbox"
              checked={form.autoRoundOff}
              disabled={readOnly}
              onChange={(e) => onChange("autoRoundOff", e.target.checked)}
            />
            Auto Round-Off:
          </label>

          <input
            type="number"
            step="0.01"
            value={
              form.autoRoundOff
                ? roundOff.toFixed(2)
                : form.roundOff
            }
            style={errorBorder(errors.roundOff)}
            disabled={readOnly || form.autoRoundOff}
            onChange={(e) => onChange("roundOff", e.target.value)}
          />
        </div>

        <div className="sr-grand-total">
          <span>Invoice Amount:</span>
          <strong>₹ {money(grandTotal)}</strong>
        </div>

        <small>Includes ₹{money(totals.tax)} tax</small>
      </div>
    </div>
  );
}

const errorStyle = {
  color: "#dc2626",
  margin: "8px 0",
};

/* =====================================================
   MAIN SALE MASTER COMPONENT
===================================================== */

export default function SaleMaster() {
  const { openedCompany } = useCompany();

  const registrationType =
    openedCompany?.registrationType || "Regular";

  const gstRateOptions = useMemo(
    () =>
      ["Composition", "Unregistered"].includes(registrationType)
        ? [1, 2, 3, 4, 5]
        : [0, 5, 12, 18, 28],
    [registrationType]
  );

  const defaultGstRate =
    registrationType === "Composition" ? 1 : 18;

  const [page, setPage] = useState("list");

  const [sales, setSales] = useState([]);
  const [deletedSales, setDeletedSales] = useState([]);

  const [lookupLedgers, setLookupLedgers] = useState([]);
  const [lookupItems, setLookupItems] = useState([]);

  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [showDeleted, setShowDeleted] = useState(false);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(null);
  const [ewaySale, setEwaySale] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  function clearErrors(...names) {
    setFieldErrors((current) => {
      const next = { ...current };
      names.forEach((name) => delete next[name]);
      return next;
    });
  }

  const taxType = useMemo(
    () => getTaxType(form?.placeOfSupply),
    [form?.placeOfSupply]
  );

  // Show validation error both inline and as toast.
  function showFormError(message) {
    setFormError(message);
    toast.error(message);
  }

  /* ---------- UPDATE GST WHEN COMPANY CHANGES ---------- */

  useEffect(() => {
    if (!form) return;

    setForm((current) => {
      if (!current) return current;

      const updatedItems = current.items.map((item) => {
        const currentRate = Number(item.taxRate);

        if (gstRateOptions.includes(currentRate)) {
          return item;
        }

        return {
          ...item,
          taxRate: defaultGstRate,
        };
      });

      return {
        ...current,
        items: updatedItems,
      };
    });
  }, [registrationType]);

  /* ---------- LOAD FROM DJANGO ---------- */

  const fetchSales = async () => {
    setListError("");

    try {
      const response = await api.get("sales/?deleted=all");
      const rows = asList(response.data).map(saleFromApi);

      setSales(rows.filter((row) => !row.deleted));
      setDeletedSales(rows.filter((row) => row.deleted));
    } catch (error) {
      console.error("Fetch sales error:", error.response?.data || error);

      const message = errorText(
        error,
        "Unable to load sales. Check that the Django API is running."
      );

      setListError(message);
      toast.error(message);
    }
  };

  const loadLookups = async () => {
    try {
      const { data } = await api.get("sale-lookups/");

      // Accept the common DRF response shapes while keeping lookup state as arrays.
      const ledgerRows = Array.isArray(data)
        ? data
        : asList(data?.ledgers ?? data?.ledger ?? data?.results?.ledgers ?? []);

      const itemRows = Array.isArray(data?.items)
        ? data.items
        : asList(data?.items ?? data?.results?.items ?? []);

      setLookupLedgers(ledgerRows);
      setLookupItems(itemRows);

      console.debug(
        "Sale lookup ledgers:",
        ledgerRows.map((ledger) => ({
          name: ledger?.name,
          group: groupName(ledger),
          raw: ledger,
        }))
      );
    } catch (error) {
      console.error("Sale lookups error:", error.response?.data || error);

      toast.error(
        errorText(error, "Unable to load customer ledgers and items.")
      );
    }
  };

  useEffect(() => {
    (async () => {
      setLoading(true);

      await Promise.all([
        fetchSales(),
        loadLookups(),
      ]);

      setLoading(false);
    })();
  }, []);

  /* ---------- DERIVED DATA ---------- */

  const totals = useMemo(
    () =>
      form
        ? computeTotals(form.items, taxType)
        : {
            taxable: 0,
            tax: 0,
            cgst: 0,
            sgst: 0,
            igst: 0,
            total: 0,
            count: 0,
          },
    [form, taxType]
  );

  const roundOff = form
    ? roundOffOf(form, totals)
    : 0;

  const grandTotal = round2(totals.total + roundOff);

  const visibleSales = useMemo(() => {
    const q = search.toLowerCase();

    return (showDeleted ? deletedSales : sales).filter((sale) =>
      [
        sale.invoiceNo,
        sale.customer,
        sale.invoiceRef,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [sales, deletedSales, showDeleted, search]);

  /* ---------- FORM HELPERS ---------- */

  function goToList() {
    setPage("list");
    setForm(null);
    setEditingId(null);
    setFormError("");
    setFieldErrors({});
  }

  function toggleDeleted() {
    setShowDeleted((value) => !value);
    setSearch("");
  }

  function updateForm(field, value) {
    // these three change each other
    if (["invoiceDate", "creditDays", "dueDate"].includes(field)) {
      clearErrors(field, "creditDays", "dueDate");
    } else {
      clearErrors(field);
    }

    setForm((current) => {
      const next = { ...current, [field]: value };

      if (field === "creditDays") {
        next.dueDate = value === "" ? "" : addDays(next.invoiceDate, value);
      }

      if (field === "invoiceDate" && value && Number(next.creditDays) > 0) {
        next.dueDate = addDays(value, next.creditDays);
      }

      if (field === "dueDate" && value && next.invoiceDate) {
        next.creditDays = String(daysBetween(next.invoiceDate, value));
      }

      return next;
    });

    if (formError) setFormError("");
  }

  function updateItem(index, field, value) {
    clearErrors(`${field}-${form.items[index]?.id}`);

    setForm((current) => ({
      ...current,
      items: current.items.map((item, i) =>
        i === index
          ? { ...item, [field]: value }
          : item
      ),
    }));

    if (formError) setFormError("");
  }

  function addItem() {
    setForm((current) => ({
      ...current,
      items: [
        ...current.items,
        blankItem(defaultGstRate),
      ],
    }));
  }

  function removeItem(index) {
    setForm((current) => ({
      ...current,
      items: current.items.filter((_, i) => i !== index),
    }));
  }

  /* ---------- ITEM SELECTION ---------- */

  function changeItemName(index, value) {
    const rowId = form.items[index]?.id;
    clearErrors(`itemName-${rowId}`, `price-${rowId}`, `taxRate-${rowId}`);

    const match = lookupItems.find(
      (item) =>
        item.name.toLowerCase() === value.trim().toLowerCase()
    );

    setForm((current) => ({
      ...current,

      items: current.items.map((item, i) =>
        i !== index
          ? item
          : {
              ...item,
              itemName: value,

              ...(match
                ? {
                    unit: match.unit || item.unit,
                    price: match.price,
                    taxRate: gstRateOptions.includes(Number(match.tax))
                      ? Number(match.tax)
                      : defaultGstRate,
                    hsnCode: match.hsn_code || item.hsnCode,
                  }
                : {}),
            }
      ),
    }));

    if (formError) setFormError("");
  }

  /* ---------- CUSTOMER SELECTION ---------- */

  function changeCustomer(value) {
    clearErrors("customer");

    const ledger = lookupLedgers.find(
      (l) =>
        l.name.toLowerCase() === value.trim().toLowerCase()
    );

    setForm((current) => ({
      ...current,
      customer: value,

      ...(ledger
        ? { address: ledger.address || "" }
        : {}),
    }));

    if (formError) setFormError("");
  }

  /* ---------- ADD NEW SALE ---------- */

  function openNewSale() {
    loadLookups();

    setEditingId(null);
    setFormError("");
    setFieldErrors({});

    const all = [...sales, ...deletedSales];

    setForm({
      invoiceRef: nextNumber(
        "S-",
        1001,
        4,
        all.map((s) => s.invoiceRef)
      ),

      invoiceNo: nextNumber(
        "SAL-",
        10001,
        5,
        all.map((s) => s.invoiceNo)
      ),

      invoiceDate: today(),
      creditDays: "0",
      dueDate: "",
      customer: "",
      cashInvoice: false,
      salesLedger: "Local Sales",
      placeOfSupply: "",
      address: "",
      customerRef: "",
      remark: "",
      autoRoundOff: true,
      roundOff: 0,
      items: [blankItem(defaultGstRate)],
    });

    setPage("saleForm");
  }

  /* ---------- EDIT / VIEW SALE ---------- */

  function openSale(row, nextPage) {
    loadLookups();

    setEditingId(
      nextPage === "saleForm" ? row.id : null
    );

    setFormError("");
    setFieldErrors({});

    setForm({
      ...row.form,
      items: row.form.items.map((item) => ({
        ...item,
        taxRate: gstRateOptions.includes(Number(item.taxRate))
          ? Number(item.taxRate)
          : defaultGstRate,
      })),
    });

    setPage(nextPage);
  }

  /* ---------- SAVE SALE ---------- */

  async function saveSale() {
    if (saving) return;

    const invalid = {};
    let firstError = "";
    const fail = (field, message) => {
        if (field) invalid[field] = true;
        firstError ||= message;
    };

    if (!form.customer.trim()) {
      fail("customer", "Please select or enter Customer Ledger.");
    }
    if (Number(form.creditDays) < 0) {
      fail("creditDays", "Credit Days cannot be negative.");
    }
    if (form.dueDate && form.dueDate < form.invoiceDate) {
      fail("dueDate", "Due Date cannot be before the invoice date.");
    }
    if (!form.placeOfSupply) {
      fail("placeOfSupply", "Please select Place of Supply.");
    }
    if (!form.invoiceDate) fail("invoiceDate", "Please enter Date as dd/mm/yy.");
    if (!form.invoiceNo.trim()) fail("invoiceNo", "Please enter Invoice No.");
    if (!form.invoiceRef.trim()) fail("invoiceRef", "Please enter Invoice Ref.");

    if (
      !form.items.some((item) => item.itemName.trim() && Number(item.qty) > 0)
    ) {
      const row = form.items.find((item) => item.itemName.trim()) || form.items[0];

      fail(
        row && `${row.itemName.trim() ? "qty" : "itemName"}-${row.id}`,
        "Add at least one item with quantity greater than zero."
      );
    }

    form.items.forEach((item) => {
      const name = item.itemName.trim();
      if (!name) return;

      if (!(Number(item.qty) > 0)) {
        fail(`qty-${item.id}`, `Enter a quantity greater than zero for ${name}.`);
      }
      if (Number(item.price) < 0) {
        fail(`price-${item.id}`, `Price of ${name} cannot be negative.`);
      }
      if (!gstRateOptions.includes(Number(item.taxRate))) {
        fail(`taxRate-${item.id}`, `Select a valid GST rate for ${name}.`);
      }
    });

    setFieldErrors(invalid);
    if (firstError) {
      showFormError(firstError);
      return;
    }

    const payload = saleToApi(
      form,
      totals,
      roundOff,
      grandTotal,
      taxType
    );

    setSaving(true);
    setFormError("");

    try {
      if (editingId) {
        await api.put(`sales/${editingId}/`, payload);
      } else {
        await api.post("sales/", payload);
      }

      await fetchSales();

      toast.success(
        editingId
          ? "Sale updated successfully."
          : "Sale saved successfully."
      );

      goToList();
    } catch (error) {
      console.error("Save sale error:", error.response?.data || error);

      const message = errorText(
        error,
        "Unable to save sale. Please check the server and try again."
      );

      setFieldErrors(serverFieldErrors(message));
      setFormError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  /* ---------- DELETE / RESTORE ---------- */

  async function runAction(request, successMessage, failMessage) {
    try {
      await request();
      await fetchSales();

      toast.success(successMessage);
    } catch (error) {
      console.error(failMessage, error.response?.data || error);

      const message = errorText(error, failMessage);

      setListError(message);
      toast.error(message);
    }
  }

  const deleteSale = (row) => {
    if (
      !window.confirm(
        `Move sale "${row.invoiceNo}" to Deleted Sales?`
      )
    ) {
      return;
    }

    runAction(
      () => api.delete(`sales/${row.id}/`),
      "Sale moved to Deleted Sales successfully.",
      "Unable to delete this sale."
    );
  };

  const restoreSale = (row) =>
    runAction(
      () => api.post(`sales/${row.id}/restore/`),
      "Sale restored successfully.",
      "Unable to restore this sale."
    );

  const permanentlyDeleteSale = (row) => {
    if (
      !window.confirm(
        `Permanently delete sale "${row.invoiceNo}"? This cannot be undone.`
      )
    ) {
      return;
    }

    runAction(
      () => api.delete(`sales/${row.id}/permanent-delete/`),
      "Sale permanently deleted.",
      "Unable to permanently delete this sale."
    );
  };

  /* ---------- E-WAY BILL ---------- */

  const eWayBill = (row) => setEwaySale(row);

  /* ---------- F2 SAVE ---------- */

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "F2" && page === "saleForm") {
        event.preventDefault();
        saveSale();
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () =>
      window.removeEventListener("keydown", onKeyDown);
  });

  /* ---------- ENTER = NEXT FIELD ---------- */

  function handleEnterKey(e) {
    const current = e.target;

    // buttons keep their normal Enter, Shift+Enter makes a new line
    if (e.key !== "Enter" || e.shiftKey) return;
    if (!current.matches("input, select, textarea")) return;

    e.preventDefault();

    const fields = Array.from(
      e.currentTarget.querySelectorAll("input, select, textarea")
    ).filter(
      (field) =>
        !field.matches(":disabled") &&
        !field.readOnly &&
        field.type !== "checkbox" &&
        field.tabIndex !== -1
    );

    let next = fields[fields.indexOf(current) + 1];

    // Enter on an empty item box = items are finished, go to Credit Days
    if (
      current.matches(".sr-item-name") &&
      !current.value &&
      !e.nativeEvent.itemPicked
    ) {
      next = fields.find((field) => field.closest(".sr-left-bottom"));
    }

    if (next) {
      next.focus();
      next.select?.();
    } else {
      e.currentTarget.querySelector(".sr-save")?.focus();
    }
  }

  /* =====================================================
     SALE ENTRY / VIEW
  ===================================================== */

  if (page === "saleForm" || page === "saleView") {
    const readOnly = page === "saleView";

    return (
      <div className="sr-app" onKeyDown={handleEnterKey}>

        <div className="sr-entry-heading">
          <button
            type="button"
            title="Back to List"
            onClick={goToList}
            style={{
              background: "none",
              border: "none",
              padding: 4,
              cursor: "pointer",
              display: "inline-flex",
              color: "#475569",
            }}
          >
            <svg {...svgProps} width={20} height={20}>
              <path d="M19 12H5" />
              <path d="M12 19l-7-7 7-7" />
            </svg>
          </button>

          <h2>
            {readOnly
              ? "View Sale"
              : editingId
                ? "Edit Sale"
                : "Sales Entry"}
          </h2>

          <label className="sr-cash-toggle">
            <input
              type="checkbox"
              checked={form.cashInvoice}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("cashInvoice", e.target.checked)
              }
            />
            Cash Invoice
          </label>

          <div className="sr-credit-note">
            <span>INVOICE NO</span>

            <input
              value={form.invoiceNo}
              disabled={readOnly}
              style={errorBorder(fieldErrors.invoiceNo)}
              onChange={(e) =>
                updateForm("invoiceNo", e.target.value)
              }
            />
          </div>
        </div>

        {/* CUSTOMER AND INVOICE DETAILS */}

        <div className="sr-form-grid">
          <label>
            Party Ledger *

            <select
              value={form.customer}
              disabled={readOnly}
              style={errorBorder(fieldErrors.customer)}
              onChange={(e) => changeCustomer(e.target.value)}
            >
              <option value="">Select party ledger</option>

              {lookupLedgers.filter(isPartyLedger).map((ledger) => (
                <option key={ledger.id} value={ledger.name}>
                  {ledger.name}
                </option>
              ))}

              {form.customer &&
                !lookupLedgers
                  .filter(isPartyLedger)
                  .some((ledger) => ledger.name === form.customer) && (
                  <option value={form.customer}>{form.customer}</option>
                )}
            </select>

            {!readOnly && !lookupLedgers.some(isPartyLedger) && (
              <small style={{ color: "#dc2626" }}>
                No ledger found under Sundry Creditors / Sundry Debtors.
              </small>
            )}
          </label>

          <label>
            Sale Ledger *

            <select
              value={form.salesLedger}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("salesLedger", e.target.value)
              }
            >
              <option value="">Select sale ledger</option>

              {lookupLedgers.filter(isSalesLedger).map((ledger) => (
                <option key={ledger.id} value={ledger.name}>
                  {ledger.name}
                </option>
              ))}

            </select>

            {!readOnly && !lookupLedgers.some(isSalesLedger) && (
              <small style={{ color: "#dc2626" }}>
                No ledger found under Sale group.
              </small>
            )}
          </label>

          <label>
            Place of Supply *

            <select
              value={form.placeOfSupply}
              disabled={readOnly}
              style={errorBorder(fieldErrors.placeOfSupply)}
              onChange={(e) =>
                updateForm("placeOfSupply", e.target.value)
              }
            >
              <option value="">Select State...</option>

              {STATES.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </label>

          <label>
            Address / Contact Info

            <input
              value={form.address}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("address", e.target.value)
              }
              placeholder="Auto-fills from ledger..."
            />
          </label>

          <label>
            Date *

            <DateInput
              value={form.invoiceDate}
              hasError={fieldErrors.invoiceDate}
              disabled={readOnly}
              onChange={(value) => updateForm("invoiceDate", value)}
            />
          </label>

          <label>
            Customer Ref / PO No.

            <input
              value={form.customerRef}
              disabled={readOnly}
              style={errorBorder(fieldErrors.customerRef)}
              onChange={(e) =>
                updateForm("customerRef", e.target.value)
              }
              placeholder="OPTIONAL"
            />
          </label>

          <label>
            Invoice Ref. *

            <input
              value={form.invoiceRef}
              disabled={readOnly}
              style={errorBorder(fieldErrors.invoiceRef)}
              onChange={(e) =>
                updateForm("invoiceRef", e.target.value)
              }
            />
          </label>
        </div>

        {/* ITEMS TABLE */}

        <ItemsTable
          items={form.items}
          readOnly={readOnly}
          onChange={updateItem}
          onNameChange={changeItemName}
          onRemove={removeItem}
          itemOptions={lookupItems}
          taxType={taxType}
          gstRateOptions={gstRateOptions}
          sales={sales}
          customer={form.customer}
          invoiceNo={form.invoiceNo}
          errors={fieldErrors}
        />

        {!readOnly && (
          <button
            type="button"
            className="sr-add-line"
            onClick={addItem}
          >
            + Add Item
          </button>
        )}

        {/* TOTALS */}

        <BottomPanel
          form={form}
          totals={totals}
          roundOff={roundOff}
          grandTotal={grandTotal}
          readOnly={readOnly}
          onChange={updateForm}
          taxType={taxType}
          errors={fieldErrors}
        />

        {formError && (
          <p className="sr-error" style={errorStyle}>
            {formError}
          </p>
        )}

        {/* FOOTER BUTTONS */}

        <div className="sr-footer-actions">
          <button
            type="button"
            className="sr-btn sr-btn-light"
            onClick={goToList}
          >
            {readOnly ? "Close" : "Cancel"}
          </button>

          {!readOnly && (
            <button
              type="button"
              className="sr-btn sr-btn-primary sr-save"
              onClick={saveSale}
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Update (F2)"
                  : "Save (F2)"}
            </button>
          )}
        </div>
      </div>
    );
  }

  /* =====================================================
     SALES MASTER LIST
  ===================================================== */

  return (
    <div className="sr-app">
      <style>{`
        .sr-sales-master-table .sr-action-btn {
          background: transparent !important;
          border: none !important;
          box-shadow: none !important;
          outline: none;
          padding: 4px 6px;
          width: auto;
          height: auto;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          color: #475569;
          border-radius: 4px;
        }

        .sr-sales-master-table .sr-action-btn:hover {
          color: #2563eb;
          background: transparent !important;
        }

        .sr-sales-master-table .sr-action-btn.danger {
          color: #dc2626;
        }

        .sr-sales-master-table .sr-action-btn.danger:hover {
          color: #b91c1c;
        }

        .sr-sales-master-table .sr-action-btn.restore {
          color: #16a34a;
        }
      `}</style>

      <div className="sr-sales-master-heading">
        <h2>
          {showDeleted ? "Deleted Sales" : "Sales Master"}
        </h2>

        {!showDeleted && (
          <button
            type="button"
            className="sr-btn sr-btn-primary"
            onClick={openNewSale}
          >
            ＋ New Sale
          </button>
        )}

        <label className="sr-btn sr-btn-upload">
          ⇧ Upload E-Way JSON

          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];

              if (file) {
                toast.info(
                  `Selected file: ${file.name}. Connect your E-Way JSON API to import it.`
                );
              }

              e.target.value = "";
            }}
          />
        </label>

        <button
          type="button"
          className="sr-btn sr-btn-light sr-deleted-sales"
          onClick={toggleDeleted}
        >
          ▣ {showDeleted ? "Active Sales" : "Deleted Sales"}
        </button>

        <input
          className="sr-sales-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="⌕ Search Invoice No, Customer..."
        />
      </div>

      {listError && (
        <p className="sr-error" style={errorStyle}>
          {listError}
        </p>
      )}

      <div className="sr-table-wrap">
        {loading ? (
          <p className="sr-empty">Loading sales...</p>
        ) : (
          <table className="sr-table sr-sales-master-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Invoice No.</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>Ref No.</th>
                <th>Status</th>
                <th className="sr-action-col">View</th>

                {!showDeleted && (
                  <>
                    <th className="sr-action-col">Print</th>
                    <th className="sr-action-col">E-Way</th>
                    <th className="sr-action-col">Edit</th>
                  </>
                )}

                <th className="sr-action-col">
                  {showDeleted ? "Restore" : "Delete"}
                </th>
              </tr>
            </thead>

            <tbody>
              {visibleSales.map((sale) => (
                <tr key={sale.id}>
                  <td>{showDate(sale.date)}</td>

                  <td>
                    <strong>{sale.invoiceNo}</strong>
                  </td>

                  <td>{sale.customer}</td>

                  <td>₹ {money(sale.amount)}</td>

                  <td>{sale.customerRef || "-"}</td>

                  <td>
                    <span className="sr-status">
                      {showDeleted ? "Deleted" : sale.status}
                    </span>
                  </td>

                  <td className="sr-action-col">
                    <button
                      type="button"
                      className="sr-action-btn"
                      title="View"
                      onClick={() => openSale(sale, "saleView")}
                    >
                      <IconEye />
                    </button>
                  </td>

                  {!showDeleted && (
                    <>
                      <td className="sr-action-col">
                        <button
                          type="button"
                          className="sr-action-btn"
                          title="Print"
                          onClick={() => printSale(sale, openedCompany?.id)}
                        >
                          <IconPrint />
                        </button>
                      </td>

                      <td className="sr-action-col">
                        <button
                          type="button"
                          className="sr-action-btn"
                          title="E-Way Bill"
                          onClick={() => eWayBill(sale)}
                        >
                          <IconTruck />
                        </button>
                      </td>

                      <td className="sr-action-col">
                        <button
                          type="button"
                          className="sr-action-btn"
                          title="Edit"
                          onClick={() => openSale(sale, "saleForm")}
                        >
                          <IconPencil />
                        </button>
                      </td>
                    </>
                  )}

                  <td className="sr-action-col">
                    {showDeleted ? (
                      <>
                        <button
                          type="button"
                          className="sr-action-btn restore"
                          title="Restore"
                          onClick={() => restoreSale(sale)}
                        >
                          <IconRestore />
                        </button>

                        <button
                          type="button"
                          className="sr-action-btn danger"
                          title="Delete Forever"
                          onClick={() => permanentlyDeleteSale(sale)}
                        >
                          <IconTrash />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="sr-action-btn danger"
                        title="Delete"
                        onClick={() => deleteSale(sale)}
                      >
                        <IconTrash />
                      </button>
                    )}
                  </td>
                </tr>
              ))}

              {visibleSales.length === 0 && (
                <tr>
                  <td
                    colSpan={showDeleted ? 7 : 11}
                    className="sr-empty"
                  >
                    {showDeleted
                      ? "No deleted sales found."
                      : "No sales found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {ewaySale && (
        <EWayBillModal
          sale={ewaySale}
          onClose={() => setEwaySale(null)}
        />
      )}
    </div>
  );
}