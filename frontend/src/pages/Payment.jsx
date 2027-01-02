
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import "../css/Payment.css";

const API = "http://127.0.0.1:8000/payment";

const paymentModes = [
    "Bank Transfer",
    "Cash",
    "Cheque",
    "UPI",
    "Debit Card",
    "Credit Card"
];

const isCardMode = (name) =>
    name === "Debit Card" || name === "Credit Card";

const todayISO = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
};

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
        date.getUTCMonth() === Number(m) - 1
        ? `20${y}-${m}-${d}`
        : "";
};

const maskDate = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 6);

    return [
        digits.slice(0, 2),
        digits.slice(2, 4),
        digits.slice(4)
    ]
        .filter(Boolean)
        .join("/");
};

const num = (value) => Number(value || 0);

const money = (value) =>
    num(value).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

// Due Date from invoice Credit Date or invoice date + credit days.
const getInvoiceDueDate = (invoice) => {
    const existingDueDate =
        invoice.dueDate ||
        invoice.due_date ||
        invoice.creditDate ||
        invoice.credit_date ||
        "";

    if (existingDueDate) {
        return String(existingDueDate).slice(0, 10);
    }

    const creditDays = Number(
        invoice.creditDays ?? invoice.credit_days ?? 0
    );

    if (!invoice.date || !Number.isFinite(creditDays)) {
        return "";
    }

    const [year, month, day] = String(invoice.date)
        .slice(0, 10)
        .split("-")
        .map(Number);

    if (!year || !month || !day) return "";

    const dueDate = new Date(
        Date.UTC(year, month - 1, day)
    );

    dueDate.setUTCDate(
        dueDate.getUTCDate() + creditDays
    );

    return dueDate.toISOString().slice(0, 10);
};

// Days remaining until Due Date.
const getDaysToGo = (dueDate) => {
    if (!dueDate) return "—";

    const [year, month, day] = String(dueDate)
        .slice(0, 10)
        .split("-")
        .map(Number);

    if (!year || !month || !day) return "—";

    const today = new Date();

    const todayUTC = Date.UTC(
        today.getFullYear(),
        today.getMonth(),
        today.getDate()
    );

    const dueUTC = Date.UTC(
        year,
        month - 1,
        day
    );

    const difference = Math.round(
        (dueUTC - todayUTC) / 86400000
    );

    if (difference > 1) return `${difference} Days`;
    if (difference === 1) return "1 Day";
    if (difference === 0) return "Due Today";

    return `Overdue ${Math.abs(difference)} Days`;
};

const newMode = () => ({
    key: Date.now() + Math.random(),
    mode: "Bank Transfer",
    amount: "",
    ref: "",
    date: todayISO(),
    ledgerId: ""
});

const authHeaders = () => {
    const token = localStorage.getItem("access");
    const company = JSON.parse(
        localStorage.getItem("openedCompany") || "null"
    );

    return {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(company && { "X-Company-ID": String(company.id) })
    };
};

async function apiRequest(path, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
        const response = await fetch(`${API}${path}`, {
            ...options,
            signal: controller.signal,
            headers: {
                "Content-Type": "application/json",
                ...authHeaders(),
                ...(options.headers || {})
            }
        });

        const contentType = response.headers.get("content-type") || "";
        const data = contentType.includes("application/json")
            ? await response.json()
            : {};

        if (!response.ok || data.success === false) {
            throw new Error(
                data.message || `API Error: ${response.status}`
            );
        }

        return data;
    } catch (error) {
        if (error.name === "AbortError") {
            throw new Error(`${path} API timed out. Check Django server.`);
        }

        throw error;
    } finally {
        clearTimeout(timeout);
    }
}

const getGroupName = (ledger) => {
    const group =
        ledger.group_name ??
        ledger.groupName ??
        ledger.under_group_name ??
        ledger.under_group ??
        ledger.underGroup ??
        ledger.group ??
        "";

    return String(
        group && typeof group === "object"
            ? group.name ?? ""
            : group
    )
        .trim()
        .toLowerCase();
};

const isPartyLedger = (ledger) =>
    /sundry\s*(debtor|creditor)/i.test(getGroupName(ledger));

const isBankGroupLedger = (ledger) =>
    /bank/i.test(getGroupName(ledger));

const isCashLedger = (ledger) =>
    String(ledger.name || "").trim().toLowerCase() === "cash" ||
    (/cash/.test(getGroupName(ledger)) &&
        !isBankGroupLedger(ledger));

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
    <svg {...svgProps}>
        <path d="M12 5v14M5 12h14" />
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

const IconSearch = () => (
    <svg {...svgProps}>
        <circle cx="11" cy="11" r="7" />
        <path d="M21 21l-4.3-4.3" />
    </svg>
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
    <svg {...svgProps} width={14} height={14}>
        <path d="M18 15l-6-6-6 6" />
    </svg>
);

const IconRestore = () => (
    <svg {...svgProps}>
        <path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8" />
        <path d="M3 3v5h5" />
    </svg>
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
    <svg {...svgProps} width={14} height={14}>
        <path d="M12 5v14" />
        <path d="M19 12l-7 7-7-7" />
    </svg>
);

const IconBack = () => (
    <svg {...svgProps} width={20} height={20}>
        <path d="M19 12H5" />
        <path d="M12 19l-7-7 7-7" />
    </svg>
);

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

function DateInput({ value, onChange, className, readOnly, hasError }) {
    const [text, setText] = useState(showDate(value));
    const picker = useRef(null);

    useEffect(() => {
        setText((current) =>
            toISODate(current) === (value || "")
                ? current
                : showDate(value)
        );
    }, [value]);

    return (
        <span
            style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                position: "relative"
            }}
        >
            <input
                type="text"
                inputMode="numeric"
                placeholder="dd/mm/yy"
                className={className}
                value={text}
                readOnly={readOnly}
                style={{
                    flex: 1,
                    minWidth: 0,
                    ...(text.length === 8 && !toISODate(text)
                        ? { borderColor: "#dc2626" }
                        : {}),
                    ...errorBorder(hasError)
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
                    style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        cursor: "pointer",
                        display: "inline-flex",
                        color: "#64748b"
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
                    pointerEvents: "none"
                }}
            />
        </span>
    );
}

function PaymentEntry({
    mode = "add",
    data = null,
    voucherNo = "PMT-27001",
    invoices = [],
    purchaseReturns = [],
    salesReturns = [],
    ledgers = [],
    allLedgers = [],
    bankLedgers = [],
    paymentAgainstOptions = [],
    onSave,
    onCancel
}) {
    const readOnly = mode === "view";

    const [against, setAgainst] = useState(
        data?.against || "Purchase Invoices"
    );

    const [partyId, setPartyId] = useState(
        data?.partyId ? String(data.partyId) : ""
    );

    const [date, setDate] = useState(data?.date || todayISO());
    const [remark, setRemark] = useState(data?.remark || "");
    const [vNo, setVNo] = useState(data?.voucherNo || voucherNo);
    const [editingNo, setEditingNo] = useState(false);
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});

    const clearErrors = (...names) =>
        setFieldErrors((current) => {
            const next = { ...current };
            names.forEach((name) => delete next[name]);
            return next;
        });

    const [settle, setSettle] = useState(() => {
        const result = {};

        (data?.allocations || []).forEach((item) => {
            result[item.invoiceId] = String(item.amount);
        });

        return result;
    });

    const [modes, setModes] = useState(
        data?.modes?.length
            ? data.modes.map((item) => ({
                ...item,
                key: Date.now() + Math.random(),
                ledgerId: String(item.ledgerId || "")
            }))
            : [newMode()]
    );

    const isSalesReturn =
        against === "Credit Notes" ||
        against === "Credit Note" ||
        against === "Sales Return";

    const isPurchaseReturn = against === "Purchase Return";
    const isReturn = isSalesReturn || isPurchaseReturn;

    const uniqueLedgers = useMemo(
        () => [
            ...new Map(
                [...allLedgers, ...ledgers, ...bankLedgers].map(
                    (ledger) => [String(ledger.id), ledger]
                )
            ).values()
        ],
        [allLedgers, ledgers, bankLedgers]
    );

    const partyOptions = uniqueLedgers.filter(isPartyLedger);
    const bankOptions = uniqueLedgers.filter(isBankGroupLedger);
    const cashLedger = uniqueLedgers.find(isCashLedger);

    const ledgerIdFor = (item) =>
        item.mode === "Cash"
            ? String(cashLedger?.id ?? "")
            : item.ledgerId;


        // Bank balances and credit card limits from the server
    const [limits, setLimits] = useState({ bank: [], card: [] });

    useEffect(() => {
        const query =
            mode === "edit" && data?.id ? `?exclude=${data.id}` : "";

        apiRequest(`/card-limits/${query}`)
            .then((res) =>
                setLimits({
                    bank: res.bank || [],
                    card: res.card || []
                })
            )
            .catch((err) =>
                toast.error(err.message || "Unable to load card limits.")
            );
    }, []);

    const ledgerChoices = (item) => {
        if (item.mode === "Credit Card") return limits.card;
        if (item.mode === "Debit Card") return limits.bank;
        return bankOptions;
    };

    const limitFor = (item) =>
        ledgerChoices(item).find(
            (ledger) => String(ledger.id) === String(item.ledgerId)
        );

    // Returns { message, fields } for the first card over its limit.
    const limitError = (paidModes) => {
        for (const item of paidModes.filter((m) => isCardMode(m.mode))) {
            const ledger = limitFor(item);

            if (!ledger) {
                return {
                    message: `Unable to check the limit for ${item.mode}. Select the ledger again.`,
                    fields: [`ledgerId-${item.key}`]
                };
            }

            // Count every payment row using the same ledger.
            const sameLedger = paidModes.filter(
                (m) => String(ledgerIdFor(m)) === String(ledger.id)
            );

            const used = sameLedger.reduce(
                (total, m) => total + num(m.amount),
                0
            );

            if (
                Math.round(used * 100) >
                Math.round(num(ledger.available) * 100)
            ) {
                const label =
                    item.mode === "Debit Card"
                        ? "Insufficient bank balance"
                        : "Credit card limit exceeded";

                return {
                    message: `${label} in ${ledger.name}. Available ₹ ${money(ledger.available)}, entered ₹ ${money(used)}.`,
                    fields: sameLedger.map((m) => `amount-${m.key}`)
                };
            }
        }

        return null;
    };

    const showInvoices = useMemo(() => {
        if (against === "Advance Payment") return [];

        let source = invoices;

        if (against === "Purchase Return") {
            source = purchaseReturns;
        }

        if (against === "Credit Notes" || against === "Credit Note" || against === "Sales Return") {
            source = salesReturns;
        }

        return (source || []).filter(
            (invoice) =>
                num(invoice.pending) > 0 &&
                (!partyId || String(invoice.partyId) === partyId)
        );
    }, [
        invoices,
        purchaseReturns,
        salesReturns,
        against,
        partyId
    ]);

    const totalPaid = modes.reduce(
        (total, item) => total + num(item.amount),
        0
    );

    const totalAllocated = showInvoices.reduce(
        (total, invoice) => total + num(settle[invoice.id]),
        0
    );

    const unallocated =
        Math.round((totalPaid - totalAllocated) * 100) / 100 || 0;

    const mustBalance = against === "Purchase Invoices";
    const notBalanced = mustBalance && unallocated !== 0;

    useEffect(() => {
        setError("");
        // amount and settle errors depend on the totals
        setFieldErrors((current) =>
            Object.fromEntries(
                Object.entries(current).filter(
                    ([name]) => !/^(amount|settle)-/.test(name)
                )
            )
        );
    }, [totalPaid, totalAllocated]);

    const autoAllocate = () => {
        if (readOnly) return;

        let remaining = totalPaid;
        const next = {};

        [...showInvoices]
            .sort((a, b) =>
                String(a.date).localeCompare(String(b.date))
            )
            .forEach((invoice) => {
                const amount = Math.min(
                    remaining,
                    num(invoice.pending)
                );

                if (amount > 0) {
                    next[invoice.id] = String(amount);
                    remaining -= amount;
                }
            });

        setSettle(next);
    };

    const updateMode = (key, changes) => {
        clearErrors(...Object.keys(changes).map((name) => `${name}-${key}`));
        setModes((current) =>
            current.map((item) =>
                item.key === key
                    ? { ...item, ...changes }
                    : item
            )
        );
    };

    const removeMode = (key) => {
        setModes((current) => {
            const remaining = current.filter(
                (item) => item.key !== key
            );

            return remaining.length ? remaining : [newMode()];
        });
    };

    const resetForm = () => {
        setAgainst("Purchase Invoices");
        setPartyId("");
        setDate(todayISO());
        setRemark("");
        setSettle({});
        setModes([newMode()]);
        setError("");
        setFieldErrors({});
    };

    const handleCancel = () => {
        if (onCancel) onCancel();
        else resetForm();
    };

    const showValidationError = (message) => {
        setError(message);
        toast.error(message);
    };

    // which inputs a server error message is about
    const serverFieldErrors = (message) => {
        const text = String(message).toLowerCase();
        const found = {};

        if (/voucher.*(exist|unique|required)|duplicate.*voucher/.test(text)) {
            found.vNo = true;
        }
        if (/party/.test(text)) found.party = true;
        if (/\bdate\b/.test(text)) found.date = true;

        if (/bank|cash|credit card|limit/.test(text)) {
            const named = modes.filter((row) => {
                const name = uniqueLedgers.find(
                    (ledger) => String(ledger.id) === String(ledgerIdFor(row))
                )?.name;

                return name && text.includes(name.toLowerCase());
            });

            (named.length ? named : modes).forEach((row) => {
                found[`ledgerId-${row.key}`] = true;
            });
        }

        return found;
    };

    const handleSave = async () => {
        if (readOnly) return;

        setError("");

        const invalid = {};
        let firstError = "";
        const fail = (fields, message) => {
            [].concat(fields).forEach((field) => {
                invalid[field] = true;
            });
            firstError ||= message;
        };

        const amountFields = modes.map((row) => `amount-${row.key}`);
        const balanceFields = [
            ...amountFields,
            ...showInvoices.map((invoice) => `settle-${invoice.id}`)
        ];

        if (!against) fail("against", "Please select Payment Against.");

        const party = partyOptions.find(
            (item) => String(item.id) === String(partyId)
        );
        if (!party) fail("party", "Please select a valid Party / Ledger.");
        if (!date) fail("date", "Please enter Payment Date as dd/mm/yy.");
        if (!vNo.trim()) fail("vNo", "Please enter Voucher No.");

        modes.forEach((row) => {
            if (num(row.amount) < 0) {
                fail(`amount-${row.key}`, "Amount cannot be negative.");
            }
        });
        if (totalPaid <= 0) fail(amountFields, "Please enter payment amount.");

        showInvoices.forEach((invoice) => {
            const value = num(settle[invoice.id]);

            if (value < 0) {
                fail(`settle-${invoice.id}`, "Settle amount cannot be negative.");
            }
            if (value > num(invoice.pending)) {
                fail(
                    `settle-${invoice.id}`,
                    `Settle amount of invoice ${invoice.invoiceNo} is more than pending.`
                );
            }
        });

        if (totalPaid > 0 && notBalanced) {
            fail(
                balanceFields,
                `Unallocated Balance must be 0. It is ₹ ${money(unallocated)}.`
            );
        }

        const paidModes = modes.filter((item) => num(item.amount) > 0);

        paidModes.forEach((item) => {
            if (!item.date) {
                fail(`date-${item.key}`, "Please enter Inst Date as dd/mm/yy.");
            }
            if (!ledgerIdFor(item)) {
                fail(
                    `ledgerId-${item.key}`,
                    item.mode === "Cash"
                        ? "Cash ledger not found. Please create it in Ledger Master."
                        : "Please select Bank Ledger for every payment mode."
                );
            }
        });

        const overLimit = firstError ? null : limitError(paidModes);
        if (overLimit) fail(overLimit.fields, overLimit.message);

        setFieldErrors(invalid);
        if (firstError) {
            showValidationError(firstError);
            return;
        }

        const payload = {
            voucherNo: vNo.trim(),
            against,
            partyId,
            partyName: party?.name || "",
            bankLedgerId: ledgerIdFor(paidModes[0]),
            date,
            remark,

            modes: paidModes.map((item) => ({
                mode: item.mode,
                amount: num(item.amount),
                ref: item.ref,
                date: item.date,
                ledgerId: ledgerIdFor(item)
            })),

            allocations: showInvoices
                .filter((invoice) => num(settle[invoice.id]) > 0)
                .map((invoice) => ({
                    invoiceId: invoice.id,
                    invoiceNo: invoice.invoiceNo,
                    amount: num(settle[invoice.id])
                })),

            totalPaid,
            totalAllocated,
            unallocated
        };

        try {
            await onSave(payload);
        } catch (err) {
            setFieldErrors(serverFieldErrors(err.message));
            showValidationError(
                err.message || "Unable to save payment."
            );
        }
    };

    useEffect(() => {
        const onKeyDown = (event) => {
            if (event.key === "F2" && !readOnly) {
                event.preventDefault();
                handleSave();
            }

            if (
                event.altKey &&
                event.key.toLowerCase() === "a"
            ) {
                event.preventDefault();
                autoAllocate();
            }
        };

        window.addEventListener("keydown", onKeyDown);

        return () => {
            window.removeEventListener("keydown", onKeyDown);
        };
    });

    const handleEnterKey = (e) => {
        const current = e.target;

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

        const next = fields[fields.indexOf(current) + 1];

        if (next) {
            next.focus();
            next.select?.();
        } else {
            e.currentTarget.querySelector(".pay-footer .pay-btn-primary")?.focus();
        }
    };

    return (
        <main className="pay-page" onKeyDown={handleEnterKey}>
            <header className="pay-header">
                <div className="pay-header-left">
                    <button
                        type="button"
                        title="Back to List"
                        onClick={handleCancel}
                        style={{
                            background: "none",
                            border: "none",
                            padding: 4,
                            cursor: "pointer",
                            display: "inline-flex",
                            color: "#475569"
                        }}
                    >
                        <IconBack />
                    </button>

                    <h1>
                        {mode === "view"
                            ? "View Payment"
                            : mode === "edit"
                                ? "Edit Payment"
                                : "Payment Entry"}
                    </h1>

                    <span className="pay-divider" />

                    <div className="pay-shortcuts">
                        <b>SHORTCUTS:</b>
                        <kbd>Alt+A</kbd> Auto-Allocate
                        <kbd>F2</kbd> Save
                    </div>
                </div>

                <div className="pay-voucher">
                    <span>VOUCHER NO</span>

                    <div
                        className="pay-voucher-box"
                        style={errorBorder(fieldErrors.vNo)}
                    >
                        {editingNo ? (
                            <input
                                autoFocus
                                value={vNo}
                                style={errorBorder(fieldErrors.vNo)}
                                onChange={(e) => {
                                    clearErrors("vNo");
                                    setVNo(e.target.value);
                                }}
                                onBlur={() => setEditingNo(false)}
                                onKeyDown={(e) =>
                                    e.key === "Enter" &&
                                    setEditingNo(false)
                                }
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

            <fieldset className="pay-fieldset" disabled={readOnly}>
                <section className="pay-top">
                    <div className="pay-field pay-against">
                        <label>Payment Against *</label>

                        <select
                            value={against}
                            style={errorBorder(fieldErrors.against)}
                            onChange={(e) => {
                                setFieldErrors({});
                                setAgainst(e.target.value);
                                setPartyId("");
                                setSettle({});
                            }}
                        >
                            <option value="">Select Payment Against...</option>

                            {paymentAgainstOptions.map((item) => (
                                <option
                                    key={item.value}
                                    value={item.value}
                                >
                                    {item.label}
                                </option>
                            ))}
                        </select>

                        {paymentAgainstOptions.length === 0 && (
                            <small className="pay-error">
                                No Payment Against options found. Check masters API.
                            </small>
                        )}
                    </div>

                    <div className="pay-field pay-grow">
                        <label>Party / Ledger (CR Side)</label>

                        <select
                            value={partyId}
                            style={errorBorder(fieldErrors.party)}
                            onChange={(e) => {
                                clearErrors("party");
                                setPartyId(e.target.value);
                            }}
                        >
                            <option value="">Select Party / Ledger</option>

                            {partyOptions.map((ledger) => (
                                <option key={ledger.id} value={ledger.id}>
                                    {ledger.name}
                                </option>
                            ))}
                        </select>

                        {partyOptions.length === 0 && (
                            <small className="pay-error">
                                No Sundry Debtors / Creditors ledgers found.
                                Check group name in masters API.
                            </small>
                        )}
                    </div>

                    <div className="pay-field pay-date">
                        <label>Payment Date *</label>
                        <DateInput
                            value={date}
                            readOnly={readOnly}
                            hasError={fieldErrors.date}
                            onChange={(value) => {
                                clearErrors("date");
                                setDate(value);
                            }}
                        />
                    </div>

                    <div className="pay-field pay-remark">
                        <label>Master Remark</label>
                        <textarea
                            rows="3"
                            placeholder="Enter remark..."
                            value={remark}
                            onChange={(e) => setRemark(e.target.value)}
                        />
                    </div>
                </section>

                <div className="pay-body">
                    {against !== "Advance Payment" && (
                        <section className="pay-card">
                            <div className="pay-card-head">
                                <h2>
                                    <IconClipboard />
                                    {isSalesReturn
                                        ? "1. Sales Return Knock-off (Allocation)"
                                        : isPurchaseReturn
                                            ? "1. Purchase Return Knock-off (Allocation)"
                                            : "1. Purchase Invoice Knock-off (Allocation)"}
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
                                        <th>{isReturn ? "Return Date" : "Inv Date"}</th>
                                        <th>
                                            {isSalesReturn
                                                ? "Sales Credit Note No."
                                                : isPurchaseReturn
                                                    ? "Purchase Return No."
                                                    : "Purchase Invoice No."}
                                        </th>
                                        <th>Party Name</th>
                                        <th>Remark</th>
                                        <th className="pay-right">Total Amt</th>
                                        <th className="pay-right">Pending</th>
                                        <th>Due Date</th>
                                        <th>Days to Go</th>
                                        <th className="pay-right pay-settle-th">
                                            Settle Amt
                                        </th>
                                    </tr>
                                </thead>

                                <tbody>

                                {showInvoices.map((invoice) => {
                                        const dueDate = getInvoiceDueDate(invoice);
                                        const daysToGo = getDaysToGo(dueDate);
                                        const isOverdue = daysToGo.startsWith("Overdue");

                                        return (
                                            <tr key={invoice.id}>
                                                <td>{showDate(invoice.date)}</td>

                                                <td className="pay-bold">
                                                    {invoice.invoiceNo}
                                                </td>

                                                <td className="pay-link-text">
                                                    {invoice.partyName}
                                                </td>

                                                <td className="pay-muted">
                                                    {invoice.remark || "—"}
                                                </td>

                                                <td className="pay-right pay-bold">
                                                    ₹ {num(invoice.total).toFixed(2)}
                                                </td>

                                                <td className="pay-right pay-pending">
                                                    ₹ {num(invoice.pending).toFixed(2)}
                                                </td>

                                                <td className="pay-muted">
                                                    {showDate(dueDate) || "—"}
                                                </td>

                                                <td>
                                                    <span
                                                        className={
                                                            isOverdue
                                                                ? "pay-error"
                                                                : "pay-muted"
                                                        }
                                                    >
                                                        {daysToGo}
                                                    </span>
                                                </td>

                                                <td className="pay-right pay-settle-td">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max={invoice.pending}
                                                        step="0.01"
                                                        placeholder="0.00"
                                                        value={settle[invoice.id] ?? ""}
                                                        style={errorBorder(fieldErrors[`settle-${invoice.id}`])}
                                                        onChange={(e) =>
                                                            setSettle((current) => ({
                                                                ...current,
                                                                [invoice.id]: e.target.value
                                                            }))
                                                        }
                                                    />
                                                </td>
                                            </tr>
                                        );
                                    })}

                                    {showInvoices.length === 0 && (
                                        <tr>
                                            <td colSpan="9" className="pay-empty">
                                                {isSalesReturn
                                                    ? "No pending sales return invoices found."
                                                    : isPurchaseReturn
                                                        ? "No pending purchase returns found."
                                                        : "No pending purchase invoices found."}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </section>
                    )}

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
                                    <th className="pay-right pay-amount-th">
                                        Amount
                                    </th>
                                    <th>Inst / Ref No.</th>
                                    <th>Inst Date</th>
                                    <th>Bank / Cash Ledger (DR)</th>
                                    <th className="pay-col-del">Del</th>
                                </tr>
                            </thead>

                            <tbody>
                                {modes.map((item, index) => (
                                    <tr key={item.key}>
                                        <td className="pay-col-no pay-muted">
                                            {index + 1}
                                        </td>

                                        <td>
                                            <select
                                                className="pay-cell pay-mode-select"
                                                value={item.mode}
                                                onChange={(e) =>
                                                    updateMode(item.key, {
                                                        mode: e.target.value,
                                                        ledgerId: ""
                                                    })
                                                }
                                            >
                                                {item.mode === "Card" && (
                                                    <option value="Card">Card</option>
                                                )}

                                                {paymentModes.map((name) => (
                                                    <option key={name} value={name}>
                                                        {name}
                                                    </option>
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
                                                value={item.amount}
                                                style={errorBorder(fieldErrors[`amount-${item.key}`])}
                                                onChange={(e) =>
                                                    updateMode(item.key, {
                                                        amount: e.target.value
                                                    })
                                                }
                                            />
                                        </td>

                                        <td>
                                            <input
                                                type="text"
                                                className="pay-cell"
                                                placeholder="REF NO."
                                                value={item.ref}
                                                onChange={(e) =>
                                                    updateMode(item.key, {
                                                        ref: e.target.value
                                                    })
                                                }
                                            />
                                        </td>

                                        <td>
                                            <DateInput
                                                className="pay-cell"
                                                value={item.date}
                                                readOnly={readOnly}
                                                hasError={fieldErrors[`date-${item.key}`]}
                                                onChange={(value) =>
                                                    updateMode(item.key, {
                                                        date: value
                                                    })
                                                }
                                            />
                                        </td>

                                        <td>
                                            <select
                                                className="pay-cell"
                                                value={ledgerIdFor(item)}
                                                style={errorBorder(fieldErrors[`ledgerId-${item.key}`])}
                                                disabled={item.mode === "Cash"}
                                                onChange={(e) =>
                                                    updateMode(item.key, {
                                                        ledgerId: e.target.value
                                                    })
                                                }
                                            >
                                                <option value="">
                                                    {item.mode === "Credit Card"
                                                        ? "Select Credit Card"
                                                        : "Select Bank"}
                                                </option>

                                                {item.mode === "Cash" &&
                                                    cashLedger && (
                                                        <option value={cashLedger.id}>
                                                            {cashLedger.name}
                                                        </option>
                                                    )}

                                                {ledgerChoices(item).map((ledger) => (
                                                    <option
                                                        key={ledger.id}
                                                        value={ledger.id}
                                                    >
                                                        {ledger.name}
                                                    </option>
                                                ))}
                                            </select>

                                            {isCardMode(item.mode) && limitFor(item) && (
                                                <small className="pay-muted">
                                                    {item.mode === "Debit Card"
                                                        ? "Bank balance"
                                                        : "Available limit"}
                                                    : ₹ {money(limitFor(item).available)}
                                                </small>
                                            )}
                                        </td>

                                        <td className="pay-col-del">
                                            {!readOnly && (
                                                <button
                                                    type="button"
                                                    className="pay-del-btn"
                                                    title="Remove row"
                                                    onClick={() =>
                                                        removeMode(item.key)
                                                    }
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
                                    onClick={() =>
                                        setModes((current) => [
                                            ...current,
                                            newMode()
                                        ])
                                    }
                                >
                                    + Add Split Mode Row
                                </button>
                            </div>
                        )}
                    </section>
                </div>
            </fieldset>

            <footer className="pay-footer">
                <div className="pay-footer-left">
                    <span className="pay-posting">
                        Ledger Posting Status:
                    </span>

                    <div
                        className="pay-unalloc"
                        style={notBalanced ? { color: "#dc2626" } : undefined}
                    >
                        Unallocated Balance: ₹ {money(unallocated)}
                    </div>
                </div>

                <div className="pay-footer-right">
                    <div className="pay-totals">
                        <div>
                            <span>Total Allocated:</span>
                            <b className="pay-blue">
                                ₹ {money(totalAllocated)}
                            </b>
                        </div>

                        <div>
                            <span>Total Paid/Received:</span>
                            <b className="pay-green-text">
                                ₹ {money(totalPaid)}
                            </b>
                        </div>
                    </div>

                    {error ? (
                        <p className="pay-error">{error}</p>
                    ) : (
                        totalPaid <= 0 && (
                            <p className="pay-hint">ENTER AMOUNT</p>
                        )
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

const sortableColumns = {
    date: (row) => row.date,
    voucherNo: (row) => row.voucherNo,
    partyName: (row) => row.partyName,
    against: (row) => row.against
};

export default function Payment() {
    const [payments, setPayments] = useState([]);
    const [deletedPayments, setDeletedPayments] = useState([]);

    const [masters, setMasters] = useState({
        paymentAgainst: [],
        ledgers: [],
        allLedgers: [],
        bankLedgers: [],
        invoices: [],
        purchaseReturns: [],
        salesReturns: []
    });

    const [loading, setLoading] = useState(true);
    const [apiError, setApiError] = useState("");

    const [screen, setScreen] = useState({
        name: "list",
        mode: "add",
        record: null
    });

    const [showDeleted, setShowDeleted] = useState(false);
    const [search, setSearch] = useState("");

    const [sort, setSort] = useState({
        key: null,
        dir: "asc"
    });

    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);

    const [paymentSettings, setPaymentSettings] = useState({
        payment_prefix: "PMT-",
        payment_start_sequence: 27001
    });

    const loadData = async (showErrorToast = true) => {
        try {
            setApiError("");

            // adjust old advances against new purchase invoices
            await apiRequest("/apply-advances/", { method: "POST" }).catch(
                (err) => toast.error(err.message)
            );

            const [masterData, activeData, deletedData] =
                await Promise.all([
                    apiRequest("/masters/"),
                    apiRequest("/"),
                    apiRequest("/?deleted=1")
                ]);

            const ledgersData =
                Array.isArray(masterData.ledgers) &&
                    masterData.ledgers.length > 0
                    ? masterData.ledgers
                    : (masterData.allLedgers || []);

            const bankData = Array.isArray(masterData.bankLedgers)
                ? masterData.bankLedgers
                : [];

            const toInvoice = (invoice) => ({
                ...invoice,
                total: num(invoice.total),
                pending: num(
                    invoice.outstanding ??
                    invoice.pending ??
                    invoice.total
                ),
                partyName:
                    invoice.partyName ||
                    (masterData.allLedgers || ledgersData).find(
                        (ledger) =>
                            String(ledger.id) === String(invoice.partyId)
                    )?.name ||
                    ""
            });

            setMasters({
                paymentAgainst: Array.isArray(masterData.paymentAgainst)
                    ? masterData.paymentAgainst
                    : [],
                ledgers: ledgersData,
                allLedgers: masterData.allLedgers || [],
                bankLedgers: bankData,
                invoices: (masterData.invoices || []).map(toInvoice),
                purchaseReturns: (masterData.purchaseReturns || []).map(toInvoice),
                salesReturns: (masterData.salesReturns || []).map(toInvoice)
            });

            const normalizePayment = (payment) => ({
                ...payment,
                allocations: payment.allocations || [],
                modes: payment.modes || [],
                totalPaid: num(payment.totalPaid),
                totalAllocated: num(payment.totalAllocated),
                unallocated:
                    Math.round(
                        (num(payment.totalPaid) - num(payment.totalAllocated)) * 100
                    ) / 100
            });

            setPayments(
                (activeData.payments || []).map(normalizePayment)
            );

            setDeletedPayments(
                (deletedData.payments || []).map(normalizePayment)
            );
        } catch (error) {
            console.error("Payment API Error:", error);
            setApiError(error.message || "Unable to load Payment data.");

            if (showErrorToast) {
                toast.error(
                    error.message || "Unable to load Payment data."
                );
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    useEffect(() => {
        fetch(
            "http://127.0.0.1:8000/api/settings/payment-voucher/",
            {
                headers: authHeaders()
            }
        )
            .then((response) => {
                if (!response.ok) {
                    throw new Error("Unable to load Payment settings");
                }

                return response.json();
            })
            .then((data) => {
                if (data.success && data.settings) {
                    setPaymentSettings(data.settings);
                }
            })
            .catch((error) => {
                console.error("Payment settings:", error);
            });
    }, []);

    const invoicesWithPending = (list, against, editingId = null) => {
        const editing = payments.find(
            (payment) => String(payment.id) === String(editingId)
        );

        const own = {};

        (editing?.allocations || []).forEach((allocation) => {
            own[allocation.invoiceId] =
                (own[allocation.invoiceId] || 0) +
                num(allocation.amount);
        });

        return (list || []).map((invoice) => ({
            ...invoice,
            pending:
                num(invoice.pending ?? invoice.total) +
                (own[invoice.id] || 0)
        }));
    };

    const summary = useMemo(() => {
        const paid = {};

        payments
            .filter((payment) => payment.against !== "Credit Notes")
            .forEach((payment) => {
                (payment.allocations || []).forEach((allocation) => {
                    paid[allocation.invoiceId] =
                        (paid[allocation.invoiceId] || 0) +
                        num(allocation.amount);
                });
            });

        let overdue = 0;
        let partial = 0;

        masters.invoices.forEach((invoice) => {
            const done = paid[invoice.id] || 0;
            const pending = Math.max(
                0,
                num(invoice.total) - done
            );

            overdue += pending;

            if (done > 0 && pending > 0) {
                partial += pending;
            }
        });

        return {
            overdue,
            partial,
            advances: payments.reduce(
                (total, payment) =>
                    total + num(payment.unallocated),
                0
            ),
            totalPaid: payments.reduce(
                (total, payment) =>
                    total + num(payment.totalPaid),
                0
            )
        };
    }, [payments, masters.invoices]);

    const visiblePayments = useMemo(() => {
        const source = showDeleted ? deletedPayments : payments;

        let rows = source.filter((item) =>
            `${item.voucherNo || ""} ${item.partyName || ""}`
                .toLowerCase()
                .includes(search.toLowerCase())
        );

        Object.entries(columnFilters).forEach(([key, value]) => {
            if (!value || !sortableColumns[key]) return;

            rows = rows.filter((item) =>
                String(
                    key === "date"
                        ? showDate(item.date)
                        : sortableColumns[key](item) || ""
                )
                    .toLowerCase()
                    .includes(value.toLowerCase())
            );
        });

        if (sort.key) {
            const getValue = sortableColumns[sort.key];

            rows = [...rows].sort((a, b) => {
                const result = String(getValue(a) || "").localeCompare(
                    String(getValue(b) || ""),
                    undefined,
                    { numeric: true }
                );

                return sort.dir === "asc" ? result : -result;
            });
        }

        return rows;
    }, [
        payments,
        deletedPayments,
        search,
        showDeleted,
        columnFilters,
        sort
    ]);

    const toggleSort = (key) => {
        setSort((current) =>
            current.key === key
                ? {
                    key,
                    dir: current.dir === "asc" ? "desc" : "asc"
                }
                : { key, dir: "asc" }
        );
    };

    const getNextNo = () => {
        const highest = [...payments, ...deletedPayments].reduce(
            (max, item) => {
                const number =
                    parseInt(
                        String(item.voucherNo || "").replace(/\D/g, ""),
                        10
                    ) || 0;

                return Math.max(max, number);
            },
            Number(paymentSettings.payment_start_sequence || 27001) - 1
        );

        return `${paymentSettings.payment_prefix || "PMT-"}${highest + 1}`;
    };

    const goList = () => {
        setScreen({
            name: "list",
            mode: "add",
            record: null
        });
    };

    const openAdd = () => {
        setScreen({
            name: "entry",
            mode: "add",
            record: null
        });
    };

    const openEdit = (item) => {
        setScreen({
            name: "entry",
            mode: "edit",
            record: item
        });
    };

    const openView = (item) => {
        setScreen({
            name: "entry",
            mode: "view",
            record: item
        });
    };

    const handleSave = async (payload) => {
        const editingId = screen.record?.id;

        const path = screen.mode === "edit"
            ? `/${editingId}/`
            : "/";

        await apiRequest(path, {
            method: screen.mode === "edit" ? "PUT" : "POST",
            body: JSON.stringify(payload)
        });

        toast.success(
            screen.mode === "edit"
                ? "Payment updated successfully!"
                : "Payment saved successfully!"
        );

        await loadData(false);
        goList();
    };

    const deletePayment = async (item) => {
        if (!window.confirm(
            `Move voucher "${item.voucherNo}" to Deleted Payments?`
        )) return;

        try {
            await apiRequest(`/${item.id}/`, {
                method: "DELETE"
            });

            toast.success("Payment deleted successfully!");
            await loadData(false);
        } catch (error) {
            toast.error(error.message || "Unable to delete payment.");
        }
    };

    const restorePayment = async (item) => {
        try {
            await apiRequest(`/${item.id}/restore/`, {
                method: "POST",
                body: JSON.stringify({})
            });

            toast.success("Payment restored successfully!");
            await loadData(false);
        } catch (error) {
            toast.error(error.message || "Unable to restore payment.");
        }
    };

    const permanentlyDelete = async (item) => {
        if (!window.confirm(
            `Permanently delete voucher "${item.voucherNo}"?`
        )) return;

        try {
            await apiRequest(`/${item.id}/?permanent=1`, {
                method: "DELETE"
            });

            toast.success("Payment permanently deleted!");
            await loadData(false);
        } catch (error) {
            toast.error(
                error.message || "Unable to permanently delete payment."
            );
        }
    };

    const toggleDeleted = () => {
        setShowDeleted((current) => !current);
        setSearch("");
        setOpenFilter(null);
    };

    const statusOf = (item) =>
        num(item.unallocated) > 0 ? "ADVANCE" : "ALLOCATED";

    const renderSortableTh = (label, key) => (
        <th key={key}>
            <div className="pay-th-inner">
                <span>{label}</span>

                <div className="pay-th-tools">
                    <button
                        type="button"
                        className={`pay-th-btn ${columnFilters[key] ? "active" : ""}`}
                        title="Filter"
                        onClick={() =>
                            setOpenFilter((current) =>
                                current === key ? null : key
                            )
                        }
                    >
                        <IconFilter />
                    </button>

                    <button
                        type="button"
                        className={`pay-th-btn ${sort.key === key ? "active" : ""} ${
                            sort.key === key && sort.dir === "desc" ? "desc" : ""
                        }`}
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
                            setColumnFilters((current) => ({
                                ...current,
                                [key]: e.target.value
                            }))
                        }
                        onKeyDown={(e) =>
                            e.key === "Enter" && setOpenFilter(null)
                        }
                    />
                </div>
            )}
        </th>
    );

    if (loading) {
        return (
            <main className="pay-page">
                <p>Loading Payment data...</p>
            </main>
        );
    }

    if (apiError) {
        return (
            <main className="pay-page">
                <p className="pay-error">{apiError}</p>

                <button
                    className="pay-btn pay-btn-primary"
                    onClick={() => {
                        setLoading(true);
                        loadData();
                    }}
                >
                    Retry
                </button>
            </main>
        );
    }

    if (screen.name === "entry") {
        return (
            <PaymentEntry
                key={`${screen.mode}-${screen.record?.id ?? "new"}`}
                mode={screen.mode}
                data={screen.record}
                voucherNo={getNextNo()}
                invoices={invoicesWithPending(
                    masters.invoices,
                    "Purchase Invoices",
                    screen.record?.id ?? null
                )}
                purchaseReturns={invoicesWithPending(
                    masters.purchaseReturns,
                    "Purchase Return",
                    screen.record?.id ?? null
                )}
                salesReturns={invoicesWithPending(
                    masters.salesReturns,
                    "Credit Notes",
                    screen.record?.id ?? null
                )}
                ledgers={masters.ledgers}
                allLedgers={masters.allLedgers}
                bankLedgers={masters.bankLedgers}
                paymentAgainstOptions={masters.paymentAgainst}
                onSave={handleSave}
                onCancel={goList}
            />
        );
    }

    return (
        <main className="pay-list-page">
            <header className="pay-toolbar">
                <div className="pay-toolbar-left">
                    <h1>
                        {showDeleted ? "Deleted Payments" : "Payment Master"}
                    </h1>

                    {!showDeleted && (
                        <button
                            className="pay-btn pay-btn-primary"
                            onClick={openAdd}
                        >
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

                            {!showDeleted && (
                                <th className="pay-action-col">Edit</th>
                            )}

                            <th className="pay-action-col">
                                {showDeleted ? "Restore" : "Delete"}
                            </th>
                        </tr>
                    </thead>

                    <tbody>
                        {visiblePayments.map((item) => (
                            <tr key={item.id}>
                                <td className="pay-muted">
                                    {showDate(item.date)}
                                </td>

                                <td className="pay-bold">
                                    {item.voucherNo}
                                </td>

                                <td>
                                    <button
                                        className="pay-link"
                                        onClick={() => openView(item)}
                                    >
                                        {item.partyName}
                                    </button>
                                </td>

                                <td className="pay-muted">
                                    {item.against}
                                </td>

                                <td className="pay-bold">
                                    ₹ {money(item.totalPaid)}
                                </td>

                                <td className="pay-muted">
                                    ₹ {money(item.totalAllocated)}
                                </td>

                                <td>
                                    <span
                                        className={`pay-status ${statusOf(item).toLowerCase()}`}
                                    >
                                        {statusOf(item)}
                                    </span>
                                </td>

                                <td className="pay-action-col">
                                    <button
                                        className="pay-icon-btn"
                                        title="View"
                                        onClick={() => openView(item)}
                                    >
                                        <IconEye />
                                    </button>
                                </td>

                                {!showDeleted && (
                                    <td className="pay-action-col">
                                        <button
                                            className="pay-icon-btn"
                                            title="Edit"
                                            onClick={() => openEdit(item)}
                                        >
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
                                <td
                                    colSpan={showDeleted ? 9 : 10}
                                    className="pay-empty"
                                >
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
