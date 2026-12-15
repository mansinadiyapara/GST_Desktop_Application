import React, { useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import "../css/SaleMaster.css";

/*
  Sales Master  (all data from Django, app "sale")

    GET    sales/?deleted=all            list (active + deleted)
    POST   sales/                        add
    PUT    sales/<id>/                   edit
    DELETE sales/<id>/                   soft delete
    POST   sales/<id>/restore/           restore
    DELETE sales/<id>/permanent-delete/  delete forever
    GET    sale-lookups/                 ledgers + items for the form

  Screens:  list  |  saleForm (add / edit)  |  saleView
  Sales returns live in SaleReturn.jsx.
*/

// All Indian states and union territories
const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa",
  "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland",
  "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir",
  "Ladakh", "Lakshadweep", "Puducherry",
];

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const round2 = (value) => Number(Number(value || 0).toFixed(2));

// today's date in the user's own time zone (not UTC)
const today = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

const asList = (data) => (Array.isArray(data) ? data : data?.results || []);

// next number like  SAL-10002  from the highest existing one
function nextNumber(prefix, start, pad, values) {
  const highest = values.reduce((max, value) => {
    const number = parseInt(String(value).replace(/\D/g, ""), 10);
    return Number.isNaN(number) ? max : Math.max(max, number);
  }, start - 1);
  return `${prefix}${String(highest + 1).padStart(pad, "0")}`;
}

const DEFAULT_SALES_SETTINGS = {
  show_sku: false, show_batch: false, show_expiry: false, show_remark: false,
  merge_similar: false, auto_open_details: false, allow_negative_stock: false,
  negative_stock_warning: true, invoice_prefix: "SAL-", invoice_start_sequence: 10001,
};

function computeTotals(items) {
  return items.reduce(
    (acc, item) => {
      const line = calculateLine(item);
      acc.taxable += line.taxable;
      acc.tax += line.tax;
      acc.total += line.total;
      if (item.itemName.trim() && Number(item.qty) > 0) acc.count += 1;
      return acc;
    },
    { taxable: 0, tax: 0, total: 0, count: 0 }
  );
}

// automatic = round to the nearest rupee, otherwise the typed value
const roundOffOf = (form, totals) =>
  form.autoRoundOff ? Math.round(totals.total) - totals.total : Number(form.roundOff || 0);

const blankItem = () => ({
  id: `new-${Date.now()}-${Math.random()}`,
  itemName: "",
  qty: 1,
  unit: "NOS",
  price: 0,
  taxRate: 0,
  hsnCode: "",
});

// readable text from a Django error response
const errorText = (error, fallback) => {
  const data = error.response?.data;
  if (data && typeof data === "object") {
    return Object.entries(data)
      .map(([field, messages]) => {
        const text = Array.isArray(messages)
          ? messages.map((m) => (typeof m === "object" ? JSON.stringify(m) : m)).join(", ")
          : typeof messages === "object"
            ? JSON.stringify(messages)
            : messages;
        return field === "message" || field === "detail" ? text : `${field}: ${text}`;
      })
      .join(" | ");
  }
  return fallback;
};

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));

/* ---------- Django <-> screen mapping ---------- */

const itemFromApi = (i) => ({
  id: i.id,
  itemName: i.item_name,
  qty: Number(i.qty),
  unit: i.unit || "NOS",
  price: Number(i.price),
  taxRate: Number(i.tax_rate),
  hsnCode: i.hsn_code || "",
});

const itemToApi = (item) => ({
  item_name: item.itemName.trim(),
  qty: Number(item.qty || 0),
  unit: item.unit || "NOS",
  price: round2(item.price),
  tax_rate: round2(item.taxRate),
  hsn_code: item.hsnCode || "",
});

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

const saleToApi = (form, totals, roundOff, grandTotal) => ({
  invoice_ref: form.invoiceRef.trim(),
  invoice_no: form.invoiceNo.trim(),
  invoice_date: form.invoiceDate,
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
  total_amount: round2(grandTotal),
  status: "Saved",
  items: form.items.filter((item) => item.itemName.trim()).map(itemToApi),
});

/* ---------- print ---------- */

// opens a printable invoice in a new window and starts the browser print dialog
function printSale(sale) {
  const f = sale.form;
  const t = computeTotals(f.items);
  const roundOff = sale.amount - t.total;

  const lines = f.items
    .map((item, index) => {
      const line = calculateLine(item);
      return `<tr>
        <td>${index + 1}</td>
        <td>${escapeHtml(item.itemName)}</td>
        <td class="r">${escapeHtml(item.qty)} ${escapeHtml(item.unit)}</td>
        <td class="r">${money(item.price)}</td>
        <td class="r">${escapeHtml(item.taxRate)}%</td>
        <td class="r">${money(line.total)}</td>
      </tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Invoice ${escapeHtml(sale.invoiceNo)}</title>
<style>
  body { font-family: Arial, sans-serif; color: #111; margin: 32px; font-size: 13px; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  .meta { display: flex; justify-content: space-between; margin: 16px 0; }
  .meta div { line-height: 1.6; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  th, td { border: 1px solid #999; padding: 6px 8px; text-align: left; }
  th { background: #f1f1f1; }
  .r { text-align: right; }
  .totals { margin-top: 12px; margin-left: auto; width: 280px; }
  .totals div { display: flex; justify-content: space-between; padding: 3px 0; }
  .grand { border-top: 2px solid #111; font-weight: bold; font-size: 15px; margin-top: 4px; padding-top: 6px; }
</style>
</head>
<body>
  <h1>Tax Invoice</h1>
  <div class="meta">
    <div>
      <strong>${escapeHtml(f.customer)}</strong><br />
      ${escapeHtml(f.address).replace(/\n/g, "<br />")}<br />
      Place of Supply: ${escapeHtml(f.placeOfSupply)}
    </div>
    <div>
      Invoice No: <strong>${escapeHtml(sale.invoiceNo)}</strong><br />
      Date: ${escapeHtml(sale.date)}<br />
      Ref: ${escapeHtml(sale.invoiceRef)}${f.customerRef ? `<br />PO / Ref: ${escapeHtml(f.customerRef)}` : ""}
    </div>
  </div>
  <table>
    <thead><tr><th>#</th><th>Item</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Tax</th><th class="r">Amount</th></tr></thead>
    <tbody>${lines}</tbody>
  </table>
  <div class="totals">
    <div><span>Taxable</span><span>${money(t.taxable)}</span></div>
    <div><span>Tax</span><span>${money(t.tax)}</span></div>
    <div><span>Round Off</span><span>${money(roundOff)}</span></div>
    <div class="grand"><span>Total</span><span>₹ ${money(sale.amount)}</span></div>
  </div>
</body>
</html>`;

  const win = window.open("", "_blank");
  if (!win) {
    alert("Please allow pop-ups to print the invoice.");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
}

/* ---------- SVG ICONS ---------- */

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

/* ---------- shared pieces of the sale form ---------- */

function ItemsTable({ items, readOnly, onChange, onNameChange, onRemove, datalistId }) {
  return (
    <div className="sr-table-wrap sr-items-wrap">
      <table className="sr-table sr-items-table">
        <thead>
          <tr>
            <th>#</th><th>Item Name</th><th>Qty</th><th>Unit</th><th>Price/Unit</th>
            <th>Tax %</th><th>Tax Amt</th><th>Amount</th>{!readOnly && <th>Remove</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => {
            const line = calculateLine(item);
            return (
              <tr key={item.id}>
                <td>{index + 1}</td>
                <td>
                  <input
                    className="sr-cell-input sr-item-name"
                    list={datalistId}
                    value={item.itemName}
                    disabled={readOnly}
                    onChange={(e) => onNameChange(index, e.target.value)}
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
                    disabled={readOnly}
                    onChange={(e) => onChange(index, "price", e.target.value)}
                  />
                </td>
                <td>
                  <select
                    className="sr-cell-input"
                    value={item.taxRate}
                    disabled={readOnly}
                    onChange={(e) => onChange(index, "taxRate", Number(e.target.value))}
                  >
                    {[0, 5, 12, 18, 28].map((rate) => (
                      <option key={rate} value={rate}>{rate}%</option>
                    ))}
                  </select>
                </td>
                <td className="sr-muted-number">{money(line.tax)}</td>
                <td className="sr-blue-number">{money(line.total)}</td>
                {!readOnly && (
                  <td>
                    <button className="sr-icon-btn" onClick={() => onRemove(index)} title="Remove item">×</button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function BottomPanel({ form, totals, roundOff, grandTotal, readOnly, onChange }) {
  return (
    <div className="sr-bottom-panel">
      <div className="sr-left-bottom">
        <label>Overall Sales Remark
          <textarea
            value={form.remark}
            disabled={readOnly}
            onChange={(e) => onChange("remark", e.target.value)}
            placeholder="Add notes here..."
          />
        </label>
      </div>
      <div className="sr-totals">
        <div><span>Total Items:</span><strong>{totals.count}</strong></div>
        <div><span>Total Taxable:</span><strong>{money(totals.taxable)}</strong></div>
        <div><span>Total Tax:</span><strong>{money(totals.tax)}</strong></div>
        <div className="sr-round-row">
          <label>
            <input
              type="checkbox"
              checked={form.autoRoundOff}
              disabled={readOnly}
              onChange={(e) => onChange("autoRoundOff", e.target.checked)}
            /> Auto Round-Off:
          </label>
          <input
            type="number"
            step="0.01"
            value={form.autoRoundOff ? roundOff.toFixed(2) : form.roundOff}
            disabled={readOnly || form.autoRoundOff}
            onChange={(e) => onChange("roundOff", e.target.value)}
          />
        </div>
        <div className="sr-grand-total"><span>Invoice Amount:</span><strong>₹ {money(grandTotal)}</strong></div>
        <small>Includes ₹{money(totals.tax)} tax</small>
      </div>
    </div>
  );
}

const errorStyle = { color: "#dc2626", margin: "8px 0" };

/* ===================================================== */

export default function SaleMaster() {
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
  const [salesSettings, setSalesSettings] = useState(DEFAULT_SALES_SETTINGS);

  useEffect(() => {
    fetch("http://127.0.0.1:8000/api/settings/sales-entry/")
      .then((res) => { if (!res.ok) throw new Error("Unable to load Sales Entry settings"); return res.json(); })
      .then((result) => {
        if (result.success && result.settings) {
          setSalesSettings({ ...DEFAULT_SALES_SETTINGS, ...result.settings });
        }
      })
      .catch((err) => console.error("Sales Entry settings:", err));
  }, []);

  // ---------- load from Django ----------

  const fetchSales = async () => {
    setListError("");
    try {
      const response = await api.get("sales/?deleted=all");
      const rows = asList(response.data).map(saleFromApi);
      setSales(rows.filter((row) => !row.deleted));
      setDeletedSales(rows.filter((row) => row.deleted));
    } catch (error) {
      console.error("Fetch sales error:", error.response?.data || error);
      setListError("Unable to load sales. Check that the Django API is running.");
    }
  };

  const loadLookups = async () => {
    try {
      const { data } = await api.get("sale-lookups/");
      setLookupLedgers(data.ledgers || []);
      setLookupItems(data.items || []);
    } catch (error) {
      console.error("Sale lookups error:", error.response?.data || error);
    }
  };

  useEffect(() => {
    (async () => {
      setLoading(true);
      await Promise.all([fetchSales(), loadLookups()]);
      setLoading(false);
    })();
  }, []);

  // ---------- derived data ----------

  const totals = useMemo(
    () => (form ? computeTotals(form.items) : { taxable: 0, tax: 0, total: 0, count: 0 }),
    [form]
  );
  const roundOff = form ? roundOffOf(form, totals) : 0;
  const grandTotal = totals.total + roundOff;

  const visibleSales = useMemo(() => {
    const q = search.toLowerCase();
    return (showDeleted ? deletedSales : sales).filter((sale) =>
      [sale.invoiceNo, sale.customer, sale.invoiceRef].join(" ").toLowerCase().includes(q)
    );
  }, [sales, deletedSales, showDeleted, search]);

  // ---------- form helpers ----------

  function goToList() {
    setPage("list");
    setForm(null);
    setEditingId(null);
    setFormError("");
  }

  function toggleDeleted() {
    setShowDeleted((value) => !value);
    setSearch("");
  }

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateItem(index, field, value) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }));
  }

  function addItem() {
    setForm((current) => ({ ...current, items: [...current.items, blankItem()] }));
  }

  function removeItem(index) {
    setForm((current) => ({
      ...current,
      items: current.items.filter((_, i) => i !== index),
    }));
  }

  // picking a known item fills unit, price and tax
  function changeItemName(index, value) {
    const match = lookupItems.find(
      (item) => item.name.toLowerCase() === value.trim().toLowerCase()
    );
    setForm((current) => ({
      ...current,
      items: current.items.map((item, i) =>
        i !== index
          ? item
          : {
              ...item,
              itemName: value,
              ...(match ? { unit: match.unit || item.unit, price: match.price, taxRate: match.tax } : {}),
            }
      ),
    }));
  }

  // picking a known customer fills the address
  function changeCustomer(value) {
    const ledger = lookupLedgers.find(
      (l) => l.name.toLowerCase() === value.trim().toLowerCase()
    );
    setForm((current) => ({
      ...current,
      customer: value,
      ...(ledger ? { address: ledger.address || "" } : {}),
    }));
  }

  // ---------- add / edit / view ----------

  function openNewSale() {
    loadLookups();
    setEditingId(null);
    setFormError("");
    const all = [...sales, ...deletedSales];
    setForm({
      invoiceRef: nextNumber("S-", 1001, 4, all.map((s) => s.invoiceRef)),
      invoiceNo: nextNumber(
        salesSettings.invoice_prefix || "SAL-",
        Number(salesSettings.invoice_start_sequence || 10001),
        5,
        all.map((s) => s.invoiceNo)
      ),
      invoiceDate: today(),
      customer: "",
      cashInvoice: false,
      salesLedger: "Local Sales",
      placeOfSupply: "",
      address: "",
      customerRef: "",
      remark: "",
      autoRoundOff: true,
      roundOff: 0,
      items: [blankItem()],
    });
    setPage("saleForm");
  }

  function openSale(row, nextPage) {
    loadLookups();
    setEditingId(nextPage === "saleForm" ? row.id : null);
    setFormError("");
    setForm({ ...row.form, items: row.form.items.map((item) => ({ ...item })) });
    setPage(nextPage);
  }

  async function saveSale() {
    if (saving) return;

    if (!form.customer.trim()) { setFormError("Please select or enter Customer Ledger."); return; }
    if (!form.placeOfSupply) { setFormError("Please select Place of Supply."); return; }
    if (!form.invoiceDate || !form.invoiceNo.trim() || !form.invoiceRef.trim()) {
      setFormError("Please enter Date, Invoice No. and Invoice Ref.");
      return;
    }
    if (!form.items.some((item) => item.itemName.trim() && Number(item.qty) > 0)) {
      setFormError("Add at least one item with quantity greater than zero.");
      return;
    }

    const payload = saleToApi(form, totals, roundOff, grandTotal);

    setSaving(true);
    setFormError("");
    try {
      if (editingId) {
        await api.put(`sales/${editingId}/`, payload);
      } else {
        await api.post("sales/", payload);
      }
      await fetchSales();
      goToList();
    } catch (error) {
      console.error("Save sale error:", error.response?.data || error);
      setFormError(errorText(error, "Unable to save sale. Please check the server and try again."));
    } finally {
      setSaving(false);
    }
  }

  // ---------- delete / restore ----------

  async function runAction(request, failMessage) {
    try {
      await request();
      await fetchSales();
    } catch (error) {
      console.error(failMessage, error.response?.data || error);
      alert(failMessage);
    }
  }

  const deleteSale = (row) => {
    if (!window.confirm(`Move sale "${row.invoiceNo}" to Deleted Sales?`)) return;
    runAction(() => api.delete(`sales/${row.id}/`), "Unable to delete this sale.");
  };

  const restoreSale = (row) =>
    runAction(() => api.post(`sales/${row.id}/restore/`), "Unable to restore this sale.");

  const permanentlyDeleteSale = (row) => {
    if (!window.confirm(`Permanently delete sale "${row.invoiceNo}"? This cannot be undone.`)) return;
    runAction(() => api.delete(`sales/${row.id}/permanent-delete/`), "Unable to permanently delete this sale.");
  };

  // E-Way bill needs a GST portal / GSP connection, so this is still a placeholder
  const eWayBill = (row) => {
    alert(`E-Way Bill for ${row.invoiceNo}: connect your E-Way Bill API to generate it.`);
  };

  // F2 = Save
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "F2" && page === "saleForm") {
        event.preventDefault();
        saveSale();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // ---------- SALE ENTRY / VIEW ----------

  if (page === "saleForm" || page === "saleView") {
    const readOnly = page === "saleView";
    return (
      <div className="sr-app">
        <div className="sr-entry-heading">
          <h2>{readOnly ? "View Sale" : editingId ? "Edit Sale" : "Sales Entry"}</h2>
          <label className="sr-cash-toggle">
            <input type="checkbox" checked={form.cashInvoice} disabled={readOnly}
              onChange={(e) => updateForm("cashInvoice", e.target.checked)} /> Cash Invoice
          </label>
          <div className="sr-credit-note">
            <span>INVOICE NO</span>
            <input value={form.invoiceNo} disabled={readOnly}
              onChange={(e) => updateForm("invoiceNo", e.target.value)} />
          </div>
        </div>

        <div className="sr-form-grid">
          <label>Customer Ledger *
            <input list="sr-customers" value={form.customer} disabled={readOnly}
              onChange={(e) => changeCustomer(e.target.value)} placeholder="Select customer ledger" />
            <datalist id="sr-customers">
              {lookupLedgers.map((ledger) => <option key={ledger.id} value={ledger.name} />)}
            </datalist>
          </label>
          <label>Sales Ledger *
            <select value={form.salesLedger} disabled={readOnly} onChange={(e) => updateForm("salesLedger", e.target.value)}>
              <option>Local Sales</option><option>Interstate Sales</option><option>Export Sales</option>
            </select>
          </label>
          <label>Place of Supply *
            <select value={form.placeOfSupply} disabled={readOnly} onChange={(e) => updateForm("placeOfSupply", e.target.value)}>
              <option value="">Select State...</option>
              {STATES.map((state) => <option key={state} value={state}>{state}</option>)}
            </select>
          </label>
          <label>Address / Contact Info
            <input value={form.address} disabled={readOnly} onChange={(e) => updateForm("address", e.target.value)} placeholder="Auto-fills from ledger..." />
          </label>
          <label>Date *
            <input type="date" value={form.invoiceDate} disabled={readOnly} onChange={(e) => updateForm("invoiceDate", e.target.value)} />
          </label>
          <label>Customer Ref / PO No.
            <input value={form.customerRef} disabled={readOnly} onChange={(e) => updateForm("customerRef", e.target.value)} placeholder="OPTIONAL" />
          </label>
          <label>Invoice Ref. *
            <input value={form.invoiceRef} disabled={readOnly} onChange={(e) => updateForm("invoiceRef", e.target.value)} />
          </label>
        </div>

        <datalist id="sr-sale-items">
          {lookupItems.map((item) => <option key={item.id} value={item.name} />)}
        </datalist>

        <ItemsTable
          items={form.items}
          readOnly={readOnly}
          onChange={updateItem}
          onNameChange={changeItemName}
          onRemove={removeItem}
          datalistId="sr-sale-items"
        />
        {!readOnly && <button className="sr-add-line" onClick={addItem}>+ Add Item</button>}

        <BottomPanel
          form={form}
          totals={totals}
          roundOff={roundOff}
          grandTotal={grandTotal}
          readOnly={readOnly}
          onChange={updateForm}
        />

        {formError && <p className="sr-error" style={errorStyle}>{formError}</p>}

        <div className="sr-footer-actions">
          <button className="sr-btn sr-btn-light" onClick={goToList}>{readOnly ? "Close" : "Cancel"}</button>
          {!readOnly && (
            <button className="sr-btn sr-btn-primary sr-save" onClick={saveSale} disabled={saving}>
              {saving ? "Saving..." : editingId ? "Update (F2)" : "Save (F2)"}
            </button>
          )}
        </div>
      </div>
    );
  }

  // ---------- SALES MASTER (list) ----------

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
        .sr-sales-master-table .sr-action-btn:hover { color: #2563eb; background: transparent !important; }
        .sr-sales-master-table .sr-action-btn.danger { color: #dc2626; }
        .sr-sales-master-table .sr-action-btn.danger:hover { color: #b91c1c; }
        .sr-sales-master-table .sr-action-btn.restore { color: #16a34a; }
      `}</style>

      <div className="sr-sales-master-heading">
        <h2>{showDeleted ? "Deleted Sales" : "Sales Master"}</h2>
        {!showDeleted && (
          <button className="sr-btn sr-btn-primary" onClick={openNewSale}>＋ New Sale</button>
        )}
        <label className="sr-btn sr-btn-upload">
          ⇧ Upload E-Way JSON
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) alert(`Selected file: ${file.name}. Connect your E-Way JSON API to import it.`);
              e.target.value = "";
            }}
          />
        </label>
        <button className="sr-btn sr-btn-light sr-deleted-sales" onClick={toggleDeleted}>
          ▣ {showDeleted ? "Active Sales" : "Deleted Sales"}
        </button>
        <input
          className="sr-sales-search"
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search Invoice, Customer, Outward No..."
        />
      </div>

      {/* SALES TABLE */}

      {listError && <p className="sr-error" style={errorStyle}>{listError}</p>}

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
                {!showDeleted && <th className="sr-action-col">Print</th>}
                {!showDeleted && <th className="sr-action-col">E-Way</th>}
                {!showDeleted && <th className="sr-action-col">Edit</th>}
                <th className="sr-action-col">{showDeleted ? "Restore" : "Delete"}</th>
              </tr>
            </thead>
            <tbody>
              {visibleSales.map((sale) => (
                <tr key={sale.id}>
                  <td>{sale.date}</td>
                  <td><strong>{sale.invoiceNo}</strong></td>
                  <td>{sale.customer}</td>
                  <td>₹ {money(sale.amount)}</td>
                  <td>{sale.customerRef || "-"}</td>
                  <td><span className="sr-status">{showDeleted ? "Deleted" : sale.status}</span></td>

                  <td className="sr-action-col">
                    <button className="sr-action-btn" title="View" onClick={() => openSale(sale, "saleView")}>
                      <IconEye />
                    </button>
                  </td>

                  {!showDeleted && (
                    <td className="sr-action-col">
                      <button className="sr-action-btn" title="Print" onClick={() => printSale(sale)}>
                        <IconPrint />
                      </button>
                    </td>
                  )}

                  {!showDeleted && (
                    <td className="sr-action-col">
                      <button className="sr-action-btn" title="E-Way Bill" onClick={() => eWayBill(sale)}>
                        <IconTruck />
                      </button>
                    </td>
                  )}

                  {!showDeleted && (
                    <td className="sr-action-col">
                      <button className="sr-action-btn" title="Edit" onClick={() => openSale(sale, "saleForm")}>
                        <IconPencil />
                      </button>
                    </td>
                  )}

                  <td className="sr-action-col">
                    {showDeleted ? (
                      <>
                        <button className="sr-action-btn restore" title="Restore" onClick={() => restoreSale(sale)}>
                          <IconRestore />
                        </button>
                        <button className="sr-action-btn danger" title="Delete Forever" onClick={() => permanentlyDeleteSale(sale)}>
                          <IconTrash />
                        </button>
                      </>
                    ) : (
                      <button className="sr-action-btn danger" title="Delete" onClick={() => deleteSale(sale)}>
                        <IconTrash />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {visibleSales.length === 0 && (
                <tr>
                  <td colSpan={showDeleted ? 7 : 11} className="sr-empty">
                    {showDeleted ? "No deleted sales found." : "No sales found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}