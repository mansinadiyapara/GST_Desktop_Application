
import { useEffect, useMemo, useState } from "react";
import "../css/SaleMaster.css";

const customers = [
  {
    id: 1,
    name: "ABC Traders",
    address: "12, Station Road, Rajkot, Gujarat - 360001\nPh: 9876543210",
  },
  {
    id: 2,
    name: "Shree Enterprise",
    address: "45, Ring Road, Ahmedabad, Gujarat - 380001\nPh: 9123456780",
  },
  {
    id: 3,
    name: "Global Stores",
    address: "7, MG Road, Mumbai, Maharashtra - 400001\nPh: 9988776655",
  },
];

const salesLedgers = [
  "Local Sales",
  "Interstate Sales",
  "Export Sales",
];

const states = [
  "Gujarat",
  "Maharashtra",
  "Rajasthan",
  "Madhya Pradesh",
  "Delhi",
  "Karnataka",
  "Tamil Nadu",
  "Uttar Pradesh",
];

const itemsMaster = [
  { id: 1, name: "HP gr0012au", unit: "PCS", price: 45000, tax: 18 },
  { id: 2, name: "Wireless Mouse", unit: "NOS", price: 550, tax: 18 },
  { id: 3, name: "USB Keyboard", unit: "NOS", price: 750, tax: 18 },
  { id: 4, name: "A4 Paper Ream", unit: "BOX", price: 320, tax: 12 },
  { id: 5, name: "Notebook", unit: "DOZEN", price: 400, tax: 5 },
];

const taxRates = [0, 5, 12, 18, 28];

const today = () => new Date().toISOString().slice(0, 10);

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const createRow = () => ({
  id: `${Date.now()}-${Math.random()}`,
  itemId: null,
  name: "",
  qty: 1,
  unit: "NOS",
  price: 0,
  tax: 18,
  sku: "",
  batch: "",
  expiry: "",
  remark: "",
});

const DEFAULT_SALES_SETTINGS = {
  show_sku: false, show_batch: false, show_expiry: false, show_remark: false,
  merge_similar: false, auto_open_details: false, allow_negative_stock: false,
  negative_stock_warning: true, invoice_prefix: "SAL-", invoice_start_sequence: 10001,
};

/* =====================================================
   SALES ENTRY FORM
===================================================== */

function SalesEntry({
  mode = "add",
  record,
  nextOutwardNo,
  nextInvoiceNo,
  settings = DEFAULT_SALES_SETTINGS,
  onSave,
  onCancel,
}) {
  const readOnly = mode === "view";

  const [cash, setCash] = useState(record?.cash ?? false);

  const [outwardNo] = useState(
    record?.outwardNo ?? nextOutwardNo
  );

  const [customerId, setCustomerId] = useState(
    record?.customerId ? String(record.customerId) : ""
  );

  const [address, setAddress] = useState(
    record?.address ?? ""
  );

  const [state, setState] = useState(
    record?.state ?? ""
  );

  const [salesLedger, setSalesLedger] = useState(
    record?.salesLedger ?? "Local Sales"
  );

  const [date, setDate] = useState(
    record?.date ?? today()
  );

  const [invoiceNo, setInvoiceNo] = useState(
    record?.invoiceNo ?? nextInvoiceNo ?? ""
  );

  useEffect(() => {
    if (mode === "add" && nextInvoiceNo) setInvoiceNo(nextInvoiceNo);
  }, [mode, nextInvoiceNo]);

  const [rows, setRows] = useState(() =>
    record?.items?.length ? record.items : [createRow()]
  );

  const [remark, setRemark] = useState(
    record?.remark ?? ""
  );

  const [error, setError] = useState("");

  /* ---------- TOTAL CALCULATION ---------- */

  const totals = useMemo(() => {
    const selected = rows.filter((row) => row.itemId);

    const taxable = selected.reduce(
      (sum, row) =>
        sum + Number(row.qty || 0) * Number(row.price || 0),
      0
    );

    const tax = selected.reduce(
      (sum, row) =>
        sum +
        (Number(row.qty || 0) *
          Number(row.price || 0) *
          Number(row.tax || 0)) /
          100,
      0
    );

    const gross = taxable + tax;
    const net = Math.round(gross);

    return {
      count: selected.length,
      taxable,
      tax,
      roundOff: net - gross,
      net,
    };
  }, [rows]);

  /* ---------- ROW FUNCTIONS ---------- */

  const updateRow = (id, changes) => {
    setRows((current) =>
      current.map((row) =>
        row.id === id ? { ...row, ...changes } : row
      )
    );
  };

  const selectItem = (id, item) => {
    setRows((current) => {
      const existing = settings.merge_similar
        ? current.find((row) => row.id !== id && row.itemId === item.id)
        : null;
      if (existing) {
        return current
          .filter((row) => row.id !== id)
          .map((row) => row.id === existing.id
            ? { ...row, qty: Number(row.qty || 0) + 1 }
            : row);
      }
      const updated = current.map((row) => row.id === id
        ? { ...row, itemId: item.id, name: item.name, unit: item.unit,
            price: item.price, tax: item.tax, sku: item.sku || "",
            batch: item.batch || "", expiry: item.expiry || "" }
        : row);
      const last = updated[updated.length - 1];
      return last.itemId ? [...updated, createRow()] : updated;
    });
  };

  const removeRow = (id) => {
    setRows((current) => {
      const remaining = current.filter(
        (row) => row.id !== id
      );

      return remaining.length
        ? remaining
        : [createRow()];
    });
  };

  /* ---------- SAVE FUNCTION ---------- */

  const handleSave = () => {
    setError("");

    if (!cash && !customerId) {
      setError("Please select Customer Ledger.");
      return;
    }

    if (!state) {
      setError("Please select State of Supply.");
      return;
    }

    if (!date) {
      setError("Please select Date.");
      return;
    }

    if (!invoiceNo.trim()) {
      setError("Please enter Invoice No.");
      return;
    }

    if (!outwardNo.trim()) {
      setError("Please enter Outward No.");
      return;
    }

    if (totals.count === 0) {
      setError("Please add at least one item.");
      return;
    }

    const customer = customers.find(
      (item) => String(item.id) === customerId
    );

    const payload = {
      cash,
      outwardNo,
      customerId: cash ? null : Number(customerId),
      customerName: cash
        ? "Cash Sale"
        : customer?.name ?? "",
      address,
      state,
      salesLedger,
      date,
      invoiceNo: invoiceNo.trim(),
      items: rows.filter((row) => row.itemId),
      remark,
      totals,
    };

    const message = onSave(payload);

    if (message) {
      setError(message);
    }
  };

  /* ---------- ENTRY UI ---------- */

  return (
    <main className="sr-app">

      <header className="sr-entry-header">
        <div>
          <h1>
            {mode === "view"
              ? "View Sale"
              : mode === "edit"
              ? "Edit Sale"
              : "Sales Entry"}
          </h1>

          <label className="sr-cash-toggle">
            <input
              type="checkbox"
              checked={cash}
              disabled={readOnly}
              onChange={(e) => {
                setCash(e.target.checked);

                if (e.target.checked) {
                  setCustomerId("");
                  setAddress("");
                }
              }}
            />
            Cash Sale
          </label>
        </div>

        <div className="sr-number-box">
          <span>OUTWARD NO.</span>
          <strong>{outwardNo}</strong>
        </div>
      </header>

      <fieldset
        className="sr-entry-fieldset"
        disabled={readOnly}
      >

        {/* TOP FORM */}

        <section className="sr-form-grid">

          <label>
            Customer Ledger *

            <select
              value={customerId}
              disabled={cash}
              onChange={(e) => {
                const value = e.target.value;

                setCustomerId(value);

                const customer = customers.find(
                  (item) => String(item.id) === value
                );

                setAddress(customer?.address ?? "");
              }}
            >
              <option value="">
                {cash ? "Cash Sale" : "Select Customer..."}
              </option>

              {customers.map((customer) => (
                <option
                  key={customer.id}
                  value={customer.id}
                >
                  {customer.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Sales Ledger *

            <select
              value={salesLedger}
              onChange={(e) =>
                setSalesLedger(e.target.value)
              }
            >
              {salesLedgers.map((ledger) => (
                <option key={ledger} value={ledger}>
                  {ledger}
                </option>
              ))}
            </select>
          </label>

          <label>
            State of Supply *

            <select
              value={state}
              onChange={(e) => setState(e.target.value)}
            >
              <option value="">Select State...</option>

              {states.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <label>
            Date *

            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>

          <label>
            Invoice No. *

            <input
              type="text"
              value={invoiceNo}
              onChange={(e) => setInvoiceNo(e.target.value)}
            />
          </label>

          <label>
            Address / Contact

            <textarea
              rows="2"
              readOnly
              value={address}
              placeholder="Auto-fills from customer ledger"
            />
          </label>

        </section>

        {/* ITEMS TABLE */}

        <div className="sr-table-wrap">
          <table className="sr-table">

            <thead>
              <tr>
                <th>#</th>
                {settings.show_sku && <th>SKU</th>}
                <th>Item Name</th>
                {settings.show_batch && <th>Batch</th>}
                {settings.show_expiry && <th>Expiry</th>}
                <th>Qty</th>
                <th>Unit</th>
                <th>Price/Unit</th>
                <th>Tax %</th>
                <th>Tax Amount</th>
                <th>Amount</th>
                {settings.show_remark && <th>Item Remark</th>}
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((row, index) => {
                const base =
                  Number(row.qty || 0) *
                  Number(row.price || 0);

                const taxAmount =
                  (base * Number(row.tax || 0)) / 100;

                const amount = base + taxAmount;

                const matches = itemsMaster.filter(
                  (item) =>
                    item.name
                      .toLowerCase()
                      .includes(row.name.toLowerCase())
                );

                return (
                  <tr key={row.id}>

                    <td>{index + 1}</td>
                    {settings.show_sku && <td>{row.sku || "—"}</td>}

                    <td className="sr-item-search">
                      <input
                        type="text"
                        value={row.name}
                        placeholder="Search item..."
                        onChange={(e) =>
                          updateRow(row.id, {
                            name: e.target.value,
                            itemId: null,
                          })
                        }
                      />

                      {!readOnly &&
                        row.name &&
                        !row.itemId && (
                          <div className="sr-item-options">
                            {matches.map((item) => (
                              <button
                                type="button"
                                key={item.id}
                                onClick={() =>
                                  selectItem(row.id, item)
                                }
                              >
                                {item.name} — ₹
                                {money(item.price)}
                              </button>
                            ))}
                          </div>
                        )}
                    </td>

                    {settings.show_batch && <td>{row.batch || "—"}</td>}
                    {settings.show_expiry && <td>{row.expiry || "—"}</td>}
                    <td>
                      <input
                        type="number"
                        min="0"
                        value={row.qty}
                        onChange={(e) =>
                          updateRow(row.id, {
                            qty: e.target.value,
                          })
                        }
                      />
                    </td>

                    <td>{row.unit}</td>

                    <td>
                      <input
                        type="number"
                        min="0"
                        value={row.price}
                        onChange={(e) =>
                          updateRow(row.id, {
                            price: e.target.value,
                          })
                        }
                      />
                    </td>

                    <td>
                      <select
                        value={row.tax}
                        onChange={(e) =>
                          updateRow(row.id, {
                            tax: Number(e.target.value),
                          })
                        }
                      >
                        {taxRates.map((rate) => (
                          <option key={rate} value={rate}>
                            {rate}%
                          </option>
                        ))}
                      </select>
                    </td>

                    <td>{money(taxAmount)}</td>

                    <td>{money(amount)}</td>
                    {settings.show_remark && <td><input type="text" value={row.remark || ""} disabled={readOnly} placeholder="Item remark" onChange={(e) => updateRow(row.id, { remark: e.target.value })} /></td>}

                    <td>
                      {!readOnly && (
                        <button
                          type="button"
                          className="sr-text-btn sr-danger"
                          onClick={() => removeRow(row.id)}
                        >
                          Delete
                        </button>
                      )}
                    </td>

                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* FOOTER */}

        <section className="sr-sales-footer">

          <label>
            Sales Remark

            <textarea
              rows="2"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
            />
          </label>

          <div className="sr-totals">
            <p>
              Total Items:
              <strong>{totals.count}</strong>
            </p>

            <p>
              Total Taxable:
              <strong>₹ {money(totals.taxable)}</strong>
            </p>

            <p>
              Total Tax:
              <strong>₹ {money(totals.tax)}</strong>
            </p>

            <p>
              Round Off:
              <strong>₹ {money(totals.roundOff)}</strong>
            </p>

            <h2>
              Net Amount: ₹ {money(totals.net)}
            </h2>
          </div>

        </section>

      </fieldset>

      {error && (
        <p className="sr-error">{error}</p>
      )}

      <footer className="sr-entry-actions">

        <button
          type="button"
          className="sr-btn sr-btn-light"
          onClick={onCancel}
        >
          {readOnly ? "Close" : "Cancel"}
        </button>

        {!readOnly && (
          <button
            type="button"
            className="sr-btn sr-btn-primary"
            onClick={handleSave}
          >
            {mode === "edit" ? "Update Sale" : "Save Sale"}
          </button>
        )}

      </footer>

    </main>
  );
}

/* =====================================================
   SALES MASTER LIST
===================================================== */

const initialSales = [
  {
    id: 1,
    cash: false,
    outwardNo: "S-1001",
    customerId: 1,
    customerName: "ABC Traders",
    address: customers[0].address,
    state: "Gujarat",
    salesLedger: "Local Sales",
    date: today(),
    invoiceNo: "INV-001",
    remark: "",
    items: [
      {
        id: "sample-1",
        itemId: 1,
        name: "HP gr0012au",
        qty: 1,
        unit: "PCS",
        price: 45000,
        tax: 18,
      },
    ],
    totals: {
      count: 1,
      taxable: 45000,
      tax: 8100,
      roundOff: 0,
      net: 53100,
    },
  },
];

export default function SaleMaster() {

  const [sales, setSales] = useState(initialSales);
  const [settings, setSettings] = useState(DEFAULT_SALES_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("http://127.0.0.1:8000/api/settings/sales-entry/")
      .then((response) => { if (!response.ok) throw new Error("Unable to load Sales Entry settings"); return response.json(); })
      .then((data) => { if (active && data.success && data.settings) setSettings({ ...DEFAULT_SALES_SETTINGS, ...data.settings }); })
      .catch((error) => console.error("Sales Entry settings:", error))
      .finally(() => { if (active) setSettingsLoaded(true); });
    return () => { active = false; };
  }, []);

  const [deletedSales, setDeletedSales] = useState([]);

  const [screen, setScreen] = useState({
    mode: "list",
    record: null,
  });

  const [showDeleted, setShowDeleted] = useState(false);

  const [search, setSearch] = useState("");

  /* ---------- SEARCH ---------- */

  const visibleSales = useMemo(() => {

    const source = showDeleted
      ? deletedSales
      : sales;

    return source.filter((sale) =>
      `${sale.invoiceNo} ${sale.customerName} ${sale.outwardNo}`
        .toLowerCase()
        .includes(search.toLowerCase())
    );

  }, [sales, deletedSales, showDeleted, search]);

  /* ---------- NEXT OUTWARD NUMBER ---------- */

  const getNextOutwardNo = () => {

    const highest = [...sales, ...deletedSales].reduce(
      (max, sale) => {
        const number =
          parseInt(
            String(sale.outwardNo).replace(/\D/g, ""),
            10
          ) || 0;

        return Math.max(max, number);
      },
      1000
    );

    return `S-${highest + 1}`;
  };

  const getNextInvoiceNo = () => {
    const prefix = settings.invoice_prefix || "SAL-";
    const highest = [...sales, ...deletedSales].reduce((max, sale) => {
      const suffix = String(sale.invoiceNo || "").startsWith(prefix)
        ? String(sale.invoiceNo).slice(prefix.length) : "";
      return Math.max(max, parseInt(suffix, 10) || 0);
    }, Number(settings.invoice_start_sequence || 10001) - 1);
    return `${prefix}${highest + 1}`;
  };

  /* ---------- OPEN SCREENS ---------- */

  const openAdd = () => {
    setScreen({
      mode: "add",
      record: null,
    });
  };

  const openEdit = (sale) => {
    setScreen({
      mode: "edit",
      record: sale,
    });
  };

  const openView = (sale) => {
    setScreen({
      mode: "view",
      record: sale,
    });
  };

  const backToList = () => {
    setScreen({
      mode: "list",
      record: null,
    });
  };

  /* ---------- SAVE SALE ---------- */

  const handleSave = (payload) => {

    const editingId = screen.record?.id ?? null;

    const duplicate = sales.some(
      (sale) =>
        sale.id !== editingId &&
        sale.customerName === payload.customerName &&
        sale.invoiceNo.toLowerCase() ===
          payload.invoiceNo.toLowerCase()
    );

    if (duplicate) {
      return "This invoice number already exists for this customer.";
    }

    if (screen.mode === "edit") {

      setSales((current) =>
        current.map((sale) =>
          sale.id === editingId
            ? { ...payload, id: sale.id }
            : sale
        )
      );

    } else {

      setSales((current) => [
        ...current,
        {
          ...payload,
          id: Date.now(),
        },
      ]);

    }

    backToList();

    return undefined;
  };

  /* ---------- DELETE ---------- */

  const deleteSale = (sale) => {

    if (
      !window.confirm(
        `Move invoice ${sale.invoiceNo} to Deleted Sales?`
      )
    ) {
      return;
    }

    setSales((current) =>
      current.filter((item) => item.id !== sale.id)
    );

    setDeletedSales((current) => [
      ...current,
      sale,
    ]);
  };

  /* ---------- RESTORE ---------- */

  const restoreSale = (sale) => {

    const duplicate = sales.some(
      (item) =>
        item.customerName === sale.customerName &&
        item.invoiceNo.toLowerCase() ===
          sale.invoiceNo.toLowerCase()
    );

    if (duplicate) {
      alert("This invoice already exists in active sales.");
      return;
    }

    setDeletedSales((current) =>
      current.filter((item) => item.id !== sale.id)
    );

    setSales((current) => [
      ...current,
      sale,
    ]);
  };

  /* ---------- PERMANENT DELETE ---------- */

  const permanentlyDelete = (sale) => {

    if (
      !window.confirm(
        `Permanently delete ${sale.invoiceNo}?`
      )
    ) {
      return;
    }

    setDeletedSales((current) =>
      current.filter((item) => item.id !== sale.id)
    );
  };

  /* ---------- ENTRY SCREEN ---------- */

  if (screen.mode !== "list") {
    return (
      <SalesEntry
        key={`${screen.mode}-${screen.record?.id ?? "new"}`}
        mode={screen.mode}
        record={screen.record}
        nextOutwardNo={getNextOutwardNo()}
        nextInvoiceNo={getNextInvoiceNo()}
        settings={settings}
        onSave={handleSave}
        onCancel={backToList}
      />
    );
  }

  /* ---------- MASTER LIST UI ---------- */

  return (
    <main className="sr-app">

      <header className="sr-sales-master-heading">

        <div className="sr-heading-left">

          <h1>
            {showDeleted
              ? "Deleted Sales"
              : "Sales Master"}
          </h1>

          {!showDeleted && (
            <button
              className="sr-btn sr-btn-primary"
              onClick={openAdd}
            >
              + Add Sale
            </button>
          )}

          <button
            className="sr-btn sr-btn-outline"
            onClick={() => {
              setShowDeleted((current) => !current);
              setSearch("");
            }}
          >
            {showDeleted
              ? "Active Sales"
              : "Deleted Sales"}
          </button>

        </div>

        <input
          className="sr-sales-search"
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search Invoice, Customer, Outward No..."
        />

      </header>

      {/* SALES TABLE */}

      <div className="sr-table-wrap">

        <table className="sr-sales-master-table">

          <thead>
            <tr>
              <th>Date</th>
              <th>Invoice No.</th>
              <th>Customer</th>
              <th>Amount</th>
              <th>Outward No.</th>
              <th>Status</th>
              <th>View</th>

              {!showDeleted && <th>Edit</th>}

              <th>
                {showDeleted ? "Restore" : "Delete"}
              </th>
            </tr>
          </thead>

          <tbody>

            {visibleSales.map((sale) => (

              <tr key={sale.id}>

                <td>{sale.date}</td>

                <td>
                  <strong>{sale.invoiceNo}</strong>
                </td>

                <td>{sale.customerName}</td>

                <td>
                  ₹ {money(sale.totals?.net)}
                </td>

                <td>{sale.outwardNo}</td>

                <td>
                  <span className="sr-status">
                    POSTED
                  </span>
                </td>

                <td>
                  <button
                    className="sr-text-btn"
                    onClick={() => openView(sale)}
                  >
                    View
                  </button>
                </td>

                {!showDeleted && (
                  <td>
                    <button
                      className="sr-text-btn"
                      onClick={() => openEdit(sale)}
                    >
                      Edit
                    </button>
                  </td>
                )}

                <td>

                  {showDeleted ? (
                    <>
                      <button
                        className="sr-text-btn"
                        onClick={() => restoreSale(sale)}
                      >
                        Restore
                      </button>

                      <button
                        className="sr-text-btn sr-danger"
                        onClick={() => permanentlyDelete(sale)}
                      >
                        Delete Permanently
                      </button>
                    </>
                  ) : (
                    <button
                      className="sr-text-btn sr-danger"
                      onClick={() => deleteSale(sale)}
                    >
                      Delete
                    </button>
                  )}

                </td>

              </tr>

            ))}

            {visibleSales.length === 0 && (
              <tr>
                <td
                  colSpan={showDeleted ? 8 : 9}
                  className="sr-empty"
                >
                  No sales found.
                </td>
              </tr>
            )}

          </tbody>

        </table>

      </div>

      <p className="sr-sales-master-hint">
        Demo data is stored in React state. Connect your Django API
        to save real sales records.
      </p>

    </main>
  );
}
