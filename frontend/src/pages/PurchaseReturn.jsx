import React, { useEffect, useMemo, useState } from "react";
import "../css/PurchaseReturn.css";

/*
  Purchase Return workflow:
  1. Purchase Return list -> Add Return
  2. Select Purchase Invoice -> Create Return
  3. Purchase Return Entry -> Save (creates debit note)

  This is a frontend demo with sample data. Replace SAMPLE_PURCHASES and
  handleSaveReturn() with your Django REST API calls when your endpoints are ready.
*/

const SAMPLE_PURCHASES = [
  {
    id: 1,
    inwardNo: "P-1001",
    invoiceDate: "2026-12-11",
    invoiceNo: "123456",
    ledger: "Cash -in delivery",
    purchaseLedger: "Local Purchase",
    stateOfSupply: "Jammu & Kashmir",
    address: "Supplier address",
    hsnCode: "1234",
    items: [
      {
        id: 1,
        itemName: "I PHONE",
        qty: 1,
        unit: "BOX",
        price: 50000,
        taxRate: 5,
        hsnCode: "1234",
      },
    ],
  },
  {
    id: 2,
    inwardNo: "P-1002",
    invoiceDate: "2026-12-10",
    invoiceNo: "INV-2026-002",
    ledger: "ABC Electronics",
    purchaseLedger: "Local Purchase",
    stateOfSupply: "Gujarat",
    address: "Rajkot, Gujarat",
    hsnCode: "8517",
    items: [
      {
        id: 1,
        itemName: "Samsung Mobile",
        qty: 5,
        unit: "PCS",
        price: 12000,
        taxRate: 18,
        hsnCode: "8517",
      },
      {
        id: 2,
        itemName: "Mobile Cover",
        qty: 10,
        unit: "PCS",
        price: 200,
        taxRate: 18,
        hsnCode: "3926",
      },
    ],
  },
];

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const today = () => new Date().toISOString().slice(0, 10);

function newDebitNoteNumber(settings, count) {
  const prefix = settings?.debit_note_prefix || "DN-";
  const start = Number(settings?.debit_note_start_sequence || 1001);
  return `${prefix}${String(start + count).padStart(4, "0")}`;
}

function calculateLine(item) {
  const taxable = Number(item.qty || 0) * Number(item.price || 0);
  const tax = taxable * (Number(item.taxRate || 0) / 100);
  return { taxable, tax, total: taxable + tax };
}

export default function PurchaseReturn() {
  const [page, setPage] = useState("list");
  const [purchaseReturns, setPurchaseReturns] = useState([]);
  const [deletedReturns, setDeletedReturns] = useState([]);
  const [showDeleted, setShowDeleted] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState(null);
  const [returnSettings, setReturnSettings] = useState({
    show_sku: false, show_batch: false, show_expiry: false, show_remark: false,
    debit_note_prefix: "DN-"
  });

  useEffect(() => {
    fetch("http://127.0.0.1:8000/api/settings/purchase-return/")
      .then((res) => { if (!res.ok) throw new Error("Unable to load Purchase Return settings"); return res.json(); })
      .then((data) => { if (data.success && data.settings) setReturnSettings(data.settings); })
      .catch((err) => console.error("Purchase Return settings:", err));
  }, []);

  const visibleReturns = showDeleted ? deletedReturns : purchaseReturns;

  const filteredReturns = useMemo(() => {
    const q = search.toLowerCase();
    return visibleReturns.filter((row) =>
      [row.originalInvoiceNo, row.ledger, row.debitNoteNo, row.status]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [visibleReturns, search]);

  const filteredPurchases = useMemo(() => {
    const q = invoiceSearch.toLowerCase();
    return SAMPLE_PURCHASES.filter((p) => {
      const dateOk =
        (!fromDate || p.invoiceDate >= fromDate) &&
        (!toDate || p.invoiceDate <= toDate);
      const searchOk = [p.inwardNo, p.invoiceNo, p.ledger]
        .join(" ")
        .toLowerCase()
        .includes(q);
      return dateOk && searchOk;
    });
  }, [invoiceSearch, fromDate, toDate]);

  const totals = useMemo(() => {
    if (!form) return { taxable: 0, tax: 0, total: 0, items: 0 };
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

  function openInvoiceSelection() {
    setShowDeleted(false);
    setFromDate("");
    setToDate("");
    setInvoiceSearch("");
    setPage("select");
  }

  function startReturn(purchase) {
    setSelectedPurchase(purchase || null);
    const items = purchase
      ? purchase.items.map((item) => ({
          ...item,
          qty: item.qty,
          returnReason: "",
        }))
      : [
          {
            id: Date.now(),
            itemName: "",
            qty: 1,
            unit: "PCS",
            price: 0,
            taxRate: 0,
            hsnCode: "",
            returnReason: "",
            sku: "", batch: "", expiry: "", itemRemark: ""
          },
        ];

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
      debitNoteNo: newDebitNoteNumber(returnSettings, purchaseReturns.length + deletedReturns.length),
      cash: false,
      remark: "",
      autoRoundOff: true,
      roundOff: 0,
      items,
    });
    setPage("entry");
  }

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateItem(index, field, value) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      ),
    }));
  }

  function addItemRow() {
    setForm((current) => ({
      ...current,
      items: [
        ...current.items,
        {
          id: Date.now(),
          itemName: "",
          qty: 1,
          unit: "PCS",
          price: 0,
          taxRate: 0,
          hsnCode: "",
          returnReason: "",
          sku: "", batch: "", expiry: "", itemRemark: ""
        },
      ],
    }));
  }

  function removeItemRow(index) {
    setForm((current) => ({
      ...current,
      items: current.items.filter((_, i) => i !== index),
    }));
  }

  function handleSaveReturn() {
    if (!form.partyLedger.trim()) {
      alert("Please select or enter Party Ledger.");
      return;
    }
    if (!form.returnDate || !form.debitNoteNo.trim()) {
      alert("Please enter Return Date and Debit Note Number.");
      return;
    }
    if (!form.items.length || !form.items.some((item) => item.itemName.trim() && Number(item.qty) > 0)) {
      alert("Add at least one item with return quantity greater than zero.");
      return;
    }

    const row = {
      id: editingId || Date.now(),
      date: form.returnDate,
      originalInvoiceNo: form.originalInvoiceNo || "Manual",
      ledger: form.partyLedger,
      returnAmount: totals.total,
      debitNoteNo: form.debitNoteNo,
      status: "Saved",
      form: { ...form, items: form.items.map((item) => ({ ...item })) },
    };

    if (editingId) {
      setPurchaseReturns((current) =>
        current.map((item) => (item.id === editingId ? row : item))
      );
    } else {
      setPurchaseReturns((current) => [row, ...current]);
    }

    // BACKEND INTEGRATION:
    // await API.post("/purchase-returns/", row);
    // For edits: await API.put(`/purchase-returns/${editingId}/`, row);

    setPage("list");
    setForm(null);
    setSelectedPurchase(null);
    setEditingId(null);
  }

  function editReturn(row) {
    setEditingId(row.id);
    setForm({ ...row.form, items: row.form.items.map((item) => ({ ...item })) });
    setSelectedPurchase(null);
    setPage("entry");
  }

  function viewReturn(row) {
    setEditingId(null);
    setForm({ ...row.form, items: row.form.items.map((item) => ({ ...item })) });
    setSelectedPurchase(null);
    setPage("view");
  }

  function deleteReturn(row) {
    if (!window.confirm(`Move debit note ${row.debitNoteNo} to Deleted Returns?`)) return;
    setPurchaseReturns((current) => current.filter((item) => item.id !== row.id));
    setDeletedReturns((current) => [row, ...current]);
  }

  function restoreReturn(row) {
    setDeletedReturns((current) => current.filter((item) => item.id !== row.id));
    setPurchaseReturns((current) => [row, ...current]);
  }

  function backToList() {
    setPage("list");
    setForm(null);
    setSelectedPurchase(null);
    setEditingId(null);
  }

  if (page === "select") {
    return (
      <div className="pr-app">
        <div className="pr-page-heading">
          <button className="pr-btn pr-btn-light" onClick={backToList}>← Back</button>
          <h2>Select Purchase Invoice to Return</h2>
          <button className="pr-btn pr-btn-outline" onClick={() => startReturn(null)}>
            + Skip / Manual Return
          </button>
        </div>

        <div className="pr-filter-row">
          <label>From Date<input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} /></label>
          <label>To Date<input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} /></label>
          <label className="pr-search-wide">Search Ledger / Invoice No.
            <input value={invoiceSearch} onChange={(e) => setInvoiceSearch(e.target.value)} placeholder="Search..." />
          </label>
        </div>

        <div className="pr-table-wrap">
          <table className="pr-table">
            <thead>
              <tr>
                <th>Inward No.</th><th>Inv Date</th><th>Invoice No.</th>
                <th>Ledger (Cr. Side)</th><th>Taxable Amt</th><th>Tax Amt</th>
                <th>Final Amount</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredPurchases.map((purchase) => {
                const subtotal = purchase.items.reduce((sum, item) => sum + calculateLine(item).taxable, 0);
                const tax = purchase.items.reduce((sum, item) => sum + calculateLine(item).tax, 0);
                return (
                  <tr key={purchase.id}>
                    <td>{purchase.inwardNo}</td>
                    <td>{purchase.invoiceDate}</td>
                    <td><strong>{purchase.invoiceNo}</strong></td>
                    <td className="pr-link">{purchase.ledger}</td>
                    <td>₹ {money(subtotal)}</td>
                    <td>₹ {money(tax)}</td>
                    <td><strong>₹ {money(subtotal + tax)}</strong></td>
                    <td><button className="pr-btn pr-btn-primary" onClick={() => startReturn(purchase)}>Create Return →</button></td>
                  </tr>
                );
              })}
              {filteredPurchases.length === 0 && (
                <tr><td colSpan="8" className="pr-empty">No purchase invoices found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (page === "entry" || page === "view") {
    const readOnly = page === "view";
    return (
      <div className="pr-app">
        <div className="pr-entry-heading">
          <h2>Purchase Return Entry</h2>
          <label className="pr-cash-toggle">
            <input type="checkbox" checked={form.cash} disabled={readOnly} onChange={(e) => updateForm("cash", e.target.checked)} />
            Cash
          </label>
          <div className="pr-debit-note">
            <span>DEBIT NOTE NO</span>
            <input value={form.debitNoteNo} disabled={readOnly} onChange={(e) => updateForm("debitNoteNo", e.target.value)} />
          </div>
        </div>

        <div className="pr-form-grid">
          <label>Party Ledger *
            <input list="pr-ledgers" value={form.partyLedger} disabled={readOnly} onChange={(e) => updateForm("partyLedger", e.target.value)} placeholder="Select party ledger" />
            <datalist id="pr-ledgers"><option value="Cash -in delivery" /><option value="ABC Electronics" /><option value="Local Supplier" /></datalist>
          </label>
          <label>Purchase Ledger *
            <select value={form.purchaseLedger} disabled={readOnly} onChange={(e) => updateForm("purchaseLedger", e.target.value)}>
              <option>Local Purchase</option><option>Interstate Purchase</option><option>Import Purchase</option>
            </select>
          </label>
          <label>HSN Code
            <input value={form.hsnCode} disabled={readOnly} onChange={(e) => updateForm("hsnCode", e.target.value)} placeholder="HSN Code" />
          </label>
          <label className="pr-span-1">Address / Contact Info
            <input value={form.address} disabled={readOnly} onChange={(e) => updateForm("address", e.target.value)} placeholder="Address / Contact Info" />
          </label>
          <label>State of Supply *
            <select value={form.stateOfSupply} disabled={readOnly} onChange={(e) => updateForm("stateOfSupply", e.target.value)}>
              {["Gujarat", "Maharashtra", "Rajasthan", "Jammu & Kashmir", "Delhi", "Karnataka"].map((state) => <option key={state}>{state}</option>)}
            </select>
          </label>
          <label>Return Date *
            <input type="date" value={form.returnDate} disabled={readOnly} onChange={(e) => updateForm("returnDate", e.target.value)} />
          </label>
          <label>Original Invoice No. *
            <select value={form.originalInvoiceNo} disabled={readOnly} onChange={(e) => updateForm("originalInvoiceNo", e.target.value)}>
              <option value="">Select Original Invoice</option>
              {SAMPLE_PURCHASES.map((p) => <option key={p.id} value={p.inwardNo}>{p.inwardNo} - {p.invoiceNo}</option>)}
              {form.originalInvoiceNo && !SAMPLE_PURCHASES.some((p) => p.inwardNo === form.originalInvoiceNo) && <option value={form.originalInvoiceNo}>{form.originalInvoiceNo}</option>}
            </select>
          </label>
        </div>

        <div className="pr-table-wrap pr-items-wrap">
          <table className="pr-table pr-items-table">
            <thead>
              <tr><th>#</th><th>Item Name</th>{returnSettings.show_sku && <th>SKU</th>}{returnSettings.show_batch && <th>Batch</th>}{returnSettings.show_expiry && <th>Expiry</th>}{returnSettings.show_remark && <th>Item Remark</th>}<th>Qty</th><th>Unit</th><th>Price/Unit</th><th>Tax %</th><th>Tax Amt</th><th>Amount</th>{!readOnly && <th>Remove</th>}</tr>
            </thead>
            <tbody>
              {form.items.map((item, index) => {
                const line = calculateLine(item);
                return (
                  <tr key={item.id}>
                    <td>{index + 1}</td>
                    <td><input className="pr-cell-input pr-item-name" value={item.itemName} disabled={readOnly} onChange={(e) => updateItem(index, "itemName", e.target.value)} placeholder="Search Item..." /></td>
                    {returnSettings.show_sku && <td><input className="pr-cell-input" value={item.sku || ""} disabled={readOnly} onChange={(e) => updateItem(index, "sku", e.target.value)} /></td>}
                    {returnSettings.show_batch && <td><input className="pr-cell-input" value={item.batch || ""} disabled={readOnly} onChange={(e) => updateItem(index, "batch", e.target.value)} /></td>}
                    {returnSettings.show_expiry && <td><input className="pr-cell-input" type="date" value={item.expiry || ""} disabled={readOnly} onChange={(e) => updateItem(index, "expiry", e.target.value)} /></td>}
                    {returnSettings.show_remark && <td><input className="pr-cell-input" value={item.itemRemark || ""} disabled={readOnly} onChange={(e) => updateItem(index, "itemRemark", e.target.value)} /></td>}
                    <td><input className="pr-cell-input pr-number" type="number" min="0" max={selectedPurchase?.items.find((x) => x.itemName === item.itemName)?.qty || undefined} value={item.qty} disabled={readOnly} onChange={(e) => updateItem(index, "qty", e.target.value)} /></td>
                    <td><input className="pr-cell-input pr-unit" value={item.unit} disabled={readOnly} onChange={(e) => updateItem(index, "unit", e.target.value)} /></td>
                    <td><input className="pr-cell-input pr-number" type="number" min="0" value={item.price} disabled={readOnly} onChange={(e) => updateItem(index, "price", e.target.value)} /></td>
                    <td><select className="pr-cell-input" value={item.taxRate} disabled={readOnly} onChange={(e) => updateItem(index, "taxRate", e.target.value)}>{[0, 5, 12, 18, 28].map((rate) => <option key={rate} value={rate}>{rate}%</option>)}</select></td>
                    <td className="pr-muted-number">{money(line.tax)}</td>
                    <td className="pr-red-number">{money(line.total)}</td>
                    {!readOnly && <td><button className="pr-icon-btn" title="Remove item" onClick={() => removeItemRow(index)}>×</button></td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!readOnly && <button className="pr-add-line" onClick={addItemRow}>+ Add Item</button>}

        <div className="pr-bottom-panel">
          <label className="pr-remark">Overall Return Remark
            <textarea value={form.remark} disabled={readOnly} onChange={(e) => updateForm("remark", e.target.value)} placeholder="Add generic transaction details..." />
          </label>
          <div className="pr-totals">
            <div><span>Total Items:</span><strong>{totals.items}</strong></div>
            <div><span>Total Taxable:</span><strong>{money(totals.taxable)}</strong></div>
            <div><span>Total Tax:</span><strong>{money(totals.tax)}</strong></div>
            <div className="pr-round-row">
              <label><input type="checkbox" checked={form.autoRoundOff} disabled={readOnly} onChange={(e) => updateForm("autoRoundOff", e.target.checked)} /> Auto Round-Off:</label>
              <input type="number" step="0.01" value={form.roundOff} disabled={readOnly || form.autoRoundOff} onChange={(e) => updateForm("roundOff", e.target.value)} />
            </div>
            <div className="pr-grand-total"><span>Return Amount:</span><strong>− ₹ {money(totals.total + (form.autoRoundOff ? 0 : Number(form.roundOff || 0)))}</strong></div>
            <small>Includes ₹{money(totals.tax)} tax</small>
          </div>
        </div>

        <div className="pr-footer-actions">
          <button className="pr-btn pr-btn-light" onClick={backToList}>Back / Cancel</button>
          {!readOnly && <button className="pr-btn pr-btn-primary pr-save" onClick={handleSaveReturn}>Save (F2)</button>}
          {readOnly && <button className="pr-btn pr-btn-primary" onClick={backToList}>Close</button>}
        </div>
      </div>
    );
  }

  return (
    <div className="pr-app">
      <div className="pr-list-heading">
        <h2>{showDeleted ? "Deleted Purchase Returns" : "Purchase Return Master"}</h2>
        <button className="pr-btn pr-btn-primary" onClick={openInvoiceSelection}>＋ Add Return</button>
        <button className="pr-btn pr-btn-light" onClick={() => setShowDeleted((v) => !v)}>
          ▣ {showDeleted ? "Active Returns" : "Deleted Returns"}
        </button>
        <input className="pr-list-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Debit Note, Ledger..." />
      </div>

      <div className="pr-table-wrap">
        <table className="pr-table">
          <thead>
            <tr><th>Date</th><th>Orig. Inv No.</th><th>Ledger</th><th>Return Amount</th><th>Debit Note No.</th><th>Status</th><th>View</th><th>Edit</th><th>Delete</th></tr>
          </thead>
          <tbody>
            {filteredReturns.map((row) => (
              <tr key={row.id}>
                <td>{row.date}</td><td>{row.originalInvoiceNo}</td><td>{row.ledger}</td>
                <td className="pr-red-number">− ₹ {money(row.returnAmount)}</td><td>{row.debitNoteNo}</td>
                <td><span className="pr-status">{row.status}</span></td>
                <td><button className="pr-text-btn" onClick={() => viewReturn(row)}>View</button></td>
                <td><button className="pr-text-btn" onClick={() => editReturn(row)}>Edit</button></td>
                <td><button className="pr-text-btn pr-danger" onClick={() => showDeleted ? restoreReturn(row) : deleteReturn(row)}>{showDeleted ? "Restore" : "Delete"}</button></td>
              </tr>
            ))}
            {filteredReturns.length === 0 && (
              <tr><td colSpan="9" className="pr-empty">{showDeleted ? "No deleted purchase returns found." : "No purchase returns found."}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
