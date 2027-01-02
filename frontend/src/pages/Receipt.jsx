import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import "../css/Receipt.css";

/* =====================================================
   RECEIPT CONFIGURATION
===================================================== */

const API = "http://127.0.0.1:8000/receipt";

const receiptModes = [
    "Bank Transfer",
    "Cash",
    "Cheque",
    "UPI",
    "Debit Card",
    "Credit Card",
];

const againstOptions = [
    "Sales Invoices",
    "Advance Receipt",
    "Debit Notes",
];

const todayISO = () => {
    const d = new Date();
    return new Date(
        d.getTime() - d.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 10);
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
        date.getUTCMonth() === m - 1
        ? `20${y}-${m}-${d}`
        : "";
};

const maskDate = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 6);

    return [
        digits.slice(0, 2),
        digits.slice(2, 4),
        digits.slice(4),
    ]
        .filter(Boolean)
        .join("/");
};

const num = (value) => Number(value || 0);

const money = (value) =>
    num(value).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

const newMode = () => ({
    key: Date.now() + Math.random(),
    mode: "Bank Transfer",
    amount: "",
    ref: "",
    date: todayISO(),
    bank: "",
    ledgerId: "",
});

/* =====================================================
   DUE DATE AND DAYS TO GO HELPERS
===================================================== */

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

    const rawCreditDays =
        invoice.creditDays ?? invoice.credit_days;

    if (
        rawCreditDays === undefined ||
        rawCreditDays === null ||
        rawCreditDays === "" ||
        !invoice.date
    ) {
        return "";
    }

    const creditDays = Number(rawCreditDays);

    if (!Number.isFinite(creditDays)) {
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

/* =====================================================
   AUTH AND API
===================================================== */

const authHeaders = () => {
    const token = localStorage.getItem("access");

    let company = null;

    try {
        company = JSON.parse(
            localStorage.getItem("openedCompany") || "null"
        );
    } catch {
        company = null;
    }

    return {
        ...(token && {
            Authorization: `Bearer ${token}`,
        }),
        ...(company?.id && {
            "X-Company-ID": String(company.id),
        }),
    };
};

const request = async (url, options = {}) => {
    const res = await fetch(`${API}${url}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...authHeaders(),
            ...options.headers,
        },
    });

    const contentType = res.headers.get("content-type") || "";

    const data = contentType.includes("application/json")
        ? await res.json()
        : {};

    if (!res.ok) {
        console.error("Receipt API Error:", url, data);

        throw new Error(
            data.message ||
            data.error ||
            `HTTP Error ${res.status}`
        );
    }

    if (data.success === false) {
        throw new Error(data.message || "Request failed");
    }

    return data;
};

/* =====================================================
   LEDGER GROUP HELPERS
===================================================== */

const getGroupName = (ledger) =>
    Object.entries(ledger)
        .filter(([key]) => /group|under/i.test(key))
        .map(([, value]) =>
            value && typeof value === "object"
                ? value.name ?? ""
                : value ?? ""
        )
        .join(" ")
        .toLowerCase();

const isPartyLedger = (ledger) =>
    /sundry\s*(debtor|creditor)/.test(getGroupName(ledger));

const isBankGroupLedger = (ledger) =>
    /bank/.test(getGroupName(ledger));

const isCardLedger = (ledger) =>
    /credit\s*card/.test(getGroupName(ledger));

const isCashLedger = (ledger) =>
    String(ledger.name || "").trim().toLowerCase() === "cash" ||
    (/cash/.test(getGroupName(ledger)) && !isBankGroupLedger(ledger));

/* =====================================================
   ICONS
===================================================== */

const svgProps = {
    width: 17,
    height: 17,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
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

/* =====================================================
   INVOICE HELPERS
===================================================== */

const invoiceKey = (invoice) =>
    `${invoice.documentType || "SALE"}-${invoice.id}`;

const allocationDocumentType = (allocation, receipt) => {
    const type = String(
        allocation.documentType || allocation.document_type || ""
    ).toUpperCase();

    // the server returns "Sales Invoices" / "Debit Notes"
    if (
        type === "DEBIT NOTES" ||
        type === "PURCHASE_RETURN" ||
        (!type &&
            (receipt?.against === "Debit Notes" ||
                allocation.purchaseReturnId ||
                allocation.purchase_return_id))
    ) {
        return "PURCHASE_RETURN";
    }

    return "SALE";
};

const normalizeInvoice = (invoice, documentType) => {
    const total = num(
        invoice.total ??
        invoice.returnAmount ??
        invoice.return_amount ??
        invoice.totalAmount ??
        invoice.amount
    );

    return {
        ...invoice,
        id: invoice.id,
        documentType,

        invoiceNo:
            invoice.invoiceNo ||
            invoice.invoice_no ||
            invoice.debitNoteNo ||
            invoice.debit_note_no ||
            invoice.returnNo ||
            invoice.inwardNo ||
            `#${invoice.id}`,

        partyId:
            invoice.partyId ??
            invoice.party_id ??
            invoice.ledgerId ??
            invoice.ledger_id ??
            "",

        partyName:
            invoice.partyName ||
            invoice.party_name ||
            invoice.supplierName ||
            invoice.supplier_name ||
            "",

        date:
            invoice.date ||
            invoice.returnDate ||
            invoice.return_date ||
            "",

        remark:
            invoice.remark ||
            invoice.narration ||
            "",

        total,
        pending: total,
    };
};

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

/* ==============================
   DATE BOX (dd/mm/yy)
============================== */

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
                position: "relative",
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
                    ...errorBorder(hasError),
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
                        color: "#64748b",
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
                    pointerEvents: "none",
                }}
            />
        </span>
    );
}

/* =====================================================
   RECEIPT ENTRY
===================================================== */

function ReceiptEntry({
    mode = "add",
    data = null,
    voucherNo = "RCT-26001",
    invoices = [],
    purchaseReturns = [],
    ledgers = [],
    allLedgers = [],
    bankLedgers = [],
    onSave,
    onCancel,
}) {
    const readOnly = mode === "view";

    const title =
        mode === "view"
            ? "View Receipt"
            : mode === "edit"
                ? "Edit Receipt"
                : "Receipt Entry";

    const [against, setAgainst] = useState(
        data?.against ?? "Sales Invoices"
    );

    const [partyId, setPartyId] = useState(
        data?.partyId ? String(data.partyId) : ""
    );

    const [date, setDate] = useState(
        data?.date ?? todayISO()
    );

    const [remark, setRemark] = useState(
        data?.remark ?? ""
    );

    const [vNo, setVNo] = useState(
        data?.voucherNo ?? voucherNo
    );

    const [editingNo, setEditingNo] = useState(false);

    const [settle, setSettle] = useState(() => {
        const start = {};

        (data?.allocations || []).forEach((a) => {
            const type = allocationDocumentType(a, data);

            const id =
                a.invoiceId ??
                a.invoice_id ??
                a.purchaseReturnId ??
                a.purchase_return_id;

            if (id != null) {
                start[`${type}-${id}`] = String(a.amount);
            }
        });

        return start;
    });

    const [modes, setModes] = useState(() =>
        data?.modes?.length
            ? data.modes.map((m) => ({
                ...m,
                key: Math.random(),
                amount: String(m.amount ?? ""),
                ledgerId: String(
                    m.ledgerId ??
                    m.ledger_id ??
                    data.bankLedgerId ??
                    ""
                ),
            }))
            : [newMode()]
    );

    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    const [fieldErrors, setFieldErrors] = useState({});

    const clearErrors = (...names) =>
        setFieldErrors((current) => {
            const next = { ...current };
            names.forEach((name) => delete next[name]);
            return next;
        });

    const showError = (message) => {
        setError(message);
        toast.error(message);
    };

    const uniqueLedgers = useMemo(
        () => [
            ...new Map(
                [...allLedgers, ...ledgers, ...bankLedgers].map((ledger) => [
                    String(ledger.id),
                    ledger,
                ])
            ).values(),
        ],
        [allLedgers, ledgers, bankLedgers]
    );

    const partyOptions = uniqueLedgers.filter(isPartyLedger);
    const bankOptions = uniqueLedgers.filter(isBankGroupLedger);
    const cashLedger = uniqueLedgers.find(isCashLedger);

    // Credit Card mode: allow Bank or Credit Card ledger.
    // Other receipt modes use Bank ledgers.
    const ledgerChoices = (item) =>
        item.mode === "Credit Card"
            ? uniqueLedgers.filter(
                (l) => isBankGroupLedger(l) || isCardLedger(l)
            )
            : bankOptions;

    const ledgerIdFor = (item) =>
        item.mode === "Cash"
            ? String(cashLedger?.id ?? "")
            : item.ledgerId;

    const sourceInvoices = useMemo(() => {
        if (against === "Sales Invoices") {
            return invoices;
        }

        if (against === "Debit Notes") {
            return purchaseReturns;
        }

        return [];
    }, [against, invoices, purchaseReturns]);

    const showInvoices = useMemo(() => {
        return sourceInvoices.filter((inv) => {
            return (
                num(inv.pending) > 0 &&
                (
                    !partyId ||
                    String(inv.partyId) === String(partyId)
                )
            );
        });
    }, [sourceInvoices, partyId]);

    const totalReceived = modes.reduce(
        (sum, item) => sum + num(item.amount),
        0
    );

    const totalAllocated = showInvoices.reduce(
        (sum, inv) => sum + num(settle[invoiceKey(inv)]),
        0
    );

    const unallocated =
        Math.round((totalReceived - totalAllocated) * 100) / 100 || 0;

    const notBalanced =
        against === "Sales Invoices" && unallocated !== 0;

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
    }, [totalReceived, totalAllocated]);

    const autoAllocate = () => {
        if (readOnly) return;

        if (!partyId) {
            setFieldErrors({ party: true });
            showError("Please select Customer / Ledger first.");
            return;
        }

        let left = totalReceived;
        const next = {};

        [...showInvoices]
            .sort((a, b) =>
                String(a.date).localeCompare(String(b.date))
            )
            .forEach((inv) => {
                const amount = Math.round(
                    Math.min(left, num(inv.pending)) * 100
                ) / 100;

                if (amount > 0) {
                    next[invoiceKey(inv)] = String(amount);
                    left -= amount;
                }
            });

        setSettle(next);
        setError("");
    };

    const updateMode = (key, changes) => {
        clearErrors(...Object.keys(changes).map((name) => `${name}-${key}`));
        setModes((current) =>
            current.map((m) =>
                m.key === key
                    ? { ...m, ...changes }
                    : m
            )
        );
    };

    const removeMode = (key) => {
        setModes((current) => {
            const remaining = current.filter(
                (m) => m.key !== key
            );

            return remaining.length
                ? remaining
                : [newMode()];
        });
    };

    const resetForm = () => {
        setAgainst("Sales Invoices");
        setPartyId("");
        setDate(todayISO());
        setRemark("");
        setSettle({});
        setModes([newMode()]);
        setError("");
        setFieldErrors({});
    };

    const handleCancel = () => {
        if (onCancel) {
            onCancel();
        } else {
            resetForm();
        }
    };

    // which inputs a server error message is about
    const serverFieldErrors = (message) => {
        const text = String(message).toLowerCase();
        const found = {};

        if (/voucher.*(exist|unique|required)|duplicate.*voucher/.test(text)) {
            found.vNo = true;
        }
        if (/party|customer/.test(text)) found.party = true;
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
        if (readOnly || saving) return;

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
            ...showInvoices.map((invoice) => `settle-${invoiceKey(invoice)}`)
        ];

        if (!partyId) fail("party", "Please select Customer / Ledger.");
        if (!date) fail("date", "Please enter Receipt Date as dd/mm/yy.");
        if (!vNo.trim()) fail("vNo", "Please enter Voucher No.");

        modes.forEach((row) => {
            if (num(row.amount) < 0) {
                fail(`amount-${row.key}`, "Amount cannot be negative.");
            }
        });
        if (totalReceived <= 0) fail(amountFields, "Please enter receipt amount.");

        showInvoices.forEach((invoice) => {
            const value = num(settle[invoiceKey(invoice)]);

            if (value < 0) {
                fail(`settle-${invoiceKey(invoice)}`, "Settle amount cannot be negative.");
            }
            if (value > num(invoice.pending)) {
                fail(
                    `settle-${invoiceKey(invoice)}`,
                    `Settle amount of invoice ${invoice.invoiceNo} is more than pending.`
                );
            }
        });

        if (totalReceived > 0 && notBalanced) {
            fail(
                balanceFields,
                `Unallocated Balance must be 0. It is ₹ ${money(unallocated)}.`
            );
        }
        if (totalReceived > 0 && totalAllocated > totalReceived) {
            fail(
                balanceFields,
                "Total allocated amount cannot be more than total received."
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
                        : "Please select Bank Ledger for every receipt mode."
                );
            }
        });

        setFieldErrors(invalid);
        if (firstError) {
            showError(firstError);
            return;
        }

        const party = partyOptions.find(
            (l) => String(l.id) === String(partyId)
        );

        const allocations = showInvoices
            .filter(
                (inv) =>
                    num(settle[invoiceKey(inv)]) > 0
            )
            .map((inv) => ({
                invoiceId:
                    inv.documentType === "SALE"
                        ? inv.id
                        : null,

                purchaseReturnId:
                    inv.documentType === "PURCHASE_RETURN"
                        ? inv.id
                        : null,

                documentType: inv.documentType,
                invoiceNo: inv.invoiceNo,
                amount: num(settle[invoiceKey(inv)]),
            }));

        const payload = {
            voucherNo: vNo.trim(),
            against,

            partyId,
            partyName: party?.name ?? "",

            bankLedgerId: ledgerIdFor(paidModes[0]),

            date,
            remark,

            modes: paidModes.map((m) => ({
                mode: m.mode,
                amount: num(m.amount),
                ref: m.ref,
                date: m.date,

                bank:
                    uniqueLedgers.find(
                        (l) => String(l.id) === String(ledgerIdFor(m))
                    )?.name ?? "",

                ledgerId: ledgerIdFor(m),
            })),

            allocations,

            totalReceived,
            totalAllocated,
            unallocated,
        };

        try {
            setSaving(true);

            const message = await onSave(payload);

            if (message) {
                setFieldErrors(serverFieldErrors(message));
                showError(message);
            }
        } catch (err) {
            setFieldErrors(serverFieldErrors(err.message));
            showError(err.message || "Unable to save receipt.");
        } finally {
            setSaving(false);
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

        return () =>
            window.removeEventListener("keydown", onKeyDown);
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
            e.currentTarget.querySelector(".rc-footer .rc-btn-primary")?.focus();
        }
    };

    return (
        <main className="rc-page" onKeyDown={handleEnterKey}>
            <header className="rc-header">
                <div className="rc-header-left">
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
                            color: "#475569",
                        }}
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

                    <div
                        className="rc-voucher-box"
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
                                    e.key === "Enter" && setEditingNo(false)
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

            <fieldset className="rc-fieldset" disabled={readOnly}>
                <section className="rc-top">
                    <div className="rc-field rc-against">
                        <label>Receipt Against *</label>

                        <select
                            value={against}
                            onChange={(e) => {
                                setFieldErrors({});
                                setAgainst(e.target.value);
                                setSettle({});
                                setError("");
                            }}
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
                            style={errorBorder(fieldErrors.party)}
                            onChange={(e) => {
                                clearErrors("party");
                                setPartyId(e.target.value);
                                setSettle({});
                            }}
                        >
                            <option value="">
                                Select Customer / Ledger...
                            </option>

                            {partyOptions.map((ledger) => (
                                <option
                                    key={ledger.id}
                                    value={ledger.id}
                                >
                                    {ledger.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="rc-field rc-date">
                        <label>Receipt Date *</label>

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

                    <div className="rc-field rc-remark">
                        <label>Master Remark</label>

                        <textarea
                            rows="3"
                            placeholder="Enter receipt remark..."
                            value={remark}
                            onChange={(e) => setRemark(e.target.value)}
                        />
                    </div>
                </section>

                <div className="rc-body">
                    {(against === "Sales Invoices" ||
                        against === "Debit Notes") && (

                        <section className="rc-card">
                            <div className="rc-card-head">
                                <h2>
                                    <IconClipboard />

                                    {against === "Sales Invoices"
                                        ? "1. Sales Invoice Knock-off"
                                        : "1. Purchase Return Knock-off"}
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
                                        <th>
                                            {against === "Debit Notes"
                                                ? "Debit Note No."
                                                : "Inv No."}
                                        </th>
                                        <th>Party Name</th>
                                        <th>Remark</th>
                                        <th className="rc-right">Total Amt</th>
                                        <th className="rc-right">Pending</th>
                                        <th>Due Date</th>
                                        <th>Days to Go</th>
                                        <th className="rc-right rc-settle-th">
                                            Settle Amt
                                        </th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {showInvoices.map((inv) => {
                                        const key = invoiceKey(inv);
                                        const dueDate = getInvoiceDueDate(inv);
                                        const daysToGo = getDaysToGo(dueDate);
                                        const isOverdue = daysToGo.startsWith("Overdue");

                                        return (
                                            <tr key={key}>
                                                <td>
                                                    {showDate(inv.date) || "—"}
                                                </td>

                                                <td className="rc-bold">
                                                    {inv.invoiceNo}
                                                </td>

                                                <td className="rc-link-text">
                                                    {inv.partyName}
                                                </td>

                                                <td className="rc-muted">
                                                    {inv.remark || "—"}
                                                </td>

                                                <td className="rc-right rc-bold">
                                                    ₹ {money(inv.total)}
                                                </td>

                                                <td className="rc-right rc-pending">
                                                    ₹ {money(inv.pending)}
                                                </td>

                                                <td className="rc-muted">
                                                    {showDate(dueDate) || "—"}
                                                </td>

                                                <td>
                                                    <span
                                                        className={
                                                            isOverdue
                                                                ? "rc-error"
                                                                : "rc-muted"
                                                        }
                                                    >
                                                        {daysToGo}
                                                    </span>
                                                </td>

                                                <td className="rc-right rc-settle-td">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max={inv.pending}
                                                        step="0.01"
                                                        placeholder="0.00"
                                                        value={settle[key] ?? ""}
                                                        style={errorBorder(fieldErrors[`settle-${key}`])}
                                                        onChange={(e) =>
                                                            setSettle((cur) => ({
                                                                ...cur,
                                                                [key]: e.target.value,
                                                            }))
                                                        }
                                                    />
                                                </td>
                                            </tr>
                                        );
                                    })}

                                    {showInvoices.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan="9"
                                                className="rc-empty"
                                            >
                                                {!partyId
                                                    ? "Select a Customer / Ledger Account to view pending records."
                                                    : against === "Debit Notes"
                                                        ? "No pending Purchase Return records found for this party."
                                                        : "No pending Sales Invoices found for this party."}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </section>
                    )}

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
                                    <th className="rc-right rc-amount-th">
                                        Amount
                                    </th>
                                    <th>Inst / Ref No.</th>
                                    <th>Inst Date</th>
                                    <th>Bank / Cash Ledger (DR)</th>
                                    <th className="rc-col-del">Del</th>
                                </tr>
                            </thead>

                            <tbody>
                                {modes.map((m, index) => (
                                    <tr key={m.key}>
                                        <td className="rc-col-no rc-muted">
                                            {index + 1}
                                        </td>

                                        <td>
                                            <select
                                                className="rc-cell rc-mode-select"
                                                value={m.mode}
                                                onChange={(e) =>
                                                    updateMode(m.key, {
                                                        mode: e.target.value,
                                                        ledgerId: "",
                                                        bank: "",
                                                    })
                                                }
                                            >
                                                {m.mode === "Card" && (
                                                    <option value="Card">Card</option>
                                                )}

                                                {receiptModes.map((name) => (
                                                    <option key={name} value={name}>
                                                        {name}
                                                    </option>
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
                                                style={errorBorder(fieldErrors[`amount-${m.key}`])}
                                                onChange={(e) =>
                                                    updateMode(m.key, {
                                                        amount: e.target.value,
                                                    })
                                                }
                                            />
                                        </td>

                                        <td>
                                            <input
                                                type="text"
                                                className="rc-cell"
                                                placeholder="REF NO."
                                                value={m.ref}
                                                onChange={(e) =>
                                                    updateMode(m.key, {
                                                        ref: e.target.value,
                                                    })
                                                }
                                            />
                                        </td>

                                        <td>
                                            <DateInput
                                                className="rc-cell"
                                                value={m.date}
                                                readOnly={readOnly}
                                                hasError={fieldErrors[`date-${m.key}`]}
                                                onChange={(value) =>
                                                    updateMode(m.key, {
                                                        date: value,
                                                    })
                                                }
                                            />
                                        </td>

                                        <td>
                                            <select
                                                className="rc-cell"
                                                value={ledgerIdFor(m)}
                                                style={errorBorder(fieldErrors[`ledgerId-${m.key}`])}
                                                disabled={m.mode === "Cash"}
                                                onChange={(e) =>
                                                    updateMode(m.key, {
                                                        ledgerId: e.target.value,
                                                    })
                                                }
                                            >
                                                <option value="">
                                                    Select Bank
                                                </option>

                                                {m.mode === "Cash" && cashLedger && (
                                                    <option value={cashLedger.id}>
                                                        {cashLedger.name}
                                                    </option>
                                                )}

                                                {ledgerChoices(m).map((l) => (
                                                    <option
                                                        key={l.id}
                                                        value={l.id}
                                                    >
                                                        {l.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </td>

                                        <td className="rc-col-del">
                                            {!readOnly && (
                                                <button
                                                    type="button"
                                                    className="rc-del-btn"
                                                    title="Remove row"
                                                    onClick={() =>
                                                        removeMode(m.key)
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
                            <div className="rc-add-row">
                                <button
                                    type="button"
                                    className="rc-btn-outline"
                                    onClick={() =>
                                        setModes((cur) => [
                                            ...cur,
                                            newMode(),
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

            <footer className="rc-footer">
                <div className="rc-footer-left">
                    <span className="rc-posting">
                        Ledger Posting Status:
                    </span>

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
                            <b className="rc-blue">
                                ₹ {money(totalAllocated)}
                            </b>
                        </div>

                        <div>
                            <span>Total Received:</span>
                            <b className="rc-green-text">
                                ₹ {money(totalReceived)}
                            </b>
                        </div>
                    </div>

                    {error ? (
                        <p className="rc-error">{error}</p>
                    ) : (
                        totalReceived <= 0 && (
                            <p className="rc-hint">
                                ENTER AMOUNT
                            </p>
                        )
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
                                disabled={saving}
                                onClick={handleSave}
                            >
                                {saving
                                    ? "Saving..."
                                    : mode === "edit"
                                        ? "Update (F2)"
                                        : "Save (F2)"}
                            </button>
                        </>
                    )}
                </div>
            </footer>
        </main>
    );
}

/* =====================================================
   RECEIPT MASTER
===================================================== */

const sortableColumns = {
    date: (r) => r.date,
    voucherNo: (r) => r.voucherNo,
    partyName: (r) => r.partyName,
    against: (r) => r.against,
};

/* =====================================================
   MAIN RECEIPT COMPONENT
===================================================== */

export default function Receipt() {
    const [receipts, setReceipts] = useState([]);
    const [deletedReceipts, setDeletedReceipts] = useState([]);

    const [masters, setMasters] = useState({
        ledgers: [],
        allLedgers: [],
        bankLedgers: [],
        invoices: [],
        purchaseReturns: [],
    });

    const [screen, setScreen] = useState({
        name: "list",
        mode: "add",
        record: null,
    });

    const [showDeleted, setShowDeleted] = useState(false);
    const [search, setSearch] = useState("");

    const [sort, setSort] = useState({
        key: null,
        dir: "asc",
    });

    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);

    const [receiptSettings, setReceiptSettings] = useState({
        receipt_prefix: "RCT-",
        receipt_start_sequence: 26001,
    });

    const loadData = async () => {
        // Do not call /apply-advances/ here.
        // The endpoint is unsupported and can return 405 Method Not Allowed.

        const [m, active, deleted] = await Promise.all([
            request("/masters/"),
            request("/"),
            request("/?deleted=1"),
        ]);

        console.log("RECEIPT MASTER DATA:", m);

        const salesData =
            m.invoices ||
            m.salesInvoices ||
            m.sales_invoices ||
            [];

        const returnData =
            m.purchaseReturns ||
            m.purchase_returns ||
            m.debitNotes ||
            m.debit_notes ||
            [];

        const normalizedSales = salesData.map((inv) =>
            normalizeInvoice(inv, "SALE")
        );

        const normalizedReturns = returnData.map((inv) =>
            normalizeInvoice(inv, "PURCHASE_RETURN")
        );

        setMasters({
            ledgers: m.ledgers || [],
            allLedgers: m.allLedgers || m.all_ledgers || [],
            bankLedgers: m.bankLedgers || m.bank_ledgers || [],
            invoices: normalizedSales,
            purchaseReturns: normalizedReturns,
        });

        const normalizeReceipt = (receipt) => ({
            ...receipt,

            voucherNo:
                receipt.voucherNo ||
                receipt.voucher_no ||
                "",

            partyId:
                receipt.partyId ??
                receipt.party_id ??
                receipt.party ??
                "",

            partyName:
                receipt.partyName ||
                receipt.party_name ||
                "",

            bankLedgerId:
                receipt.bankLedgerId ??
                receipt.bank_ledger_id ??
                receipt.bank ??
                "",

            totalReceived: num(
                receipt.totalReceived ??
                receipt.total_received
            ),

            totalAllocated: num(
                receipt.totalAllocated ??
                receipt.total_allocated
            ),

            unallocated: num(
                receipt.unallocated ??
                (
                    num(receipt.totalReceived ?? receipt.total_received) -
                    num(receipt.totalAllocated ?? receipt.total_allocated)
                )
            ),

            allocations: (receipt.allocations || []).map((a) => ({
                ...a,

                invoiceId:
                    a.invoiceId ??
                    a.invoice_id ??
                    null,

                purchaseReturnId:
                    a.purchaseReturnId ??
                    a.purchase_return_id ??
                    null,

                amount: num(a.amount),
            })),

            modes: receipt.modes || [],
        });

        setReceipts(
            (active.receipts || []).map(normalizeReceipt)
        );

        setDeletedReceipts(
            (deleted.receipts || []).map(normalizeReceipt)
        );
    };

    useEffect(() => {
        loadData().catch((err) => {
            console.error("Receipt Load Error:", err);
            toast.error(err.message || "Unable to load receipt data.");
        });
    }, []);

    useEffect(() => {
        fetch(
            "http://127.0.0.1:8000/api/settings/receipt-voucher/",
            {
                headers: authHeaders(),
            }
        )
            .then((res) => {
                if (!res.ok) {
                    throw new Error("Unable to load Receipt settings");
                }

                return res.json();
            })
            .then((data) => {
                if (data.success && data.settings) {
                    setReceiptSettings(data.settings);
                }
            })
            .catch((err) => {
                console.error("Receipt settings:", err);
                toast.error("Unable to load Receipt settings.");
            });
    }, []);

    const paidByInvoice = (excludeId = null) => {
        const paid = {};

        receipts
            .filter((receipt) =>
                String(receipt.id) !== String(excludeId)
            )
            .forEach((receipt) => {
                (receipt.allocations || []).forEach((a) => {
                    const type = allocationDocumentType(a, receipt);

                    const id =
                        a.invoiceId ??
                        a.invoice_id ??
                        a.purchaseReturnId ??
                        a.purchase_return_id;

                    if (id == null) return;

                    const key = `${type}-${id}`;

                    paid[key] =
                        (paid[key] || 0) + num(a.amount);
                });
            });

        return paid;
    };

    const invoicesWithPending = (excludeId = null) => {
        const paid = paidByInvoice(excludeId);

        return masters.invoices.map((inv) => {
            const key = invoiceKey(inv);

            return {
                ...inv,
                pending: Math.max(
                    0,
                    num(inv.total) - num(paid[key])
                ),
            };
        });
    };

    const purchaseReturnsWithPending = (excludeId = null) => {
        const paid = paidByInvoice(excludeId);

        return masters.purchaseReturns.map((inv) => {
            const key = invoiceKey(inv);

            return {
                ...inv,
                pending: Math.max(
                    0,
                    num(inv.total) - num(paid[key])
                ),
            };
        });
    };

    const summary = useMemo(() => {
        const paid = {};

        receipts.forEach((receipt) => {
            (receipt.allocations || []).forEach((a) => {
                const type = allocationDocumentType(a, receipt);

                const id =
                    a.invoiceId ??
                    a.invoice_id ??
                    a.purchaseReturnId ??
                    a.purchase_return_id;

                if (id == null) return;

                const key = `${type}-${id}`;

                paid[key] =
                    (paid[key] || 0) + num(a.amount);
            });
        });

        let overdue = 0;
        let partial = 0;

        masters.invoices.forEach((inv) => {
            const done = num(paid[invoiceKey(inv)]);

            const pending = Math.max(
                0,
                num(inv.total) - done
            );

            overdue += pending;

            if (done > 0 && pending > 0) {
                partial += pending;
            }
        });

        return {
            overdue,
            partial,

            advances: receipts.reduce(
                (sum, p) => sum + num(p.unallocated),
                0
            ),

            totalReceived: receipts.reduce(
                (sum, p) => sum + num(p.totalReceived),
                0
            ),
        };
    }, [receipts, masters]);

    const visibleReceipts = useMemo(() => {
        const source = showDeleted
            ? deletedReceipts
            : receipts;

        let rows = source.filter((item) =>
            `${item.voucherNo} ${item.partyName}`
                .toLowerCase()
                .includes(search.toLowerCase())
        );

        Object.entries(columnFilters).forEach(([key, text]) => {
            if (!text) return;

            rows = rows.filter((item) =>
                String(
                    key === "date"
                        ? showDate(item.date)
                        : sortableColumns[key](item)
                )
                    .toLowerCase()
                    .includes(text.toLowerCase())
            );
        });

        if (sort.key) {
            const getValue = sortableColumns[sort.key];

            rows = [...rows].sort((a, b) => {
                const result = String(
                    getValue(a) ?? ""
                ).localeCompare(
                    String(getValue(b) ?? ""),
                    undefined,
                    { numeric: true }
                );

                return sort.dir === "asc"
                    ? result
                    : -result;
            });
        }

        return rows;
    }, [
        receipts,
        deletedReceipts,
        search,
        showDeleted,
        columnFilters,
        sort,
    ]);

    const toggleSort = (key) => {
        setSort((cur) =>
            cur.key === key
                ? {
                    key,
                    dir: cur.dir === "asc"
                        ? "desc"
                        : "asc",
                }
                : {
                    key,
                    dir: "asc",
                }
        );
    };

    const getNextNo = () => {
        const highest = [
            ...receipts,
            ...deletedReceipts,
        ].reduce((max, item) => {
            const n =
                parseInt(
                    String(item.voucherNo).replace(/\D/g, ""),
                    10
                ) || 0;

            return Math.max(max, n);
        }, Number(
            receiptSettings.receipt_start_sequence || 26001
        ) - 1);

        return `${receiptSettings.receipt_prefix || "RCT-"}${highest + 1}`;
    };

    const goList = () => {
        setScreen({
            name: "list",
            mode: "add",
            record: null,
        });
    };

    const openAdd = () => {
        setScreen({
            name: "entry",
            mode: "add",
            record: null,
        });
    };

    const openEdit = (item) => {
        setScreen({
            name: "entry",
            mode: "edit",
            record: item,
        });
    };

    const openView = (item) => {
        setScreen({
            name: "entry",
            mode: "view",
            record: item,
        });
    };

    const handleSave = async (payload) => {
        const editing = screen.mode === "edit";

        try {
            await request(
                editing
                    ? `/${screen.record.id}/`
                    : "/",
                {
                    method: editing ? "PUT" : "POST",
                    body: JSON.stringify(payload),
                }
            );

            await loadData();

            toast.success(
                editing
                    ? "Receipt updated successfully."
                    : "Receipt saved successfully."
            );

            goList();

            return undefined;
        } catch (err) {
            console.error("Save Receipt Error:", err);

            return err.message || "Unable to save receipt.";
        }
    };

    const runAction = async (url, method, actionType) => {
        try {
            await request(url, { method });
            await loadData();

            if (actionType === "delete") {
                toast.success("Receipt moved to Deleted Receipts.");
            } else if (actionType === "restore") {
                toast.success("Receipt restored successfully.");
            } else if (actionType === "permanent") {
                toast.success("Receipt permanently deleted.");
            }
        } catch (err) {
            console.error("Receipt Action Error:", err);
            toast.error(err.message || "Unable to complete receipt action.");
        }
    };

    const deleteReceipt = (item) => {
        if (
            !window.confirm(
                `Move voucher "${item.voucherNo}" to Deleted Receipts?`
            )
        ) {
            return;
        }

        runAction(`/${item.id}/`, "DELETE", "delete");
    };

    const restoreReceipt = (item) => {
        runAction(`/${item.id}/restore/`, "POST", "restore");
    };

    const permanentlyDelete = (item) => {
        if (
            !window.confirm(
                `Permanently delete voucher "${item.voucherNo}"?`
            )
        ) {
            return;
        }

        runAction(
            `/${item.id}/?permanent=1`,
            "DELETE",
            "permanent"
        );
    };

    const toggleDeleted = () => {
        setShowDeleted((cur) => !cur);
        setSearch("");
        setOpenFilter(null);
    };

    const statusOf = (item) =>
        num(item.unallocated) > 0
            ? "ADVANCE"
            : "ALLOCATED";

    const renderSortableTh = (label, key) => (
        <th key={key}>
            <div className="rc-th-inner">
                <span>{label}</span>

                <div className="rc-th-tools">
                    <button
                        type="button"
                        className={`rc-th-btn ${
                            columnFilters[key] ? "active" : ""
                        }`}
                        title="Filter"
                        onClick={() =>
                            setOpenFilter((cur) =>
                                cur === key ? null : key
                            )
                        }
                    >
                        <IconFilter />
                    </button>

                    <button
                        type="button"
                        className={`rc-th-btn ${
                            sort.key === key ? "active" : ""
                        } ${
                            sort.key === key &&
                            sort.dir === "desc"
                                ? "desc"
                                : ""
                        }`}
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
                            setColumnFilters((cur) => ({
                                ...cur,
                                [key]: e.target.value,
                            }))
                        }
                        onKeyDown={(e) =>
                            e.key === "Enter" &&
                            setOpenFilter(null)
                        }
                    />
                </div>
            )}
        </th>
    );

    if (screen.name === "entry") {
        return (
            <ReceiptEntry
                key={`${screen.mode}-${screen.record?.id ?? "new"}`}
                mode={screen.mode}
                data={screen.record}
                voucherNo={getNextNo()}

                invoices={invoicesWithPending(
                    screen.record?.id ?? null
                )}

                purchaseReturns={purchaseReturnsWithPending(
                    screen.record?.id ?? null
                )}

                ledgers={masters.ledgers}
                allLedgers={masters.allLedgers}
                bankLedgers={masters.bankLedgers}

                onSave={handleSave}
                onCancel={goList}
            />
        );
    }

    return (
        <main className="rc-list-page">
            <header className="rc-toolbar">
                <div className="rc-toolbar-left">
                    <h1>
                        {showDeleted
                            ? "Deleted Receipts"
                            : "Receipt Master"}
                    </h1>

                    {!showDeleted && (
                        <button
                            className="rc-btn rc-btn-primary"
                            onClick={openAdd}
                        >
                            <IconPlus />
                            New Voucher
                        </button>
                    )}

                    <button
                        className="rc-btn rc-btn-outline-danger"
                        onClick={toggleDeleted}
                    >
                        {showDeleted
                            ? <IconRestore />
                            : <IconTrash />}

                        {showDeleted
                            ? "Active Receipts"
                            : "Deleted Receipts"}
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

            <section className="rc-cards">
                <div className="rc-summary red">
                    <span>OVERDUE RECEIVABLES</span>
                    <strong>
                        ₹ {money(summary.overdue)}
                    </strong>
                </div>

                <div className="rc-summary blue">
                    <span>PARTIALLY RECEIVED</span>
                    <strong>
                        ₹ {money(summary.partial)}
                    </strong>
                </div>

                <div className="rc-summary purple">
                    <span>UNALLOCATED ADVANCES</span>
                    <strong>
                        ₹ {money(summary.advances)}
                    </strong>
                </div>

                <div className="rc-summary green">
                    <span>TOTAL RECEIVED</span>
                    <strong>
                        ₹ {money(summary.totalReceived)}
                    </strong>
                </div>
            </section>

            <div className="rc-table-wrap">
                <table className="rc-list-table">
                    <thead>
                        <tr>
                            {renderSortableTh("Date", "date")}

                            {renderSortableTh(
                                "Voucher No.",
                                "voucherNo"
                            )}

                            {renderSortableTh(
                                "Customer / Ledger",
                                "partyName"
                            )}

                            {renderSortableTh(
                                "Against",
                                "against"
                            )}

                            <th>Amount</th>
                            <th>Allocated</th>
                            <th>Status</th>

                            <th className="rc-action-col">
                                View
                            </th>

                            {!showDeleted && (
                                <th className="rc-action-col">
                                    Edit
                                </th>
                            )}

                            <th className="rc-action-col">
                                {showDeleted
                                    ? "Restore"
                                    : "Delete"}
                            </th>
                        </tr>
                    </thead>

                    <tbody>
                        {visibleReceipts.map((item) => (
                            <tr key={item.id}>
                                <td className="rc-muted">
                                    {showDate(item.date)}
                                </td>

                                <td className="rc-bold">
                                    {item.voucherNo}
                                </td>

                                <td>
                                    <button
                                        className="rc-link"
                                        onClick={() => openView(item)}
                                    >
                                        {item.partyName}
                                    </button>
                                </td>

                                <td className="rc-muted">
                                    {item.against}
                                </td>

                                <td className="rc-bold">
                                    ₹ {money(item.totalReceived)}
                                </td>

                                <td className="rc-muted">
                                    ₹ {money(item.totalAllocated)}
                                </td>

                                <td>
                                    <span
                                        className={`rc-status ${
                                            statusOf(item).toLowerCase()
                                        }`}
                                    >
                                        {statusOf(item)}
                                    </span>
                                </td>

                                <td className="rc-action-col">
                                    <button
                                        className="rc-icon-btn"
                                        title="View"
                                        onClick={() => openView(item)}
                                    >
                                        <IconEye />
                                    </button>
                                </td>

                                {!showDeleted && (
                                    <td className="rc-action-col">
                                        <button
                                            className="rc-icon-btn"
                                            title="Edit"
                                            onClick={() => openEdit(item)}
                                        >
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
                                                onClick={() =>
                                                    restoreReceipt(item)
                                                }
                                            >
                                                <IconRestore />
                                            </button>

                                            <button
                                                className="rc-icon-btn danger"
                                                title="Permanently Delete"
                                                onClick={() =>
                                                    permanentlyDelete(item)
                                                }
                                            >
                                                <IconTrash />
                                            </button>
                                        </>
                                    ) : (
                                        <button
                                            className="rc-icon-btn danger"
                                            title="Delete"
                                            onClick={() =>
                                                deleteReceipt(item)
                                            }
                                        >
                                            <IconTrash />
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}

                        {visibleReceipts.length === 0 && (
                            <tr>
                                <td
                                    colSpan={showDeleted ? 9 : 10}
                                    className="rc-empty"
                                >
                                    No receipt vouchers found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <footer className="rc-list-footer">
                <span>
                    Showing {visibleReceipts.length} records
                </span>

                <div>
                    <span>
                        Total Received:{" "}
                        <b className="rc-green-text">
                            ₹ {money(summary.totalReceived)}
                        </b>
                    </span>

                    <span>
                        Total Allocated:{" "}
                        <b>
                            ₹ {money(
                                receipts.reduce(
                                    (sum, r) =>
                                        sum + num(r.totalAllocated),
                                    0
                                )
                            )}
                        </b>
                    </span>
                </div>
            </footer>
        </main>
    );
}