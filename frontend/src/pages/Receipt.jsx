import { useEffect, useMemo, useRef, useState } from "react";
import "../css/Receipt.css";

/* =====================================================
   PAYMENT  (Receipt Master list  ->  New Voucher entry)

   - "New Voucher"      : opens Receipt Entry
   - Edit / View        : opens the same entry from the list
   - Delete             : moves to Deleted Receipts (restore / permanent delete)
   - Alt+A = Auto-Allocate, F2 = Save
   ===================================================== */

const API = "http://127.0.0.1:8000/receipt";

// Login token and opened company
const authHeaders = () => {
    const token = localStorage.getItem("access");
    const company = JSON.parse(localStorage.getItem("openedCompany") || "null");

    return {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(company && { "X-Company-ID": String(company.id) })
    };
};

const request = async (url, options = {}) => {
    try {
        const res = await fetch(`${API}${url}`, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...authHeaders(),
                ...options.headers,
            },
        });

        const data = await res.json();

        if (!res.ok) {
            console.error("API Error:", url, data);
            throw new Error(data.message || `HTTP Error ${res.status}`);
        }

        if (data.success === false) {
            throw new Error(data.message || "Request failed");
        }

        return data;

    } catch (error) {
        console.error("Receipt API Error:", error);
        throw error;
    }
};

const receiptModes = ["Bank Transfer", "Cash", "Cheque", "UPI", "Card"];

const againstOptions = ["Sales Invoices", "Advance Receipt", "Debit Notes" ];

const todayISO = () => {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

// "2026-12-23" -> "23/12/26"
const showDate = (iso) => {
    if (!iso) return "";
    const [y, m, d] = String(iso).slice(0, 10).split("-");
    return `${d}/${m}/${y.slice(2)}`;
};

// "23/12/26" -> "2026-12-23", or "" when the date is not valid
const toISODate = (text) => {
    const match = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(text || "");
    if (!match) return "";
    const [, d, m, y] = match;
    const date = new Date(Date.UTC(2000 + Number(y), m - 1, d));
    return date.getUTCDate() === Number(d) && date.getUTCMonth() === m - 1
        ? `20${y}-${m}-${d}`
        : "";
};

// adds the slashes while the user types
const maskDate = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
        .filter(Boolean)
        .join("/");
};

const newMode = () => ({
    key: Date.now() + Math.random(),
    mode: "Bank Transfer",
    amount: "",
    ref: "",
    date: todayISO(),
    bank: "",
    ledgerId: ""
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


const IconBack = () => (
    <svg {...svgProps} width={20} height={20}>
        <path d="M19 12H5" />
        <path d="M12 19l-7-7 7-7" />
    </svg>
);

/* ==============================
   DATE BOX (dd/mm/yy)
   value / onChange use yyyy-mm-dd
============================== */

function DateInput({ value, onChange, className, readOnly }) {
    const [text, setText] = useState(showDate(value));
    const picker = useRef(null);

    // follow changes made outside this box (reset, calendar)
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
                className={className}
                value={text}
                style={{
                    flex: 1,
                    minWidth: 0,
                    ...(text.length === 8 && !toISODate(text) ? { borderColor: "#dc2626" } : {})
                }}
                onChange={(e) => {
                    const next = maskDate(e.target.value);
                    setText(next);
                    onChange(toISODate(next));
                }}
            />

            {!readOnly && (
                <button
                    type="button"
                    title="Open calendar"
                    style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "inline-flex", color: "#64748b" }}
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
                style={{ position: "absolute", right: 0, bottom: 0, width: 1, height: 1, minHeight: 0, padding: 0, border: 0, opacity: 0, pointerEvents: "none" }}
            />
        </span>
    );
}

/* =====================================================
   PAYMENT ENTRY  (add / edit / view)
   ===================================================== */

function ReceiptEntry({
    mode = "add",
    data = null,
    voucherNo = "RCT-26001",
    invoices,           // [{...invoice, pending}]  pending already excludes other vouchers
    ledgers,
    bankLedgers,
    onSave,
    onCancel
}) {

    const readOnly = mode === "view";

    const title =
        mode === "view"
            ? "View Receipt"
            : mode === "edit"
                ? "Edit Receipt"
                : "Receipt Entry";

    const [against, setAgainst] = useState(data?.against ?? "Sales Invoices");
    const [partyId, setPartyId] = useState(data?.partyId ? String(data.partyId) : "");
    const [bankLedger, setBankLedger] = useState(data?.bankLedgerId ? String(data.bankLedgerId) : "");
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

        if (against !== "Sales Invoices") return [];

        return invoices.filter(
            (inv) => inv.pending > 0 && (!partyId || String(inv.partyId) === partyId)
        );

    }, [invoices, against, partyId]);


    // Totals
    const totalReceived = modes.reduce((sum, m) => sum + num(m.amount), 0);

    const totalAllocated = showInvoices.reduce(
        (sum, inv) => sum + num(settle[inv.id]),
        0
    );

    // rounded to paise so that 0.1 + 0.2 does not leave a tiny balance
    const unallocated =
        Math.round((totalReceived - totalAllocated) * 100) / 100 || 0;

    // only invoice receipts must be fully allocated
    const notBalanced = against === "Sales Invoices" && unallocated !== 0;


    // clear an old error when the amounts change
    useEffect(() => {
        setError("");
    }, [totalReceived, totalAllocated]);


    // Auto-allocate received amount to oldest invoices first
    const autoAllocate = () => {

        if (readOnly) return;

        if (!partyId) {
            setError("Please select Customer / Ledger first.");
            return;
        }

        let left = totalReceived;
        const next = {};

        [...showInvoices]
            .sort((a, b) => a.date.localeCompare(b.date))
            .forEach((inv) => {
                const amount = Math.round(Math.min(left, inv.pending) * 100) / 100;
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
        setAgainst("Sales Invoices");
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
    const [saving, setSaving] = useState(false);

    const handleSave = async () => {

        if (readOnly || saving) return;

        if (!partyId) {
            setError("Please select Customer / Ledger.");
            return;
        }

        if (!bankLedger) {
            setError("Please select Bank / Cash.");
            return;
        }

        if (!date) {
            setError("Please enter Receipt Date as dd/mm/yy.");
            return;
        }

        if (!vNo.trim()) {
            setError("Please enter Voucher No.");
            return;
        }

        if (totalReceived <= 0) {
            setError("Please enter receipt amount.");
            return;
        }

        if (notBalanced) {
            setError(
                `Unallocated Balance must be 0. It is ₹ ${money(unallocated)}.`
            );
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
            bankLedgerId: Number(bankLedger),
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
            totalReceived,
            totalAllocated,
            unallocated
        };

        setSaving(true);
        const message = await onSave(payload);
        if (message) {
            setError(message);
            setSaving(false);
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

        <main className="rc-page">

            {/* HEADER */}

            <header className="rc-header">

                <div className="rc-header-left">

                    <button
                        type="button"
                        title="Back to List"
                        onClick={handleCancel}
                        style={{ background: "none", border: "none", padding: 4, cursor: "pointer", display: "inline-flex", color: "#475569" }}
                    >
                        <IconBack />
                    </button>

                    <h1>{title}</h1>

                    <span className="rc-divider" />

                    <div className="rc-shortcuts">
                        <b>SHORTCUTS:</b>
                        <kbd>Alt+A</kbd> Auto-Allocate
                        <kbd>F2</kbd> Save
                    </div>

                </div>


                <div className="rc-voucher">

                    <span>VOUCHER NO</span>

                    <div className="rc-voucher-box">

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


            <fieldset className="rc-fieldset" disabled={readOnly}>

                {/* TOP FORM */}

                <section className="rc-top">

                    <div className="rc-field rc-against">

                        <label>Receipt Against *</label>

                        <select
                            value={against}
                            onChange={(e) => setAgainst(e.target.value)}
                        >
                            {againstOptions.map((item) => (
                                <option key={item} value={item}>
                                    {item}
                                </option>
                            ))}
                        </select>

                    </div>

                    <div className="rc-field rc-grow">

                        <label>Customer / Ledger (Cr Side)</label>

                        <select
                            value={partyId}
                            onChange={(e) => {
                                setPartyId(e.target.value);
                                setSettle({});
                            }}
                        >
                            <option value="">Select Customer/Debtor...</option>

                            {ledgers.map((ledger) => (
                                <option key={ledger.id} value={ledger.id}>
                                    {ledger.name}
                                </option>
                            ))}
                        </select>

                    </div>

                    <div className="rc-field rc-grow">

                        <label>Bank / Cash (Dr Side)</label>

                        <select
                            value={bankLedger}
                            onChange={(e) => setBankLedger(e.target.value)}
                        >
                            <option value="">Select Bank/Cash...</option>

                            {bankLedgers.map((l) => (
                                <option key={l.id} value={l.id}>{l.name}</option>
                            ))}
                        </select>

                    </div>

                    <div className="rc-field rc-date">

                        <label>Receipt Date *</label>

                        <DateInput
                            value={date}
                            readOnly={readOnly}
                            onChange={setDate}
                        />

                    </div>

                    <div className="rc-field rc-remark">

                        <label>Master Remark</label>

                        <textarea
                            rows="3"
                            placeholder="E.g., Receipt received for printer repairs..."
                            value={remark}
                            onChange={(e) => setRemark(e.target.value)}
                        />

                    </div>

                </section>


                <div className="rc-body">

                    {/* 1. INVOICE KNOCK-OFF */}

                    {against === "Sales Invoices" && (

                        <section className="rc-card">

                            <div className="rc-card-head">

                                <h2>
                                    <IconClipboard />
                                    1. Invoice Knock-off (Allocation)
                                </h2>

                                {!readOnly && (

                                    <button
                                        type="button"
                                        className="rc-btn-outline"
                                        onClick={autoAllocate}
                                    >
                                        <IconArrowDown />
                                        Auto-Allocate
                                    </button>

                                )}

                            </div>

                            <table className="rc-table">

                                <thead>

                                    <tr>
                                        <th>Inv Date</th>
                                        <th>Inv No.</th>
                                        <th>Customer Name</th>
                                        <th>Remark</th>
                                        <th className="rc-right">Total Amt</th>
                                        <th className="rc-right">Pending</th>
                                        <th className="rc-right rc-settle-th">Settle Amt</th>
                                    </tr>

                                </thead>

                                <tbody>

                                    {showInvoices.map((inv) => (

                                        <tr key={inv.id}>

                                            <td>{showDate(inv.date)}</td>
                                            <td className="rc-bold">{inv.invoiceNo}</td>
                                            <td className="rc-link-text">{inv.partyName}</td>
                                            <td className="rc-muted">{inv.remark || "—"}</td>

                                            <td className="rc-right rc-bold">
                                                ₹ {inv.total.toFixed(2)}
                                            </td>

                                            <td className="rc-right rc-pending">
                                                ₹ {inv.pending.toFixed(2)}
                                            </td>

                                            <td className="rc-right rc-settle-td">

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
                                            <td colSpan="7" className="rc-empty">
                                                {partyId
                                                    ? "No pending invoices found."
                                                    : "Select a Customer / Ledger Account to view pending records."}
                                            </td>
                                        </tr>

                                    )}

                                </tbody>

                            </table>

                        </section>

                    )}


                    {/* 2. PAYMENT MODES */}

                    <section className="rc-card">

                        <div className="rc-card-head">

                            <h2 className="rc-green">
                                <IconCoin />
                                2. Receipt Modes (Multi-Split)
                            </h2>

                        </div>

                        <table className="rc-table">

                            <thead>

                                <tr>
                                    <th className="rc-col-no">#</th>
                                    <th>Receipt Mode</th>
                                    <th>Dr Ledger</th>
                                    <th className="rc-right rc-amount-th">Amount</th>
                                    <th>Inst / Ref No.</th>
                                    <th>Inst Date</th>
                                    <th>Bank / Card Description</th>
                                    <th className="rc-col-del">Del</th>
                                </tr>

                            </thead>

                            <tbody>

                                {modes.map((m, index) => (

                                    <tr key={m.key}>

                                        <td className="rc-col-no rc-muted">{index + 1}</td>

                                        <td>

                                            <select
                                                className="rc-cell rc-mode-select"
                                                value={m.mode}
                                                onChange={(e) => updateMode(m.key, { mode: e.target.value })}
                                            >
                                                {receiptModes.map((name) => (
                                                    <option key={name} value={name}>{name}</option>
                                                ))}
                                            </select>

                                        </td>

                                        <td>

                                            <select
                                                className="rc-cell"
                                                value={m.ledgerId}
                                                onChange={(e) => updateMode(m.key, { ledgerId: e.target.value })}
                                            >
                                                <option value="">Same as above</option>
                                                {bankLedgers.map((l) => (
                                                    <option key={l.id} value={l.id}>{l.name}</option>
                                                ))}
                                            </select>

                                        </td>

                                        <td className="rc-amount-td">

                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                className="rc-cell rc-amount-input"
                                                placeholder="0.00"
                                                value={m.amount}
                                                onChange={(e) => updateMode(m.key, { amount: e.target.value })}
                                            />

                                        </td>

                                        <td>

                                            <input
                                                type="text"
                                                className="rc-cell"
                                                placeholder="REF NO."
                                                value={m.ref}
                                                onChange={(e) => updateMode(m.key, { ref: e.target.value })}
                                            />

                                        </td>

                                        <td>

                                            <DateInput
                                                className="rc-cell"
                                                value={m.date}
                                                readOnly={readOnly}
                                                onChange={(value) => updateMode(m.key, { date: value })}
                                            />

                                        </td>

                                        <td>

                                            <input
                                                type="text"
                                                className="rc-cell"
                                                placeholder="Bank Name"
                                                value={m.bank}
                                                onChange={(e) => updateMode(m.key, { bank: e.target.value })}
                                            />

                                        </td>

                                        <td className="rc-col-del">

                                            {!readOnly && (

                                                <button
                                                    type="button"
                                                    className="rc-del-btn"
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

                            <div className="rc-add-row">

                                <button
                                    type="button"
                                    className="rc-btn-outline"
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

            <footer className="rc-footer">

                <div className="rc-footer-left">

                    <span className="rc-posting">Ledger Posting Status:</span>

                    <div
                        className="rc-unalloc"
                        style={notBalanced ? { color: "#dc2626" } : undefined}
                    >
                        Unallocated Balance: ₹ {money(unallocated)}
                    </div>

                </div>


                <div className="rc-footer-right">

                    <div className="rc-totals">

                        <div>
                            <span>Total Allocated:</span>
                            <b className="rc-blue">₹ {money(totalAllocated)}</b>
                        </div>

                        <div>
                            <span>Total Received:</span>
                            <b className="rc-green-text">₹ {money(totalReceived)}</b>
                        </div>

                    </div>

                    {error ? (
                        <p className="rc-error">{error}</p>
                    ) : (
                        totalReceived <= 0 && <p className="rc-hint">ENTER AMOUNT</p>
                    )}

                    {readOnly ? (

                        <button
                            type="button"
                            className="rc-btn rc-btn-primary"
                            onClick={handleCancel}
                        >
                            Close
                        </button>

                    ) : (

                        <>
                            <button
                                type="button"
                                className="rc-btn rc-btn-light"
                                onClick={handleCancel}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="rc-btn rc-btn-primary"
                                disabled={totalReceived <= 0 || saving}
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

export default function Receipt() {

    const [receipts, setReceipts] = useState([]);
    const [deletedReceipts, setDeletedReceipts] = useState([]);
    const [masters, setMasters] = useState({ ledgers: [], bankLedgers: [], invoices: [] });

    const loadData = async () => {
        try {
            const [m, active, deleted] = await Promise.all([
                request("/masters/"),
                request("/"),
                request("/?deleted=1"),
            ]);

            console.log("MASTER DATA:", m);
            console.log("ACTIVE RECEIPTS:", active);
            console.log("DELETED RECEIPTS:", deleted);

            setMasters({
                ledgers: m.ledgers || [],
                bankLedgers: m.bankLedgers || [],
                invoices: m.invoices || [],
            });

            setReceipts(active.receipts || []);
            setDeletedReceipts(deleted.receipts || []);

        } catch (error) {
            console.error("Load Data Failed:", error);
            alert(error.message);
        }
    };

    useEffect(() => {
        loadData().catch((err) => alert(err.message));
    }, []);

    // screen: { name: "list" | "entry", mode, record }
    const [screen, setScreen] = useState({ name: "list", mode: "add", record: null });

    const [showDeleted, setShowDeleted] = useState(false);
    const [search, setSearch] = useState("");

    const [sort, setSort] = useState({ key: null, dir: "asc" });
    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);
    const [receiptSettings, setReceiptSettings] = useState({ receipt_prefix: "RCT-", receipt_start_sequence: 26001 });

    useEffect(() => {
        fetch("http://127.0.0.1:8000/api/settings/receipt-voucher/", { headers: authHeaders() })
            .then((res) => { if (!res.ok) throw new Error("Unable to load Receipt settings"); return res.json(); })
            .then((data) => { if (data.success && data.settings) setReceiptSettings(data.settings); })
            .catch((err) => console.error("Receipt settings:", err));
    }, []);

    // How much of each invoice is already paid by active vouchers
    const paidByInvoice = (excludeId = null) => {

        const paid = {};

        receipts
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

        return masters.invoices.map((inv) => ({
            ...inv,
            pending: Math.max(0, inv.total - (paid[inv.id] || 0))
        }));

    };


    // Summary cards
    const summary = useMemo(() => {

        const paid = {};
        receipts.forEach((p) =>
            p.allocations.forEach((a) => {
                paid[a.invoiceId] = (paid[a.invoiceId] || 0) + a.amount;
            })
        );

        let overdue = 0;
        let partial = 0;

        masters.invoices.forEach((inv) => {
            const done = paid[inv.id] || 0;
            const pending = Math.max(0, inv.total - done);
            overdue += pending;
            if (done > 0 && pending > 0) partial += pending;
        });

        return {
            overdue,
            partial,
            advances: receipts.reduce((sum, p) => sum + p.unallocated, 0),
            totalReceived: receipts.reduce((sum, p) => sum + p.totalReceived, 0)
        };

    }, [receipts, masters]);


    const visibleReceipts = useMemo(() => {

        const source = showDeleted ? deletedReceipts : receipts;

        let rows = source.filter((item) =>
            `${item.voucherNo} ${item.partyName}`
                .toLowerCase()
                .includes(search.toLowerCase())
        );

        Object.entries(columnFilters).forEach(([key, text]) => {
            if (!text) return;
            rows = rows.filter((item) =>
                String(key === "date" ? showDate(item.date) : sortableColumns[key](item))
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

    }, [receipts, deletedReceipts, search, showDeleted, columnFilters, sort]);


    const toggleSort = (key) => {
        setSort((cur) =>
            cur.key === key
                ? { key, dir: cur.dir === "asc" ? "desc" : "asc" }
                : { key, dir: "asc" }
        );
    };


    // Next voucher no (RCT-26001, RCT-27002 ...)
    const getNextNo = () => {

        const highest = [...receipts, ...deletedReceipts].reduce((max, item) => {
            const n = parseInt(String(item.voucherNo).replace(/\D/g, ""), 10) || 0;
            return Math.max(max, n);
        }, Number(receiptSettings.receipt_start_sequence || 26001) - 1);

        return `${receiptSettings.receipt_prefix || "RCT-"}${highest + 1}`;

    };


    // Screens
    const goList = () => setScreen({ name: "list", mode: "add", record: null });
    const openAdd = () => setScreen({ name: "entry", mode: "add", record: null });
    const openEdit = (item) => setScreen({ name: "entry", mode: "edit", record: item });
    const openView = (item) => setScreen({ name: "entry", mode: "view", record: item });


    // INSERT / UPDATE
    const handleSave = async (payload) => {

        const editing = screen.mode === "edit";

        try {
            await request(editing ? `/${screen.record.id}/` : "/", {
                method: editing ? "PUT" : "POST",
                body: JSON.stringify(payload)
            });
        } catch (err) {
            return err.message;
        }

        await loadData().catch((err) => alert(err.message));
        goList();

        return undefined;

    };


    // DELETE / RESTORE
    const runAction = async (url, method) => {
        try {
            await request(url, { method });
            await loadData();
        } catch (err) {
            alert(err.message);
        }
    };

    const deleteReceipt = (item) => {
        if (!window.confirm(`Move voucher "${item.voucherNo}" to Deleted Receipts?`)) return;
        runAction(`/${item.id}/`, "DELETE");
    };

    const restoreReceipt = (item) => runAction(`/${item.id}/restore/`, "POST");

    const permanentlyDelete = (item) => {
        if (!window.confirm(`Permanently delete voucher "${item.voucherNo}"?`)) return;
        runAction(`/${item.id}/?permanent=1`, "DELETE");
    };

    const toggleDeleted = () => {
        setShowDeleted((cur) => !cur);
        setSearch("");
        setOpenFilter(null);
    };


    const statusOf = (item) => (item.unallocated > 0 ? "ADVANCE" : "ALLOCATED");


    const renderSortableTh = (label, key) => (

        <th>

            <div className="rc-th-inner">

                <span>{label}</span>

                <div className="rc-th-tools">

                    <button
                        type="button"
                        className={`rc-th-btn ${columnFilters[key] ? "active" : ""}`}
                        title="Filter"
                        onClick={() => setOpenFilter((cur) => (cur === key ? null : key))}
                    >
                        <IconFilter />
                    </button>

                    <button
                        type="button"
                        className={`rc-th-btn ${sort.key === key ? "active" : ""} ${sort.key === key && sort.dir === "desc" ? "desc" : ""}`}
                        title="Sort"
                        onClick={() => toggleSort(key)}
                    >
                        <IconChevronUp />
                    </button>

                </div>

            </div>

            {openFilter === key && (

                <div className="rc-filter-pop">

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

            <ReceiptEntry
                key={`${screen.mode}-${screen.record?.id ?? "new"}`}
                mode={screen.mode}
                data={screen.record}
                voucherNo={getNextNo()}
                invoices={invoicesWithPending(screen.record?.id ?? null)}
                ledgers={masters.ledgers}
                bankLedgers={masters.bankLedgers}
                onSave={handleSave}
                onCancel={goList}
            />

        );

    }


    // LIST SCREEN
    return (

        <main className="rc-list-page">

            <header className="rc-toolbar">

                <div className="rc-toolbar-left">

                    <h1>{showDeleted ? "Deleted Receipts" : "Receipt Master"}</h1>

                    {!showDeleted && (

                        <button className="rc-btn rc-btn-primary" onClick={openAdd}>
                            <IconPlus />
                            New Voucher
                        </button>

                    )}

                    <button
                        className="rc-btn rc-btn-outline-danger"
                        onClick={toggleDeleted}
                    >
                        {showDeleted ? <IconRestore /> : <IconTrash />}
                        {showDeleted ? "Active Receipts" : "Deleted Receipts"}
                    </button>

                </div>

                <div className="rc-search">

                    <IconSearch />

                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search Voucher No, Customer..."
                    />

                </div>

            </header>


            {/* SUMMARY CARDS */}

            <section className="rc-cards">

                <div className="rc-summary red">
                    <span>OVERDUE RECEIVABLES</span>
                    <strong>₹ {money(summary.overdue)}</strong>
                </div>

                <div className="rc-summary blue">
                    <span>PARTIALLY RECEIVED</span>
                    <strong>₹ {money(summary.partial)}</strong>
                </div>

                <div className="rc-summary purple">
                    <span>UNALLOCATED ADVANCES</span>
                    <strong>₹ {money(summary.advances)}</strong>
                </div>

                <div className="rc-summary green">
                    <span>TOTAL RECEIVED</span>
                    <strong>₹ {money(summary.totalReceived)}</strong>
                </div>

            </section>


            {/* TABLE */}

            <div className="rc-table-wrap">

                <table className="rc-list-table">

                    <thead>

                        <tr>
                            {renderSortableTh("Date", "date")}
                            {renderSortableTh("Voucher No.", "voucherNo")}
                            {renderSortableTh("Customer / Ledger", "partyName")}
                            {renderSortableTh("Against", "against")}
                            <th>Amount</th>
                            <th>Allocated</th>
                            <th>Status</th>
                            <th className="rc-action-col">View</th>

                            {!showDeleted && <th className="rc-action-col">Edit</th>}

                            <th className="rc-action-col">
                                {showDeleted ? "Restore" : "Delete"}
                            </th>
                        </tr>

                    </thead>

                    <tbody>

                        {visibleReceipts.map((item) => (

                            <tr key={item.id}>

                                <td className="rc-muted">{showDate(item.date)}</td>
                                <td className="rc-bold">{item.voucherNo}</td>

                                <td>
                                    <button className="rc-link" onClick={() => openView(item)}>
                                        {item.partyName}
                                    </button>
                                </td>

                                <td className="rc-muted">{item.against}</td>
                                <td className="rc-bold">₹ {money(item.totalReceived)}</td>
                                <td className="rc-muted">₹ {money(item.totalAllocated)}</td>

                                <td>
                                    <span className={`rc-status ${statusOf(item).toLowerCase()}`}>
                                        {statusOf(item)}
                                    </span>
                                </td>

                                <td className="rc-action-col">
                                    <button className="rc-icon-btn" title="View" onClick={() => openView(item)}>
                                        <IconEye />
                                    </button>
                                </td>

                                {!showDeleted && (

                                    <td className="rc-action-col">
                                        <button className="rc-icon-btn" title="Edit" onClick={() => openEdit(item)}>
                                            <IconPencil />
                                        </button>
                                    </td>

                                )}

                                <td className="rc-action-col">

                                    {showDeleted ? (

                                        <>
                                            <button
                                                className="rc-icon-btn restore"
                                                title="Restore"
                                                onClick={() => restoreReceipt(item)}
                                            >
                                                <IconRestore />
                                            </button>

                                            <button
                                                className="rc-icon-btn danger"
                                                title="Permanently Delete"
                                                onClick={() => permanentlyDelete(item)}
                                            >
                                                <IconTrash />
                                            </button>
                                        </>

                                    ) : (

                                        <button
                                            className="rc-icon-btn danger"
                                            title="Delete"
                                            onClick={() => deleteReceipt(item)}
                                        >
                                            <IconTrash />
                                        </button>

                                    )}

                                </td>

                            </tr>

                        ))}

                        {visibleReceipts.length === 0 && (

                            <tr>
                                <td colSpan={showDeleted ? 9 : 10} className="rc-empty">
                                    No receipt vouchers found.
                                </td>
                            </tr>

                        )}

                    </tbody>

                </table>

            </div>


            <footer className="rc-list-footer">

                <span>Showing {visibleReceipts.length} records</span>

                <div>
                    <span>
                        Total Received:{" "}
                        <b className="rc-green-text">₹ {money(summary.totalReceived)}</b>
                    </span>

                    <span>
                        Total Allocated:{" "}
                        <b>₹ {money(receipts.reduce((sum, r) => sum + r.totalAllocated, 0))}</b>
                    </span>
                </div>

            </footer>

        </main>

    );

}