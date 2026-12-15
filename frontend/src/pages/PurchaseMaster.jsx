import { useEffect, useMemo, useState } from "react";
import "../css/PurchaseMaster.css";

/* =====================================================
   PURCHASE ENTRY FORM  (add / edit / view)
   ===================================================== */

// Demo data - replace with your API calls later
const ledgers = [
    { id: 1, name: "AS Infotech", address: "12, Station Road, Rajkot, Gujarat - 360001\nPh: 9876543210" },
    { id: 2, name: "Shree Computers", address: "45, Ring Road, Ahmedabad, Gujarat - 380001\nPh: 9123456780" },
    { id: 3, name: "Global Traders", address: "7, MG Road, Mumbai, Maharashtra - 400001\nPh: 9988776655" }
];

const purchaseLedgers = [
    "Local Purchase",
    "Interstate Purchase",
    "Purchase Return",
    "Import Purchase"
];

const states = [
    "Gujarat",
    "Maharashtra",
    "Rajasthan",
    "Madhya Pradesh",
    "Delhi",
    "Karnataka",
    "Tamil Nadu",
    "Uttar Pradesh"
];

const itemMaster = [
    { id: 1, name: "HP gr0012au", unit: "PCS", price: 39000, tax: 18 },
    { id: 2, name: "Wireless Mouse", unit: "NOS", price: 450, tax: 18 },
    { id: 3, name: "USB Keyboard", unit: "NOS", price: 650, tax: 18 },
    { id: 4, name: "A4 Paper Ream", unit: "BOX", price: 280, tax: 12 },
    { id: 5, name: "Notebook", unit: "DOZEN", price: 360, tax: 5 }
];

const taxRates = [0, 5, 12, 18, 28];

const todayISO = () => new Date().toISOString().slice(0, 10);

const addDays = (isoDate, days) => {
    const d = new Date(isoDate);
    d.setDate(d.getDate() + Number(days || 0));
    return d.toISOString().slice(0, 10);
};

const newRow = () => ({
    key: Date.now() + Math.random(),
    itemId: null,
    name: "",
    qty: 1,
    unit: "NOS",
    price: 0,
    tax: 0
});

const money = (value) =>
    Number(value || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

/* ---------- SVG ICONS ---------- */

const svgProps = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round"
};

const IconTrash = () => (
    <svg {...svgProps}>
        <path d="M3 6h18" />
        <path d="M8 6V4h8v2" />
        <path d="M19 6l-1 14H6L5 6" />
        <path d="M10 11v6M14 11v6" />
    </svg>
);

const IconPencil = () => (
    <svg {...svgProps}>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
);

/*
  Props
  -----
  mode          : "add" | "edit" | "view"
  data          : saved purchase (for edit / view)
  nextInwardNo  : auto inward number for a new purchase
  onSave(payload) : return an error string to show it, or nothing when saved
  onCancel()    : go back to the list
*/
function PurchaseEntry({
    mode = "add",
    data = null,
    nextInwardNo = "P-1001",
    onSave,
    onCancel
}) {

    const readOnly = mode === "view";

    const title =
        mode === "view"
            ? "View Purchase"
            : mode === "edit"
                ? "Edit Purchase"
                : "Purchase Entry";

    const [isCash, setIsCash] = useState(data?.cash ?? false);

    const [inwardNo, setInwardNo] = useState(data?.inwardNo ?? nextInwardNo);
    const [editingInward, setEditingInward] = useState(false);

    const [partyId, setPartyId] = useState(
        data?.partyLedgerId ? String(data.partyLedgerId) : ""
    );
    const [address, setAddress] = useState(data?.address ?? "");
    const [stateOfSupply, setStateOfSupply] = useState(data?.stateOfSupply ?? "");

    const [purchaseLedger, setPurchaseLedger] = useState(
        data?.purchaseLedger ?? "Local Purchase"
    );
    const [hsn, setHsn] = useState(data?.hsn ?? "");
    const [date, setDate] = useState(data?.date ?? todayISO());
    const [invoiceNo, setInvoiceNo] = useState(data?.invoiceNo ?? "");

    const [rows, setRows] = useState(() => {
        if (data?.items?.length) {
            return readOnly ? data.items : [...data.items, newRow()];
        }
        return [newRow()];
    });
    const [activeSearch, setActiveSearch] = useState(null); // row key with open dropdown

    const [creditDays, setCreditDays] = useState(String(data?.creditDays ?? "0"));
    const [dueDate, setDueDate] = useState(data?.dueDate ?? "");
    const [remark, setRemark] = useState(data?.remark ?? "");

    const [physicalTotal, setPhysicalTotal] = useState(
        data?.physicalTotal !== undefined && data?.physicalTotal !== null
            ? String(data.physicalTotal)
            : ""
    );
    const [autoRound, setAutoRound] = useState(data?.autoRound ?? true);

    const [error, setError] = useState("");
    const [entrySettings, setEntrySettings] = useState({
        show_sku: false, show_batch: false, show_expiry: false, show_remark: false,
        merge_similar: false, auto_open_details: false,
        allow_negative_stock: false, negative_stock_warning: true,
        inward_prefix: "P-", inward_start_sequence: 1001
    });

    useEffect(() => {
        fetch("http://127.0.0.1:8000/api/settings/purchase-entry/")
            .then((res) => { if (!res.ok) throw new Error("Unable to load Purchase Entry settings"); return res.json(); })
            .then((data) => {
                if (data.success && data.settings) {
                    setEntrySettings(data.settings);
                    if (mode === "add" && !data?.inwardNo) {
                        setInwardNo(`${data.settings.inward_prefix || "P-"}${data.settings.inward_start_sequence || 1001}`);
                    }
                }
            })
            .catch((err) => console.error("Purchase Entry settings:", err));
    }, []);


    // When party changes -> auto fill address
    const handlePartyChange = (value) => {
        setPartyId(value);
        const ledger = ledgers.find((l) => String(l.id) === value);
        setAddress(ledger ? ledger.address : "");
    };

    // Cash toggle -> party ledger not needed
    const handleCashToggle = () => {
        setIsCash((current) => {
            const next = !current;
            if (next) {
                setPartyId("");
                setAddress("");
            }
            return next;
        });
    };

    // Credit days -> due date
    const handleCreditDays = (value) => {
        setCreditDays(value);
        setDueDate(value === "" ? "" : addDays(date, value));
    };

    const handleDateChange = (value) => {
        setDate(value);
        if (Number(creditDays) > 0 && value) {
            setDueDate(addDays(value, creditDays));
        }
    };


    // Row helpers
    const updateRow = (key, changes) => {
        setRows((current) =>
            current.map((row) => (row.key === key ? { ...row, ...changes } : row))
        );
    };

    const pickItem = (rowKey, item) => {

        setRows((current) => {

            const updated = current.map((row) =>
                row.key === rowKey
                    ? {
                        ...row,
                        itemId: item.id,
                        name: item.name,
                        unit: item.unit,
                        price: item.price,
                        tax: item.tax,
                        sku: item.sku || "",
                        batch: item.batch || "",
                        expiry: item.expiry || "",
                        itemRemark: item.remark || ""
                    }
                    : row
            );

            // keep one empty row at the end
            if (entrySettings.merge_similar) {
                const selected = updated.find((row) => row.key === rowKey);
                const duplicate = updated.find((row) => row.key !== rowKey && row.itemId === item.id);
                if (duplicate && selected) {
                    return updated
                        .filter((row) => row.key !== rowKey)
                        .map((row) => row.key === duplicate.key
                            ? { ...row, qty: Number(row.qty || 0) + Number(selected.qty || 0) }
                            : row);
                }
            }
            const last = updated[updated.length - 1];
            return last.itemId ? [...updated, newRow()] : updated;

        });

        setActiveSearch(null);

    };

    const removeRow = (key) => {
        setRows((current) => {
            const remaining = current.filter((row) => row.key !== key);
            return remaining.length ? remaining : [newRow()];
        });
    };


    // Totals
    const totals = useMemo(() => {

        const filled = rows.filter((row) => row.itemId);

        const taxable = filled.reduce(
            (sum, row) => sum + Number(row.qty || 0) * Number(row.price || 0),
            0
        );

        const tax = filled.reduce(
            (sum, row) =>
                sum +
                (Number(row.qty || 0) * Number(row.price || 0) * Number(row.tax || 0)) / 100,
            0
        );

        const gross = taxable + tax;
        const net = autoRound ? Math.round(gross) : gross;
        const roundOff = net - gross;

        return {
            items: filled.length,
            taxable,
            tax,
            roundOff,
            net
        };

    }, [rows, autoRound]);


    // Clear form (used only when the page is used without a list)
    const resetForm = () => {
        setIsCash(false);
        setPartyId("");
        setAddress("");
        setStateOfSupply("");
        setPurchaseLedger("Local Purchase");
        setHsn("");
        setDate(todayISO());
        setInvoiceNo("");
        setRows([newRow()]);
        setCreditDays("0");
        setDueDate("");
        setRemark("");
        setPhysicalTotal("");
        setAutoRound(true);
        setError("");
    };

    const handleCancel = () => {
        if (onCancel) {
            onCancel();
        } else {
            resetForm();
        }
    };


    // Save (insert / update)
    const handleSave = () => {

        if (readOnly) return;

        if (!isCash && !partyId) {
            setError("Please select Party Ledger.");
            return;
        }

        if (!stateOfSupply) {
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

        if (!inwardNo.trim()) {
            setError("Please enter Inward No.");
            return;
        }

        if (hsn && !/^(\d{4}|\d{6}|\d{8})$/.test(hsn)) {
            setError("HSN Code must be 4, 6 or 8 digits.");
            return;
        }

        if (totals.items === 0) {
            setError("Please add at least one item.");
            return;
        }

        if (
            physicalTotal !== "" &&
            Math.abs(Number(physicalTotal) - totals.net) > 0.5
        ) {
            setError("Physical Bill Total does not match Net Amount.");
            return;
        }

        const party = ledgers.find((l) => String(l.id) === partyId);

        const payload = {
            inwardNo: inwardNo.trim(),
            cash: isCash,
            partyLedgerId: isCash ? null : Number(partyId),
            partyName: isCash ? "Cash Purchase" : party?.name ?? "",
            address,
            stateOfSupply,
            purchaseLedger,
            hsn,
            date,
            invoiceNo: invoiceNo.trim(),
            items: rows.filter((row) => row.itemId),
            creditDays: Number(creditDays || 0),
            dueDate,
            remark,
            physicalTotal: physicalTotal === "" ? null : Number(physicalTotal),
            autoRound,
            totals
        };

        if (onSave) {

            // parent returns an error message when something is wrong
            const message = onSave(payload);

            if (message) {
                setError(message);
            }

        } else {

            // TODO: send payload to your Purchase API
            console.log("Purchase Entry:", payload);
            alert("Purchase saved successfully.");
            resetForm();

        }

    };


    // F2 = Save
    useEffect(() => {

        const onKeyDown = (event) => {
            if (event.key === "F2" && !readOnly) {
                event.preventDefault();
                handleSave();
            }
        };

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);

    });


    return (

        <main className="pe-page">

            <fieldset className="pe-fieldset" disabled={readOnly}>

                {/* HEADER */}

                <header className="pe-header">

                    <div className="pe-header-left">

                        <h1>{title}</h1>

                        <span className="pe-divider" />

                        <label className="pe-switch">

                            <input
                                type="checkbox"
                                checked={isCash}
                                onChange={handleCashToggle}
                            />

                            <span className="pe-slider" />

                            <span className="pe-switch-label">Cash</span>

                        </label>

                    </div>


                    <div className="pe-inward">

                        <span>INWARD NO</span>

                        <div className="pe-inward-box">

                            {editingInward ? (

                                <input
                                    autoFocus
                                    value={inwardNo}
                                    onChange={(e) => setInwardNo(e.target.value)}
                                    onBlur={() => setEditingInward(false)}
                                    onKeyDown={(e) => e.key === "Enter" && setEditingInward(false)}
                                />

                            ) : (

                                <strong>{inwardNo}</strong>

                            )}

                            {!readOnly && (

                                <button
                                    type="button"
                                    title="Edit Inward No"
                                    onClick={() => setEditingInward(true)}
                                >
                                    <IconPencil />
                                </button>

                            )}

                        </div>

                    </div>

                </header>


                {/* TOP FORM */}

                <section className="pe-top">

                    <div className="pe-row">

                        <div className="pe-field pe-grow-3">

                            <label>Party Ledger {!isCash && "*"}</label>

                            <select
                                value={partyId}
                                disabled={isCash}
                                onChange={(e) => handlePartyChange(e.target.value)}
                            >
                                <option value="">
                                    {isCash ? "Cash Purchase" : "Select Ledger..."}
                                </option>

                                {ledgers.map((ledger) => (
                                    <option key={ledger.id} value={ledger.id}>
                                        {ledger.name}
                                    </option>
                                ))}
                            </select>

                        </div>


                        <div className="pe-field pe-grow-2">

                            <label>Purchase Ledger *</label>

                            <select
                                value={purchaseLedger}
                                onChange={(e) => setPurchaseLedger(e.target.value)}
                            >
                                {purchaseLedgers.map((name) => (
                                    <option key={name} value={name}>
                                        {name}
                                    </option>
                                ))}
                            </select>

                        </div>


                        <div className="pe-field pe-grow-1">

                            <label>HSN Code</label>

                            <input
                                type="text"
                                maxLength="8"
                                placeholder="4 / 6 / 8 digits"
                                value={hsn}
                                onChange={(e) => setHsn(e.target.value.replace(/\D/g, ""))}
                            />

                        </div>

                    </div>


                    <div className="pe-row">

                        <div className="pe-field pe-grow-3 pe-address-field">

                            <div className="pe-label-row">
                                <label>Address / Contact Info</label>
                                <IconPencil />
                            </div>

                            <textarea
                                readOnly
                                rows="2"
                                placeholder="Auto-fills from ledger..."
                                value={address}
                            />

                        </div>


                        <div className="pe-field pe-state-field">

                            <label>State of Supply *</label>

                            <select
                                value={stateOfSupply}
                                onChange={(e) => setStateOfSupply(e.target.value)}
                            >
                                <option value="">Select State...</option>

                                {states.map((name) => (
                                    <option key={name} value={name}>
                                        {name}
                                    </option>
                                ))}
                            </select>

                        </div>


                        <div className="pe-field pe-grow-2">

                            <label>Date *</label>

                            <input
                                type="date"
                                value={date}
                                onChange={(e) => handleDateChange(e.target.value)}
                            />

                        </div>


                        <div className="pe-field pe-grow-1">

                            <label>Invoice No. *</label>

                            <input
                                type="text"
                                value={invoiceNo}
                                onChange={(e) => setInvoiceNo(e.target.value)}
                            />

                        </div>

                    </div>

                </section>


                {/* ITEMS TABLE */}

                <section className="pe-items">

                    <table className="pe-table">

                        <thead>

                            <tr>
                                <th className="pe-col-no">#</th>
                                <th>Item Name</th>
                                {entrySettings.show_sku && <th>SKU</th>}
                                {entrySettings.show_batch && <th>Batch</th>}
                                {entrySettings.show_expiry && <th>Expiry</th>}
                                {entrySettings.show_remark && <th>Item Remark</th>}
                                <th className="pe-col-qty">Qty</th>
                                <th className="pe-col-unit">Unit</th>
                                <th className="pe-col-price">Price/Unit</th>
                                <th className="pe-col-tax">Tax %</th>
                                <th className="pe-col-taxamt">Tax Amt</th>
                                <th className="pe-col-amount">Amount</th>
                            </tr>

                        </thead>


                        <tbody>

                            {rows.map((row, index) => {

                                const base = Number(row.qty || 0) * Number(row.price || 0);
                                const taxAmt = (base * Number(row.tax || 0)) / 100;
                                const amount = base + taxAmt;

                                const matches = itemMaster.filter((item) =>
                                    item.name.toLowerCase().includes(row.name.toLowerCase())
                                );

                                return (

                                    <tr key={row.key}>

                                        <td className="pe-col-no">

                                            <span className="pe-index">{index + 1}</span>

                                            {!readOnly && (

                                                <button
                                                    type="button"
                                                    className="pe-row-delete"
                                                    title="Remove row"
                                                    onClick={() => removeRow(row.key)}
                                                >
                                                    <IconTrash />
                                                </button>

                                            )}

                                        </td>


                                        <td className="pe-item-cell">

                                            <input
                                                type="text"
                                                className="pe-item-input"
                                                placeholder="Search Item..."
                                                value={row.name}
                                                onFocus={() => setActiveSearch(row.key)}
                                                onChange={(e) => {
                                                    updateRow(row.key, {
                                                        name: e.target.value,
                                                        itemId: null
                                                    });
                                                    setActiveSearch(row.key);
                                                }}
                                                onBlur={() =>
                                                    setTimeout(
                                                        () => setActiveSearch((c) => (c === row.key ? null : c)),
                                                        150
                                                    )
                                                }
                                            />

                                            {activeSearch === row.key && matches.length > 0 && !row.itemId && (

                                                <ul className="pe-dropdown">

                                                    {matches.map((item) => (

                                                        <li
                                                            key={item.id}
                                                            onMouseDown={() => pickItem(row.key, item)}
                                                        >
                                                            <span>{item.name}</span>
                                                            <small>₹{money(item.price)} / {item.unit}</small>
                                                        </li>

                                                    ))}

                                                </ul>

                                            )}

                                        </td>

                                        {entrySettings.show_sku && <td><input className="pe-num" value={row.sku || ""} onChange={(e) => updateRow(row.key, { sku: e.target.value })} /></td>}
                                        {entrySettings.show_batch && <td><input className="pe-num" value={row.batch || ""} onChange={(e) => updateRow(row.key, { batch: e.target.value })} /></td>}
                                        {entrySettings.show_expiry && <td><input className="pe-num" type="date" value={row.expiry || ""} onChange={(e) => updateRow(row.key, { expiry: e.target.value })} /></td>}
                                        {entrySettings.show_remark && <td><input className="pe-num" value={row.itemRemark || ""} onChange={(e) => updateRow(row.key, { itemRemark: e.target.value })} /></td>}

                                        <td className="pe-col-qty">

                                            <input
                                                type="number"
                                                min="0"
                                                step="0.001"
                                                className="pe-num pe-blue"
                                                value={row.qty}
                                                onChange={(e) => updateRow(row.key, { qty: e.target.value })}
                                            />

                                        </td>


                                        <td className="pe-col-unit">
                                            <span className="pe-center">{row.unit}</span>
                                        </td>


                                        <td className="pe-col-price">

                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                className="pe-num"
                                                value={row.price}
                                                onChange={(e) => updateRow(row.key, { price: e.target.value })}
                                            />

                                        </td>


                                        <td className="pe-col-tax">

                                            <select
                                                className="pe-tax-select"
                                                value={row.tax}
                                                onChange={(e) => updateRow(row.key, { tax: Number(e.target.value) })}
                                            >
                                                {taxRates.map((rate) => (
                                                    <option key={rate} value={rate}>
                                                        {rate}%
                                                    </option>
                                                ))}
                                            </select>

                                        </td>


                                        <td className="pe-col-taxamt pe-muted">
                                            {money(taxAmt)}
                                        </td>


                                        <td className="pe-col-amount pe-amount">
                                            {money(amount)}
                                        </td>

                                    </tr>

                                );

                            })}

                        </tbody>

                    </table>

                </section>


                {/* FOOTER */}

                <section className="pe-footer">

                    <div className="pe-footer-left">

                        <div className="pe-row">

                            <div className="pe-field pe-grow-1">

                                <label>Credit Days</label>

                                <input
                                    type="number"
                                    min="0"
                                    value={creditDays}
                                    onChange={(e) => handleCreditDays(e.target.value)}
                                />

                            </div>


                            <div className="pe-field pe-grow-1">

                                <label>Due Date</label>

                                <input
                                    type="date"
                                    value={dueDate}
                                    onChange={(e) => setDueDate(e.target.value)}
                                />

                            </div>

                        </div>


                        <div className="pe-field">

                            <label>Overall Purchase Remark</label>

                            <textarea
                                rows="2"
                                placeholder="Add notes here..."
                                value={remark}
                                onChange={(e) => setRemark(e.target.value)}
                            />

                        </div>

                    </div>


                    <div className="pe-footer-right">

                        <div className="pe-total-line">

                            <div>
                                Total Items: <strong>{totals.items}</strong>
                            </div>

                            <div className="pe-total-right">
                                <span>Total Taxable:</span>
                                <strong>{money(totals.taxable)}</strong>
                            </div>

                        </div>


                        <div className="pe-total-line pe-end">

                            <div className="pe-total-right">
                                <span>Total Tax:</span>
                                <strong>{money(totals.tax)}</strong>
                            </div>

                        </div>


                        <div className="pe-physical">

                            <label>Physical Bill Total:</label>

                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="0.00"
                                value={physicalTotal}
                                onChange={(e) => setPhysicalTotal(e.target.value)}
                            />

                            <span className="pe-spacer" />

                            <label className="pe-check">

                                <input
                                    type="checkbox"
                                    checked={autoRound}
                                    onChange={(e) => setAutoRound(e.target.checked)}
                                />

                                Auto Round-Off:

                            </label>

                            <input
                                type="text"
                                readOnly
                                className="pe-roundoff"
                                value={money(autoRound ? totals.roundOff : 0)}
                            />

                        </div>


                        <div className="pe-net">

                            <span>Net Amount:</span>

                            <strong>₹ {money(totals.net)}</strong>

                        </div>

                    </div>

                </section>

            </fieldset>


            {/* ERROR + ACTIONS */}

            <footer className="pe-actions">

                {error && <p className="pe-error">{error}</p>}

                {readOnly ? (

                    <button
                        type="button"
                        className="pe-btn pe-btn-primary"
                        onClick={handleCancel}
                    >
                        Close
                    </button>

                ) : (

                    <>
                        <button
                            type="button"
                            className="pe-btn pe-btn-light"
                            onClick={handleCancel}
                        >
                            Cancel
                        </button>

                        <button
                            type="button"
                            className="pe-btn pe-btn-primary"
                            onClick={handleSave}
                        >
                            {mode === "edit" ? "Update (F2)" : "Save (F2)"}
                        </button>
                    </>

                )}

            </footer>

        </main>

    );

}


/* =====================================================
   PURCHASE LIST  (main page: add, edit, delete, view)
   ===================================================== */

// Demo purchase list - replace with your API later
const initialPurchases = [
    {
        id: 1,
        inwardNo: "P-1001",
        cash: true,
        partyLedgerId: null,
        partyName: "Cash Purchase",
        address: "",
        stateOfSupply: "Gujarat",
        purchaseLedger: "Local Purchase",
        hsn: "",
        date: "2026-12-11",
        invoiceNo: "123456",
        items: [
            {
                key: 1,
                itemId: 1,
                name: "HP gr0012au",
                qty: 1,
                unit: "PCS",
                price: 44491.53,
                tax: 18
            }
        ],
        creditDays: 0,
        dueDate: "",
        remark: "",
        physicalTotal: null,
        autoRound: true,
        totals: {
            items: 1,
            taxable: 44491.53,
            tax: 8008.4754,
            roundOff: -0.0054,
            net: 52500
        },
        status: "POSTED"
    }
];

/* ---------- SVG ICONS ---------- */

const IconPlus = () => (
    <svg {...svgProps}><path d="M12 5v14M5 12h14" /></svg>
);

const IconSearch = () => (
    <svg {...svgProps}><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
);

const IconEye = () => (
    <svg {...svgProps}>
        <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
        <circle cx="12" cy="12" r="3" />
    </svg>
);

const IconFilter = () => (
    <svg {...svgProps} width={14} height={14}>
        <path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3z" />
    </svg>
);

const IconChevronUp = () => (
    <svg {...svgProps} width={14} height={14}><path d="M18 15l-6-6-6 6" /></svg>
);

const IconRestore = () => (
    <svg {...svgProps}><path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8" /><path d="M3 3v5h5" /></svg>
);

// Columns that support sort + filter
const sortableColumns = {
    date: (p) => p.date,
    invoiceNo: (p) => p.invoiceNo,
    partyName: (p) => p.partyName,
    inwardNo: (p) => p.inwardNo
};

const formatCurrency = (amount) =>
    Number(amount || 0).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2
    });

export default function PurchaseMaster() {

    const [purchases, setPurchases] = useState(initialPurchases);
    const [deletedPurchases, setDeletedPurchases] = useState([]);

    // screen: list | add | edit | view
    const [screen, setScreen] = useState({ mode: "list", record: null });

    const [showDeleted, setShowDeleted] = useState(false);
    const [search, setSearch] = useState("");

    // Column sort / filter state
    const [sort, setSort] = useState({ key: null, dir: "asc" });
    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);
    const [purchaseEntryConfig, setPurchaseEntryConfig] = useState({ inward_prefix: "P-", inward_start_sequence: 1001 });

    useEffect(() => {
        fetch("http://127.0.0.1:8000/api/settings/purchase-entry/")
            .then((res) => res.json())
            .then((data) => { if (data.success) setPurchaseEntryConfig(data.settings); })
            .catch((err) => console.error("Purchase settings:", err));
    }, []);

    // Search, filter and sort
    const visiblePurchases = useMemo(() => {

        const source = showDeleted ? deletedPurchases : purchases;

        let rows = source.filter((purchase) =>
            `${purchase.invoiceNo} ${purchase.partyName} ${purchase.inwardNo}`
                .toLowerCase()
                .includes(search.toLowerCase())
        );

        Object.entries(columnFilters).forEach(([key, text]) => {
            if (!text) return;
            rows = rows.filter((purchase) =>
                String(sortableColumns[key](purchase))
                    .toLowerCase()
                    .includes(text.toLowerCase())
            );
        });

        if (sort.key) {
            const getValue = sortableColumns[sort.key];
            rows = [...rows].sort((a, b) => {
                const result = String(getValue(a)).localeCompare(
                    String(getValue(b)),
                    undefined,
                    { numeric: true }
                );
                return sort.dir === "asc" ? result : -result;
            });
        }

        return rows;

    }, [purchases, deletedPurchases, search, showDeleted, columnFilters, sort]);


    const toggleSort = (key) => {
        setSort((current) =>
            current.key === key
                ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
                : { key, dir: "asc" }
        );
    };

    const updateColumnFilter = (key, value) => {
        setColumnFilters((current) => ({ ...current, [key]: value }));
    };


    // Next inward number  (P-1001 -> P-1002 ...)
    const getNextInwardNo = () => {

        const highest = [...purchases, ...deletedPurchases].reduce((max, purchase) => {
            const number = parseInt(String(purchase.inwardNo).replace(/\D/g, ""), 10) || 0;
            return Math.max(max, number);
        }, Number(purchaseEntryConfig.inward_start_sequence || 1001) - 1);

        return `${purchaseEntryConfig.inward_prefix || "P-"}${highest + 1}`;

    };


    // Open screens
    const openAdd = () => setScreen({ mode: "add", record: null });
    const openEdit = (purchase) => setScreen({ mode: "edit", record: purchase });
    const openView = (purchase) => setScreen({ mode: "view", record: purchase });
    const backToList = () => setScreen({ mode: "list", record: null });


    // INSERT / UPDATE  (called by PurchaseEntry). Return text = error message.
    const handleSave = (payload) => {

        const editingId = screen.record?.id ?? null;

        const duplicateInvoice = purchases.some(
            (purchase) =>
                purchase.id !== editingId &&
                purchase.partyName === payload.partyName &&
                purchase.invoiceNo.toLowerCase() === payload.invoiceNo.toLowerCase()
        );

        if (duplicateInvoice) {
            return "This Invoice No. already exists for the selected ledger.";
        }

        const duplicateInward = [...purchases, ...deletedPurchases].some(
            (purchase) =>
                purchase.id !== editingId &&
                purchase.inwardNo.toLowerCase() === payload.inwardNo.toLowerCase()
        );

        if (duplicateInward) {
            return "This Inward No. already exists.";
        }

        if (screen.mode === "edit") {

            setPurchases((current) =>
                current.map((purchase) =>
                    purchase.id === editingId
                        ? { ...payload, id: purchase.id, status: purchase.status }
                        : purchase
                )
            );

        } else {

            setPurchases((current) => [
                ...current,
                { ...payload, id: Date.now(), status: "POSTED" }
            ]);

        }

        backToList();

        return undefined;

    };


    // DELETE (move to deleted list)
    const deletePurchase = (purchase) => {

        if (!window.confirm(`Move purchase "${purchase.invoiceNo}" to Deleted Purchases?`)) {
            return;
        }

        setPurchases((current) =>
            current.filter((item) => item.id !== purchase.id)
        );

        setDeletedPurchases((current) => [...current, purchase]);

    };


    // Restore
    const restorePurchase = (purchase) => {

        const duplicate = purchases.some(
            (item) =>
                item.partyName === purchase.partyName &&
                item.invoiceNo.toLowerCase() === purchase.invoiceNo.toLowerCase()
        );

        if (duplicate) {
            alert("A purchase with the same Invoice No. and ledger already exists.");
            return;
        }

        setDeletedPurchases((current) =>
            current.filter((item) => item.id !== purchase.id)
        );

        setPurchases((current) => [...current, purchase]);

    };


    // Permanent delete
    const permanentlyDelete = (purchase) => {

        if (!window.confirm(`Permanently delete purchase "${purchase.invoiceNo}"?`)) {
            return;
        }

        setDeletedPurchases((current) =>
            current.filter((item) => item.id !== purchase.id)
        );

    };


    const toggleDeleted = () => {
        setShowDeleted((current) => !current);
        setSearch("");
        setOpenFilter(null);
    };


    // Header cell with filter + sort icons
    const renderSortableTh = (label, key) => (

        <th>

            <div className="pm-th-inner">

                <span>{label}</span>

                <div className="pm-th-tools">

                    <button
                        type="button"
                        className={`pm-th-btn ${columnFilters[key] ? "active" : ""}`}
                        title="Filter"
                        onClick={() =>
                            setOpenFilter((current) => (current === key ? null : key))
                        }
                    >
                        <IconFilter />
                    </button>

                    <button
                        type="button"
                        className={`pm-th-btn ${sort.key === key ? "active" : ""} ${sort.key === key && sort.dir === "desc" ? "desc" : ""}`}
                        title="Sort"
                        onClick={() => toggleSort(key)}
                    >
                        <IconChevronUp />
                    </button>

                </div>

            </div>

            {openFilter === key && (

                <div className="pm-filter-pop">

                    <input
                        type="text"
                        autoFocus
                        placeholder={`Filter ${label}...`}
                        value={columnFilters[key] || ""}
                        onChange={(e) => updateColumnFilter(key, e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && setOpenFilter(null)}
                    />

                </div>

            )}

        </th>

    );


    // ADD / EDIT / VIEW  ->  show the purchase form
    if (screen.mode !== "list") {

        return (

            <PurchaseEntry
                key={`${screen.mode}-${screen.record?.id ?? "new"}`}
                mode={screen.mode}
                data={screen.record}
                nextInwardNo={getNextInwardNo()}
                onSave={handleSave}
                onCancel={backToList}
            />

        );

    }


    // LIST
    return (

        <main className="pm-page">

            {/* TOOLBAR */}

            <header className="pm-toolbar">

                <div className="pm-toolbar-left">

                    <h1>
                        {showDeleted ? "Deleted Purchases" : "Purchase Master"}
                    </h1>

                    {!showDeleted && (

                        <button
                            className="pm-btn pm-btn-primary"
                            onClick={openAdd}
                        >
                            <IconPlus />
                            Add Purchase
                        </button>

                    )}

                    <button
                        className="pm-btn pm-btn-outline-danger"
                        onClick={toggleDeleted}
                    >
                        {showDeleted ? <IconRestore /> : <IconTrash />}
                        {showDeleted ? "Active Purchases" : "Deleted Purchases"}
                    </button>

                </div>


                <div className="pm-search">

                    <IconSearch />

                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search Invoice No, Ledger..."
                    />

                </div>

            </header>


            {/* TABLE */}

            <div className="pm-table-wrap">

                <table className="pm-table">

                    <thead>

                        <tr>
                            {renderSortableTh("Date", "date")}
                            {renderSortableTh("Invoice No.", "invoiceNo")}
                            {renderSortableTh("Ledger", "partyName")}
                            <th className="pm-amount-col">Amount</th>
                            {renderSortableTh("Inward No.", "inwardNo")}
                            <th>Status</th>
                            <th className="pm-action-col">View</th>

                            {!showDeleted && (
                                <th className="pm-action-col">Edit</th>
                            )}

                            <th className="pm-action-col">
                                {showDeleted ? "Restore" : "Delete"}
                            </th>
                        </tr>

                    </thead>


                    <tbody>

                        {visiblePurchases.map((purchase) => (

                            <tr key={purchase.id}>

                                <td className="pm-muted">{purchase.date}</td>

                                <td className="pm-bold">{purchase.invoiceNo}</td>

                                <td>

                                    <button
                                        className="pm-link"
                                        onClick={() => openView(purchase)}
                                    >
                                        {purchase.partyName}
                                    </button>

                                </td>

                                <td className="pm-amount-col pm-bold">
                                    {formatCurrency(purchase.totals.net)}
                                </td>

                                <td className="pm-muted">{purchase.inwardNo}</td>

                                <td>

                                    <span className={`pm-status ${purchase.status.toLowerCase()}`}>
                                        {purchase.status}
                                    </span>

                                </td>


                                <td className="pm-action-col">

                                    <button
                                        className="pm-icon-btn"
                                        title="View"
                                        onClick={() => openView(purchase)}
                                    >
                                        <IconEye />
                                    </button>

                                </td>


                                {!showDeleted && (

                                    <td className="pm-action-col">

                                        <button
                                            className="pm-icon-btn"
                                            title="Edit"
                                            onClick={() => openEdit(purchase)}
                                        >
                                            <IconPencil />
                                        </button>

                                    </td>

                                )}


                                <td className="pm-action-col">

                                    {showDeleted ? (

                                        <>
                                            <button
                                                className="pm-icon-btn restore"
                                                title="Restore"
                                                onClick={() => restorePurchase(purchase)}
                                            >
                                                <IconRestore />
                                            </button>

                                            <button
                                                className="pm-icon-btn danger"
                                                title="Permanently Delete"
                                                onClick={() => permanentlyDelete(purchase)}
                                            >
                                                <IconTrash />
                                            </button>
                                        </>

                                    ) : (

                                        <button
                                            className="pm-icon-btn danger"
                                            title="Delete"
                                            onClick={() => deletePurchase(purchase)}
                                        >
                                            <IconTrash />
                                        </button>

                                    )}

                                </td>

                            </tr>

                        ))}


                        {visiblePurchases.length === 0 && (

                            <tr>

                                <td
                                    colSpan={showDeleted ? 8 : 9}
                                    className="pm-empty"
                                >
                                    No purchases found.
                                </td>

                            </tr>

                        )}

                    </tbody>

                </table>

            </div>

        </main>

    );

}