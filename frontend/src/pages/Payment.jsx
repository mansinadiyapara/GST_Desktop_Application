import { useEffect, useMemo, useState } from "react";
import "../css/Payment.css";

/* =====================================================
   PAYMENT  (Payment Master list  ->  New Voucher entry)

   - "New Voucher"      : opens Payment Entry
   - Edit / View        : opens the same entry from the list
   - Delete             : moves to Deleted Payments (restore / permanent delete)
   - Alt+A = Auto-Allocate, F2 = Save
   ===================================================== */

// Demo data - replace with your API calls later
const ledgers = [
    { id: 1, name: "AS Infotech" },
    { id: 2, name: "Shree Computers" },
    { id: 3, name: "Global Traders" },
    { id: 4, name: "Cash -in delivery" }
];

const bankLedgers = ["Cash in Hand", "HDFC Bank", "SBI Bank", "ICICI Bank"];

const paymentModes = ["Bank Transfer", "Cash", "Cheque", "UPI", "Card"];

const paymentAgainst = ["Purchase Invoices", "Advance Payment"];

// Purchase invoices that can be paid (replace with your Purchase API data)
const demoInvoices = [
    {
        id: 1,
        date: "2026-12-11",
        invoiceNo: "123456",
        partyId: 4,
        partyName: "Cash -in delivery",
        remark: "",
        total: 52500
    }
];

const todayISO = () => new Date().toISOString().slice(0, 10);

const newMode = () => ({
    key: Date.now() + Math.random(),
    mode: "Bank Transfer",
    amount: "",
    ref: "",
    date: todayISO(),
    bank: ""
});

const num = (value) => Number(value || 0);

const money = (value) =>
    num(value).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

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

const IconRestore = () => (
    <svg {...svgProps}><path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8" /><path d="M3 3v5h5" /></svg>
);

const IconClipboard = () => (
    <svg {...svgProps} width={16} height={16}>
        <rect x="6" y="4" width="12" height="17" rx="2" />
        <path d="M9 4h6v3H9z" />
        <path d="M9 12h6M9 16h6" />
    </svg>
);

const IconCoin = () => (
    <svg {...svgProps} width={16} height={16}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v10M14.5 9.5c-.5-1-4.5-1.2-4.5 1 0 2.5 5 1.5 5 4 0 2-4 2-4.8.8" />
    </svg>
);

const IconArrowDown = () => (
    <svg {...svgProps} width={14} height={14}><path d="M12 5v14" /><path d="M19 12l-7 7-7-7" /></svg>
);


/* =====================================================
   PAYMENT ENTRY  (add / edit / view)
   ===================================================== */

function PaymentEntry({
    mode = "add",
    data = null,
    voucherNo = "PMT-27001",
    invoices,           // [{...invoice, pending}]  pending already excludes other vouchers
    onSave,
    onCancel
}) {

    const readOnly = mode === "view";

    const title =
        mode === "view"
            ? "View Payment"
            : mode === "edit"
                ? "Edit Payment"
                : "Payment Entry";

    const [against, setAgainst] = useState(data?.against ?? "Purchase Invoices");
    const [partyId, setPartyId] = useState(data?.partyId ? String(data.partyId) : "");
    const [bankLedger, setBankLedger] = useState(data?.bankLedger ?? "");
    const [date, setDate] = useState(data?.date ?? todayISO());
    const [remark, setRemark] = useState(data?.remark ?? "");

    const [vNo, setVNo] = useState(data?.voucherNo ?? voucherNo);
    const [editingNo, setEditingNo] = useState(false);

    // settle amounts : { invoiceId: "123" }
    const [settle, setSettle] = useState(() => {
        const start = {};
        (data?.allocations ?? []).forEach((a) => {
            start[a.invoiceId] = String(a.amount);
        });
        return start;
    });

    const [modes, setModes] = useState(
        data?.modes?.length
            ? data.modes.map((m) => ({ ...m, key: Math.random() }))
            : [newMode()]
    );

    const [error, setError] = useState("");


    // invoices shown in knock-off table
    const showInvoices = useMemo(() => {

        if (against !== "Purchase Invoices") return [];

        return invoices.filter(
            (inv) => inv.pending > 0 && (!partyId || String(inv.partyId) === partyId)
        );

    }, [invoices, against, partyId]);


    // Totals
    const totalPaid = modes.reduce((sum, m) => sum + num(m.amount), 0);

    const totalAllocated = showInvoices.reduce(
        (sum, inv) => sum + num(settle[inv.id]),
        0
    );

    const unallocated = totalPaid - totalAllocated;


    // Auto-allocate paid amount to oldest invoices first
    const autoAllocate = () => {

        if (readOnly) return;

        let left = totalPaid;
        const next = {};

        [...showInvoices]
            .sort((a, b) => a.date.localeCompare(b.date))
            .forEach((inv) => {
                const amount = Math.min(left, inv.pending);
                if (amount > 0) {
                    next[inv.id] = String(amount);
                    left -= amount;
                }
            });

        setSettle(next);

    };

    const updateMode = (key, changes) => {
        setModes((current) =>
            current.map((m) => (m.key === key ? { ...m, ...changes } : m))
        );
    };

    const removeMode = (key) => {
        setModes((current) => {
            const remaining = current.filter((m) => m.key !== key);
            return remaining.length ? remaining : [newMode()];
        });
    };

    const resetForm = () => {
        setAgainst("Purchase Invoices");
        setPartyId("");
        setBankLedger("");
        setDate(todayISO());
        setRemark("");
        setSettle({});
        setModes([newMode()]);
        setError("");
    };

    const handleCancel = () => {
        if (onCancel) onCancel();
        else resetForm();
    };


    // Save (insert / update)
    const handleSave = () => {

        if (readOnly) return;

        if (!partyId) {
            setError("Please select Party / Ledger.");
            return;
        }

        if (!bankLedger) {
            setError("Please select Bank / Cash.");
            return;
        }

        if (!date) {
            setError("Please select Payment Date.");
            return;
        }

        if (!vNo.trim()) {
            setError("Please enter Voucher No.");
            return;
        }

        if (totalPaid <= 0) {
            setError("Please enter payment amount.");
            return;
        }

        if (totalAllocated > totalPaid) {
            setError("Total allocated amount cannot be more than total paid.");
            return;
        }

        const over = showInvoices.find((inv) => num(settle[inv.id]) > inv.pending);

        if (over) {
            setError(`Settle amount of invoice ${over.invoiceNo} is more than pending.`);
            return;
        }

        const party = ledgers.find((l) => String(l.id) === partyId);

        const payload = {
            voucherNo: vNo.trim(),
            against,
            partyId: Number(partyId),
            partyName: party?.name ?? "",
            bankLedger,
            date,
            remark,
            modes: modes.filter((m) => num(m.amount) > 0),
            allocations: showInvoices
                .filter((inv) => num(settle[inv.id]) > 0)
                .map((inv) => ({
                    invoiceId: inv.id,
                    invoiceNo: inv.invoiceNo,
                    amount: num(settle[inv.id])
                })),
            totalPaid,
            totalAllocated,
            unallocated
        };

        if (onSave) {

            const message = onSave(payload);
            if (message) setError(message);

        } else {

            // TODO: send payload to your Payment API
            console.log("Payment:", payload);
            alert("Payment saved successfully.");
            resetForm();

        }

    };


    // Keyboard: F2 = Save, Alt+A = Auto-Allocate
    useEffect(() => {

        const onKeyDown = (event) => {

            if (event.key === "F2" && !readOnly) {
                event.preventDefault();
                handleSave();
            }

            if (event.altKey && event.key.toLowerCase() === "a") {
                event.preventDefault();
                autoAllocate();
            }

        };

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);

    });


    return (

        <main className="pay-page">

            <fieldset className="pay-fieldset" disabled={readOnly}>

                {/* HEADER */}

                <header className="pay-header">

                    <div className="pay-header-left">

                        <h1>{title}</h1>

                        <span className="pay-divider" />

                        <div className="pay-shortcuts">
                            <b>SHORTCUTS:</b>
                            <kbd>Alt+A</kbd> Auto-Allocate
                            <kbd>F2</kbd> Save
                        </div>

                    </div>


                    <div className="pay-voucher">

                        <span>VOUCHER NO</span>

                        <div className="pay-voucher-box">

                            {editingNo ? (

                                <input
                                    autoFocus
                                    value={vNo}
                                    onChange={(e) => setVNo(e.target.value)}
                                    onBlur={() => setEditingNo(false)}
                                    onKeyDown={(e) => e.key === "Enter" && setEditingNo(false)}
                                />

                            ) : (

                                <strong>{vNo}</strong>

                            )}

                            {!readOnly && (

                                <button
                                    type="button"
                                    title="Edit Voucher No"
                                    onClick={() => setEditingNo(true)}
                                >
                                    <IconPencil />
                                </button>

                            )}

                        </div>

                    </div>

                </header>


                {/* TOP FORM */}

                <section className="pay-top">

                    <div className="pay-field pay-against">

                        <label>Payment Against *</label>

                        <select
                            value={against}
                            onChange={(e) => {
                                setAgainst(e.target.value);
                                setSettle({});
                            }}
                        >
                            {paymentAgainst.map((name) => (
                                <option key={name} value={name}>{name}</option>
                            ))}
                        </select>

                    </div>

                    <div className="pay-field pay-grow">

                        <label>Party / Ledger (Cr Side)</label>

                        <select
                            value={partyId}
                            onChange={(e) => {
                                setPartyId(e.target.value);
                                setSettle({});
                            }}
                        >
                            <option value="">Select Creditor/Debtor...</option>

                            {ledgers.map((ledger) => (
                                <option key={ledger.id} value={ledger.id}>
                                    {ledger.name}
                                </option>
                            ))}
                        </select>

                    </div>

                    <div className="pay-field pay-grow">

                        <label>Bank / Cash (Dr Side)</label>

                        <select
                            value={bankLedger}
                            onChange={(e) => setBankLedger(e.target.value)}
                        >
                            <option value="">Select Bank/Cash...</option>

                            {bankLedgers.map((name) => (
                                <option key={name} value={name}>{name}</option>
                            ))}
                        </select>

                    </div>

                    <div className="pay-field pay-date">

                        <label>Payment Date *</label>

                        <input
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                        />

                    </div>

                    <div className="pay-field pay-remark">

                        <label>Master Remark</label>

                        <textarea
                            rows="3"
                            placeholder="E.g., Final settlement for HP/Canon parts..."
                            value={remark}
                            onChange={(e) => setRemark(e.target.value)}
                        />

                    </div>

                </section>


                <div className="pay-body">

                    {/* 1. INVOICE KNOCK-OFF */}

                    {against === "Purchase Invoices" && (

                        <section className="pay-card">

                            <div className="pay-card-head">

                                <h2>
                                    <IconClipboard />
                                    1. Invoice Knock-off (Allocation)
                                </h2>

                                {!readOnly && (

                                    <button
                                        type="button"
                                        className="pay-btn-outline"
                                        onClick={autoAllocate}
                                    >
                                        <IconArrowDown />
                                        Auto-Allocate
                                    </button>

                                )}

                            </div>

                            <table className="pay-table">

                                <thead>

                                    <tr>
                                        <th>Inv Date</th>
                                        <th>Inv No.</th>
                                        <th>Party Name</th>
                                        <th>Remark</th>
                                        <th className="pay-right">Total Amt</th>
                                        <th className="pay-right">Pending</th>
                                        <th className="pay-right pay-settle-th">Settle Amt</th>
                                    </tr>

                                </thead>

                                <tbody>

                                    {showInvoices.map((inv) => (

                                        <tr key={inv.id}>

                                            <td>{inv.date}</td>
                                            <td className="pay-bold">{inv.invoiceNo}</td>
                                            <td className="pay-link-text">{inv.partyName}</td>
                                            <td className="pay-muted">{inv.remark || "—"}</td>

                                            <td className="pay-right pay-bold">
                                                ₹ {inv.total.toFixed(2)}
                                            </td>

                                            <td className="pay-right pay-pending">
                                                ₹ {inv.pending.toFixed(2)}
                                            </td>

                                            <td className="pay-right pay-settle-td">

                                                <input
                                                    type="number"
                                                    min="0"
                                                    max={inv.pending}
                                                    step="0.01"
                                                    placeholder="0.00"
                                                    value={settle[inv.id] ?? ""}
                                                    onChange={(e) =>
                                                        setSettle((cur) => ({
                                                            ...cur,
                                                            [inv.id]: e.target.value
                                                        }))
                                                    }
                                                />

                                            </td>

                                        </tr>

                                    ))}

                                    {showInvoices.length === 0 && (

                                        <tr>
                                            <td colSpan="7" className="pay-empty">
                                                No pending invoices found.
                                            </td>
                                        </tr>

                                    )}

                                </tbody>

                            </table>

                        </section>

                    )}


                    {/* 2. PAYMENT MODES */}

                    <section className="pay-card">

                        <div className="pay-card-head">

                            <h2 className="pay-green">
                                <IconCoin />
                                2. Payment / Receipt Modes (Multi-Split)
                            </h2>

                        </div>

                        <table className="pay-table">

                            <thead>

                                <tr>
                                    <th className="pay-col-no">#</th>
                                    <th>Payment Mode</th>
                                    <th className="pay-right pay-amount-th">Amount</th>
                                    <th>Inst / Ref No.</th>
                                    <th>Inst Date</th>
                                    <th>Bank / Card Description</th>
                                    <th className="pay-col-del">Del</th>
                                </tr>

                            </thead>

                            <tbody>

                                {modes.map((m, index) => (

                                    <tr key={m.key}>

                                        <td className="pay-col-no pay-muted">{index + 1}</td>

                                        <td>

                                            <select
                                                className="pay-cell pay-mode-select"
                                                value={m.mode}
                                                onChange={(e) => updateMode(m.key, { mode: e.target.value })}
                                            >
                                                {paymentModes.map((name) => (
                                                    <option key={name} value={name}>{name}</option>
                                                ))}
                                            </select>

                                        </td>

                                        <td className="pay-amount-td">

                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                className="pay-cell pay-amount-input"
                                                placeholder="0.00"
                                                value={m.amount}
                                                onChange={(e) => updateMode(m.key, { amount: e.target.value })}
                                            />

                                        </td>

                                        <td>

                                            <input
                                                type="text"
                                                className="pay-cell"
                                                placeholder="REF NO."
                                                value={m.ref}
                                                onChange={(e) => updateMode(m.key, { ref: e.target.value })}
                                            />

                                        </td>

                                        <td>

                                            <input
                                                type="date"
                                                className="pay-cell"
                                                value={m.date}
                                                onChange={(e) => updateMode(m.key, { date: e.target.value })}
                                            />

                                        </td>

                                        <td>

                                            <input
                                                type="text"
                                                className="pay-cell"
                                                placeholder="Bank Name"
                                                value={m.bank}
                                                onChange={(e) => updateMode(m.key, { bank: e.target.value })}
                                            />

                                        </td>

                                        <td className="pay-col-del">

                                            {!readOnly && (

                                                <button
                                                    type="button"
                                                    className="pay-del-btn"
                                                    title="Remove row"
                                                    onClick={() => removeMode(m.key)}
                                                >
                                                    <IconTrash />
                                                </button>

                                            )}

                                        </td>

                                    </tr>

                                ))}

                            </tbody>

                        </table>

                        {!readOnly && (

                            <div className="pay-add-row">

                                <button
                                    type="button"
                                    className="pay-btn-outline"
                                    onClick={() => setModes((cur) => [...cur, newMode()])}
                                >
                                    + Add Split Mode Row
                                </button>

                            </div>

                        )}

                    </section>

                </div>

            </fieldset>


            {/* FOOTER */}

            <footer className="pay-footer">

                <div className="pay-footer-left">

                    <span className="pay-posting">Ledger Posting Status:</span>

                    <div className="pay-unalloc">
                        Unallocated Balance: ₹ {money(unallocated)}
                    </div>

                </div>


                <div className="pay-footer-right">

                    <div className="pay-totals">

                        <div>
                            <span>Total Allocated:</span>
                            <b className="pay-blue">₹ {money(totalAllocated)}</b>
                        </div>

                        <div>
                            <span>Total Paid/Received:</span>
                            <b className="pay-green-text">₹ {money(totalPaid)}</b>
                        </div>

                    </div>

                    {error ? (
                        <p className="pay-error">{error}</p>
                    ) : (
                        totalPaid <= 0 && <p className="pay-hint">ENTER AMOUNT</p>
                    )}

                    {readOnly ? (

                        <button
                            type="button"
                            className="pay-btn pay-btn-primary"
                            onClick={handleCancel}
                        >
                            Close
                        </button>

                    ) : (

                        <>
                            <button
                                type="button"
                                className="pay-btn pay-btn-light"
                                onClick={handleCancel}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="pay-btn pay-btn-primary"
                                disabled={totalPaid <= 0}
                                onClick={handleSave}
                            >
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
   PAYMENT MASTER  (main page)
   ===================================================== */

const sortableColumns = {
    date: (r) => r.date,
    voucherNo: (r) => r.voucherNo,
    partyName: (r) => r.partyName,
    against: (r) => r.against
};

export default function Payment() {

    const [payments, setPayments] = useState([]);
    const [deletedPayments, setDeletedPayments] = useState([]);

    // screen: { name: "list" | "entry", mode, record }
    const [screen, setScreen] = useState({ name: "list", mode: "add", record: null });

    const [showDeleted, setShowDeleted] = useState(false);
    const [search, setSearch] = useState("");

    const [sort, setSort] = useState({ key: null, dir: "asc" });
    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);
    const [paymentSettings, setPaymentSettings] = useState({ payment_prefix: "PMT-", payment_start_sequence: 27001 });

    useEffect(() => {
        fetch("http://127.0.0.1:8000/api/settings/payment-voucher/")
            .then((res) => { if (!res.ok) throw new Error("Unable to load Payment settings"); return res.json(); })
            .then((data) => { if (data.success && data.settings) setPaymentSettings(data.settings); })
            .catch((err) => console.error("Payment settings:", err));
    }, []);

    // How much of each invoice is already paid by active vouchers
    const paidByInvoice = (excludeId = null) => {

        const paid = {};

        payments
            .filter((p) => p.id !== excludeId)
            .forEach((p) =>
                p.allocations.forEach((a) => {
                    paid[a.invoiceId] = (paid[a.invoiceId] || 0) + a.amount;
                })
            );

        return paid;

    };

    // Invoices with pending amount (editing a voucher gives its own amount back)
    const invoicesWithPending = (excludeId = null) => {

        const paid = paidByInvoice(excludeId);

        return demoInvoices.map((inv) => ({
            ...inv,
            pending: Math.max(0, inv.total - (paid[inv.id] || 0))
        }));

    };


    // Summary cards
    const summary = useMemo(() => {

        const paid = {};
        payments.forEach((p) =>
            p.allocations.forEach((a) => {
                paid[a.invoiceId] = (paid[a.invoiceId] || 0) + a.amount;
            })
        );

        let overdue = 0;
        let partial = 0;

        demoInvoices.forEach((inv) => {
            const done = paid[inv.id] || 0;
            const pending = Math.max(0, inv.total - done);
            overdue += pending;
            if (done > 0 && pending > 0) partial += pending;
        });

        return {
            overdue,
            partial,
            advances: payments.reduce((sum, p) => sum + p.unallocated, 0),
            totalPaid: payments.reduce((sum, p) => sum + p.totalPaid, 0)
        };

    }, [payments]);


    const visiblePayments = useMemo(() => {

        const source = showDeleted ? deletedPayments : payments;

        let rows = source.filter((item) =>
            `${item.voucherNo} ${item.partyName}`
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
                const result = String(getValue(a)).localeCompare(
                    String(getValue(b)),
                    undefined,
                    { numeric: true }
                );
                return sort.dir === "asc" ? result : -result;
            });
        }

        return rows;

    }, [payments, deletedPayments, search, showDeleted, columnFilters, sort]);


    const toggleSort = (key) => {
        setSort((cur) =>
            cur.key === key
                ? { key, dir: cur.dir === "asc" ? "desc" : "asc" }
                : { key, dir: "asc" }
        );
    };


    // Next voucher no (PMT-27001, PMT-27002 ...)
    const getNextNo = () => {

        const highest = [...payments, ...deletedPayments].reduce((max, item) => {
            const n = parseInt(String(item.voucherNo).replace(/\D/g, ""), 10) || 0;
            return Math.max(max, n);
        }, Number(paymentSettings.payment_start_sequence || 27001) - 1);

        return `${paymentSettings.payment_prefix || "PMT-"}${highest + 1}`;

    };


    // Screens
    const goList = () => setScreen({ name: "list", mode: "add", record: null });
    const openAdd = () => setScreen({ name: "entry", mode: "add", record: null });
    const openEdit = (item) => setScreen({ name: "entry", mode: "edit", record: item });
    const openView = (item) => setScreen({ name: "entry", mode: "view", record: item });


    // INSERT / UPDATE
    const handleSave = (payload) => {

        const editingId = screen.record?.id ?? null;

        const duplicate = [...payments, ...deletedPayments].some(
            (item) =>
                item.id !== editingId &&
                item.voucherNo.toLowerCase() === payload.voucherNo.toLowerCase()
        );

        if (duplicate) return "This Voucher No. already exists.";

        if (screen.mode === "edit") {

            setPayments((cur) =>
                cur.map((item) => (item.id === editingId ? { ...payload, id: item.id } : item))
            );

        } else {

            setPayments((cur) => [...cur, { ...payload, id: Date.now() }]);

        }

        goList();

        return undefined;

    };


    // DELETE / RESTORE
    const deletePayment = (item) => {

        if (!window.confirm(`Move voucher "${item.voucherNo}" to Deleted Payments?`)) return;

        setPayments((cur) => cur.filter((p) => p.id !== item.id));
        setDeletedPayments((cur) => [...cur, item]);

    };

    const restorePayment = (item) => {

        setDeletedPayments((cur) => cur.filter((p) => p.id !== item.id));
        setPayments((cur) => [...cur, item]);

    };

    const permanentlyDelete = (item) => {

        if (!window.confirm(`Permanently delete voucher "${item.voucherNo}"?`)) return;

        setDeletedPayments((cur) => cur.filter((p) => p.id !== item.id));

    };

    const toggleDeleted = () => {
        setShowDeleted((cur) => !cur);
        setSearch("");
        setOpenFilter(null);
    };


    const statusOf = (item) => (item.unallocated > 0 ? "ADVANCE" : "ALLOCATED");


    const renderSortableTh = (label, key) => (

        <th>

            <div className="pay-th-inner">

                <span>{label}</span>

                <div className="pay-th-tools">

                    <button
                        type="button"
                        className={`pay-th-btn ${columnFilters[key] ? "active" : ""}`}
                        title="Filter"
                        onClick={() => setOpenFilter((cur) => (cur === key ? null : key))}
                    >
                        <IconFilter />
                    </button>

                    <button
                        type="button"
                        className={`pay-th-btn ${sort.key === key ? "active" : ""} ${sort.key === key && sort.dir === "desc" ? "desc" : ""}`}
                        title="Sort"
                        onClick={() => toggleSort(key)}
                    >
                        <IconChevronUp />
                    </button>

                </div>

            </div>

            {openFilter === key && (

                <div className="pay-filter-pop">

                    <input
                        type="text"
                        autoFocus
                        placeholder={`Filter ${label}...`}
                        value={columnFilters[key] || ""}
                        onChange={(e) =>
                            setColumnFilters((cur) => ({ ...cur, [key]: e.target.value }))
                        }
                        onKeyDown={(e) => e.key === "Enter" && setOpenFilter(null)}
                    />

                </div>

            )}

        </th>

    );


    // ENTRY SCREEN
    if (screen.name === "entry") {

        return (

            <PaymentEntry
                key={`${screen.mode}-${screen.record?.id ?? "new"}`}
                mode={screen.mode}
                data={screen.record}
                voucherNo={getNextNo()}
                invoices={invoicesWithPending(screen.record?.id ?? null)}
                onSave={handleSave}
                onCancel={goList}
            />

        );

    }


    // LIST SCREEN
    return (

        <main className="pay-list-page">

            <header className="pay-toolbar">

                <div className="pay-toolbar-left">

                    <h1>{showDeleted ? "Deleted Payments" : "Payment Master"}</h1>

                    {!showDeleted && (

                        <button className="pay-btn pay-btn-primary" onClick={openAdd}>
                            <IconPlus />
                            New Voucher
                        </button>

                    )}

                    <button
                        className="pay-btn pay-btn-outline-danger"
                        onClick={toggleDeleted}
                    >
                        {showDeleted ? <IconRestore /> : <IconTrash />}
                        {showDeleted ? "Active Payments" : "Deleted Payments"}
                    </button>

                </div>

                <div className="pay-search">

                    <IconSearch />

                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search Voucher No, Party..."
                    />

                </div>

            </header>


            {/* SUMMARY CARDS */}

            <section className="pay-cards">

                <div className="pay-summary red">
                    <span>OVERDUE / PENDING</span>
                    <strong>₹ {money(summary.overdue)}</strong>
                </div>

                <div className="pay-summary blue">
                    <span>PARTIALLY PAID</span>
                    <strong>₹ {money(summary.partial)}</strong>
                </div>

                <div className="pay-summary purple">
                    <span>UNALLOCATED ADVANCES</span>
                    <strong>₹ {money(summary.advances)}</strong>
                </div>

                <div className="pay-summary green">
                    <span>TOTAL PAID</span>
                    <strong>₹ {money(summary.totalPaid)}</strong>
                </div>

            </section>


            {/* TABLE */}

            <div className="pay-table-wrap">

                <table className="pay-list-table">

                    <thead>

                        <tr>
                            {renderSortableTh("Date", "date")}
                            {renderSortableTh("Voucher No.", "voucherNo")}
                            {renderSortableTh("Party / Ledger", "partyName")}
                            {renderSortableTh("Against", "against")}
                            <th>Amount</th>
                            <th>Allocated</th>
                            <th>Status</th>
                            <th className="pay-action-col">View</th>

                            {!showDeleted && <th className="pay-action-col">Edit</th>}

                            <th className="pay-action-col">
                                {showDeleted ? "Restore" : "Delete"}
                            </th>
                        </tr>

                    </thead>

                    <tbody>

                        {visiblePayments.map((item) => (

                            <tr key={item.id}>

                                <td className="pay-muted">{item.date}</td>
                                <td className="pay-bold">{item.voucherNo}</td>

                                <td>
                                    <button className="pay-link" onClick={() => openView(item)}>
                                        {item.partyName}
                                    </button>
                                </td>

                                <td className="pay-muted">{item.against}</td>
                                <td className="pay-bold">₹ {money(item.totalPaid)}</td>
                                <td className="pay-muted">₹ {money(item.totalAllocated)}</td>

                                <td>
                                    <span className={`pay-status ${statusOf(item).toLowerCase()}`}>
                                        {statusOf(item)}
                                    </span>
                                </td>

                                <td className="pay-action-col">
                                    <button className="pay-icon-btn" title="View" onClick={() => openView(item)}>
                                        <IconEye />
                                    </button>
                                </td>

                                {!showDeleted && (

                                    <td className="pay-action-col">
                                        <button className="pay-icon-btn" title="Edit" onClick={() => openEdit(item)}>
                                            <IconPencil />
                                        </button>
                                    </td>

                                )}

                                <td className="pay-action-col">

                                    {showDeleted ? (

                                        <>
                                            <button
                                                className="pay-icon-btn restore"
                                                title="Restore"
                                                onClick={() => restorePayment(item)}
                                            >
                                                <IconRestore />
                                            </button>

                                            <button
                                                className="pay-icon-btn danger"
                                                title="Permanently Delete"
                                                onClick={() => permanentlyDelete(item)}
                                            >
                                                <IconTrash />
                                            </button>
                                        </>

                                    ) : (

                                        <button
                                            className="pay-icon-btn danger"
                                            title="Delete"
                                            onClick={() => deletePayment(item)}
                                        >
                                            <IconTrash />
                                        </button>

                                    )}

                                </td>

                            </tr>

                        ))}

                        {visiblePayments.length === 0 && (

                            <tr>
                                <td colSpan={showDeleted ? 9 : 10} className="pay-empty">
                                    No payment vouchers found.
                                </td>
                            </tr>

                        )}

                    </tbody>

                </table>

            </div>

        </main>

    );

}