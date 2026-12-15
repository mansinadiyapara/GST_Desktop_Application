import { useEffect, useMemo, useState } from "react";
import "../css/ExpenseMaster.css";

/* =====================================================
   EXPENSE  (Expense Master list -> Record Expense voucher)

   - "Record Expense"  : opens the voucher entry
   - View / Edit       : opens the same entry from the list
   - Delete            : removes the voucher (with confirm)
   - "Pay Full in 1-Click" fills one payment line with the total
   - F2 = Save
   ===================================================== */

// Demo data - replace with your API calls later
const vendors = ["MSEB Electricity", "Reliance Jio", "Landlord - Patel", "Local Courier", "City Stationers"];

const expenseLedgers = [
    "Office Rent",
    "Electricity Expense",
    "Telephone & Internet",
    "Travel & Conveyance",
    "Repairs & Maintenance",
    "Printing & Stationery",
    "Courier & Freight",
    "Staff Welfare",
    "Miscellaneous Expense"
];

const paymentModes = ["Cash", "Bank Transfer", "UPI", "Card", "Cheque"];
const accounts = ["Cash in Hand", "HDFC Bank", "SBI Bank", "ICICI Bank"];
const gstRates = [0, 5, 12, 18, 28];

const todayISO = () => new Date().toISOString().slice(0, 10);

const num = (value) => Number(value || 0);

const money = (value) =>
    num(value).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

const newLine = () => ({
    key: Date.now() + Math.random(),
    category: "",
    desc: "",
    taxable: "",
    gst: 18
});

const newPayLine = (amount = "") => ({
    key: Date.now() + Math.random(),
    mode: "Cash",
    account: "Cash in Hand",
    amount,
    ref: ""
});

const lineTotal = (line) =>
    num(line.taxable) + (num(line.taxable) * num(line.gst)) / 100;

/* ---------- SVG ICONS ---------- */

const svgProps = {
    width: 17,
    height: 17,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round"
};

const IconPlus = () => (
    <svg {...svgProps}><path d="M12 5v14M5 12h14" /></svg>
);

const IconTrash = () => (
    <svg {...svgProps}>
        <path d="M3 6h18" />
        <path d="M8 6V4h8v2" />
        <path d="M19 6l-1 14H6L5 6" />
        <path d="M10 11v6M14 11v6" />
    </svg>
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

const IconPencil = () => (
    <svg {...svgProps}>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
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

const IconClose = () => (
    <svg {...svgProps} width={14} height={14}><path d="M18 6L6 18M6 6l12 12" /></svg>
);


/* =====================================================
   EXPENSE ENTRY  (add / edit / view)
   ===================================================== */

function ExpenseEntry({ mode = "add", data = null, voucherNo = "EXP-26001", onSave, onCancel }) {

    const readOnly = mode === "view";

    const title =
        mode === "view" ? "View Expense Voucher" : mode === "edit" ? "Edit Expense Voucher" : "Record Expense Voucher";

    const [date, setDate] = useState(data?.date ?? todayISO());
    const [vendor, setVendor] = useState(data?.vendor ?? "");
    const [billNo, setBillNo] = useState(data?.billNo ?? "");
    const [remark, setRemark] = useState(data?.remark ?? "");

    const [vNo, setVNo] = useState(data?.voucherNo ?? voucherNo);
    const [editingNo, setEditingNo] = useState(false);

    const [lines, setLines] = useState(
        data?.lines?.length ? data.lines.map((l) => ({ ...l, key: Math.random() })) : [newLine()]
    );

    const [payLines, setPayLines] = useState(
        data?.payLines?.length ? data.payLines.map((p) => ({ ...p, key: Math.random() })) : []
    );

    const [error, setError] = useState("");


    // Totals
    const totalExpense = lines.reduce((sum, l) => sum + lineTotal(l), 0);
    const totalPaid = payLines.reduce((sum, p) => sum + num(p.amount), 0);

    const accounting =
        totalExpense <= 0
            ? { text: "Empty Voucher", cls: "empty" }
            : totalPaid <= 0
                ? { text: "Unpaid / Payable", cls: "unpaid" }
                : totalPaid < totalExpense
                    ? { text: "Partially Paid", cls: "partial" }
                    : { text: "Fully Paid", cls: "paid" };


    // Line helpers
    const updateLine = (key, changes) =>
        setLines((cur) => cur.map((l) => (l.key === key ? { ...l, ...changes } : l)));

    const removeLine = (key) =>
        setLines((cur) => {
            const rest = cur.filter((l) => l.key !== key);
            return rest.length ? rest : [newLine()];
        });

    const updatePay = (key, changes) =>
        setPayLines((cur) => cur.map((p) => (p.key === key ? { ...p, ...changes } : p)));

    const removePay = (key) =>
        setPayLines((cur) => cur.filter((p) => p.key !== key));

    const payFull = () => {
        if (totalExpense <= 0) {
            setError("Enter expense amount first.");
            return;
        }
        setError("");
        setPayLines([newPayLine(totalExpense.toFixed(2))]);
    };

    const resetForm = () => {
        setDate(todayISO());
        setVendor("");
        setBillNo("");
        setRemark("");
        setLines([newLine()]);
        setPayLines([]);
        setError("");
    };

    const handleCancel = () => {
        if (onCancel) onCancel();
        else resetForm();
    };


    // Save (insert / update)
    const handleSave = () => {

        if (readOnly) return;

        if (!date) {
            setError("Please select Expense Date.");
            return;
        }

        if (!vNo.trim()) {
            setError("Please enter Voucher No.");
            return;
        }

        const filled = lines.filter((l) => l.category || num(l.taxable) > 0);

        if (filled.length === 0) {
            setError("Please add at least one expense line.");
            return;
        }

        const bad = filled.find((l) => !l.category || !(num(l.taxable) > 0));

        if (bad) {
            setError("Each expense line needs a Category and a Taxable Amount.");
            return;
        }

        if (totalPaid > totalExpense + 0.005) {
            setError("Total paid cannot be more than total expense.");
            return;
        }

        const paid = payLines.filter((p) => num(p.amount) > 0);

        const payload = {
            voucherNo: vNo.trim(),
            date,
            vendor,
            billNo,
            remark,
            lines: filled,
            payLines: paid,
            primaryLedger: filled[0].category + (filled.length > 1 ? ` +${filled.length - 1}` : ""),
            totalExpense,
            totalPaid,
            cashPaid: paid.filter((p) => p.mode === "Cash").reduce((s, p) => s + num(p.amount), 0),
            bankPaid: paid.filter((p) => p.mode !== "Cash").reduce((s, p) => s + num(p.amount), 0),
            status: totalPaid <= 0 ? "UNPAID" : totalPaid < totalExpense ? "PARTIAL" : "PAID"
        };

        if (onSave) {

            const message = onSave(payload);
            if (message) setError(message);

        } else {

            // TODO: send payload to your Expense API
            console.log("Expense:", payload);
            alert("Expense saved successfully.");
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

        <main className="ex-page">

            <fieldset className="ex-fieldset" disabled={readOnly}>

                {/* HEADER */}

                <header className="ex-header">

                    <div className="ex-header-left">
                        <h1>{title}</h1>
                        <span className="ex-badge">Standard Entry</span>
                    </div>

                    <div className="ex-voucher">

                        <span>VOUCHER NO</span>

                        {editingNo ? (

                            <input
                                autoFocus
                                className="ex-voucher-input"
                                value={vNo}
                                onChange={(e) => setVNo(e.target.value)}
                                onBlur={() => setEditingNo(false)}
                                onKeyDown={(e) => e.key === "Enter" && setEditingNo(false)}
                            />

                        ) : (

                            <strong className="ex-voucher-box">{vNo}</strong>

                        )}

                        {!readOnly && (
                            <button type="button" className="ex-edit-link" onClick={() => setEditingNo(true)}>
                                Edit
                            </button>
                        )}

                    </div>

                </header>


                {/* TOP FORM */}

                <section className="ex-top">

                    <div className="ex-field ex-date">
                        <label>Expense Date *</label>
                        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                    </div>

                    <div className="ex-field ex-grow-2">
                        <label>Paid To / Vendor / Beneficiary</label>
                        <input
                            type="text"
                            list="ex-vendors"
                            placeholder="Search or select vendor..."
                            value={vendor}
                            onChange={(e) => setVendor(e.target.value)}
                        />
                        <datalist id="ex-vendors">
                            {vendors.map((name) => <option key={name} value={name} />)}
                        </datalist>
                    </div>

                    <div className="ex-field ex-grow-1">
                        <label>Vendor Bill / Ref. No.</label>
                        <input
                            type="text"
                            placeholder="e.g. INV-9981"
                            value={billNo}
                            onChange={(e) => setBillNo(e.target.value)}
                        />
                    </div>

                    <div className="ex-field ex-grow-2">
                        <label>Remarks / Note</label>
                        <input
                            type="text"
                            placeholder="Internal memo / reference note"
                            value={remark}
                            onChange={(e) => setRemark(e.target.value)}
                        />
                    </div>

                </section>


                <div className="ex-body">

                    {/* 1. EXPENSE LINES */}

                    <section className="ex-card">

                        <div className="ex-card-head">

                            <h2>1. Expense Particulars &amp; Classification</h2>

                            {!readOnly && (
                                <button
                                    type="button"
                                    className="ex-btn-soft"
                                    onClick={() => setLines((cur) => [...cur, newLine()])}
                                >
                                    + Add Expense Line
                                </button>
                            )}

                        </div>

                        <table className="ex-table">

                            <thead>
                                <tr>
                                    <th className="ex-col-no">#</th>
                                    <th>Expense Ledger Category *</th>
                                    <th>Item / Description Particulars</th>
                                    <th className="ex-right ex-col-taxable">Taxable Amt (₹) *</th>
                                    <th className="ex-col-gst">GST Rate</th>
                                    <th className="ex-right ex-col-total">Total (Inc. Tax)</th>
                                    <th className="ex-col-action">Action</th>
                                </tr>
                            </thead>

                            <tbody>

                                {lines.map((line, index) => (

                                    <tr key={line.key}>

                                        <td className="ex-col-no ex-muted">{index + 1}</td>

                                        <td>
                                            <select
                                                className="ex-input"
                                                value={line.category}
                                                onChange={(e) => updateLine(line.key, { category: e.target.value })}
                                            >
                                                <option value="">Select Category...</option>
                                                {expenseLedgers.map((name) => (
                                                    <option key={name} value={name}>{name}</option>
                                                ))}
                                            </select>
                                        </td>

                                        <td>
                                            <input
                                                type="text"
                                                className="ex-input"
                                                placeholder="Description / details..."
                                                value={line.desc}
                                                onChange={(e) => updateLine(line.key, { desc: e.target.value })}
                                            />
                                        </td>

                                        <td className="ex-col-taxable">
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                className="ex-input ex-num"
                                                placeholder="0.00"
                                                value={line.taxable}
                                                onChange={(e) => updateLine(line.key, { taxable: e.target.value })}
                                            />
                                        </td>

                                        <td className="ex-col-gst">
                                            <select
                                                className="ex-input"
                                                value={line.gst}
                                                onChange={(e) => updateLine(line.key, { gst: Number(e.target.value) })}
                                            >
                                                {gstRates.map((rate) => (
                                                    <option key={rate} value={rate}>{rate}% GST</option>
                                                ))}
                                            </select>
                                        </td>

                                        <td className="ex-right ex-blue-bold">₹ {money(lineTotal(line))}</td>

                                        <td className="ex-col-action">
                                            {!readOnly && (
                                                <button
                                                    type="button"
                                                    className="ex-x-btn"
                                                    title="Remove line"
                                                    onClick={() => removeLine(line.key)}
                                                >
                                                    <IconClose />
                                                </button>
                                            )}
                                        </td>

                                    </tr>

                                ))}

                            </tbody>

                        </table>

                    </section>


                    {/* 2. PAYMENT & SETTLEMENT */}

                    <section className="ex-card">

                        <div className="ex-card-head">

                            <h2>
                                2. Payment &amp; Settlement (Paid Out)
                                <small>(Leave blank if unpaid / credit payable)</small>
                            </h2>

                            {!readOnly && (

                                <div className="ex-head-actions">

                                    <button type="button" className="ex-btn-soft ex-btn-green" onClick={payFull}>
                                        Pay Full in 1-Click
                                    </button>

                                    <button
                                        type="button"
                                        className="ex-btn-soft"
                                        onClick={() => setPayLines((cur) => [...cur, newPayLine()])}
                                    >
                                        + Add Payment Line
                                    </button>

                                </div>

                            )}

                        </div>

                        {payLines.length === 0 ? (

                            <p className="ex-empty-note">
                                No immediate payment recorded — voucher will be booked as Unpaid / Payable.
                            </p>

                        ) : (

                            <table className="ex-table">

                                <thead>
                                    <tr>
                                        <th className="ex-col-no">#</th>
                                        <th>Payment Mode</th>
                                        <th>Paid From (Bank / Cash)</th>
                                        <th>Ref / Cheque No.</th>
                                        <th className="ex-right ex-col-taxable">Amount (₹)</th>
                                        <th className="ex-col-action">Action</th>
                                    </tr>
                                </thead>

                                <tbody>

                                    {payLines.map((p, index) => (

                                        <tr key={p.key}>

                                            <td className="ex-col-no ex-muted">{index + 1}</td>

                                            <td>
                                                <select
                                                    className="ex-input"
                                                    value={p.mode}
                                                    onChange={(e) =>
                                                        updatePay(p.key, {
                                                            mode: e.target.value,
                                                            account: e.target.value === "Cash" ? "Cash in Hand" : p.account === "Cash in Hand" ? "HDFC Bank" : p.account
                                                        })
                                                    }
                                                >
                                                    {paymentModes.map((name) => (
                                                        <option key={name} value={name}>{name}</option>
                                                    ))}
                                                </select>
                                            </td>

                                            <td>
                                                <select
                                                    className="ex-input"
                                                    value={p.account}
                                                    onChange={(e) => updatePay(p.key, { account: e.target.value })}
                                                >
                                                    {accounts.map((name) => (
                                                        <option key={name} value={name}>{name}</option>
                                                    ))}
                                                </select>
                                            </td>

                                            <td>
                                                <input
                                                    type="text"
                                                    className="ex-input"
                                                    placeholder="REF NO."
                                                    value={p.ref}
                                                    onChange={(e) => updatePay(p.key, { ref: e.target.value })}
                                                />
                                            </td>

                                            <td className="ex-col-taxable">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    className="ex-input ex-num"
                                                    placeholder="0.00"
                                                    value={p.amount}
                                                    onChange={(e) => updatePay(p.key, { amount: e.target.value })}
                                                />
                                            </td>

                                            <td className="ex-col-action">
                                                {!readOnly && (
                                                    <button
                                                        type="button"
                                                        className="ex-x-btn"
                                                        title="Remove line"
                                                        onClick={() => removePay(p.key)}
                                                    >
                                                        <IconClose />
                                                    </button>
                                                )}
                                            </td>

                                        </tr>

                                    ))}

                                </tbody>

                            </table>

                        )}

                    </section>

                </div>

            </fieldset>


            {/* FOOTER */}

            <footer className="ex-footer">

                <div className="ex-footer-left">

                    <span className="ex-acc-label">Accounting Status:</span>

                    <div className={`ex-acc-badge ${accounting.cls}`}>
                        {accounting.text} &nbsp; ₹ {money(totalExpense)}
                    </div>

                </div>

                <div className="ex-footer-right">

                    <div className="ex-totals">

                        <div>
                            <span>Total Expense (Inc. Tax):</span>
                            <b className="ex-blue">₹ {money(totalExpense)}</b>
                        </div>

                        <div>
                            <span>Total Amount Paid:</span>
                            <b className="ex-green-text">₹ {money(totalPaid)}</b>
                        </div>

                    </div>

                    {error && <p className="ex-error">{error}</p>}

                    {readOnly ? (

                        <button type="button" className="ex-btn ex-btn-primary" onClick={handleCancel}>
                            Close
                        </button>

                    ) : (

                        <>
                            <button type="button" className="ex-btn ex-btn-light" onClick={handleCancel}>
                                Cancel
                            </button>

                            <button type="button" className="ex-btn ex-btn-primary" onClick={handleSave}>
                                {mode === "edit" ? "Update (F2)" : "Save (F2)"}
                            </button>
                        </>

                    )}

                </div>

            </footer>

        </main>

    );

}


/* =====================================================
   EXPENSE MASTER  (main page)
   ===================================================== */

const sortableColumns = {
    date: (r) => r.date,
    voucherNo: (r) => r.voucherNo,
    primaryLedger: (r) => r.primaryLedger,
    vendor: (r) => r.vendor || "",
    status: (r) => r.status
};

export default function Expense() {

    const [expenses, setExpenses] = useState([]);

    // screen: { name: "list" | "entry", mode, record }
    const [screen, setScreen] = useState({ name: "list", mode: "add", record: null });

    const [search, setSearch] = useState("");
    const [sort, setSort] = useState({ key: null, dir: "asc" });
    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);


    const summary = useMemo(() => ({
        total: expenses.reduce((s, e) => s + e.totalExpense, 0),
        unpaid: expenses.reduce((s, e) => s + (e.totalExpense - e.totalPaid), 0),
        cash: expenses.reduce((s, e) => s + e.cashPaid, 0),
        bank: expenses.reduce((s, e) => s + e.bankPaid, 0)
    }), [expenses]);


    const visibleExpenses = useMemo(() => {

        let rows = expenses.filter((item) =>
            `${item.voucherNo} ${item.vendor} ${item.primaryLedger}`
                .toLowerCase()
                .includes(search.toLowerCase())
        );

        Object.entries(columnFilters).forEach(([key, text]) => {
            if (!text) return;
            rows = rows.filter((item) =>
                String(sortableColumns[key](item)).toLowerCase().includes(text.toLowerCase())
            );
        });

        if (sort.key) {
            const getValue = sortableColumns[sort.key];
            rows = [...rows].sort((a, b) => {
                const result = String(getValue(a)).localeCompare(String(getValue(b)), undefined, { numeric: true });
                return sort.dir === "asc" ? result : -result;
            });
        }

        return rows;

    }, [expenses, search, columnFilters, sort]);


    const toggleSort = (key) =>
        setSort((cur) =>
            cur.key === key ? { key, dir: cur.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }
        );


    // Next voucher no (EXP-26001, EXP-26002 ...)
    const getNextNo = () => {

        const highest = expenses.reduce((max, item) => {
            const n = parseInt(String(item.voucherNo).replace(/\D/g, ""), 10) || 0;
            return Math.max(max, n);
        }, 26000);

        return `EXP-${highest + 1}`;

    };


    const goList = () => setScreen({ name: "list", mode: "add", record: null });
    const openAdd = () => setScreen({ name: "entry", mode: "add", record: null });
    const openEdit = (item) => setScreen({ name: "entry", mode: "edit", record: item });
    const openView = (item) => setScreen({ name: "entry", mode: "view", record: item });


    // INSERT / UPDATE
    const handleSave = (payload) => {

        const editingId = screen.record?.id ?? null;

        const duplicate = expenses.some(
            (item) => item.id !== editingId && item.voucherNo.toLowerCase() === payload.voucherNo.toLowerCase()
        );

        if (duplicate) return "This Voucher No. already exists.";

        if (screen.mode === "edit") {
            setExpenses((cur) => cur.map((item) => (item.id === editingId ? { ...payload, id: item.id } : item)));
        } else {
            setExpenses((cur) => [...cur, { ...payload, id: Date.now() }]);
        }

        goList();

        return undefined;

    };


    // DELETE
    const deleteExpense = (item) => {

        if (!window.confirm(`Delete expense voucher "${item.voucherNo}"?`)) return;

        setExpenses((cur) => cur.filter((e) => e.id !== item.id));

    };


    const renderSortableTh = (label, key) => (

        <th>

            <div className="ex-th-inner">

                <span>{label}</span>

                <div className="ex-th-tools">

                    <button
                        type="button"
                        className={`ex-th-btn ${columnFilters[key] ? "active" : ""}`}
                        title="Filter"
                        onClick={() => setOpenFilter((cur) => (cur === key ? null : key))}
                    >
                        <IconFilter />
                    </button>

                    <button
                        type="button"
                        className={`ex-th-btn ${sort.key === key ? "active" : ""} ${sort.key === key && sort.dir === "desc" ? "desc" : ""}`}
                        title="Sort"
                        onClick={() => toggleSort(key)}
                    >
                        <IconChevronUp />
                    </button>

                </div>

            </div>

            {openFilter === key && (

                <div className="ex-filter-pop">

                    <input
                        type="text"
                        autoFocus
                        placeholder={`Filter ${label}...`}
                        value={columnFilters[key] || ""}
                        onChange={(e) => setColumnFilters((cur) => ({ ...cur, [key]: e.target.value }))}
                        onKeyDown={(e) => e.key === "Enter" && setOpenFilter(null)}
                    />

                </div>

            )}

        </th>

    );


    // ENTRY SCREEN
    if (screen.name === "entry") {

        return (

            <ExpenseEntry
                key={`${screen.mode}-${screen.record?.id ?? "new"}`}
                mode={screen.mode}
                data={screen.record}
                voucherNo={getNextNo()}
                onSave={handleSave}
                onCancel={goList}
            />

        );

    }


    // LIST SCREEN
    return (

        <main className="ex-list-page">

            <header className="ex-toolbar">

                <div className="ex-toolbar-left">

                    <h1>Expense Master</h1>

                    <button className="ex-btn ex-btn-primary" onClick={openAdd}>
                        <IconPlus />
                        Record Expense
                    </button>

                </div>

                <div className="ex-search">

                    <IconSearch />

                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search Voucher, Vendor, Ledger"
                    />

                </div>

            </header>


            <section className="ex-cards">

                <div className="ex-summary blue">
                    <span>TOTAL EXPENSES</span>
                    <strong>₹ {money(summary.total)}</strong>
                </div>

                <div className="ex-summary orange">
                    <span>UNPAID PAYABLES</span>
                    <strong>₹ {money(summary.unpaid)}</strong>
                </div>

                <div className="ex-summary purple">
                    <span>CASH EXPENSES</span>
                    <strong>₹ {money(summary.cash)}</strong>
                </div>

                <div className="ex-summary green">
                    <span>BANK / CARD PAID</span>
                    <strong>₹ {money(summary.bank)}</strong>
                </div>

            </section>


            <div className="ex-table-wrap">

                <table className="ex-list-table">

                    <thead>

                        <tr>
                            {renderSortableTh("Date", "date")}
                            {renderSortableTh("Voucher No.", "voucherNo")}
                            {renderSortableTh("Primary Ledger / Category", "primaryLedger")}
                            {renderSortableTh("Paid To / Vendor", "vendor")}
                            <th>Total Amt</th>
                            {renderSortableTh("Payment Status", "status")}
                            <th className="ex-action-col">View</th>
                            <th className="ex-action-col">Edit</th>
                            <th className="ex-action-col">Delete</th>
                        </tr>

                    </thead>

                    <tbody>

                        {visibleExpenses.map((item) => (

                            <tr key={item.id}>

                                <td className="ex-muted">{item.date}</td>
                                <td className="ex-bold">{item.voucherNo}</td>
                                <td>{item.primaryLedger}</td>
                                <td className="ex-muted">{item.vendor || "—"}</td>
                                <td className="ex-bold">₹ {money(item.totalExpense)}</td>

                                <td>
                                    <span className={`ex-status ${item.status.toLowerCase()}`}>{item.status}</span>
                                </td>

                                <td className="ex-action-col">
                                    <button className="ex-icon-btn" title="View" onClick={() => openView(item)}>
                                        <IconEye />
                                    </button>
                                </td>

                                <td className="ex-action-col">
                                    <button className="ex-icon-btn" title="Edit" onClick={() => openEdit(item)}>
                                        <IconPencil />
                                    </button>
                                </td>

                                <td className="ex-action-col">
                                    <button className="ex-icon-btn danger" title="Delete" onClick={() => deleteExpense(item)}>
                                        <IconTrash />
                                    </button>
                                </td>

                            </tr>

                        ))}

                        {visibleExpenses.length === 0 && (

                            <tr>
                                <td colSpan="9" className="ex-empty">
                                    No expense records found. Click 'Record Expense' to create one.
                                </td>
                            </tr>

                        )}

                    </tbody>

                </table>

            </div>


            <footer className="ex-list-footer">
                Showing {visibleExpenses.length} records
            </footer>

        </main>

    );

}