import { useEffect, useMemo, useRef, useState } from "react";
import api from "../api/axios";
import { toast } from "react-toastify";
import { useCompany } from "../context/CompanyContext";
import "../css/SaleReturn.css";

const COMPANY_STATE = "Gujarat";

const states = [
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar",
    "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh",
    "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh",
    "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland",
    "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
    "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
    "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
    "Dadra and Nagar Haveli and Daman and Diu", "Delhi",
    "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry"
];

const REGULAR_RATES = [0, 5, 12, 18, 28];
const COMPOSITION_RATES = [0, 1, 2, 3, 4, 5];

const useGstRules = () => {
    const { openedCompany } = useCompany();

    const type = (openedCompany?.registrationType || "Regular")
        .trim()
        .toLowerCase();

    const isComposition = type === "composition";
    const isUnregistered = type.replace(/[^a-z]/g, "").startsWith("unregist");

    return {
        isComposition,
        isUnregistered,
        taxRates: isComposition ? COMPOSITION_RATES : REGULAR_RATES
    };
};

const DEFAULT_SALES_RETURN_SETTINGS = {
    show_sku: false,
    show_batch: false,
    show_expiry: false,
    show_remark: false,
    credit_note_prefix: "CN-",
    credit_note_start_sequence: 1001
};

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
        date.getUTCMonth() === m - 1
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

const addDays = (iso, days) => {
    if (!iso) return "";

    const d = new Date(iso);
    d.setUTCDate(d.getUTCDate() + Number(days || 0));

    return d.toISOString().slice(0, 10);
};

const daysBetween = (from, to) =>
    Math.round((new Date(to) - new Date(from)) / 86400000);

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

const formatCurrency = (amount) =>
    Number(amount || 0).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2
    });

const round2 = (value) => Number(Number(value || 0).toFixed(2));
const round3 = (value) => Number(Number(value || 0).toFixed(3));

const minus = (value) => money(0 - round2(value));

const asList = (data) =>
    Array.isArray(data) ? data : data?.results || [];

const errorText = (error, fallback) => {
    const data = error.response?.data;

    if (data && typeof data === "object") {
        return Object.entries(data)
            .map(([field, messages]) => {
                const text = Array.isArray(messages)
                    ? messages.map((m) =>
                        typeof m === "object" ? JSON.stringify(m) : m
                    ).join(", ")
                    : typeof messages === "object"
                        ? JSON.stringify(messages)
                        : messages;

                return field === "message" || field === "detail"
                    ? text
                    : `${field}: ${text}`;
            })
            .join(" | ");
    }

    return error.message || fallback;
};

const withTotals = (sale) => {
    const taxable = sale.items.reduce(
        (sum, i) => sum + i.qty * i.price,
        0
    );

    const tax = sale.items.reduce(
        (sum, i) => sum + (i.qty * i.price * i.tax) / 100,
        0
    );

    return {
        ...sale,
        totals: {
            taxable,
            tax,
            net: taxable + tax
        }
    };
};

const partyKeyFor = (name, ledgers) => {
    if (!name) return "";

    const ledger = ledgers.find(
        (l) =>
            String(l.name || "").toLowerCase() ===
            String(name).toLowerCase()
    );

    return ledger ? String(ledger.id) : `name:${name}`;
};

/* =====================================================
   LEDGER GROUP FILTER HELPERS
   ===================================================== */

const getGroupLabel = (value) => {
    if (!value) return "";

    if (typeof value === "object") {
        return (
            value.group_name ??
            value.ledger_group_name ??
            value.name ??
            value.title ??
            value.label ??
            value.group?.group_name ??
            value.group?.name ??
            value.ledger_group?.group_name ??
            value.ledger_group?.name ??
            ""
        );
    }

    return value;
};

const groupName = (ledger) => {
    if (!ledger || typeof ledger !== "object") return "";

    const group =
        ledger.ledger_group_name ??
        ledger.group_name ??
        ledger.groupName ??
        ledger.under_group_name ??
        ledger.under_group ??
        ledger.underGroup ??
        ledger.ledger_group ??
        ledger.under ??
        ledger.group ??
        "";

    return String(getGroupLabel(group))
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");
};

// Customer Ledger:
// Only Sundry Creditors and Sundry Debtors
const isPartyLedger = (ledger) => {
    const group = groupName(ledger);

    return (
        group === "sundry creditors" ||
        group === "sundry debtors"
    );
};

// Sales Ledger:
// Only Sale or Sales group
const isSalesLedger = (ledger) => {
    const group = groupName(ledger);

    return group === "sale" || group === "sales";
};

const itemKey = (name) =>
    String(name || "").trim().toLowerCase();

const quantityLimits = (sale, returns, excludeReturnId) => {
    const limits = new Map();

    sale.items.forEach((item) => {
        const key = itemKey(item.name);
        const entry = limits.get(key) || { sold: 0, left: 0 };

        entry.sold = round3(entry.sold + item.qty);
        entry.left = entry.sold;

        limits.set(key, entry);
    });

    returns
        .filter(
            (r) =>
                r.id !== excludeReturnId &&
                r.origInwardNo === sale.inwardNo
        )
        .forEach((r) =>
            r.items.forEach((item) => {
                const entry = limits.get(itemKey(item.name));

                if (entry) {
                    entry.left = Math.max(
                        0,
                        round3(entry.left - item.qty)
                    );
                }
            })
        );

    return limits;
};

const saleFromApi = (r) =>
    withTotals({
        id: r.id,
        inwardNo: r.invoice_ref,
        invoiceNo: r.invoice_no,
        date: r.invoice_date,
        cash: r.cash_invoice,
        partyName: r.customer_name,
        address: r.address || "",
        stateOfSupply: r.place_of_supply || "",
        salesLedger: r.sales_ledger || "",
        customerRef: r.customer_ref || "",
        items: (r.items || []).map((i, index) => ({
            key: `s-${r.id}-${i.id ?? index}`,
            itemId: `sale-${r.id}-${i.id ?? index}`,
            name: i.item_name,
            qty: Number(i.qty),
            unit: i.unit || "NOS",
            price: Number(i.price),
            tax: Number(i.tax_rate)
        }))
    });

const returnFromApi = (r) => ({
    id: r.id,
    creditNoteNo: r.credit_note_no,
    date: r.return_date,
    creditDays: r.credit_days ?? 0,
    dueDate: r.due_date || "",
    cash: r.cash_invoice,
    partyName: r.customer_name,
    address: r.address || "",
    stateOfSupply: r.place_of_supply || "",
    salesLedger: r.sales_ledger || "",
    customerRef: r.customer_ref || "",
    origInwardNo: r.original_invoice_no || "",
    origInvoiceNo: r.sale_invoice_no || "",
    remark: r.remark || "",
    autoRound: r.auto_round_off,
    status: r.status || "POSTED",
    deleted: r.deleted,
    totals: {
        items: (r.items || []).length,
        taxable: Number(r.taxable_amount || 0),
        tax: Number(r.tax_amount || 0),
        roundOff: Number(r.round_off || 0),
        net: Number(r.return_amount || 0)
    },
    items: (r.items || []).map((i) => ({
        key: `saved-${i.id}`,
        itemId: `saved-${i.id}`,
        name: i.item_name,
        sku: i.sku || "",
        batch: i.batch || "",
        expiry: i.expiry || "",
        remark: i.item_remark || "",
        qty: Number(i.qty),
        unit: i.unit || "NOS",
        price: Number(i.price),
        tax: Number(i.tax_rate)
    }))
});

const returnToApi = (payload) => ({
    credit_note_no: payload.creditNoteNo,
    return_date: payload.date,
    credit_days: Number(payload.creditDays || 0),
    due_date: payload.dueDate || null,
    original_invoice_no: payload.origInwardNo,
    sale_invoice_no: payload.origInvoiceNo || "",
    customer_name: payload.partyName,
    cash_invoice: payload.cash,
    sales_ledger: payload.salesLedger,
    place_of_supply: payload.stateOfSupply,
    address: payload.address || "",
    customer_ref: payload.customerRef || "",
    remark: payload.remark || "",
    auto_round_off: payload.autoRound,
    round_off: round2(payload.totals.roundOff),
    taxable_amount: round2(payload.totals.taxable),
    tax_amount: round2(payload.totals.tax),
    return_amount: round2(payload.totals.net),
    status: "POSTED",
    items: payload.items.map((row) => ({
        item_name: row.name,
        sku: row.sku || "",
        batch: row.batch || "",
        expiry: row.expiry || null,
        item_remark: row.remark || "",
        qty: round3(row.qty),
        unit: row.unit || "NOS",
        price: round2(row.price),
        tax_rate: round2(row.tax),
        hsn_code: "",
        return_reason: ""
    }))
});

const fromSale = (sale, ledgers, returns) => {
    const pool = new Map(
        [...quantityLimits(sale, returns, null)].map(
            ([key, entry]) => [key, entry.left]
        )
    );

    return {
        cash: sale.cash,
        partyKey: sale.cash
            ? ""
            : partyKeyFor(sale.partyName, ledgers),
        address:
            sale.address ||
            ledgers.find(
                (l) =>
                    String(l.name || "").toLowerCase() ===
                    String(sale.partyName || "").toLowerCase()
            )?.address ||
            "",
        stateOfSupply: sale.stateOfSupply,
        salesLedger: sale.salesLedger || "",
        customerRef: sale.customerRef || "",
        origInwardNo: sale.inwardNo,
        items: sale.items.map((item) => {
            const key = itemKey(item.name);
            const qty = Math.min(item.qty, pool.get(key) || 0);

            pool.set(
                key,
                round3((pool.get(key) || 0) - qty)
            );

            return {
                ...item,
                key: Math.random(),
                qty
            };
        })
    };
};

const fromReturn = (record, ledgers) => ({
    cash: record.cash,
    partyKey: record.cash
        ? ""
        : partyKeyFor(record.partyName, ledgers),
    address: record.address,
    stateOfSupply: record.stateOfSupply,
    salesLedger: record.salesLedger || "",
    customerRef: record.customerRef,
    origInwardNo: record.origInwardNo,
    items: record.items.map((item) => ({ ...item }))
});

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

const IconArrowLeft = () => (
    <svg {...svgProps}>
        <path d="M19 12H5" />
        <path d="M12 19l-7-7 7-7" />
    </svg>
);

const IconCalendar = () => (
    <svg {...svgProps}>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
);

// server field name -> form field
const API_FIELDS = {
    customer_name: "party",
    place_of_supply: "stateOfSupply",
    return_date: "date",
    credit_days: "creditDays",
    due_date: "dueDate",
    original_invoice_no: "origInwardNo",
    credit_note_no: "creditNoteNo"
};

const ERROR_WORDS = [
    [/credit note.*(exist|unique)/i, "creditNoteNo"]
];

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

// finds which inputs a server error message is about
const serverFieldErrors = (message) => {
    const found = {};

    String(message)
        .split(" | ")
        .forEach((part) => {
            const name = /^(\w+):/.exec(part)?.[1];
            if (API_FIELDS[name]) found[API_FIELDS[name]] = true;

            ERROR_WORDS.forEach(([pattern, field]) => {
                if (pattern.test(part)) found[field] = true;
            });
        });

    return found;
};

function DateInput({ value, onChange, disabled, hasError }) {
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
        <div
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
                value={text}
                disabled={disabled}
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

            {!disabled && (
                <button
                    type="button"
                    title="Open calendar"
                    style={{
                        background: "none",
                        border: 0,
                        padding: 2,
                        cursor: "pointer"
                    }}
                    onClick={() => picker.current?.showPicker()}
                >
                    <IconCalendar />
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
                    minWidth: 0,
                    height: 1,
                    padding: 0,
                    border: 0,
                    opacity: 0,
                    pointerEvents: "none"
                }}
            />
        </div>
    );
}

function InvoicePicker({ sales, onBack, onCreate, onSkip }) {
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [search, setSearch] = useState("");

    const rows = useMemo(() => {
        return sales.filter((sale) => {
            if (fromDate && sale.date < fromDate) return false;
            if (toDate && sale.date > toDate) return false;

            return `${sale.partyName} ${sale.invoiceNo} ${sale.inwardNo}`
                .toLowerCase()
                .includes(search.toLowerCase());
        });
    }, [sales, fromDate, toDate, search]);

    return (
        <main className="srs-page">
            <header className="srs-topbar">
                <div className="srs-topbar-left">
                    <button
                        type="button"
                        className="srs-back"
                        onClick={onBack}
                    >
                        <IconArrowLeft />
                        Back
                    </button>

                    <span className="srs-divider" />

                    <h1>Select Sales Invoice to Return</h1>
                </div>

                <button
                    type="button"
                    className="srs-skip"
                    onClick={onSkip}
                >
                    + Skip / Manual Return
                </button>
            </header>

            <section className="srs-filters">
                <div className="srs-field">
                    <label>From Date</label>
                    <DateInput
                        value={fromDate}
                        onChange={setFromDate}
                    />
                </div>

                <div className="srs-field">
                    <label>To Date</label>
                    <DateInput
                        value={toDate}
                        onChange={setToDate}
                    />
                </div>

                <div className="srs-field srs-search-field">
                    <label>Search Customer / Invoice No.</label>
                    <input
                        type="text"
                        placeholder="Search..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
            </section>

            <div className="srs-table-wrap">
                <table className="srs-table">
                    <thead>
                        <tr>
                            <th>Invoice No.</th>
                            <th>Date</th>
                            <th>Customer</th>
                            <th className="srs-right">Amount</th>
                            <th className="srs-center">Action</th>
                        </tr>
                    </thead>

                    <tbody>
                        {rows.map((sale) => (
                            <tr key={sale.id}>
                                <td className="srs-bold">
                                    {sale.invoiceNo}
                                </td>

                                <td className="srs-muted">
                                    {showDate(sale.date)}
                                </td>

                                <td className="srs-ledger">
                                    {sale.partyName}
                                </td>

                                <td className="srs-right srs-bold">
                                    {formatCurrency(sale.totals.net)}
                                </td>

                                <td className="srs-center">
                                    <button
                                        type="button"
                                        className="srs-create"
                                        onClick={() => onCreate(sale)}
                                    >
                                        Create Return →
                                    </button>
                                </td>
                            </tr>
                        ))}

                        {rows.length === 0 && (
                            <tr>
                                <td colSpan="5" className="srs-empty">
                                    No invoices available for return.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </main>
    );
}

/* =====================================================
   SCREEN 3 : SALES RETURN ENTRY  (add / edit / view)
   ===================================================== */

function ReturnEntry({
    mode = "add",
    data = null,
    source = null,
    nextNo = "CN-1001",
    sales,
    returns = [],
    ledgers = [],
    itemMaster = [],
    settings = DEFAULT_SALES_RETURN_SETTINGS,
    onSave,
    onCancel,
    onBack
}) {
    const readOnly = mode === "view";

    const { isComposition, isUnregistered, taxRates } = useGstRules();

    const seed = data
        ? fromReturn(data, ledgers)
        : source
            ? fromSale(source, ledgers, returns)
            : null;

    const title =
        mode === "view"
            ? "View Sales Return"
            : mode === "edit"
                ? "Edit Sales Return"
                : "Sales Return Entry";

    const [isCash, setIsCash] = useState(seed?.cash ?? false);

    const [creditNoteNo, setCreditNoteNo] = useState(
        data?.creditNoteNo ?? nextNo
    );

    useEffect(() => {
        if (mode === "add" && nextNo) {
            setCreditNoteNo(nextNo);
        }
    }, [mode, nextNo]);

    const [editingNo, setEditingNo] = useState(false);

    const [partyId, setPartyId] = useState(seed?.partyKey ?? "");
    const [address, setAddress] = useState(seed?.address ?? "");
    const [stateOfSupply, setStateOfSupply] = useState(
        seed?.stateOfSupply ?? ""
    );

    // No hardcoded Local Sales default
    const [salesLedger, setSalesLedger] = useState(
        seed?.salesLedger ?? ""
    );

    const [customerRef, setCustomerRef] = useState(
        seed?.customerRef ?? ""
    );

    const [date, setDate] = useState(data?.date ?? todayISO());
    const [origInwardNo, setOrigInwardNo] = useState(
        seed?.origInwardNo ?? ""
    );

    const [creditDays, setCreditDays] = useState(
        String(data?.creditDays ?? "0")
    );

    const [dueDate, setDueDate] = useState(data?.dueDate ?? "");

    const handleDateChange = (value) => {
        clearErrors("date", "creditDays", "dueDate");
        setDate(value);

        if (value && Number(creditDays) > 0) {
            setDueDate(addDays(value, creditDays));
        }
    };

    const handleCreditDays = (value) => {
        clearErrors("creditDays", "dueDate");
        setCreditDays(value);
        setDueDate(value === "" ? "" : addDays(date, value));
    };

    const handleDueDate = (value) => {
        clearErrors("creditDays", "dueDate");
        setDueDate(value);

        if (value && date) {
            setCreditDays(String(daysBetween(date, value)));
        }
    };

    const [rows, setRows] = useState(() => {
        if (seed?.items?.length) {
            return readOnly
                ? seed.items
                : [...seed.items, newRow()];
        }

        return [newRow()];
    });

    const [activeSearch, setActiveSearch] = useState(null);
    const [remark, setRemark] = useState(data?.remark ?? "");
    const [autoRound, setAutoRound] = useState(
        data?.autoRound ?? true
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

    // Only show ledgers belonging to the required groups
    const customerOptions = useMemo(
        () => ledgers.filter(isPartyLedger),
        [ledgers]
    );

    const salesLedgerOptions = useMemo(
        () => ledgers.filter(isSalesLedger),
        [ledgers]
    );

    // Automatically select the first available Sales Ledger
    // without overwriting an existing selection.
    useEffect(() => {
        if (!salesLedger && salesLedgerOptions.length > 0) {
            setSalesLedger(salesLedgerOptions[0].name);
        }
    }, [salesLedger, salesLedgerOptions]);

    // Display validation errors both inline and as toast
    const showError = (message) => {
        setError(message);
        toast.error(message);
    };

    // Quantity check against the original sale
    const originalSale = readOnly
        ? null
        : sales.find((sale) => sale.inwardNo === origInwardNo);

    const limits = originalSale
        ? quantityLimits(originalSale, returns, data?.id ?? null)
        : null;

    const usedQty = new Map();

    const qtyErrors = rows.map((row) => {
        const qty = Number(row.qty || 0);
        const key = itemKey(row.name);

        if (!limits || !row.itemId || qty <= 0) return "";

        const limit = limits.get(key);

        if (!limit) return "Item is not in this invoice";

        const used = round3(
            (usedQty.get(key) || 0) + qty
        );

        usedQty.set(key, used);

        return used > limit.left
            ? `Only ${limit.left} can be returned`
            : "";
    });

    const handlePartyChange = (value) => {
        clearErrors("party");
        setPartyId(value);

        const ledger = ledgers.find(
            (l) => String(l.id) === value
        );

        if (ledger) {
            setAddress(ledger.address || "");
        } else if (!value.startsWith("name:")) {
            setAddress("");
        }
    };

    const handleCashToggle = () => {
        clearErrors("party");
        setIsCash((current) => {
            const next = !current;

            if (next) {
                setPartyId("");
                setAddress("");
            }

            return next;
        });
    };

    const handleOriginalChange = (value) => {
        setOrigInwardNo(value);
        setError("");
        setFieldErrors({});

        const sale = sales.find(
            (p) => p.inwardNo === value
        );

        if (!sale || mode === "edit") return;

        const filled = fromSale(sale, ledgers, returns);

        setIsCash(filled.cash);
        setPartyId(filled.partyKey);
        setAddress(filled.address);
        setStateOfSupply(filled.stateOfSupply);
        setSalesLedger(filled.salesLedger || "");
        setCustomerRef(filled.customerRef);
        setRows([...filled.items, newRow()]);
    };

    // Row helpers
    const updateRow = (key, changes) => {
        setError("");
        clearErrors(...Object.keys(changes).map((field) => `${field}-${key}`));

        setRows((current) =>
            current.map((row) =>
                row.key === key
                    ? { ...row, ...changes }
                    : row
            )
        );
    };

    const rateForItem = (item) => {
        if (isUnregistered) return 0;

        const rate = Number(item.tax || 0);

        return isComposition &&
            !COMPOSITION_RATES.includes(rate)
            ? 0
            : rate;
    };

    const pickItem = (rowKey, item) => {
        clearErrors(`name-${rowKey}`, `price-${rowKey}`);
        setRows((current) => {
            const existing = settings.merge_similar
                ? current.find(
                    (row) =>
                        row.key !== rowKey &&
                        row.itemId === item.id
                )
                : null;

            if (existing) {
                return current
                    .filter((row) => row.key !== rowKey)
                    .map((row) =>
                        row.key === existing.key
                            ? {
                                ...row,
                                qty: Number(row.qty || 0) + 1
                            }
                            : row
                    );
            }

            const updated = current.map((row) =>
                row.key === rowKey
                    ? {
                        ...row,
                        itemId: item.id,
                        name: item.name,
                        unit: item.unit,
                        price: item.price,
                        tax: rateForItem(item),
                        sku: item.sku || "",
                        batch: item.batch || "",
                        expiry: item.expiry || ""
                    }
                    : row
            );

            const last = updated[updated.length - 1];

            return last.itemId
                ? [...updated, newRow()]
                : updated;
        });

        setActiveSearch(null);
    };

    const removeRow = (key) => {
        setRows((current) => {
            const remaining = current.filter(
                (row) => row.key !== key
            );

            return remaining.length
                ? remaining
                : [newRow()];
        });
    };

    // Totals
    const totals = useMemo(() => {
        const filled = rows.filter((row) => row.itemId);

        const taxable = filled.reduce(
            (sum, row) =>
                sum +
                Number(row.qty || 0) *
                Number(row.price || 0),
            0
        );

        const tax = filled.reduce(
            (sum, row) =>
                sum +
                (
                    Number(row.qty || 0) *
                    Number(row.price || 0) *
                    Number(row.tax || 0)
                ) / 100,
            0
        );

        const gross = taxable + tax;
        const net = autoRound ? Math.round(gross) : gross;
        const roundOff = net - gross;

        const items = filled.filter(
            (row) => Number(row.qty) > 0
        ).length;

        return {
            items,
            taxable,
            tax,
            roundOff,
            net
        };
    }, [rows, autoRound]);

    // IGST or CGST + SGST
    const gstNote = useMemo(() => {
        if (!stateOfSupply || totals.tax <= 0) return "";

        if (stateOfSupply !== COMPANY_STATE) {
            return `Includes -₹${money(totals.tax)} IGST`;
        }

        const half = totals.tax / 2;

        return `Includes -₹${money(half)} CGST + -₹${money(half)} SGST`;
    }, [stateOfSupply, totals.tax]);

    const resetForm = () => {
        setIsCash(false);
        setPartyId("");
        setAddress("");
        setStateOfSupply("");
        setSalesLedger("");
        setCustomerRef("");
        setDate(todayISO());
        setCreditDays("0");
        setDueDate("");
        setOrigInwardNo("");
        setRows([newRow()]);
        setRemark("");
        setAutoRound(true);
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

    // Save (insert / update)
    const handleSave = async () => {
        if (readOnly || saving) return;

        setError("");

        const invalid = {};
        let firstError = "";
        const fail = (field, message) => {
            if (field) invalid[field] = true;
            firstError ||= message;
        };

        // Customer Ledger validation
        if (
            !isCash &&
            !customerOptions.some(
                (ledger) => String(ledger.id) === String(partyId)
            ) &&
            !String(partyId).startsWith("name:")
        ) {
            fail(
                "party",
                "Please select a Customer Ledger under Sundry Creditors or Sundry Debtors."
            );
        }

        // Sales Ledger validation
        if (!salesLedger) {
            fail("salesLedger", "Please select Sales Ledger.");
        } else if (
            !salesLedgerOptions.some(
                (ledger) =>
                    String(ledger.name).toLowerCase() ===
                    String(salesLedger).toLowerCase()
            )
        ) {
            fail(
                "salesLedger",
                "Please select a Sales Ledger under Sale group."
            );
        }

        // Other required field validations
        if (!stateOfSupply) {
            fail("stateOfSupply", "Please select Place of Supply.");
        }

        if (!date) {
            fail("date", "Please enter Date as dd/mm/yy.");
        }

        if (Number(creditDays) < 0) {
            fail("creditDays", "Credit Days cannot be negative.");
        }
        if (dueDate && date && dueDate < date) {
            fail("dueDate", "Due Date cannot be before the return date.");
        }
        if (!origInwardNo) {
            fail("origInwardNo", "Please select Original Invoice No.");
        }
        if (!creditNoteNo.trim()) {
            fail("creditNoteNo", "Please enter Credit Note No.");
        }

        rows.forEach((row, index) => {
            if (!row.itemId && row.name.trim()) {
                fail(`name-${row.key}`, `Select "${row.name}" from the item list.`);
            }
            if (qtyErrors[index]) {
                fail(
                    `qty-${row.key}`,
                    `Row ${index + 1} (${row.name}): ${qtyErrors[index]}.`
                );
            }
        });

        const filled = rows.filter(
            (row) =>
                row.itemId &&
                !(
                    Number(row.qty) === 0 &&
                    limits?.get(itemKey(row.name))?.left === 0
                )
        );

        if (filled.length === 0) {
            fail(`name-${rows[0].key}`, "Please add at least one item.");
        }

        filled.forEach((row) => {
            if (!(Number(row.qty) > 0)) {
                fail(`qty-${row.key}`, `Enter a valid return quantity for "${row.name}".`);
            }
            if (Number(row.price) < 0) {
                fail(`price-${row.key}`, `Price of "${row.name}" cannot be negative.`);
            }
        });

        setFieldErrors(invalid);
        if (firstError) {
            showError(firstError);
            return;
        }

        const partyName = isCash
            ? "Cash Sale"
            : partyId.startsWith("name:")
                ? partyId.slice(5)
                : ledgers.find(
                    (l) => String(l.id) === partyId
                )?.name ?? "";

        if (!isCash && !partyName) {
            showError(
                "Customer list is not loaded. Close this form and open it again."
            );
            return;
        }

        const original = sales.find(
            (p) => p.inwardNo === origInwardNo
        );

        const payload = {
            creditNoteNo: creditNoteNo.trim(),
            cash: isCash,
            partyName,
            address,
            stateOfSupply,
            salesLedger,
            customerRef,
            date,
            creditDays,
            dueDate,
            origInwardNo,
            origInvoiceNo:
                original?.invoiceNo ??
                data?.origInvoiceNo ??
                "",
            items: filled,
            remark,
            autoRound,
            totals
        };

        if (onSave) {
            setSaving(true);

            try {
                const message = await onSave(payload);

                if (message) {
                    setFieldErrors(serverFieldErrors(message));
                    showError(message);
                }
            } catch (saveError) {
                const message = errorText(
                    saveError,
                    "Unable to save sales return."
                );

                setFieldErrors(serverFieldErrors(message));
                showError(message);
            } finally {
                setSaving(false);
            }
        } else {
            console.log("Sales Return:", payload);

            toast.success("Sales return saved successfully.");
            resetForm();
        }
    };

    // Enter = go to the next field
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

        let next = fields[fields.indexOf(current) + 1];

        if (current.matches(".sre-item-input") && !current.value) {
            next = fields.find((field) => field.closest(".sre-footer"));
        }

        if (next) {
            next.focus();
            next.select?.();
        } else {
            e.currentTarget.querySelector(".sre-actions .sre-btn-primary")?.focus();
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

        return () => {
            window.removeEventListener("keydown", onKeyDown);
        };
    });

    return (
        <main className="sre-page" onKeyDown={handleEnterKey}>
            <header className="sre-header">
                <div className="sre-header-left">
                    <button
                        type="button"
                        onClick={onBack || handleCancel}
                        style={{
                            display: "inline-flex",
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 6,
                            flex: "0 0 auto",
                            width: "auto",
                            height: 36,
                            padding: "0 14px",
                            marginRight: 12,
                            whiteSpace: "nowrap",
                            fontSize: 14,
                            fontWeight: 600,
                            color: "#334155",
                            background: "#ffffff",
                            border: "1px solid #cbd5e1",
                            borderRadius: 8,
                            cursor: "pointer"
                        }}
                    >
                        <IconArrowLeft />
                        Back
                    </button>

                    <h1>{title}</h1>

                    <span className="sre-divider" />

                    <label className="sre-switch">
                        <input
                            type="checkbox"
                            checked={isCash}
                            disabled={readOnly}
                            onChange={handleCashToggle}
                        />

                        <span className="sre-slider" />
                        <span className="sre-switch-label">
                            Cash Invoice
                        </span>
                    </label>
                </div>

                <div className="sre-inward">
                    <span>CREDIT NOTE NO</span>

                    <div
                        className="sre-inward-box"
                        style={errorBorder(fieldErrors.creditNoteNo)}
                    >
                        {editingNo ? (
                            <input
                                autoFocus
                                value={creditNoteNo}
                                style={errorBorder(fieldErrors.creditNoteNo)}
                                onChange={(e) => {
                                    clearErrors("creditNoteNo");
                                    setCreditNoteNo(e.target.value);
                                }}
                                onBlur={() => setEditingNo(false)}
                                onKeyDown={(e) =>
                                    e.key === "Enter" &&
                                    setEditingNo(false)
                                }
                            />
                        ) : (
                            <strong>{creditNoteNo}</strong>
                        )}

                        {!readOnly && (
                            <button
                                type="button"
                                title="Edit Credit Note No"
                                onClick={() => setEditingNo(true)}
                            >
                                <IconPencil />
                            </button>
                        )}
                    </div>
                </div>
            </header>

            <fieldset
                className="sre-fieldset"
                disabled={readOnly}
            >
                <section className="sre-top">
                    <div className="sre-row">
                        {/* CUSTOMER LEDGER */}
                        <div className="sre-field sre-grow-3">
                            <label>
                                Customer Ledger {!isCash && "*"}
                            </label>

                            <select
                                value={partyId}
                                disabled={isCash}
                                style={errorBorder(fieldErrors.party)}
                                onChange={(e) =>
                                    handlePartyChange(e.target.value)
                                }
                            >
                                <option value="">
                                    {isCash
                                        ? "Cash Sale"
                                        : "Select Customer..."}
                                </option>

                                {customerOptions.map((ledger) => (
                                    <option
                                        key={ledger.id}
                                        value={ledger.id}
                                    >
                                        {ledger.name}
                                    </option>
                                ))}

                                {partyId.startsWith("name:") && (
                                    <option value={partyId}>
                                        {partyId.slice(5)}
                                    </option>
                                )}

                                {partyId &&
                                    !partyId.startsWith("name:") &&
                                    !customerOptions.some(
                                        (l) => String(l.id) === partyId
                                    ) && (
                                        <option value={partyId}>
                                            {ledgers.find(
                                                (l) =>
                                                    String(l.id) === partyId
                                            )?.name ?? data?.partyName}
                                        </option>
                                    )}
                            </select>

                            {!readOnly &&
                                !isCash &&
                                customerOptions.length === 0 && (
                                    <small style={{ color: "#dc2626" }}>
                                        No ledger found under Sundry Creditors or Sundry Debtors.
                                    </small>
                                )}
                        </div>

                        {/* SALES LEDGER */}
                        <div className="sre-field sre-grow-2">
                            <label>Sales Ledger *</label>

                            <select
                                value={salesLedger}
                                onChange={(e) =>
                                    setSalesLedger(e.target.value)
                                }
                            >
                                <option value="">
                                    Select Sales Ledger...
                                </option>

                                {salesLedgerOptions.map((ledger) => (
                                    <option
                                        key={ledger.id}
                                        value={ledger.name}
                                    >
                                        {ledger.name}
                                    </option>
                                ))}

                                {/* Preserve an existing saved ledger if it is
                                    no longer present in the current lookup list. */}
                                {salesLedger &&
                                    !salesLedgerOptions.some(
                                        (ledger) =>
                                            String(ledger.name).toLowerCase() ===
                                            String(salesLedger).toLowerCase()
                                    ) && (
                                        <option value={salesLedger}>
                                            {salesLedger}
                                        </option>
                                    )}
                            </select>

                            {!readOnly &&
                                salesLedgerOptions.length === 0 && (
                                    <small style={{ color: "#dc2626" }}>
                                        No ledger found under Sale group.
                                    </small>
                                )}
                        </div>

                        <div className="sre-field sre-grow-1">
                            <label>Customer Ref / PO No.</label>

                            <input
                                type="text"
                                placeholder="OPTIONAL"
                                value={customerRef}
                                onChange={(e) =>
                                    setCustomerRef(e.target.value)
                                }
                            />
                        </div>
                    </div>

                    <div className="sre-row">
                        <div className="sre-field sre-grow-3 sre-address-field">
                            <div className="sre-label-row">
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

                        <div className="sre-field sre-state-field">
                            <label>Place of Supply *</label>

                            <select
                                value={stateOfSupply}
                                style={errorBorder(fieldErrors.stateOfSupply)}
                                onChange={(e) => {
                                    clearErrors("stateOfSupply");
                                    setStateOfSupply(e.target.value);
                                }}
                            >
                                <option value="">Select State...</option>

                                {states.map((name) => (
                                    <option key={name} value={name}>
                                        {name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="sre-field sre-grow-2">
                            <label>Date *</label>

                            <DateInput
                                value={date}
                                disabled={readOnly}
                                hasError={fieldErrors.date}
                                onChange={handleDateChange}
                            />
                        </div>

                        <div className="sre-field sre-grow-1">
                            <label>Original Invoice No. *</label>

                            <select
                                value={origInwardNo}
                                style={errorBorder(fieldErrors.origInwardNo)}
                                onChange={(e) =>
                                    handleOriginalChange(e.target.value)
                                }
                            >
                                <option value="">Select Invoice...</option>

                                {sales.map((sale) => (
                                    <option
                                        key={sale.id}
                                        value={sale.inwardNo}
                                    >
                                        {sale.inwardNo} - {sale.invoiceNo}
                                    </option>
                                ))}

                                {origInwardNo &&
                                    !sales.some(
                                        (sale) =>
                                            sale.inwardNo === origInwardNo
                                    ) && (
                                        <option value={origInwardNo}>
                                            {origInwardNo}
                                        </option>
                                    )}
                            </select>
                        </div>
                    </div>
                </section>

                {/* ITEMS TABLE */}
                <section className="sre-items">
                    <table className="sre-table">
                        <thead>
                            <tr>
                                <th className="sre-col-no">#</th>
                                {settings.show_sku && <th>SKU</th>}
                                <th>Item Name</th>
                                {settings.show_batch && <th>Batch</th>}
                                {settings.show_expiry && <th>Expiry</th>}
                                {limits && <th>Sold Qty</th>}
                                {limits && <th>Can Return</th>}
                                <th className="sre-col-qty">Return Qty</th>
                                <th className="sre-col-unit">Unit</th>
                                <th className="sre-col-price">Price/Unit</th>
                                <th className="sre-col-tax">Tax %</th>
                                <th className="sre-col-taxamt">Tax Amt</th>
                                <th className="sre-col-amount">Amount</th>
                                {settings.show_remark && <th>Item Remark</th>}
                            </tr>
                        </thead>

                        <tbody>
                            {rows.map((row, index) => {
                                const base =
                                    Number(row.qty || 0) *
                                    Number(row.price || 0);

                                const taxAmt =
                                    (base * Number(row.tax || 0)) / 100;

                                const amount = base + taxAmt;

                                const matches = itemMaster.filter((item) =>
                                    String(item.name || "")
                                        .toLowerCase()
                                        .includes(
                                            String(row.name || "").toLowerCase()
                                        )
                                );

                                const limit = row.itemId
                                    ? limits?.get(itemKey(row.name))
                                    : null;

                                const rowRates = taxRates.includes(
                                    Number(row.tax || 0)
                                )
                                    ? taxRates
                                    : [...taxRates, Number(row.tax)];

                                return (
                                    <tr key={row.key}>
                                        <td className="sre-col-no">
                                            <span className="sre-index">
                                                {index + 1}
                                            </span>

                                            {!readOnly && (
                                                <button
                                                    type="button"
                                                    className="sre-row-delete"
                                                    title="Remove row"
                                                    onClick={() =>
                                                        removeRow(row.key)
                                                    }
                                                >
                                                    <IconTrash />
                                                </button>
                                            )}
                                        </td>

                                        {settings.show_sku && (
                                            <td>{row.sku || "—"}</td>
                                        )}

                                        <td className="sre-item-cell">
                                            <input
                                                type="text"
                                                className={`sre-item-input ${
                                                    row.itemId ? "filled" : ""
                                                }`}
                                                placeholder="Search Item..."
                                                value={row.name}
                                                style={errorBorder(fieldErrors[`name-${row.key}`])}
                                                onFocus={() =>
                                                    setActiveSearch(row.key)
                                                }
                                                onChange={(e) => {
                                                    updateRow(row.key, {
                                                        name: e.target.value,
                                                        itemId: null
                                                    });

                                                    setActiveSearch(row.key);
                                                }}
                                                onKeyDown={(e) => {
                                                    if (
                                                        e.key === "Enter" &&
                                                        !row.itemId &&
                                                        row.name &&
                                                        matches.length
                                                    ) {
                                                        pickItem(
                                                            row.key,
                                                            matches[0]
                                                        );
                                                    }
                                                }}
                                                onBlur={() =>
                                                    setTimeout(
                                                        () =>
                                                            setActiveSearch(
                                                                (c) =>
                                                                    c === row.key
                                                                        ? null
                                                                        : c
                                                            ),
                                                        150
                                                    )
                                                }
                                            />

                                            {activeSearch === row.key &&
                                                matches.length > 0 &&
                                                !row.itemId && (
                                                    <ul className="sre-dropdown">
                                                        {matches.map((item) => (
                                                            <li
                                                                key={item.id}
                                                                onMouseDown={() =>
                                                                    pickItem(
                                                                        row.key,
                                                                        item
                                                                    )
                                                                }
                                                            >
                                                                <span>
                                                                    {item.name}
                                                                </span>

                                                                <small>
                                                                    ₹{money(item.price)} / {item.unit}
                                                                </small>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                )}
                                        </td>

                                        {settings.show_batch && (
                                            <td>{row.batch || "—"}</td>
                                        )}

                                        {settings.show_expiry && (
                                            <td>
                                                {showDate(row.expiry) || "—"}
                                            </td>
                                        )}

                                        {limits && (
                                            <td>{limit ? limit.sold : "—"}</td>
                                        )}

                                        {limits && (
                                            <td>{limit ? limit.left : "—"}</td>
                                        )}

                                        <td className="sre-col-qty">
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.001"
                                                max={limit?.left}
                                                className="sre-num"
                                                value={row.qty}
                                                style={errorBorder(
                                                    qtyErrors[index] ||
                                                    fieldErrors[`qty-${row.key}`]
                                                )}
                                                onChange={(e) =>
                                                    updateRow(row.key, {
                                                        qty: e.target.value
                                                    })
                                                }
                                            />

                                            {qtyErrors[index] && (
                                                <small
                                                    style={{
                                                        display: "block",
                                                        color: "#dc2626"
                                                    }}
                                                >
                                                    {qtyErrors[index]}
                                                </small>
                                            )}
                                        </td>

                                        <td className="sre-col-unit">
                                            <span className="sre-center">
                                                {row.unit}
                                            </span>
                                        </td>

                                        <td className="sre-col-price">
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                className="sre-num"
                                                value={row.price}
                                                style={errorBorder(fieldErrors[`price-${row.key}`])}
                                                onChange={(e) =>
                                                    updateRow(row.key, {
                                                        price: e.target.value
                                                    })
                                                }
                                            />
                                        </td>

                                        <td className="sre-col-tax">
                                            <select
                                                className="sre-tax-select"
                                                value={Number(row.tax || 0)}
                                                disabled={isUnregistered}
                                                onChange={(e) =>
                                                    updateRow(row.key, {
                                                        tax: Number(e.target.value)
                                                    })
                                                }
                                            >
                                                {rowRates.map((rate) => (
                                                    <option
                                                        key={rate}
                                                        value={rate}
                                                    >
                                                        {rate}%
                                                    </option>
                                                ))}
                                            </select>
                                        </td>

                                        <td className="sre-col-taxamt sre-muted">
                                            {minus(taxAmt)}
                                        </td>

                                        <td className="sre-col-amount sre-amount">
                                            {row.itemId
                                                ? minus(amount)
                                                : money(0)}
                                        </td>

                                        {settings.show_remark && (
                                            <td>
                                                <input
                                                    type="text"
                                                    value={row.remark || ""}
                                                    disabled={readOnly}
                                                    placeholder="Item remark"
                                                    onChange={(e) =>
                                                        updateRow(row.key, {
                                                            remark: e.target.value
                                                        })
                                                    }
                                                />
                                            </td>
                                        )}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </section>

                {/* FOOTER */}
                <section className="sre-footer">
                    <div className="sre-footer-left">
                        <div className="sre-row">
                            <div className="sre-field sre-grow-1">
                                <label>Credit Days</label>

                                <input
                                    type="number"
                                    min="0"
                                    value={creditDays}
                                    style={errorBorder(fieldErrors.creditDays)}
                                    onChange={(e) =>
                                        handleCreditDays(e.target.value)
                                    }
                                />
                            </div>

                            <div className="sre-field sre-grow-1">
                                <label>Due Date</label>

                                <DateInput
                                    value={dueDate}
                                    hasError={fieldErrors.dueDate}
                                    disabled={readOnly}
                                    onChange={handleDueDate}
                                />
                            </div>
                        </div>

                        <div className="sre-field">
                            <label>Overall Sales Return Remark</label>

                            <textarea
                                rows="3"
                                placeholder="Add generic transaction details..."
                                value={remark}
                                onChange={(e) =>
                                    setRemark(e.target.value)
                                }
                            />
                        </div>
                    </div>

                    <div className="sre-footer-right">
                        <div className="sre-total-line">
                            <div>
                                Total Items: <strong>{totals.items}</strong>
                            </div>

                            <div className="sre-total-right">
                                <span>Total Taxable:</span>
                                <strong>{minus(totals.taxable)}</strong>
                            </div>
                        </div>

                        <div className="sre-total-line sre-end">
                            <div className="sre-total-right">
                                <span>Total Tax:</span>
                                <strong>{minus(totals.tax)}</strong>
                            </div>
                        </div>

                        <div className="sre-roundline">
                            <label className="sre-check">
                                <input
                                    type="checkbox"
                                    checked={autoRound}
                                    onChange={(e) =>
                                        setAutoRound(e.target.checked)
                                    }
                                />

                                Auto Round-Off:
                            </label>

                            <input
                                type="text"
                                readOnly
                                className="sre-roundoff"
                                value={minus(
                                    autoRound ? totals.roundOff : 0
                                )}
                            />
                        </div>

                        <div className="sre-net">
                            <span>Credit Amount:</span>
                            <strong>-₹ {money(totals.net)}</strong>
                        </div>

                        {gstNote && (
                            <p className="sre-gst-note">{gstNote}</p>
                        )}
                    </div>
                </section>
            </fieldset>

            {/* ERROR + ACTIONS */}
            <footer className="sre-actions">
                {error && (
                    <p className="sre-error">{error}</p>
                )}

                {readOnly ? (
                    <button
                        type="button"
                        className="sre-btn sre-btn-primary"
                        onClick={handleCancel}
                    >
                        Close
                    </button>
                ) : (
                    <>
                        <button
                            type="button"
                            className="sre-btn sre-btn-light"
                            onClick={handleCancel}
                        >
                            Cancel
                        </button>

                        <button
                            type="button"
                            className="sre-btn sre-btn-primary"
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
            </footer>
        </main>
    );
}

/* =====================================================
   SCREEN 1 : SALES RETURN MASTER  (main page)
   ===================================================== */

const sortableColumns = {
    date: (r) => r.date,
    origInvoiceNo: (r) => r.origInvoiceNo || r.origInwardNo,
    partyName: (r) => r.partyName,
    creditNoteNo: (r) => r.creditNoteNo
};

export default function SaleReturn() {
    const [settings, setSettings] = useState(
        DEFAULT_SALES_RETURN_SETTINGS
    );

    useEffect(() => {
        let active = true;

        api.get("settings/sales-return/")
            .then(({ data }) => {
                if (
                    active &&
                    data.success &&
                    data.settings
                ) {
                    setSettings({
                        ...DEFAULT_SALES_RETURN_SETTINGS,
                        ...data.settings
                    });
                }
            })
            .catch((error) => {
                console.error(
                    "Sales Return settings:",
                    error.response?.data || error
                );

                toast.error(
                    errorText(
                        error,
                        "Unable to load Sales Return settings."
                    )
                );
            });

        return () => {
            active = false;
        };
    }, []);

    const [sales, setSales] = useState([]);
    const [returns, setReturns] = useState([]);
    const [deletedReturns, setDeletedReturns] = useState([]);
    const [ledgers, setLedgers] = useState([]);
    const [itemMaster, setItemMaster] = useState([]);
    const [loading, setLoading] = useState(true);
    const [listError, setListError] = useState("");

    const fetchReturns = async () => {
        try {
            const response = await api.get(
                "sales-returns/?deleted=all"
            );

            const records = asList(response.data).map(returnFromApi);

            setReturns(
                records.filter((item) => !item.deleted)
            );

            setDeletedReturns(
                records.filter((item) => item.deleted)
            );
        } catch (error) {
            console.error(
                "Fetch sales returns error:",
                error.response?.data || error
            );

            const message = errorText(
                error,
                "Unable to load sales returns. Check that the Django API is running."
            );

            setListError(message);
            toast.error(message);
        }
    };

    const fetchSales = async () => {
        try {
            const response = await api.get("sales/");

            setSales(
                asList(response.data).map(saleFromApi)
            );
        } catch (error) {
            console.error(
                "Fetch sales error:",
                error.response?.data || error
            );

            const message = errorText(
                error,
                "Unable to load sales invoices."
            );

            setListError(message);
            toast.error(message);
        }
    };

    // Load ledgers and items from API
    const loadLookups = async () => {
        try {
            const { data } = await api.get("sale-lookups/");

            const ledgerRows = asList(data?.ledgers);
            const itemRows = asList(data?.items);

            setLedgers(ledgerRows);
            setItemMaster(itemRows);

            console.log(
                "Sales Return Ledger Groups:",
                ledgerRows.map((ledger) => ({
                    id: ledger.id,
                    name: ledger.name,
                    group: groupName(ledger)
                }))
            );
        } catch (error) {
            console.error(
                "Sale lookups error:",
                error.response?.data || error
            );

            toast.error(
                errorText(
                    error,
                    "Unable to load customer ledgers and items."
                )
            );
        }
    };

    useEffect(() => {
        let active = true;

        (async () => {
            setLoading(true);
            setListError("");

            await Promise.all([
                fetchReturns(),
                fetchSales(),
                loadLookups()
            ]);

            if (active) {
                setLoading(false);
            }
        })();

        return () => {
            active = false;
        };
    }, []);

    const [screen, setScreen] = useState({
        name: "list",
        mode: "add",
        record: null,
        source: null
    });

    const [showDeleted, setShowDeleted] = useState(false);
    const [search, setSearch] = useState("");

    const [sort, setSort] = useState({
        key: null,
        dir: "asc"
    });

    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);

    const visibleReturns = useMemo(() => {
        const source = showDeleted
            ? deletedReturns
            : returns;

        let rows = source.filter((item) =>
            `${item.creditNoteNo} ${item.partyName} ${item.origInwardNo} ${item.origInvoiceNo}`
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
                const result = String(getValue(a)).localeCompare(
                    String(getValue(b)),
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
        returns,
        deletedReturns,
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
                : {
                    key,
                    dir: "asc"
                }
        );
    };

    const updateColumnFilter = (key, value) => {
        setColumnFilters((current) => ({
            ...current,
            [key]: value
        }));
    };

    // Next credit note number
    const getNextNo = () => {
        const prefix = settings.credit_note_prefix || "CN-";

        const highest = [...returns, ...deletedReturns].reduce(
            (max, item) => {
                const value = String(item.creditNoteNo || "");

                const suffix = value.startsWith(prefix)
                    ? value.slice(prefix.length)
                    : value.replace(/\D/g, "");

                return Math.max(
                    max,
                    parseInt(suffix, 10) || 0
                );
            },
            Number(settings.credit_note_start_sequence || 1001) - 1
        );

        return `${prefix}${highest + 1}`;
    };

    const goList = () => {
        setScreen({
            name: "list",
            mode: "add",
            record: null,
            source: null
        });
    };

    const openSelect = () => {
        fetchSales();
        loadLookups();

        setScreen({
            name: "select",
            mode: "add",
            record: null,
            source: null
        });
    };

    const openFromInvoice = (sale) => {
        setScreen({
            name: "entry",
            mode: "add",
            record: null,
            source: sale
        });
    };

    const openManual = () => {
        setScreen({
            name: "entry",
            mode: "add",
            record: null,
            source: null
        });
    };

    const openEdit = (item) => {
        loadLookups();

        setScreen({
            name: "entry",
            mode: "edit",
            record: item,
            source: null
        });
    };

    const openView = (item) => {
        setScreen({
            name: "entry",
            mode: "view",
            record: item,
            source: null
        });
    };

    // INSERT / UPDATE through Django API
    const handleSave = async (payload) => {
        const editingId = screen.record?.id ?? null;

        const duplicate = [...returns, ...deletedReturns].some(
            (item) =>
                item.id !== editingId &&
                item.creditNoteNo.toLowerCase() ===
                payload.creditNoteNo.toLowerCase()
        );

        if (duplicate) {
            return "This Credit Note No. already exists.";
        }

        try {
            if (screen.mode === "edit") {
                await api.put(
                    `sales-returns/${editingId}/`,
                    returnToApi(payload)
                );
            } else {
                await api.post(
                    "sales-returns/",
                    returnToApi(payload)
                );
            }

            await fetchReturns();

            toast.success(
                screen.mode === "edit"
                    ? "Sales return updated successfully."
                    : "Sales return saved successfully."
            );

            goList();

            return undefined;
        } catch (error) {
            console.error(
                "Save sales return error:",
                error.response?.data || error
            );

            const message = errorText(
                error,
                "Unable to save sales return. Please check the server and try again."
            );

            toast.error(message);

            return message;
        }
    };

    // DELETE
    const deleteReturn = async (item) => {
        if (
            !window.confirm(
                `Move return "${item.creditNoteNo}" to Deleted Returns?`
            )
        ) {
            return;
        }

        try {
            await api.delete(`sales-returns/${item.id}/`);

            await fetchReturns();

            toast.success(
                "Sales return moved to Deleted Returns."
            );
        } catch (error) {
            console.error(
                "Delete sales return error:",
                error.response?.data || error
            );

            toast.error(
                errorText(
                    error,
                    "Unable to delete this sales return."
                )
            );
        }
    };

    // RESTORE
    const restoreReturn = async (item) => {
        try {
            await api.post(
                `sales-returns/${item.id}/restore/`
            );

            await fetchReturns();

            toast.success(
                "Sales return restored successfully."
            );
        } catch (error) {
            console.error(
                "Restore sales return error:",
                error.response?.data || error
            );

            toast.error(
                errorText(
                    error,
                    "Unable to restore this sales return."
                )
            );
        }
    };

    // PERMANENT DELETE
    const permanentlyDelete = async (item) => {
        if (
            !window.confirm(
                `Permanently delete return "${item.creditNoteNo}"? This cannot be undone.`
            )
        ) {
            return;
        }

        try {
            await api.delete(
                `sales-returns/${item.id}/permanent-delete/`
            );

            await fetchReturns();

            toast.success(
                "Sales return permanently deleted."
            );
        } catch (error) {
            console.error(
                "Permanent delete error:",
                error.response?.data || error
            );

            toast.error(
                errorText(
                    error,
                    "Unable to permanently delete this sales return."
                )
            );
        }
    };

    const toggleDeleted = () => {
        setShowDeleted((current) => !current);
        setSearch("");
        setOpenFilter(null);
    };

    // Header cell with filter + sort icons
    const renderSortableTh = (label, key) => (
        <th>
            <div className="srm-th-inner">
                <span>{label}</span>

                <div className="srm-th-tools">
                    <button
                        type="button"
                        className={`srm-th-btn ${
                            columnFilters[key] ? "active" : ""
                        }`}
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
                        className={`srm-th-btn ${
                            sort.key === key ? "active" : ""
                        } ${
                            sort.key === key && sort.dir === "desc"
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
                <div className="srm-filter-pop">
                    <input
                        type="text"
                        autoFocus
                        placeholder={`Filter ${label}...`}
                        value={columnFilters[key] || ""}
                        onChange={(e) =>
                            updateColumnFilter(key, e.target.value)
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

    // SCREEN 2 : select invoice
    if (screen.name === "select") {
        return (
            <InvoicePicker
                sales={sales}
                onBack={goList}
                onCreate={openFromInvoice}
                onSkip={openManual}
            />
        );
    }

    // SCREEN 3 : return entry
    if (screen.name === "entry") {
        return (
            <ReturnEntry
                key={`${screen.mode}-${screen.record?.id ?? screen.source?.id ?? "manual"}`}
                mode={screen.mode}
                data={screen.record}
                source={screen.source}
                nextNo={getNextNo()}
                settings={settings}
                sales={sales}
                returns={returns}
                ledgers={ledgers}
                itemMaster={itemMaster}
                onSave={handleSave}
                onCancel={goList}
                onBack={
                    screen.mode === "add"
                        ? openSelect
                        : goList
                }
            />
        );
    }

    // SCREEN 1 : list
    return (
        <main className="srm-page">
            <header className="srm-toolbar">
                <div className="srm-toolbar-left">
                    <h1>
                        {showDeleted
                            ? "Deleted Sales Returns"
                            : "Sales Return Master"}
                    </h1>

                    {!showDeleted && (
                        <button
                            className="srm-btn srm-btn-primary"
                            onClick={openSelect}
                        >
                            <IconPlus />
                            Add Return
                        </button>
                    )}

                    <button
                        className="srm-btn srm-btn-outline-danger"
                        onClick={toggleDeleted}
                    >
                        {showDeleted
                            ? <IconRestore />
                            : <IconTrash />}

                        {showDeleted
                            ? "Active Returns"
                            : "Deleted Returns"}
                    </button>
                </div>

                <div className="srm-search">
                    <IconSearch />

                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search Credit Note, Customer, Invoice..."
                    />
                </div>
            </header>

            <div className="srm-table-wrap">
                {listError && (
                    <p
                        className="sre-error"
                        style={{
                            color: "#dc2626",
                            margin: "8px 0"
                        }}
                    >
                        {listError}
                    </p>
                )}

                {loading ? (
                    <p className="srm-empty">
                        Loading sales returns...
                    </p>
                ) : (
                    <table className="srm-table">
                        <thead>
                            <tr>
                                {renderSortableTh("Date", "date")}
                                {renderSortableTh(
                                    "Credit Note No.",
                                    "creditNoteNo"
                                )}
                                {renderSortableTh(
                                    "Customer",
                                    "partyName"
                                )}

                                <th className="srm-amount-col">
                                    Return Amount
                                </th>

                                {renderSortableTh(
                                    "Orig. Inv No.",
                                    "origInvoiceNo"
                                )}

                                <th>Status</th>
                                <th className="srm-action-col">View</th>

                                {!showDeleted && (
                                    <th className="srm-action-col">
                                        Edit
                                    </th>
                                )}

                                <th className="srm-action-col">
                                    {showDeleted
                                        ? "Restore"
                                        : "Delete"}
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            {visibleReturns.map((item) => (
                                <tr key={item.id}>
                                    <td className="srm-muted">
                                        {showDate(item.date)}
                                    </td>

                                    <td className="srm-bold">
                                        {item.creditNoteNo}
                                    </td>

                                    <td>
                                        <button
                                            className="srm-link"
                                            onClick={() => openView(item)}
                                        >
                                            {item.partyName}
                                        </button>
                                    </td>

                                    <td className="srm-amount-col srm-return-amount">
                                        {formatCurrency(
                                            0 - item.totals.net
                                        )}
                                    </td>

                                    <td className="srm-muted">
                                        {item.origInvoiceNo ||
                                            item.origInwardNo}
                                    </td>

                                    <td>
                                        <span
                                            className={`srm-status ${(
                                                item.status || "POSTED"
                                            ).toLowerCase()}`}
                                        >
                                            {item.status}
                                        </span>
                                    </td>

                                    <td className="srm-action-col">
                                        <button
                                            className="srm-icon-btn"
                                            title="View"
                                            onClick={() => openView(item)}
                                        >
                                            <IconEye />
                                        </button>
                                    </td>

                                    {!showDeleted && (
                                        <td className="srm-action-col">
                                            <button
                                                className="srm-icon-btn"
                                                title="Edit"
                                                onClick={() => openEdit(item)}
                                            >
                                                <IconPencil />
                                            </button>
                                        </td>
                                    )}

                                    <td className="srm-action-col">
                                        {showDeleted ? (
                                            <>
                                                <button
                                                    className="srm-icon-btn restore"
                                                    title="Restore"
                                                    onClick={() =>
                                                        restoreReturn(item)
                                                    }
                                                >
                                                    <IconRestore />
                                                </button>

                                                <button
                                                    className="srm-icon-btn danger"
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
                                                className="srm-icon-btn danger"
                                                title="Delete"
                                                onClick={() =>
                                                    deleteReturn(item)
                                                }
                                            >
                                                <IconTrash />
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}

                            {visibleReturns.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={showDeleted ? 8 : 9}
                                        className="srm-empty"
                                    >
                                        No sales returns found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </main>
    );
}