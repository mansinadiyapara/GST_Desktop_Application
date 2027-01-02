import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import "../css/ExpenseMaster.css";

/* =====================================================
   EXPENSE MASTER
===================================================== */

const API = "http://127.0.0.1:8000/expense";

const authHeaders = () => {
    const token = localStorage.getItem("access");
    const company = JSON.parse(localStorage.getItem("openedCompany") || "null");

    return {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(company && { "X-Company-ID": String(company.id) })
    };
};

const request = async (url, options = {}) => {
    const res = await fetch(`${API}${url}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...authHeaders(),
            ...options.headers
        }
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.success) {
        throw new Error(data.message || "Server error");
    }

    return data;
};

const paymentModes = ["Cash", "Bank Transfer", "UPI", "Card", "Cheque"];
const gstRates = [0, 5, 12, 18, 28];

const isCashLedger = (ledger) => {
    const name = String(ledger.name || "").trim().toLowerCase();
    const text = `${name} ${ledger.group_name ?? ledger.groupName ?? ""}`.toLowerCase();

    return name === "cash" || (/cash/.test(text) && !/bank|credit/.test(text));
};

const todayISO = () => {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10);
};

const formatDate = (iso) => {
    if (!iso) return "";
    const [y, m, d] = iso.slice(0, 10).split("-");
    return `${d}/${m}/${y.slice(2)}`;
};

const parseDate = (text) => {
    const match = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
    if (!match) return "";

    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = match[3].length === 2
        ? 2000 + Number(match[3])
        : Number(match[3]);

    const d = new Date(year, month - 1, day);

    if (
        d.getFullYear() !== year ||
        d.getMonth() !== month - 1 ||
        d.getDate() !== day
    ) return "";

    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
};

const round = (value) =>
    Math.round((value + Number.EPSILON) * 100) / 100;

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

const newPayLine = (amount = "", date = "") => ({
    key: Date.now() + Math.random(),
    mode: "Cash",
    ledgerId: "",
    amount,
    ref: "",
    date
});

const lineTotal = (line) =>
    round(num(line.taxable) + round((num(line.taxable) * num(line.gst)) / 100));

const fromApi = (e) => ({
    ...e,
    vendor: e.paidTo,
    lines: (e.lines || []).map((l) => ({
        category: String(l.ledgerId),
        desc: l.description,
        taxable: String(l.taxable),
        gst: l.gstRate,
        key: Math.random()
    })),
    payLines: (e.payments || []).map((x) => ({
        ...x,
        ledgerId: String(x.ledgerId),
        amount: String(x.amount),
        key: Math.random()
    })),
    primaryLedger:
        (e.lines?.[0]?.ledgerName ?? "") +
        (e.lines?.length > 1 ? ` +${e.lines.length - 1}` : ""),
    totalExpense: e.total,
    totalPaid: (e.payments || []).reduce((s, x) => s + num(x.amount), 0),
    cashPaid: (e.payments || [])
        .filter((x) => x.mode === "Cash")
        .reduce((s, x) => s + num(x.amount), 0),
    bankPaid: (e.payments || [])
        .filter((x) => x.mode !== "Cash")
        .reduce((s, x) => s + num(x.amount), 0)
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

const IconBack = () => (
    <svg {...svgProps}><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
);

const IconCalendar = () => (
    <svg {...svgProps} width={15} height={15}>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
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

const IconClose = () => (
    <svg {...svgProps} width={14} height={14}>
        <path d="M18 6L6 18M6 6l12 12" />
    </svg>
);

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

/* =====================================================
   DATE INPUT
===================================================== */

function DateInput({ value, onChange, className, hasError }) {
    const [text, setText] = useState(formatDate(value));
    const pickerRef = useRef(null);

    useEffect(() => {
        setText(formatDate(value));
    }, [value]);

    const invalid = !parseDate(text);

    const handleType = (typed) => {
        setText(typed);
        const iso = parseDate(typed);
        if (iso) onChange(iso);
    };

    const handlePick = (iso) => {
        if (!iso) return;
        setText(formatDate(iso));
        onChange(iso);
    };

    return (
        <div style={{ display: "flex", alignItems: "center", gap: 4, position: "relative" }}>
            <input
                type="text"
                className={className}
                placeholder="dd/mm/yy"
                maxLength={10}
                value={text}
                aria-invalid={invalid}
                style={{
                    flex: 1,
                    minWidth: 0,
                    ...(invalid && { borderColor: "#dc2626" }),
                    ...errorBorder(hasError)
                }}
                onChange={(e) => handleType(e.target.value)}
                onBlur={() => !invalid && setText(formatDate(parseDate(text)))}
            />

            <button
                type="button"
                title="Open calendar"
                style={{ background: "none", border: 0, padding: 4, cursor: "pointer" }}
                onClick={() => pickerRef.current?.showPicker?.()}
            >
                <IconCalendar />
            </button>

            <input
                ref={pickerRef}
                type="date"
                tabIndex={-1}
                aria-hidden="true"
                value={value}
                onChange={(e) => handlePick(e.target.value)}
                style={{
                    position: "absolute",
                    right: 0,
                    bottom: 0,
                    width: 0,
                    minWidth: 0,
                    height: 0,
                    padding: 0,
                    border: 0,
                    opacity: 0
                }}
            />
        </div>
    );
}

/* =====================================================
   EXPENSE ENTRY
===================================================== */

function ExpenseEntry({ mode = "add", data = null, masters, onSave, onCancel }) {
    const {
        expenseLedgers = [],
        bankLedgers = [],
        nextVoucherNo: voucherNo
    } = masters;

    const [saving, setSaving] = useState(false);
    const readOnly = mode === "view";

    const title =
        mode === "view"
            ? "View Expense Voucher"
            : mode === "edit"
                ? "Edit Expense Voucher"
                : "Record Expense Voucher";

    const [date, setDate] = useState(data?.date ?? todayISO());
    const [vendor, setVendor] = useState(data?.vendor ?? "");
    const [billNo, setBillNo] = useState(data?.billNo ?? "");
    const [remark, setRemark] = useState(data?.remark ?? "");
    const [vNo, setVNo] = useState(data?.voucherNo ?? voucherNo ?? "");
    const [editingNo, setEditingNo] = useState(false);

    const [lines, setLines] = useState(
        data?.lines?.length
            ? data.lines.map((l) => ({ ...l, key: Math.random() }))
            : [newLine()]
    );

    const [payLines, setPayLines] = useState(
        data?.payLines?.length
            ? data.payLines.map((p) => ({ ...p, key: Math.random() }))
            : []
    );

    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});

    const clearErrors = (...names) =>
        setFieldErrors((current) => {
            const next = { ...current };
            names.forEach((name) => delete next[name]);
            return next;
        });

    const cashLedgers = bankLedgers.filter(isCashLedger);
    const otherLedgers = bankLedgers.filter((l) => !isCashLedger(l));

    const ledgerIdFor = (p) => {
        if (p.mode !== "Cash") return p.ledgerId;

        const saved = cashLedgers.find(
            (l) => String(l.id) === String(p.ledgerId)
        );

        return String((saved ?? cashLedgers[0])?.id ?? "");
    };

    const totalExpense = round(
        lines.reduce((sum, l) => sum + lineTotal(l), 0)
    );

    const totalPaid = round(
        payLines.reduce((sum, p) => sum + num(p.amount), 0)
    );

    // "paid more than expense" depends on the totals
    useEffect(() => {
        setFieldErrors((current) =>
            Object.fromEntries(
                Object.entries(current).filter(
                    ([name]) => !name.startsWith("amount-")
                )
            )
        );
    }, [totalPaid, totalExpense]);

    const newPayDate = mode === "edit" ? todayISO() : "";

    const accounting =
        totalExpense <= 0
            ? { text: "Empty Voucher", cls: "empty" }
            : totalPaid <= 0
                ? { text: "Unpaid / Payable", cls: "unpaid" }
                : totalPaid < totalExpense
                    ? { text: "Partially Paid", cls: "partial" }
                    : { text: "Fully Paid", cls: "paid" };

    const updateLine = (key, changes) => {
        clearErrors(...Object.keys(changes).map((name) => `${name}-${key}`));
        setLines((cur) =>
            cur.map((l) => l.key === key ? { ...l, ...changes } : l)
        );
    };

    const removeLine = (key) =>
        setLines((cur) => {
            const rest = cur.filter((l) => l.key !== key);
            return rest.length ? rest : [newLine()];
        });

    const updatePay = (key, changes) => {
        clearErrors(...Object.keys(changes).map((name) => `${name}-${key}`));
        setPayLines((cur) =>
            cur.map((p) => p.key === key ? { ...p, ...changes } : p)
        );
    };

    const removePay = (key) =>
        setPayLines((cur) => cur.filter((p) => p.key !== key));

    /* PAY FULL */

    const payFull = () => {
        if (totalExpense <= 0) {
            const message = "Enter expense amount first.";
            setFieldErrors({ [`taxable-${lines[0].key}`]: true });
            setError(message);
            toast.error(message);
            return;
        }

        setError("");

        const left = round(totalExpense - totalPaid);

        if (left > 0) {
            setPayLines((cur) => [
                ...cur,
                newPayLine(String(left), newPayDate)
            ]);

            toast.success("Full expense amount added to payment.");
        } else {
            toast.info("Expense is already fully paid.");
        }
    };

    const resetForm = () => {
        setDate(todayISO());
        setVendor("");
        setBillNo("");
        setRemark("");
        setLines([newLine()]);
        setPayLines([]);
        setError("");
        setFieldErrors({});
    };

    const handleCancel = () => {
        if (onCancel) onCancel();
        else resetForm();
    };

    // which inputs a server error message is about
    const serverFieldErrors = (message) => {
        const text = String(message).toLowerCase();
        const found = {};

        if (/voucher.*(exist|unique|required)|duplicate.*voucher/.test(text)) {
            found.vNo = true;
        }
        if (/paid to|vendor/.test(text)) found.party = true;
        if (/\bdate\b/.test(text)) found.date = true;

        if (/bank|cash|credit card|limit/.test(text)) {
            const named = payLines.filter((row) => {
                const name = bankLedgers.find(
                    (ledger) => String(ledger.id) === String(ledgerIdFor(row))
                )?.name;

                return name && text.includes(name.toLowerCase());
            });

            (named.length ? named : payLines).forEach((row) => {
                found[`ledgerId-${row.key}`] = true;
            });
        }

        return found;
    };

    /* SAVE */

    const handleSave = async () => {
        if (readOnly || saving) return;

        const showError = (message) => {
            setError(message);
            toast.error(message);
        };

        const invalid = {};
        let firstError = "";
        const fail = (fields, message) => {
            [].concat(fields).forEach((field) => {
                invalid[field] = true;
            });
            firstError ||= message;
        };

        // the date box marks itself when the text is not a date
        if (document.querySelector('.ex-page [aria-invalid="true"]')) {
            fail([], "Enter dates as dd/mm/yy.");
        }
        if (!date) fail("date", "Please select Expense Date.");
        if (!vNo.trim()) fail("vNo", "Please enter Voucher No.");

        const filled = lines.filter((l) => l.category || num(l.taxable) !== 0);

        if (filled.length === 0) {
            fail(
                [`category-${lines[0].key}`, `taxable-${lines[0].key}`],
                "Please add at least one expense line."
            );
        }

        filled.forEach((l) => {
            const message = "Each expense line needs a Category and a Taxable Amount.";

            if (!l.category) fail(`category-${l.key}`, message);
            if (!(num(l.taxable) > 0)) fail(`taxable-${l.key}`, message);
        });

        payLines.forEach((p) => {
            if (num(p.amount) < 0) {
                fail(`amount-${p.key}`, "Paid amount cannot be negative.");
            }
        });

        const paid = payLines.filter((p) => num(p.amount) > 0);

        if (totalPaid > totalExpense + 0.005) {
            fail(
                paid.map((p) => `amount-${p.key}`),
                "Total paid cannot be more than total expense."
            );
        }

        paid.forEach((p) => {
            if (!ledgerIdFor(p)) {
                fail(
                    `ledgerId-${p.key}`,
                    p.mode === "Cash"
                        ? "Cash ledger not found. Please create it in Ledger Master."
                        : "Select Bank in every payment line."
                );
            }
        });

        setFieldErrors(invalid);
        if (firstError) {
            showError(firstError);
            return;
        }

        const payload = {
            voucherNo: vNo.trim(),
            date,
            paidTo: vendor,
            billNo,
            remark,
            lines: filled.map((l) => ({
                ledgerId: l.category,
                description: l.desc,
                taxable: l.taxable,
                gstRate: l.gst
            })),
            payments: paid.map((p) => ({
                ledgerId: ledgerIdFor(p),
                mode: p.mode,
                amount: p.amount,
                ref: p.ref,
                date: p.date || date
            }))
        };

        setError("");
        setSaving(true);

        try {
            const message = await onSave(payload);

            if (message) {
                setFieldErrors(serverFieldErrors(message));
                setError(message);
                toast.error(message);
            } else {
                toast.success(
                    mode === "edit"
                        ? "Expense updated successfully."
                        : "Expense saved successfully."
                );
            }
        } catch (err) {
            const message = err.message || "Unable to save expense.";
            setFieldErrors(serverFieldErrors(message));
            setError(message);
            toast.error(message);
        } finally {
            setSaving(false);
        }
    };

    /* F2 = SAVE */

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

    // Enter = go to the next field
    const handleEnterKey = (e) => {
        const current = e.target;

        // buttons keep their normal Enter, Shift+Enter makes a new line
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
            e.currentTarget.querySelector(".ex-footer .ex-btn-primary")?.focus();
        }
    };

    return (
        <main className="ex-page" onKeyDown={handleEnterKey}>
            {/* HEADER (outside fieldset so Back also works in View) */}

            <header className="ex-header">
                <div className="ex-header-left">
                    <button
                        type="button"
                        className="ex-btn ex-btn-light"
                        onClick={handleCancel}
                    >
                        <IconBack />
                        Back
                    </button>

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
                        <strong
                            className="ex-voucher-box"
                            style={errorBorder(fieldErrors.vNo)}
                        >
                            {vNo}
                        </strong>
                    )}

                    {!readOnly && (
                        <button
                            type="button"
                            className="ex-edit-link"
                            onClick={() => setEditingNo(true)}
                        >
                            Edit
                        </button>
                    )}
                </div>
            </header>

            <fieldset className="ex-fieldset" disabled={readOnly}>
                <section className="ex-top">
                    <div className="ex-field ex-date">
                        <label>Expense Date *</label>
                        <DateInput
                            value={date}
                            hasError={fieldErrors.date}
                            onChange={(value) => {
                                clearErrors("date");
                                setDate(value);
                            }}
                        />
                    </div>

                    <div className="ex-field ex-grow-2">
                        <label>Paid To / Vendor / Beneficiary</label>

                        <select
                            className="ex-input"
                            value={vendor}
                            style={errorBorder(fieldErrors.party)}
                            onChange={(e) => {
                                clearErrors("party");
                                setVendor(e.target.value);
                            }}
                        >
                            <option value="">Select Ledger...</option>

                            {vendor &&
                                !expenseLedgers.some((l) => l.name === vendor) && (
                                    <option value={vendor}>{vendor}</option>
                                )}

                            {expenseLedgers.map((l) => (
                                <option key={l.id} value={l.name}>
                                    {l.name}
                                </option>
                            ))}
                        </select>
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
                    {/* EXPENSE PARTICULARS */}

                    <section className="ex-card">
                        <div className="ex-card-head">
                            <h2>1. Expense Particulars &amp; Classification</h2>

                            {!readOnly && (
                                <button
                                    type="button"
                                    className="ex-btn-soft"
                                    onClick={() =>
                                        setLines((cur) => [...cur, newLine()])
                                    }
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
                                    <th className="ex-right ex-col-taxable">
                                        Taxable Amt (₹) *
                                    </th>
                                    <th className="ex-col-gst">GST Rate</th>
                                    <th className="ex-right ex-col-total">
                                        Total (Inc. Tax)
                                    </th>
                                    <th className="ex-col-action">Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {lines.map((line, index) => (
                                    <tr key={line.key}>
                                        <td className="ex-col-no ex-muted">
                                            {index + 1}
                                        </td>

                                        <td>
                                            <select
                                                className="ex-input"
                                                value={line.category}
                                                style={errorBorder(fieldErrors[`category-${line.key}`])}
                                                onChange={(e) =>
                                                    updateLine(line.key, {
                                                        category: e.target.value
                                                    })
                                                }
                                            >
                                                <option value="">
                                                    Select Category...
                                                </option>

                                                {expenseLedgers.map((l) => (
                                                    <option key={l.id} value={l.id}>
                                                        {l.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </td>

                                        <td>
                                            <input
                                                type="text"
                                                className="ex-input"
                                                placeholder="Description / details..."
                                                value={line.desc}
                                                onChange={(e) =>
                                                    updateLine(line.key, {
                                                        desc: e.target.value
                                                    })
                                                }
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
                                                style={errorBorder(fieldErrors[`taxable-${line.key}`])}
                                                onChange={(e) =>
                                                    updateLine(line.key, {
                                                        taxable: e.target.value
                                                    })
                                                }
                                            />
                                        </td>

                                        <td className="ex-col-gst">
                                            <select
                                                className="ex-input"
                                                value={line.gst}
                                                onChange={(e) =>
                                                    updateLine(line.key, {
                                                        gst: Number(e.target.value)
                                                    })
                                                }
                                            >
                                                {gstRates.map((rate) => (
                                                    <option key={rate} value={rate}>
                                                        {rate}% GST
                                                    </option>
                                                ))}
                                            </select>
                                        </td>

                                        <td className="ex-right ex-blue-bold">
                                            ₹ {money(lineTotal(line))}
                                        </td>

                                        <td className="ex-col-action">
                                            {!readOnly && (
                                                <button
                                                    type="button"
                                                    className="ex-x-btn"
                                                    title="Remove line"
                                                    onClick={() =>
                                                        removeLine(line.key)
                                                    }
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

                    {/* PAYMENT SECTION */}

                    <section className="ex-card">
                        <div className="ex-card-head">
                            <h2>
                                2. Payment &amp; Settlement (Paid Out)
                                <small>
                                    (Leave blank if unpaid / credit payable)
                                </small>
                            </h2>

                            {!readOnly && (
                                <div className="ex-head-actions">
                                    <button
                                        type="button"
                                        className="ex-btn-soft ex-btn-green"
                                        onClick={payFull}
                                    >
                                        Pay Full in 1-Click
                                    </button>

                                    <button
                                        type="button"
                                        className="ex-btn-soft"
                                        onClick={() =>
                                            setPayLines((cur) => [
                                                ...cur,
                                                newPayLine("", newPayDate)
                                            ])
                                        }
                                    >
                                        + Add Payment Line
                                    </button>
                                </div>
                            )}
                        </div>

                        {payLines.length === 0 ? (
                            <p className="ex-empty-note">
                                No immediate payment recorded — voucher will be
                                booked as Unpaid / Payable.
                            </p>
                        ) : (
                            <table className="ex-table">
                                <thead>
                                    <tr>
                                        <th className="ex-col-no">#</th>
                                        <th>Payment Mode</th>
                                        <th>Paid From (Bank / Cash)</th>
                                        <th>Ref / Cheque No.</th>
                                        <th>Date</th>
                                        <th className="ex-right ex-col-taxable">
                                            Amount (₹)
                                        </th>
                                        <th className="ex-col-action">Action</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {payLines.map((p, index) => (
                                        <tr key={p.key}>
                                            <td className="ex-col-no ex-muted">
                                                {index + 1}
                                            </td>

                                            <td>
                                                <select
                                                    className="ex-input"
                                                    value={p.mode}
                                                    onChange={(e) =>
                                                        updatePay(p.key, {
                                                            mode: e.target.value,
                                                            ledgerId: ""
                                                        })
                                                    }
                                                >
                                                    {paymentModes.map((name) => (
                                                        <option key={name} value={name}>
                                                            {name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>

                                            <td>
                                                <select
                                                    className="ex-input"
                                                    value={ledgerIdFor(p)}
                                                    style={errorBorder(fieldErrors[`ledgerId-${p.key}`])}
                                                    disabled={p.mode === "Cash"}
                                                    onChange={(e) =>
                                                        updatePay(p.key, {
                                                            ledgerId: e.target.value
                                                        })
                                                    }
                                                >
                                                    <option value="">
                                                        {p.mode === "Cash"
                                                            ? "Cash ledger not found"
                                                            : "Select Bank..."}
                                                    </option>

                                                    {(p.mode === "Cash"
                                                        ? cashLedgers
                                                        : otherLedgers
                                                    ).map((l) => (
                                                        <option key={l.id} value={l.id}>
                                                            {l.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>

                                            <td>
                                                <input
                                                    type="text"
                                                    className="ex-input"
                                                    placeholder="REF NO."
                                                    value={p.ref}
                                                    onChange={(e) =>
                                                        updatePay(p.key, {
                                                            ref: e.target.value
                                                        })
                                                    }
                                                />
                                            </td>

                                            <td>
                                                <DateInput
                                                    className="ex-input"
                                                    value={p.date || date}
                                                    onChange={(iso) =>
                                                        updatePay(p.key, {
                                                            date: iso
                                                        })
                                                    }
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
                                                style={errorBorder(fieldErrors[`amount-${p.key}`])}
                                                    onChange={(e) =>
                                                        updatePay(p.key, {
                                                            amount: e.target.value
                                                        })
                                                    }
                                                />
                                            </td>

                                            <td className="ex-col-action">
                                                {!readOnly && (
                                                    <button
                                                        type="button"
                                                        className="ex-x-btn"
                                                        title="Remove line"
                                                        onClick={() =>
                                                            removePay(p.key)
                                                        }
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
                        <button
                            type="button"
                            className="ex-btn ex-btn-primary"
                            onClick={handleCancel}
                        >
                            Close
                        </button>
                    ) : (
                        <>
                            <button
                                type="button"
                                className="ex-btn ex-btn-light"
                                onClick={handleCancel}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="ex-btn ex-btn-primary"
                                onClick={handleSave}
                                disabled={saving}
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
   EXPENSE MASTER LIST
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
    const [masters, setMasters] = useState(null);
    const [showDeleted, setShowDeleted] = useState(false);

    const loadData = async (deleted = showDeleted) => {
        const [m, list] = await Promise.all([
            request("/masters/"),
            request(deleted ? "/?deleted=1" : "/")
        ]);

        setMasters(m);
        setExpenses((list.expenses || []).map(fromApi));
    };

    useEffect(() => {
        setExpenses([]);

        loadData(showDeleted).catch((err) => {
            console.error("Expense Load Error:", err);
            toast.error(err.message || "Unable to load expense data.");
        });
    }, [showDeleted]);

    const [screen, setScreen] = useState({
        name: "list",
        mode: "add",
        record: null
    });

    const [search, setSearch] = useState("");
    const [sort, setSort] = useState({ key: null, dir: "asc" });
    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);

    const summary = useMemo(() => ({
        total: expenses.reduce((s, e) => s + num(e.totalExpense), 0),
        unpaid: expenses.reduce(
            (s, e) => s + (num(e.totalExpense) - num(e.totalPaid)),
            0
        ),
        cash: expenses.reduce((s, e) => s + num(e.cashPaid), 0),
        bank: expenses.reduce((s, e) => s + num(e.bankPaid), 0)
    }), [expenses]);

    const visibleExpenses = useMemo(() => {
        let rows = expenses.filter((item) =>
            `${item.voucherNo} ${item.vendor} ${item.primaryLedger}`
                .toLowerCase()
                .includes(search.toLowerCase())
        );

        Object.entries(columnFilters).forEach(([key, text]) => {
            if (!text) return;

            rows = rows.filter((item) => {
                const value =
                    key === "date"
                        ? formatDate(item.date)
                        : sortableColumns[key](item);

                return String(value).toLowerCase().includes(text.toLowerCase());
            });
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
    }, [expenses, search, columnFilters, sort]);

    const toggleSort = (key) =>
        setSort((cur) =>
            cur.key === key
                ? { key, dir: cur.dir === "asc" ? "desc" : "asc" }
                : { key, dir: "asc" }
        );

    const goList = () =>
        setScreen({ name: "list", mode: "add", record: null });

    const openAdd = () =>
        setScreen({ name: "entry", mode: "add", record: null });

    const openEdit = (item) =>
        setScreen({ name: "entry", mode: "edit", record: item });

    const openView = (item) =>
        setScreen({ name: "entry", mode: "view", record: item });

    /* INSERT / UPDATE */

    const handleSave = async (payload) => {
        const editing = screen.mode === "edit";

        try {
            await request(
                editing ? `/${screen.record.id}/` : "/",
                {
                    method: editing ? "PUT" : "POST",
                    body: JSON.stringify(payload)
                }
            );
        } catch (err) {
            console.error("Expense Save Error:", err);
            return err.message || "Unable to save expense.";
        }

        goList();

        loadData(false).catch((err) => {
            console.error("Expense Reload Error:", err);
            toast.error(
                "Expense saved, but list could not refresh: " + err.message
            );
        });

        return undefined;
    };

    /* DELETE / RESTORE / PERMANENT DELETE */

    const runAction = async (url, method, actionType) => {
        try {
            await request(url, { method });
            await loadData(showDeleted);

            if (actionType === "delete") {
                toast.success("Expense moved to Deleted Expenses.");
            } else if (actionType === "restore") {
                toast.success("Expense restored successfully.");
            } else if (actionType === "permanent") {
                toast.success("Expense permanently deleted.");
            }
        } catch (err) {
            console.error("Expense Action Error:", err);
            toast.error(err.message || "Unable to complete expense action.");
        }
    };

    const deleteExpense = (item) => {
        if (
            !window.confirm(
                `Move voucher "${item.voucherNo}" to Deleted Expenses?`
            )
        ) return;

        runAction(`/${item.id}/`, "DELETE", "delete");
    };

    const restoreExpense = (item) =>
        runAction(`/${item.id}/restore/`, "POST", "restore");

    const permanentlyDelete = (item) => {
        if (
            !window.confirm(
                `Permanently delete voucher "${item.voucherNo}"?`
            )
        ) return;

        runAction(`/${item.id}/?permanent=1`, "DELETE", "permanent");
    };

    /* TABLE SORT / FILTER HEADER */

    const renderSortableTh = (label, key) => (
        <th>
            <div className="ex-th-inner">
                <span>{label}</span>

                <div className="ex-th-tools">
                    <button
                        type="button"
                        className={`ex-th-btn ${columnFilters[key] ? "active" : ""}`}
                        title="Filter"
                        onClick={() =>
                            setOpenFilter((cur) => cur === key ? null : key)
                        }
                    >
                        <IconFilter />
                    </button>

                    <button
                        type="button"
                        className={`ex-th-btn ${
                            sort.key === key ? "active" : ""
                        } ${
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
                <div className="ex-filter-pop">
                    <input
                        type="text"
                        autoFocus
                        placeholder={`Filter ${label}...`}
                        value={columnFilters[key] || ""}
                        onChange={(e) =>
                            setColumnFilters((cur) => ({
                                ...cur,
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

    /* ENTRY SCREEN */

    if (screen.name === "entry" && masters) {
        return (
            <ExpenseEntry
                key={`${screen.mode}-${screen.record?.id ?? "new"}`}
                mode={screen.mode}
                data={screen.record}
                masters={masters}
                onSave={handleSave}
                onCancel={goList}
            />
        );
    }

    /* LIST SCREEN */

    return (
        <main className="ex-list-page">
            <header className="ex-toolbar">
                <div className="ex-toolbar-left">
                    <h1>
                        {showDeleted ? "Deleted Expenses" : "Expense Master"}
                    </h1>

                    {!showDeleted && (
                        <button
                            className="ex-btn ex-btn-primary"
                            onClick={openAdd}
                            disabled={!masters}
                        >
                            <IconPlus />
                            Record Expense
                        </button>
                    )}

                    <button
                        className="ex-btn ex-btn-light"
                        onClick={() => setShowDeleted((v) => !v)}
                    >
                        {showDeleted ? "Active Expenses" : "Deleted Expenses"}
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

            {!showDeleted && (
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
            )}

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
                            <th className="ex-action-col">
                                {showDeleted ? "Restore" : "Edit"}
                            </th>
                            <th className="ex-action-col">Delete</th>
                        </tr>
                    </thead>

                    <tbody>
                        {visibleExpenses.map((item) => (
                            <tr key={item.id}>
                                <td className="ex-muted">
                                    {formatDate(item.date)}
                                </td>

                                <td className="ex-bold">
                                    {item.voucherNo}
                                </td>

                                <td>{item.primaryLedger}</td>

                                <td className="ex-muted">
                                    {item.vendor || "—"}
                                </td>

                                <td className="ex-bold">
                                    ₹ {money(item.totalExpense)}
                                </td>

                                <td>
                                    <span
                                        className={`ex-status ${
                                            (item.status || "").toLowerCase()
                                        }`}
                                    >
                                        {item.status}
                                    </span>
                                </td>

                                <td className="ex-action-col">
                                    <button
                                        className="ex-icon-btn"
                                        title="View"
                                        onClick={() => openView(item)}
                                    >
                                        <IconEye />
                                    </button>
                                </td>

                                <td className="ex-action-col">
                                    {showDeleted ? (
                                        <button
                                            className="ex-icon-btn"
                                            title="Restore"
                                            onClick={() => restoreExpense(item)}
                                        >
                                            ↺
                                        </button>
                                    ) : (
                                        <button
                                            className="ex-icon-btn"
                                            title="Edit"
                                            onClick={() => openEdit(item)}
                                        >
                                            <IconPencil />
                                        </button>
                                    )}
                                </td>

                                <td className="ex-action-col">
                                    <button
                                        className="ex-icon-btn danger"
                                        title={
                                            showDeleted
                                                ? "Permanently Delete"
                                                : "Delete"
                                        }
                                        onClick={() =>
                                            showDeleted
                                                ? permanentlyDelete(item)
                                                : deleteExpense(item)
                                        }
                                    >
                                        <IconTrash />
                                    </button>
                                </td>
                            </tr>
                        ))}

                        {visibleExpenses.length === 0 && (
                            <tr>
                                <td colSpan="9" className="ex-empty">
                                    No expense records found. Click 'Record
                                    Expense' to create one.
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