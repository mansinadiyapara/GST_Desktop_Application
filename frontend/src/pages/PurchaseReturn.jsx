
import React, { useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import "../css/PurchaseReturn.css";

// All Indian states and union territories
const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim",
  "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi",
  "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const round2 = (value) => Number(Number(value || 0).toFixed(2));

const today = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

const asList = (data) => (Array.isArray(data) ? data : data?.results || []);

// Generate next Debit Note Number using the settings prefix.
// Purchase Return settings model does not contain a start sequence field.
function nextDebitNoteNumber(settings, rows) {
  const prefix = settings?.debit_note_prefix || "DN-";
  const start = 1001;

  const highest = rows.reduce((max, row) => {
    const number = parseInt(
      String(row.debitNoteNo || "").replace(/\D/g, ""),
      10
    );

    return Number.isNaN(number) ? max : Math.max(max, number);
  }, start - 1);

  return `${prefix}${String(highest + 1).padStart(4, "0")}`;
}

function calculateLine(item) {
  const taxable = Number(item.qty || 0) * Number(item.price || 0);
  const tax = taxable * (Number(item.taxRate || 0) / 100);
  return { taxable, tax, total: taxable + tax };
}

const blankItem = () => ({
  id: `new-${Date.now()}-${Math.random()}`,
  itemName: "",
  qty: 1,
  unit: "PCS",
  price: 0,
  taxRate: 0,
  hsnCode: "",
  returnReason: "",
  sku: "",
  batch: "",
  expiry: "",
  itemRemark: "",
});

// Purchase API data -> frontend format
const purchaseFromApi = (purchase) => ({
  id: purchase.id,
  inwardNo: purchase.inwardNo,
  invoiceDate: purchase.date,
  invoiceNo: purchase.invoiceNo,
  ledger: purchase.partyName,
  purchaseLedger: purchase.purchaseLedger,
  stateOfSupply: purchase.stateOfSupply,
  address: purchase.address || "",
  hsnCode: purchase.hsn || "",
  items: (purchase.items || []).map((item, index) => ({
    id: item.id ?? `${purchase.id}-${index}`,
    itemName: item.name,
    qty: Number(item.qty || 0),
    unit: item.unit || "PCS",
    price: Number(item.price || 0),
    taxRate: Number(item.tax || 0),
    hsnCode: item.hsn || "",
    sku: item.sku || "",
    batch: item.batch || "",
    expiry: item.expiry || "",
    itemRemark: item.item_remark || "",
  })),
});

// Purchase Return API data -> frontend format
const returnFromApi = (r) => ({
  id: r.id,
  date: r.return_date,
  originalInvoiceNo: r.original_invoice_no || "Manual",
  ledger: r.party_name,
  returnAmount: Number(r.return_amount || 0),
  debitNoteNo: r.debit_note_no,
  status: r.status || "Saved",
  deleted: r.deleted,
  form: {
    partyLedger: r.party_name,
    purchaseLedger: r.purchase_ledger || "Local Purchase",
    address: r.address || "",
    stateOfSupply: r.state_of_supply || "",
    returnDate: r.return_date,
    originalInvoiceNo: r.original_invoice_no || "",
    supplierInvoiceNo: r.supplier_invoice_no || "",
    hsnCode: r.hsn_code || "",
    debitNoteNo: r.debit_note_no,
    cash: r.cash,
    remark: r.remark || "",
    autoRoundOff: r.auto_round_off,
    roundOff: Number(r.round_off || 0),
    items: (r.items || []).map((i) => ({
      id: i.id,
      itemName: i.item_name,
      sku: i.sku || "",
      batch: i.batch || "",
      expiry: i.expiry || "",
      itemRemark: i.item_remark || "",
      qty: Number(i.qty),
      unit: i.unit || "PCS",
      price: Number(i.price),
      taxRate: Number(i.tax_rate),
      hsnCode: i.hsn_code || "",
      returnReason: i.return_reason || "",
    })),
  },
});

// Frontend form -> Django payload
const returnToApi = (form, totals, roundOffValue, returnAmount) => ({
  debit_note_no: form.debitNoteNo.trim(),
  return_date: form.returnDate,
  original_invoice_no: form.originalInvoiceNo || "",
  supplier_invoice_no: form.supplierInvoiceNo || "",
  party_name: form.partyLedger.trim(),
  cash: form.cash,
  purchase_ledger: form.purchaseLedger,
  hsn_code: form.hsnCode || "",
  address: form.address || "",
  state_of_supply: form.stateOfSupply || "",
  remark: form.remark || "",
  auto_round_off: form.autoRoundOff,
  round_off: round2(roundOffValue),
  taxable_amount: round2(totals.taxable),
  tax_amount: round2(totals.tax),
  return_amount: round2(returnAmount),
  status: "Saved",
  items: form.items
    .filter((item) => item.itemName.trim())
    .map((item) => ({
      item_name: item.itemName.trim(),
      sku: item.sku || "",
      batch: item.batch || "",
      expiry: item.expiry || null,
      item_remark: item.itemRemark || "",
      qty: Number(item.qty || 0),
      unit: item.unit || "PCS",
      price: round2(item.price),
      tax_rate: round2(item.taxRate),
      hsn_code: item.hsnCode || "",
      return_reason: item.returnReason || "",
    })),
});

// Django error response -> readable text
const errorText = (error, fallback) => {
  const data = error.response?.data;

  if (data && typeof data === "object") {
    return Object.entries(data)
      .map(([field, messages]) => {
        const text = Array.isArray(messages)
          ? messages
              .map((m) =>
                typeof m === "object" ? JSON.stringify(m) : m
              )
              .join(", ")
          : typeof messages === "object"
            ? JSON.stringify(messages)
            : messages;

        return field === "message" || field === "detail"
          ? text
          : `${field}: ${text}`;
      })
      .join(" | ");
  }

  return fallback;
};

export default function PurchaseReturn() {
  const [page, setPage] = useState("list");

  const [purchaseReturns, setPurchaseReturns] = useState([]);
  const [deletedReturns, setDeletedReturns] = useState([]);
  const [purchases, setPurchases] = useState([]);

  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [showDeleted, setShowDeleted] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState(null);

  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [invoiceSearch, setInvoiceSearch] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(null);

  // Purchase Return Settings
  const [returnSettings, setReturnSettings] = useState({
    show_sku: false,
    show_batch: false,
    show_expiry: false,
    show_remark: false,
    debit_note_prefix: "DN-",
  });

  // ---------- LOAD PURCHASE RETURN LIST ----------

  const fetchReturns = async () => {
    setLoading(true);
    setListError("");

    try {
      const response = await api.get("purchase-returns/?deleted=all");
      const rows = asList(response.data).map(returnFromApi);

      setPurchaseReturns(rows.filter((row) => !row.deleted));
      setDeletedReturns(rows.filter((row) => row.deleted));
    } catch (error) {
      console.error(
        "Fetch purchase returns error:",
        error.response?.data || error
      );

      setListError(
        "Unable to load purchase returns. Check that the Django API is running."
      );
    } finally {
      setLoading(false);
    }
  };

  // ---------- LOAD PURCHASE INVOICES ----------

  const fetchPurchases = async () => {
    try {
      const response = await api.get("purchases/");
      setPurchases(asList(response.data).map(purchaseFromApi));
    } catch (error) {
      console.error(
        "Fetch purchases error:",
        error.response?.data || error
      );

      setListError("Unable to load purchase invoices.");
    }
  };

  // ---------- LOAD PURCHASE RETURN SETTINGS ----------

  const fetchReturnSettings = async () => {
    try {
      const response = await api.get("settings/purchase-return/");

      // Supports both direct serializer response and wrapped response.
      const data =
        response.data?.settings ||
        response.data ||
        {};

      setReturnSettings({
        show_sku: data.show_sku ?? false,
        show_batch: data.show_batch ?? false,
        show_expiry: data.show_expiry ?? false,
        show_remark: data.show_remark ?? false,
        debit_note_prefix: data.debit_note_prefix || "DN-",
      });
    } catch (error) {
      console.error(
        "Purchase Return settings error:",
        error.response?.data || error
      );
    }
  };

  useEffect(() => {
    fetchReturns();
    fetchPurchases();
    fetchReturnSettings();
  }, []);

  // ---------- DERIVED DATA ----------

  const visibleReturns = showDeleted
    ? deletedReturns
    : purchaseReturns;

  const filteredReturns = useMemo(() => {
    const q = search.toLowerCase();

    return visibleReturns.filter((row) =>
      [
        row.originalInvoiceNo,
        row.ledger,
        row.debitNoteNo,
        row.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [visibleReturns, search]);

  const filteredPurchases = useMemo(() => {
    const q = invoiceSearch.toLowerCase();

    return purchases.filter((p) => {
      const dateOk =
        (!fromDate || p.invoiceDate >= fromDate) &&
        (!toDate || p.invoiceDate <= toDate);

      const searchOk = [p.inwardNo, p.invoiceNo, p.ledger]
        .join(" ")
        .toLowerCase()
        .includes(q);

      return dateOk && searchOk;
    });
  }, [purchases, invoiceSearch, fromDate, toDate]);

  const totals = useMemo(() => {
    if (!form) {
      return { taxable: 0, tax: 0, total: 0, items: 0 };
    }

    return form.items.reduce(
      (acc, item) => {
        const line = calculateLine(item);

        acc.taxable += line.taxable;
        acc.tax += line.tax;
        acc.total += line.total;

        if (item.itemName.trim()) acc.items += 1;

        return acc;
      },
      { taxable: 0, tax: 0, total: 0, items: 0 }
    );
  }, [form]);

  // Round off calculation
  const roundOffValue = form
    ? form.autoRoundOff
      ? Math.round(totals.total) - totals.total
      : Number(form.roundOff || 0)
    : 0;

  const returnAmount = totals.total + roundOffValue;

  // ---------- OPEN INVOICE SELECTION ----------

  function openInvoiceSelection() {
    setShowDeleted(false);
    setFromDate("");
    setToDate("");
    setInvoiceSearch("");

    fetchPurchases();
    setPage("select");
  }

  // ---------- START NEW RETURN ----------

  function startReturn(purchase) {
    setSelectedPurchase(purchase || null);
    setFormError("");

    const items = purchase
      ? purchase.items.map((item) => ({
          ...item,
          id: `p-${purchase.id}-${item.id}`,
          returnReason: "",
          sku: item.sku || "",
          batch: item.batch || "",
          expiry: item.expiry || "",
          itemRemark: item.itemRemark || "",
        }))
      : [blankItem()];

    setEditingId(null);

    setForm({
      partyLedger: purchase?.ledger || "",
      purchaseLedger: purchase?.purchaseLedger || "Local Purchase",
      address: purchase?.address || "",
      stateOfSupply: purchase?.stateOfSupply || "Gujarat",
      returnDate: today(),
      originalInvoiceNo: purchase?.inwardNo || "",
      supplierInvoiceNo: purchase?.invoiceNo || "",
      hsnCode: purchase?.hsnCode || "",
      debitNoteNo: nextDebitNoteNumber(
        returnSettings,
        [...purchaseReturns, ...deletedReturns]
      ),
      cash: false,
      remark: "",
      autoRoundOff: true,
      roundOff: 0,
      items,
    });

    setPage("entry");
  }

  // ---------- UPDATE FORM ----------

  function updateForm(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function updateItem(index, field, value) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, i) =>
        i === index
          ? { ...item, [field]: value }
          : item
      ),
    }));
  }

  function addItemRow() {
    setForm((current) => ({
      ...current,
      items: [...current.items, blankItem()],
    }));
  }

  function removeItemRow(index) {
    setForm((current) => ({
      ...current,
      items: current.items.filter((_, i) => i !== index),
    }));
  }

  // ---------- SAVE PURCHASE RETURN ----------

  async function handleSaveReturn() {
    if (saving) return;

    if (!form.partyLedger.trim()) {
      setFormError("Please select or enter Party Ledger.");
      return;
    }

    if (!form.returnDate || !form.debitNoteNo.trim()) {
      setFormError("Please enter Return Date and Debit Note Number.");
      return;
    }

    if (
      !form.items.some(
        (item) => item.itemName.trim() && Number(item.qty) > 0
      )
    ) {
      setFormError(
        "Add at least one item with return quantity greater than zero."
      );
      return;
    }

    const payload = returnToApi(
      form,
      totals,
      roundOffValue,
      returnAmount
    );

    setSaving(true);
    setFormError("");

    try {
      if (editingId) {
        await api.put(
          `purchase-returns/${editingId}/`,
          payload
        );
      } else {
        await api.post("purchase-returns/", payload);
      }

      await fetchReturns();
      backToList();
    } catch (error) {
      console.error(
        "Save purchase return error:",
        error.response?.data || error
      );

      setFormError(
        errorText(
          error,
          "Unable to save purchase return. Please check the server and try again."
        )
      );
    } finally {
      setSaving(false);
    }
  }

  // ---------- EDIT RETURN ----------

  function editReturn(row) {
    setEditingId(row.id);
    setFormError("");

    setForm({
      ...row.form,
      items: row.form.items.map((item) => ({ ...item })),
    });

    setSelectedPurchase(null);
    setPage("entry");
  }

  // ---------- VIEW RETURN ----------

  function viewReturn(row) {
    setEditingId(null);
    setFormError("");

    setForm({
      ...row.form,
      items: row.form.items.map((item) => ({ ...item })),
    });

    setSelectedPurchase(null);
    setPage("view");
  }

  // ---------- DELETE RETURN ----------

  async function deleteReturn(row) {
    if (
      !window.confirm(
        `Move debit note ${row.debitNoteNo} to Deleted Returns?`
      )
    ) {
      return;
    }

    try {
      await api.delete(`purchase-returns/${row.id}/`);
      await fetchReturns();
    } catch (error) {
      console.error(
        "Delete purchase return error:",
        error.response?.data || error
      );

      alert("Unable to delete this purchase return.");
    }
  }

  // ---------- RESTORE RETURN ----------

  async function restoreReturn(row) {
    try {
      await api.post(
        `purchase-returns/${row.id}/restore/`
      );

      await fetchReturns();
    } catch (error) {
      console.error(
        "Restore purchase return error:",
        error.response?.data || error
      );

      alert("Unable to restore this purchase return.");
    }
  }

  // ---------- PERMANENT DELETE ----------

  async function permanentlyDeleteReturn(row) {
    if (
      !window.confirm(
        `Permanently delete debit note ${row.debitNoteNo}? This cannot be undone.`
      )
    ) {
      return;
    }

    try {
      await api.delete(
        `purchase-returns/${row.id}/permanent-delete/`
      );

      await fetchReturns();
    } catch (error) {
      console.error(
        "Permanent delete error:",
        error.response?.data || error
      );

      alert("Unable to permanently delete this purchase return.");
    }
  }

  // ---------- BACK TO LIST ----------

  function backToList() {
    setPage("list");
    setForm(null);
    setSelectedPurchase(null);
    setEditingId(null);
    setFormError("");
  }

  // F2 = Save
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "F2" && page === "entry") {
        event.preventDefault();
        handleSaveReturn();
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // ---------- SELECT PURCHASE INVOICE SCREEN ----------

  if (page === "select") {
    return (
      <div className="pr-app">
        <div className="pr-page-heading">
          <button
            className="pr-btn pr-btn-light"
            onClick={backToList}
          >
            ← Back
          </button>

          <h2>Select Purchase Invoice to Return</h2>

          <button
            className="pr-btn pr-btn-outline"
            onClick={() => startReturn(null)}
          >
            + Skip / Manual Return
          </button>
        </div>

        <div className="pr-filter-row">
          <label>
            From Date
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </label>

          <label>
            To Date
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </label>

          <label className="pr-search-wide">
            Search Ledger / Invoice No.
            <input
              value={invoiceSearch}
              onChange={(e) => setInvoiceSearch(e.target.value)}
              placeholder="Search..."
            />
          </label>
        </div>

        <div className="pr-table-wrap">
          <table className="pr-table">
            <thead>
              <tr>
                <th>Inward No.</th>
                <th>Inv Date</th>
                <th>Invoice No.</th>
                <th>Ledger (Cr. Side)</th>
                <th>Taxable Amt</th>
                <th>Tax Amt</th>
                <th>Final Amount</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredPurchases.map((purchase) => {
                const subtotal = purchase.items.reduce(
                  (sum, item) =>
                    sum + calculateLine(item).taxable,
                  0
                );

                const tax = purchase.items.reduce(
                  (sum, item) =>
                    sum + calculateLine(item).tax,
                  0
                );

                return (
                  <tr key={purchase.id}>
                    <td>{purchase.inwardNo}</td>
                    <td>{purchase.invoiceDate}</td>
                    <td>
                      <strong>{purchase.invoiceNo}</strong>
                    </td>
                    <td className="pr-link">
                      {purchase.ledger}
                    </td>
                    <td>₹ {money(subtotal)}</td>
                    <td>₹ {money(tax)}</td>
                    <td>
                      <strong>
                        ₹ {money(subtotal + tax)}
                      </strong>
                    </td>
                    <td>
                      <button
                        className="pr-btn pr-btn-primary"
                        onClick={() => startReturn(purchase)}
                      >
                        Create Return →
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredPurchases.length === 0 && (
                <tr>
                  <td colSpan="8" className="pr-empty">
                    No purchase invoices found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ---------- ENTRY / VIEW SCREEN ----------

  if (page === "entry" || page === "view") {
    const readOnly = page === "view";

    return (
      <div className="pr-app">
        <div className="pr-entry-heading">
          <h2>Purchase Return Entry</h2>

          <label className="pr-cash-toggle">
            <input
              type="checkbox"
              checked={form.cash}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("cash", e.target.checked)
              }
            />
            Cash
          </label>

          <div className="pr-debit-note">
            <span>DEBIT NOTE NO</span>
            <input
              value={form.debitNoteNo}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("debitNoteNo", e.target.value)
              }
            />
          </div>
        </div>

        <div className="pr-form-grid">
          <label>
            Party Ledger *
            <input
              list="pr-ledgers"
              value={form.partyLedger}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("partyLedger", e.target.value)
              }
              placeholder="Select party ledger"
            />

            <datalist id="pr-ledgers">
              {[
                ...new Set(
                  purchases.map((p) => p.ledger).filter(Boolean)
                ),
              ].map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </label>

          <label>
            Purchase Ledger *
            <select
              value={form.purchaseLedger}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("purchaseLedger", e.target.value)
              }
            >
              <option>Local Purchase</option>
              <option>Interstate Purchase</option>
              <option>Import Purchase</option>
            </select>
          </label>

          <label>
            HSN Code
            <input
              value={form.hsnCode}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("hsnCode", e.target.value)
              }
              placeholder="HSN Code"
            />
          </label>

          <label className="pr-span-1">
            Address / Contact Info
            <input
              value={form.address}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("address", e.target.value)
              }
              placeholder="Address / Contact Info"
            />
          </label>

          <label>
            State of Supply *
            <select
              value={form.stateOfSupply}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("stateOfSupply", e.target.value)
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
            Return Date *
            <input
              type="date"
              value={form.returnDate}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("returnDate", e.target.value)
              }
            />
          </label>

          <label>
            Original Invoice No. *
            <select
              value={form.originalInvoiceNo}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("originalInvoiceNo", e.target.value)
              }
            >
              <option value="">Select Original Invoice</option>

              {purchases.map((p) => (
                <option key={p.id} value={p.inwardNo}>
                  {p.inwardNo} - {p.invoiceNo}
                </option>
              ))}

              {form.originalInvoiceNo &&
                !purchases.some(
                  (p) => p.inwardNo === form.originalInvoiceNo
                ) && (
                  <option value={form.originalInvoiceNo}>
                    {form.originalInvoiceNo}
                  </option>
                )}
            </select>
          </label>
        </div>

        {/* ITEM GRID - COLUMNS CONTROLLED BY PURCHASE RETURN SETTINGS */}

        <div className="pr-table-wrap pr-items-wrap">
          <table className="pr-table pr-items-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Item Name</th>

                {returnSettings.show_sku && <th>SKU</th>}
                {returnSettings.show_batch && <th>Batch</th>}
                {returnSettings.show_expiry && <th>Expiry</th>}
                {returnSettings.show_remark && <th>Item Remark</th>}

                <th>Qty</th>
                <th>Unit</th>
                <th>Price/Unit</th>
                <th>Tax %</th>
                <th>Tax Amt</th>
                <th>Amount</th>

                {!readOnly && <th>Remove</th>}
              </tr>
            </thead>

            <tbody>
              {form.items.map((item, index) => {
                const line = calculateLine(item);

                return (
                  <tr key={item.id}>
                    <td>{index + 1}</td>

                    <td>
                      <input
                        className="pr-cell-input pr-item-name"
                        value={item.itemName}
                        disabled={readOnly}
                        onChange={(e) =>
                          updateItem(
                            index,
                            "itemName",
                            e.target.value
                          )
                        }
                        placeholder="Search Item..."
                      />
                    </td>

                    {returnSettings.show_sku && (
                      <td>
                        <input
                          className="pr-cell-input"
                          value={item.sku || ""}
                          disabled={readOnly}
                          onChange={(e) =>
                            updateItem(
                              index,
                              "sku",
                              e.target.value
                            )
                          }
                        />
                      </td>
                    )}

                    {returnSettings.show_batch && (
                      <td>
                        <input
                          className="pr-cell-input"
                          value={item.batch || ""}
                          disabled={readOnly}
                          onChange={(e) =>
                            updateItem(
                              index,
                              "batch",
                              e.target.value
                            )
                          }
                        />
                      </td>
                    )}

                    {returnSettings.show_expiry && (
                      <td>
                        <input
                          className="pr-cell-input"
                          type="date"
                          value={item.expiry || ""}
                          disabled={readOnly}
                          onChange={(e) =>
                            updateItem(
                              index,
                              "expiry",
                              e.target.value
                            )
                          }
                        />
                      </td>
                    )}

                    {returnSettings.show_remark && (
                      <td>
                        <input
                          className="pr-cell-input"
                          value={item.itemRemark || ""}
                          disabled={readOnly}
                          onChange={(e) =>
                            updateItem(
                              index,
                              "itemRemark",
                              e.target.value
                            )
                          }
                        />
                      </td>
                    )}

                    <td>
                      <input
                        className="pr-cell-input pr-number"
                        type="number"
                        min="0"
                        step="0.001"
                        max={
                          selectedPurchase?.items.find(
                            (x) => x.itemName === item.itemName
                          )?.qty || undefined
                        }
                        value={item.qty}
                        disabled={readOnly}
                        onChange={(e) =>
                          updateItem(index, "qty", e.target.value)
                        }
                      />
                    </td>

                    <td>
                      <input
                        className="pr-cell-input pr-unit"
                        value={item.unit}
                        disabled={readOnly}
                        onChange={(e) =>
                          updateItem(index, "unit", e.target.value)
                        }
                      />
                    </td>

                    <td>
                      <input
                        className="pr-cell-input pr-number"
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.price}
                        disabled={readOnly}
                        onChange={(e) =>
                          updateItem(index, "price", e.target.value)
                        }
                      />
                    </td>

                    <td>
                      <select
                        className="pr-cell-input"
                        value={item.taxRate}
                        disabled={readOnly}
                        onChange={(e) =>
                          updateItem(
                            index,
                            "taxRate",
                            Number(e.target.value)
                          )
                        }
                      >
                        {[0, 5, 12, 18, 28].map((rate) => (
                          <option key={rate} value={rate}>
                            {rate}%
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="pr-muted-number">
                      {money(line.tax)}
                    </td>

                    <td className="pr-red-number">
                      {money(line.total)}
                    </td>

                    {!readOnly && (
                      <td>
                        <button
                          className="pr-icon-btn"
                          title="Remove item"
                          onClick={() => removeItemRow(index)}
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
        </div>

        {!readOnly && (
          <button className="pr-add-line" onClick={addItemRow}>
            + Add Item
          </button>
        )}

        <div className="pr-bottom-panel">
          <label className="pr-remark">
            Overall Return Remark
            <textarea
              value={form.remark}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("remark", e.target.value)
              }
              placeholder="Add generic transaction details..."
            />
          </label>

          <div className="pr-totals">
            <div>
              <span>Total Items:</span>
              <strong>{totals.items}</strong>
            </div>

            <div>
              <span>Total Taxable:</span>
              <strong>{money(totals.taxable)}</strong>
            </div>

            <div>
              <span>Total Tax:</span>
              <strong>{money(totals.tax)}</strong>
            </div>

            <div className="pr-round-row">
              <label>
                <input
                  type="checkbox"
                  checked={form.autoRoundOff}
                  disabled={readOnly}
                  onChange={(e) =>
                    updateForm("autoRoundOff", e.target.checked)
                  }
                />
                Auto Round-Off:
              </label>

              <input
                type="number"
                step="0.01"
                value={
                  form.autoRoundOff
                    ? roundOffValue.toFixed(2)
                    : form.roundOff
                }
                disabled={readOnly || form.autoRoundOff}
                onChange={(e) =>
                  updateForm("roundOff", e.target.value)
                }
              />
            </div>

            <div className="pr-grand-total">
              <span>Return Amount:</span>
              <strong>− ₹ {money(returnAmount)}</strong>
            </div>

            <small>Includes ₹{money(totals.tax)} tax</small>
          </div>
        </div>

        {formError && (
          <p
            className="pr-error"
            style={{ color: "#dc2626", margin: "8px 0" }}
          >
            {formError}
          </p>
        )}

        <div className="pr-footer-actions">
          <button
            className="pr-btn pr-btn-light"
            onClick={backToList}
          >
            Back / Cancel
          </button>

          {!readOnly && (
            <button
              className="pr-btn pr-btn-primary pr-save"
              onClick={handleSaveReturn}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save (F2)"}
            </button>
          )}

          {readOnly && (
            <button
              className="pr-btn pr-btn-primary"
              onClick={backToList}
            >
              Close
            </button>
          )}
        </div>
      </div>
    );
  }

  // ---------- PURCHASE RETURN LIST ----------

  return (
    <div className="pr-app">
      <div className="pr-list-heading">
        <h2>
          {showDeleted
            ? "Deleted Purchase Returns"
            : "Purchase Return Master"}
        </h2>

        <button
          className="pr-btn pr-btn-primary"
          onClick={openInvoiceSelection}
        >
          ＋ Add Return
        </button>

        <button
          className="pr-btn pr-btn-light"
          onClick={() => setShowDeleted((v) => !v)}
        >
          ▣ {showDeleted ? "Active Returns" : "Deleted Returns"}
        </button>

        <input
          className="pr-list-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search Debit Note, Ledger..."
        />
      </div>

      {listError && (
        <p
          className="pr-error"
          style={{ color: "#dc2626", margin: "8px 0" }}
        >
          {listError}
        </p>
      )}

      <div className="pr-table-wrap">
        {loading ? (
          <p className="pr-empty">
            Loading purchase returns...
          </p>
        ) : (
          <table className="pr-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Orig. Inv No.</th>
                <th>Ledger</th>
                <th>Return Amount</th>
                <th>Debit Note No.</th>
                <th>Status</th>
                <th>View</th>
                <th>Edit</th>
                <th>{showDeleted ? "Restore" : "Delete"}</th>
              </tr>
            </thead>

            <tbody>
              {filteredReturns.map((row) => (
                <tr key={row.id}>
                  <td>{row.date}</td>
                  <td>{row.originalInvoiceNo}</td>
                  <td>{row.ledger}</td>

                  <td className="pr-red-number">
                    − ₹ {money(row.returnAmount)}
                  </td>

                  <td>{row.debitNoteNo}</td>

                  <td>
                    <span className="pr-status">
                      {row.status}
                    </span>
                  </td>

                  <td>
                    <button
                      className="pr-text-btn"
                      onClick={() => viewReturn(row)}
                    >
                      View
                    </button>
                  </td>

                  <td>
                    {!showDeleted && (
                      <button
                        className="pr-text-btn"
                        onClick={() => editReturn(row)}
                      >
                        Edit
                      </button>
                    )}
                  </td>

                  <td>
                    {showDeleted ? (
                      <>
                        <button
                          className="pr-text-btn"
                          onClick={() => restoreReturn(row)}
                        >
                          Restore
                        </button>

                        <button
                          className="pr-text-btn pr-danger"
                          onClick={() =>
                            permanentlyDeleteReturn(row)
                          }
                        >
                          Delete Forever
                        </button>
                      </>
                    ) : (
                      <button
                        className="pr-text-btn pr-danger"
                        onClick={() => deleteReturn(row)}
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}

              {filteredReturns.length === 0 && (
                <tr>
                  <td colSpan="9" className="pr-empty">
                    {showDeleted
                      ? "No deleted purchase returns found."
                      : "No purchase returns found."}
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
