import React, { useMemo, useState } from "react";
import "../css/SaleMaster.css";

/*
  Sales Return workflow:
  Sales Return Master -> Add Return -> Select Sales Invoice -> Create Return
  -> Sales Return Entry -> Save Credit Note.

  Demo data is local sample data. Connect the API functions to Django REST
  endpoints before using this module with real company transactions.
*/

const SAMPLE_SALES = [
  {
    id: 1,
    inwardNo: "S-1001",
    invoiceDate: "2026-12-11",
    invoiceNo: "SAL-10001",
    customer: "Cash -in delivery",
    salesLedger: "Local Sales",
    placeOfSupply: "Gujarat",
    address: "",
    customerRef: "",
    items: [
      { id: 1, itemName: "I PHONE", qty: 1, unit: "NOS", price: 50000, taxRate: 5, hsnCode: "1234" },
    ],
  },
  {
    id: 2,
    inwardNo: "S-1002",
    invoiceDate: "2026-12-10",
    invoiceNo: "SAL-10002",
    customer: "ABC Customer",
    salesLedger: "Local Sales",
    placeOfSupply: "Gujarat",
    address: "Rajkot, Gujarat",
    customerRef: "PO-2026-02",
    items: [
      { id: 1, itemName: "Laptop", qty: 2, unit: "PCS", price: 45000, taxRate: 18, hsnCode: "8471" },
      { id: 2, itemName: "Laptop Bag", qty: 2, unit: "PCS", price: 1200, taxRate: 18, hsnCode: "4202" },
    ],
  },
];

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const today = () => new Date().toISOString().slice(0, 10);
const newCreditNoteNumber = (count) => `CN-${String(1001 + count).padStart(4, "0")}`;

function calculateLine(item) {
  const taxable = Number(item.qty || 0) * Number(item.price || 0);
  const tax = taxable * (Number(item.taxRate || 0) / 100);
  return { taxable, tax, total: taxable + tax };
}

export default function SaleMaster() {
  const [page, setPage] = useState("list");
  const [salesReturns, setSalesReturns] = useState([]);
  const [deletedReturns, setDeletedReturns] = useState([]);
  const [showDeleted, setShowDeleted] = useState(false);
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [selectedSale, setSelectedSale] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(null);

  const visibleReturns = showDeleted ? deletedReturns : salesReturns;

  const filteredReturns = useMemo(() => {
    const q = search.toLowerCase();
    return visibleReturns.filter((row) =>
      [row.originalInvoiceNo, row.customerLedger, row.creditNoteNo, row.status]
        .join(" ").toLowerCase().includes(q)
    );
  }, [visibleReturns, search]);

  const filteredSales = useMemo(() => {
    const q = invoiceSearch.toLowerCase();
    return SAMPLE_SALES.filter((sale) => {
      const dateOk = (!fromDate || sale.invoiceDate >= fromDate) &&
        (!toDate || sale.invoiceDate <= toDate);
      const searchOk = [sale.inwardNo, sale.invoiceNo, sale.customer]
        .join(" ").toLowerCase().includes(q);
      return dateOk && searchOk;
    });
  }, [invoiceSearch, fromDate, toDate]);

  const totals = useMemo(() => {
    if (!form) return { taxable: 0, tax: 0, total: 0, count: 0 };
    return form.items.reduce((acc, item) => {
      const line = calculateLine(item);
      acc.taxable += line.taxable;
      acc.tax += line.tax;
      acc.total += line.total;
      if (item.itemName.trim() && Number(item.qty) > 0) acc.count += 1;
      return acc;
    }, { taxable: 0, tax: 0, total: 0, count: 0 });
  }, [form]);

  function openInvoiceSelection() {
    setShowDeleted(false);
    setFromDate("");
    setToDate("");
    setInvoiceSearch("");
    setPage("select");
  }

  function startReturn(sale = null) {
    setSelectedSale(sale);
    const items = sale
      ? sale.items.map((item) => ({ ...item, qty: item.qty, returnReason: "" }))
      : [{ id: Date.now(), itemName: "", qty: 1, unit: "NOS", price: 0, taxRate: 0, hsnCode: "", returnReason: "" }];

    setEditingId(null);
    setForm({
      customerLedger: sale?.customer || "",
      salesLedger: sale?.salesLedger || "Local Sales",
      address: sale?.address || "",
      placeOfSupply: sale?.placeOfSupply || "",
      returnDate: today(),
      originalInvoiceNo: sale?.inwardNo || "",
      supplierInvoiceNo: sale?.invoiceNo || "",
      customerRef: sale?.customerRef || "",
      creditNoteNo: newCreditNoteNumber(salesReturns.length + deletedReturns.length),
      cashInvoice: false,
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
      items: current.items.map((item, i) => i === index ? { ...item, [field]: value } : item),
    }));
  }

  function addItem() {
    setForm((current) => ({
      ...current,
      items: [...current.items, {
        id: Date.now(), itemName: "", qty: 1, unit: "NOS",
        price: 0, taxRate: 0, hsnCode: "", returnReason: "",
      }],
    }));
  }

  function removeItem(index) {
    setForm((current) => ({ ...current, items: current.items.filter((_, i) => i !== index) }));
  }

  function saveReturn() {
    if (!form.customerLedger.trim()) {
      alert("Please select or enter Customer Ledger.");
      return;
    }
    if (!form.placeOfSupply) {
      alert("Please select Place of Supply.");
      return;
    }
    if (!form.returnDate || !form.creditNoteNo.trim()) {
      alert("Please enter Return Date and Credit Note Number.");
      return;
    }
    if (!form.items.some((item) => item.itemName.trim() && Number(item.qty) > 0)) {
      alert("Add at least one item with return quantity greater than zero.");
      return;
    }

    const row = {
      id: editingId || Date.now(),
      date: form.returnDate,
      originalInvoiceNo: form.originalInvoiceNo || "Manual",
      customerLedger: form.customerLedger,
      returnAmount: totals.total,
      creditNoteNo: form.creditNoteNo,
      status: "Saved",
      form: { ...form, items: form.items.map((item) => ({ ...item })) },
    };

    if (editingId) {
      setSalesReturns((current) => current.map((r) => r.id === editingId ? row : r));
    } else {
      setSalesReturns((current) => [row, ...current]);
    }

    // Django API integration example:
    // await api.post("/api/sales-returns/", row);
    // For edit: await api.put(`/api/sales-returns/${editingId}/`, row);

    setPage("list");
    setForm(null);
    setSelectedSale(null);
    setEditingId(null);
  }

  function editReturn(row) {
    setEditingId(row.id);
    setForm({ ...row.form, items: row.form.items.map((item) => ({ ...item })) });
    setPage("entry");
  }

  function viewReturn(row) {
    setEditingId(null);
    setForm({ ...row.form, items: row.form.items.map((item) => ({ ...item })) });
    setPage("view");
  }

  function deleteReturn(row) {
    if (!window.confirm(`Move credit note ${row.creditNoteNo} to Deleted Returns?`)) return;
    setSalesReturns((current) => current.filter((r) => r.id !== row.id));
    setDeletedReturns((current) => [row, ...current]);
  }

  function restoreReturn(row) {
    setDeletedReturns((current) => current.filter((r) => r.id !== row.id));
    setSalesReturns((current) => [row, ...current]);
  }

  function backToList() {
    setPage("list");
    setForm(null);
    setSelectedSale(null);
    setEditingId(null);
  }

  if (page === "select") {
    return (
      <div className="sr-app">
        <div className="sr-page-heading">
          <button className="sr-btn sr-btn-light" onClick={backToList}>← Back</button>
          <h2>Select Sales Invoice to Return</h2>
          <button className="sr-btn sr-btn-outline" onClick={() => startReturn(null)}>+ Skip / Manual Return</button>
        </div>
        <div className="sr-filter-row">
          <label>From Date<input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} /></label>
          <label>To Date<input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} /></label>
          <label className="sr-search-wide">Search Customer / Invoice No.
            <input value={invoiceSearch} onChange={(e) => setInvoiceSearch(e.target.value)} placeholder="Search..." />
          </label>
        </div>
        <div className="sr-table-wrap">
          <table className="sr-table">
            <thead><tr>
              <th>Invoice Ref.</th><th>Inv Date</th><th>Invoice No.</th><th>Customer (Dr. Side)</th>
              <th>Taxable Amt</th><th>Tax Amt</th><th>Final Amount</th><th>Action</th>
            </tr></thead>
            <tbody>
              {filteredSales.map((sale) => {
                const taxable = sale.items.reduce((sum, item) => sum + calculateLine(item).taxable, 0);
                const tax = sale.items.reduce((sum, item) => sum + calculateLine(item).tax, 0);
                return <tr key={sale.id}>
                  <td>{sale.inwardNo}</td><td>{sale.invoiceDate}</td><td><strong>{sale.invoiceNo}</strong></td>
                  <td className="sr-link">{sale.customer}</td><td>₹ {money(taxable)}</td><td>₹ {money(tax)}</td>
                  <td><strong>₹ {money(taxable + tax)}</strong></td>
                  <td><button className="sr-btn sr-btn-primary" onClick={() => startReturn(sale)}>Create Return →</button></td>
                </tr>;
              })}
              {filteredSales.length === 0 && <tr><td colSpan="8" className="sr-empty">No sales invoices found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (page === "entry" || page === "view") {
    const readOnly = page === "view";
    return (
      <div className="sr-app">
        <div className="sr-entry-heading">
          <h2>Sales Return Entry</h2>
          <label className="sr-cash-toggle">
            <input type="checkbox" checked={form.cashInvoice} disabled={readOnly}
              onChange={(e) => updateForm("cashInvoice", e.target.checked)} /> Cash Invoice
          </label>
          <div className="sr-credit-note">
            <span>CREDIT NOTE NO</span>
            <input value={form.creditNoteNo} disabled={readOnly}
              onChange={(e) => updateForm("creditNoteNo", e.target.value)} />
          </div>
        </div>

        <div className="sr-form-grid">
          <label>Customer Ledger *
            <input list="sr-customers" value={form.customerLedger} disabled={readOnly}
              onChange={(e) => updateForm("customerLedger", e.target.value)} placeholder="Select customer ledger" />
            <datalist id="sr-customers"><option value="Cash -in delivery" /><option value="ABC Customer" /><option value="Walk-in Customer" /></datalist>
          </label>
          <label>Sales Ledger *
            <select value={form.salesLedger} disabled={readOnly} onChange={(e) => updateForm("salesLedger", e.target.value)}>
              <option>Local Sales</option><option>Interstate Sales</option><option>Export Sales</option>
            </select>
          </label>
          <label>Place of Supply *
            <select value={form.placeOfSupply} disabled={readOnly} onChange={(e) => updateForm("placeOfSupply", e.target.value)}>
              <option value="">Select State...</option>
              {["Gujarat", "Maharashtra", "Rajasthan", "Jammu & Kashmir", "Delhi", "Karnataka", "Tamil Nadu"].map((state) => <option key={state}>{state}</option>)}
            </select>
          </label>
          <label>Address / Contact Info
            <input value={form.address} disabled={readOnly} onChange={(e) => updateForm("address", e.target.value)} placeholder="Auto-fills from ledger..." />
          </label>
          <label>Date *
            <input type="date" value={form.returnDate} disabled={readOnly} onChange={(e) => updateForm("returnDate", e.target.value)} />
          </label>
          <label>Customer Ref / PO No.
            <input value={form.customerRef} disabled={readOnly} onChange={(e) => updateForm("customerRef", e.target.value)} placeholder="OPTIONAL" />
          </label>
          <label>Original Invoice No. *
            <select value={form.originalInvoiceNo} disabled={readOnly} onChange={(e) => updateForm("originalInvoiceNo", e.target.value)}>
              <option value="">Select Original Invoice</option>
              {SAMPLE_SALES.map((sale) => <option key={sale.id} value={sale.inwardNo}>{sale.inwardNo} - {sale.invoiceNo}</option>)}
              {form.originalInvoiceNo && !SAMPLE_SALES.some((sale) => sale.inwardNo === form.originalInvoiceNo) &&
                <option value={form.originalInvoiceNo}>{form.originalInvoiceNo}</option>}
            </select>
          </label>
        </div>

        <div className="sr-table-wrap sr-items-wrap">
          <table className="sr-table sr-items-table">
            <thead><tr><th>#</th><th>Item Name</th><th>Qty</th><th>Unit</th><th>Price/Unit</th><th>Tax %</th><th>Tax Amt</th><th>Amount</th>{!readOnly && <th>Remove</th>}</tr></thead>
            <tbody>
              {form.items.map((item, index) => {
                const line = calculateLine(item);
                return <tr key={item.id}>
                  <td>{index + 1}</td>
                  <td><input className="sr-cell-input sr-item-name" value={item.itemName} disabled={readOnly}
                    onChange={(e) => updateItem(index, "itemName", e.target.value)} placeholder="Search Item..." /></td>
                  <td><input className="sr-cell-input sr-number" type="number" min="0"
                    max={selectedSale?.items.find((x) => x.itemName === item.itemName)?.qty || undefined}
                    value={item.qty} disabled={readOnly} onChange={(e) => updateItem(index, "qty", e.target.value)} /></td>
                  <td><input className="sr-cell-input sr-unit" value={item.unit} disabled={readOnly}
                    onChange={(e) => updateItem(index, "unit", e.target.value)} /></td>
                  <td><input className="sr-cell-input sr-number" type="number" min="0" value={item.price} disabled={readOnly}
                    onChange={(e) => updateItem(index, "price", e.target.value)} /></td>
                  <td><select className="sr-cell-input" value={item.taxRate} disabled={readOnly}
                    onChange={(e) => updateItem(index, "taxRate", e.target.value)}>
                    {[0, 5, 12, 18, 28].map((rate) => <option key={rate} value={rate}>{rate}%</option>)}
                  </select></td>
                  <td className="sr-muted-number">{money(line.tax)}</td>
                  <td className="sr-blue-number">{money(line.total)}</td>
                  {!readOnly && <td><button className="sr-icon-btn" onClick={() => removeItem(index)} title="Remove item">×</button></td>}
                </tr>;
              })}
            </tbody>
          </table>
        </div>
        {!readOnly && <button className="sr-add-line" onClick={addItem}>+ Add Item</button>}

        <div className="sr-bottom-panel">
          <div className="sr-left-bottom">
            <label>Overall Sales Return Remark
              <textarea value={form.remark} disabled={readOnly} onChange={(e) => updateForm("remark", e.target.value)} placeholder="Add notes here..." />
            </label>
          </div>
          <div className="sr-totals">
            <div><span>Total Items:</span><strong>{totals.count}</strong></div>
            <div><span>Total Taxable:</span><strong>{money(totals.taxable)}</strong></div>
            <div><span>Total Tax:</span><strong>{money(totals.tax)}</strong></div>
            <div className="sr-round-row">
              <label><input type="checkbox" checked={form.autoRoundOff} disabled={readOnly}
                onChange={(e) => updateForm("autoRoundOff", e.target.checked)} /> Auto Round-Off:</label>
              <input type="number" step="0.01" value={form.roundOff} disabled={readOnly || form.autoRoundOff}
                onChange={(e) => updateForm("roundOff", e.target.value)} />
            </div>
            <div className="sr-grand-total"><span>Credit Amount:</span><strong>₹ {money(totals.total + (form.autoRoundOff ? 0 : Number(form.roundOff || 0)))}</strong></div>
            <small>Includes ₹{money(totals.tax)} tax</small>
          </div>
        </div>
        <div className="sr-footer-actions">
          <button className="sr-btn sr-btn-light" onClick={backToList}>Cancel</button>
          {!readOnly && <button className="sr-btn sr-btn-primary sr-save" onClick={saveReturn}>Save (F2)</button>}
          {readOnly && <button className="sr-btn sr-btn-primary" onClick={backToList}>Close</button>}
        </div>
      </div>
    );
  }

  return (
    <div className="sr-app">
      <div className="sr-sales-master-heading">
        <h2>Sales Master</h2>
        <button className="sr-btn sr-btn-primary" onClick={openInvoiceSelection}>
          ＋ New Sale
        </button>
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
        <button className="sr-btn sr-btn-light sr-deleted-sales"
          onClick={() => setShowDeleted((value) => !value)}>
          ▣ {showDeleted ? "Active Sales" : "Deleted Sales"}
        </button>
        <input
          className="sr-sales-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="⌕  Search Invoice No, Customer..."
        />
      </div>

      <div className="sr-table-wrap">
        <table className="sr-table sr-sales-master-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Invoice No.</th>
              <th>Customer</th>
              <th>Amount</th>
              <th>Ref No.</th>
              <th>Status</th>
              <th>Print</th>
              <th>E-Way</th>
              <th>View</th>
              <th>Edit</th>
              <th>Delete</th>
            </tr>
          </thead>
          <tbody>
            {!showDeleted && SAMPLE_SALES.filter((sale) =>
              [sale.invoiceNo, sale.customer, sale.inwardNo]
                .join(" ").toLowerCase().includes(search.toLowerCase())
            ).map((sale) => {
              const taxable = sale.items.reduce((sum, item) => sum + calculateLine(item).taxable, 0);
              const tax = sale.items.reduce((sum, item) => sum + calculateLine(item).tax, 0);
              return (
                <tr key={sale.id}>
                  <td>{sale.invoiceDate}</td>
                  <td><strong>{sale.invoiceNo}</strong></td>
                  <td>{sale.customer}</td>
                  <td>₹ {money(taxable + tax)}</td>
                  <td>{sale.customerRef || "-"}</td>
                  <td><span className="sr-status">Saved</span></td>
                  <td><button className="sr-text-btn" onClick={() => alert("Connect invoice print functionality.")}>Print</button></td>
                  <td><button className="sr-text-btn" onClick={() => alert("Connect E-Way Bill functionality.")}>E-Way</button></td>
                  <td><button className="sr-text-btn" onClick={() => {
                    setSelectedSale(sale);
                    startReturn(sale);
                    setPage("view");
                  }}>View</button></td>
                  <td><button className="sr-text-btn" onClick={() => startReturn(sale)}>Edit</button></td>
                  <td><button className="sr-text-btn sr-danger" onClick={() => alert("Connect Sales Master delete API.")}>Delete</button></td>
                </tr>
              );
            })}

            {showDeleted && deletedReturns.filter((row) =>
              [row.originalInvoiceNo, row.customerLedger, row.creditNoteNo]
                .join(" ").toLowerCase().includes(search.toLowerCase())
            ).map((row) => (
              <tr key={row.id}>
                <td>{row.date}</td><td>{row.originalInvoiceNo}</td><td>{row.customerLedger}</td>
                <td>₹ {money(row.returnAmount)}</td><td>-</td><td>Deleted</td>
                <td>-</td><td>-</td><td><button className="sr-text-btn" onClick={() => viewReturn(row)}>View</button></td>
                <td>-</td><td><button className="sr-text-btn" onClick={() => restoreReturn(row)}>Restore</button></td>
              </tr>
            ))}

            {((!showDeleted && SAMPLE_SALES.filter((sale) =>
              [sale.invoiceNo, sale.customer, sale.inwardNo]
                .join(" ").toLowerCase().includes(search.toLowerCase())
            ).length === 0) || (showDeleted && deletedReturns.length === 0)) && (
              <tr>
                <td colSpan="11" className="sr-empty">
                  {showDeleted ? "No deleted sales found." : "No sales found."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="sr-sales-master-hint">
        Click <strong>New Sale</strong> to open the invoice selection screen, then choose a sales invoice and click
        <strong> Create Return</strong> to enter the Sales Return details.
      </div>
    </div>
  );
}
