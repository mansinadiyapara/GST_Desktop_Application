
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import api from "../api/axios";
import "../css/Setting.css";


// =====================================================
// TOAST HELPERS
// =====================================================

const toastError = (message) =>
    toast.error(message, { toastId: message });

const toastSuccess = (message) =>
    toast.success(message);

// =====================================================
// COMPANY NAME
// =====================================================

const getCompanyName = () => {
    try {
        const direct = localStorage.getItem("companyName");
        if (direct) return direct;

        const company = JSON.parse(
            localStorage.getItem("company") || "null"
        );

        if (company?.name) return company.name;

        const user = JSON.parse(
            localStorage.getItem("user") || "null"
        );

        return user?.companyName || user?.company?.name || "";
    } catch {
        return "";
    }
};

// =====================================================
// KEYBOARD SHORTCUTS (works on every screen)
// "page" must match the tab name in App.jsx
// =====================================================

const PAGE_SHORTCUTS = [
    { code: "KeyH", keys: "Alt + H", label: "Dashboard", page: "Dashboard" },
    { code: "KeyC", keys: "Alt + C", label: "Company Master", page: "Company Master" },
    { code: "KeyG", keys: "Alt + G", label: "Ledger Groups", page: "Ledger Groups" },
    { code: "KeyL", keys: "Alt + L", label: "Ledger Master", page: "Ledger Master" },
    { code: "KeyI", keys: "Alt + I", label: "Item Master", page: "Item Master" },
    { code: "KeyI", shift: true, keys: "Alt + Shift + I", label: "Item Groups", page: "Item Groups" },
    { code: "KeyU", keys: "Alt + U", label: "Unit Master", page: "Unit Master" },
    { code: "KeyP", keys: "Alt + P", label: "Purchase", page: "Purchase Master" },
    { code: "KeyP", shift: true, keys: "Alt + Shift + P", label: "Purchase Return", page: "Purchase Return" },
    { code: "KeyS", keys: "Alt + S", label: "Sales", page: "Sales Master" },
    { code: "KeyS", shift: true, keys: "Alt + Shift + S", label: "Sales Return", page: "Sales Return" },
    { code: "KeyR", keys: "Alt + R", label: "Receipt", page: "Receipt" },
    { code: "KeyY", keys: "Alt + Y", label: "Payment", page: "Payment" },
    { code: "KeyY", shift: true, keys: "Alt + Shift + Y", label: "Payment Ledger", page: "Payment Ledger" },
    { code: "KeyX", keys: "Alt + X", label: "Expense", page: "Expense Master" },
    { code: "KeyK", keys: "Alt + K", label: "Stock Summary", page: "Stock Summary" },
    { code: "Comma", keys: "Alt + ,", label: "Settings", page: "Settings" }
];

const ACTION_SHORTCUTS = [
    { keys: "Alt + N", label: "New / Add on the current screen" },
    { keys: "Ctrl + S", label: "Save or Update the open form" },
    { keys: "/", label: "Go to the search box" },
    { keys: "Esc", label: "Back to the list" }
];

// first enabled button on the open screen whose text matches
const findButton = (pattern) =>
    [...document.querySelectorAll(".workspace button")].find(
        (button) =>
            !button.disabled &&
            button.offsetParent !== null &&
            pattern.test(button.textContent.trim())
    );

// Mount once in App.jsx:  <GlobalShortcuts onOpenPage={openPage} />
export function GlobalShortcuts({ onOpenPage }) {

    useEffect(() => {
        const onKeyDown = (event) => {
            if (event.repeat) return;

            // Ctrl + S : save
            if ((event.ctrlKey || event.metaKey) && !event.altKey && event.code === "KeyS") {
                event.preventDefault();
                findButton(/^\W*(save|update)\b/i)?.click();
                return;
            }

            if (event.ctrlKey || event.metaKey) return;

            // Alt + key : open a page or add new
            if (event.altKey) {
                if (event.code === "KeyN") {
                    event.preventDefault();
                    findButton(/^\W*(add|new)\b/i)?.click();
                    return;
                }

                const page = PAGE_SHORTCUTS.find(
                    (p) => p.code === event.code && !!p.shift === event.shiftKey
                );

                if (page) {
                    event.preventDefault();
                    onOpenPage(page.page);
                }
                return;
            }

            // "/" : search (not while typing)
            if (event.key === "/" && !event.target.closest("input, textarea, select")) {
                const box = document.querySelector('.workspace input[placeholder*="Search" i]');
                if (box) {
                    event.preventDefault();
                    box.focus();
                }
                return;
            }

            // Esc : back to list (an open dialog is left alone)
            if (event.key === "Escape" && !document.querySelector('[role="dialog"]')) {
                const back = document.querySelector('button[title="Back to List"]');
                if (!back) return;

                const editing = findButton(/^\W*(save|update)\b/i);
                if (!editing || window.confirm("Leave this form? Unsaved changes will be lost.")) {
                    back.click();
                }
            }
        };

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [onOpenPage]);

    return null;
}

// =====================================================
// SETTINGS SECTIONS
// =====================================================

const SECTIONS = [
    {
        id: "purchaseEntry",
        title: "Purchase Entry",
        color: "#0b5fb5",
        endpoint: "settings/purchase-entry/",
        items: [
            {
                key: "showSku",
                type: "check",
                label: "Show SKU Column",
                desc: "Display Item Code/SKU column in purchase grid",
                def: false
            },
            {
                key: "showBatch",
                type: "check",
                label: "Show Batch Column",
                desc: "Display batch field in purchase grid",
                def: false
            },
            {
                key: "showExpiry",
                type: "check",
                label: "Show Expiry Column",
                desc: "Display expiry date field in purchase grid",
                def: false
            },
            {
                key: "showRemark",
                type: "check",
                label: "Show Item Remark",
                desc: "Display per-item remark field in purchase grid",
                def: false
            },
            {
                key: "mergeSimilar",
                type: "check",
                label: "Merge Similar Items",
                desc: "Automatically merge duplicate items in purchase grid",
                def: false
            },
            {
                key: "allowSameInvoice",
                type: "check",
                label: "Allow Same Invoice Number",
                desc: "If unticked, every purchase must have a unique invoice number",
                def: false
            },
            {
                key: "series",
                type: "series",
                label: "Inward Number Series",
                desc: "Add multiple prefixes and select the one to use",
                prefixKey: "inwardPrefix",
                startKey: "inwardStart",
                prefixDef: "P-",
                startDef: 1001
            }
        ]
    },

    {
        id: "purchaseReturn",
        title: "Purchase Return",
        color: "#d92d20",
        endpoint: "settings/purchase-return/",
        items: [
            {
                key: "showSku",
                type: "check",
                label: "Show SKU",
                desc: "Show SKU field in Purchase Return",
                def: false
            },
            {
                key: "showBatch",
                type: "check",
                label: "Show Batch",
                desc: "Show Batch field in Purchase Return",
                def: false
            },
            {
                key: "showExpiry",
                type: "check",
                label: "Show Expiry",
                desc: "Show Expiry field in Purchase Return",
                def: false
            },
            {
                key: "showRemark",
                type: "check",
                label: "Show Item Remark",
                desc: "Show Item Remark field in Purchase Return",
                def: false
            },
            {
                key: "series",
                type: "series",
                label: "Debit Note Series",
                desc: "Add multiple prefixes and select the one to use",
                prefixKey: "debitNotePrefix",
                prefixDef: "DN-",
                startDef: 1
            }
        ]
    },

    {
        id: "salesEntry",
        title: "Sales Entry",
        color: "#16a34a",
        endpoint: "settings/sales-entry/",
        items: [
            {
                key: "showSku",
                type: "check",
                label: "Show SKU Column",
                desc: "Display Item Code/SKU column in sales grid",
                def: false
            },
            {
                key: "showBatch",
                type: "check",
                label: "Show Batch Column",
                desc: "Display batch field in sales grid",
                def: false
            },
            {
                key: "showExpiry",
                type: "check",
                label: "Show Expiry Column",
                desc: "Display expiry date field in sales grid",
                def: false
            },
            {
                key: "showRemark",
                type: "check",
                label: "Show Item Remark",
                desc: "Display per-item remark field in sales grid",
                def: false
            },
            {
                key: "mergeSimilar",
                type: "check",
                label: "Merge Similar Items",
                desc: "Automatically merge duplicate items in sales grid",
                def: false
            },
            {
                key: "series",
                type: "series",
                label: "Invoice Number Series",
                desc: "Add multiple prefixes and select the one to use",
                prefixKey: "invoicePrefix",
                startKey: "invoiceStart",
                prefixDef: "SAL-",
                startDef: 10001
            }
        ]
    },

    {
        id: "salesReturn",
        title: "Sales Return / Credit Note",
        color: "#ea580c",
        endpoint: "settings/sales-return/",
        items: [
            {
                key: "showSku",
                type: "check",
                label: "Show SKU Column",
                desc: "Display Item Code/SKU in sales return grid",
                def: false
            },
            {
                key: "showBatch",
                type: "check",
                label: "Show Batch Column",
                desc: "Batch tracking in sales return entries",
                def: false
            },
            {
                key: "showExpiry",
                type: "check",
                label: "Show Expiry Column",
                desc: "Expiry date in sales return entries",
                def: false
            },
            {
                key: "showRemark",
                type: "check",
                label: "Show Remark Column",
                desc: "Per-item remark in sales returns",
                def: false
            },
            {
                key: "series",
                type: "series",
                label: "Credit Note Series",
                desc: "Add multiple prefixes and select the one to use",
                prefixKey: "creditNotePrefix",
                startKey: "creditNoteStart",
                prefixDef: "CN-",
                startDef: 1001
            }
        ]
    },

    {
        id: "receipt",
        title: "Receipt Voucher",
        color: "#059669",
        endpoint: "settings/receipt-voucher/",
        items: [
            {
                key: "series",
                type: "series",
                label: "Receipt Number Series",
                desc: "Add multiple prefixes and select the one to use",
                prefixKey: "receiptPrefix",
                startKey: "receiptStart",
                prefixDef: "RCT-",
                startDef: 26001
            }
        ]
    },

    {
        id: "payment",
        title: "Payment Voucher",
        color: "#dc2626",
        endpoint: "settings/payment-voucher/",
        items: [
            {
                key: "series",
                type: "series",
                label: "Payment Number Series",
                desc: "Add multiple prefixes and select the one to use",
                prefixKey: "paymentPrefix",
                startKey: "paymentStart",
                prefixDef: "PMT-",
                startDef: 27001
            }
        ]
    }
];

// =====================================================
// API FIELD MAPPING
// =====================================================

const FIELD_MAP = {
    purchaseEntry: {
        showSku: "show_sku",
        showBatch: "show_batch",
        showExpiry: "show_expiry",
        showRemark: "show_remark",
        mergeSimilar: "merge_similar",
        allowSameInvoice: "allow_same_invoice",
        inwardPrefix: "inward_prefix",
        inwardStart: "inward_start_sequence"
    },

    purchaseReturn: {
        showSku: "show_sku",
        showBatch: "show_batch",
        showExpiry: "show_expiry",
        showRemark: "show_remark",
        debitNotePrefix: "debit_note_prefix"
    },

    salesEntry: {
        showSku: "show_sku",
        showBatch: "show_batch",
        showExpiry: "show_expiry",
        showRemark: "show_remark",
        mergeSimilar: "merge_similar",
        invoicePrefix: "invoice_prefix",
        invoiceStart: "invoice_start_sequence"
    },

    salesReturn: {
        showSku: "show_sku",
        showBatch: "show_batch",
        showExpiry: "show_expiry",
        showRemark: "show_remark",
        creditNotePrefix: "credit_note_prefix",
        creditNoteStart: "credit_note_start_sequence"
    },

    receipt: {
        receiptPrefix: "receipt_prefix",
        receiptStart: "receipt_start_sequence"
    },

    payment: {
        paymentPrefix: "payment_prefix",
        paymentStart: "payment_start_sequence"
    }
};

// =====================================================
// NUMBER SERIES HELPERS
// =====================================================

const getSeriesItem = (sectionId) =>
    SECTIONS.find((section) => section.id === sectionId)
        ?.items.find((item) => item.type === "series");

const withSeries = (item, sectionValues, series, activeSeries) => {
    const safeIndex = Math.max(
        0,
        Math.min(activeSeries, series.length - 1)
    );

    const selected = series[safeIndex];

    if (!selected) {
        return {
            ...sectionValues,
            series: [],
            activeSeries: 0
        };
    }

    return {
        ...sectionValues,
        series,
        activeSeries: safeIndex,
        [item.prefixKey]: selected.prefix,
        ...(item.startKey && {
            [item.startKey]: selected.start
        })
    };
};

// =====================================================
// DEFAULT VALUES
// =====================================================

const buildDefaults = () => {
    const result = {};

    SECTIONS.forEach((section) => {
        result[section.id] = {};

        section.items.forEach((item) => {
            if (item.type !== "series") {
                result[section.id][item.key] = item.def;
                return;
            }

            result[section.id][item.prefixKey] = item.prefixDef;

            if (item.startKey) {
                result[section.id][item.startKey] = item.startDef;
            }

            result[section.id].series = [
                {
                    prefix: item.prefixDef,
                    start: item.startDef
                }
            ];

            result[section.id].activeSeries = 0;
        });
    });

    return result;
};

// =====================================================
// LOAD DEFAULT SETTINGS
// =====================================================

export const loadSettings = () => buildDefaults();

// =====================================================
// API TO REACT CONVERSION
// =====================================================

const convertFromAPI = (sectionId, apiData, previousValues) => {
    const mapping = FIELD_MAP[sectionId];

    const updatedSection = {
        ...previousValues[sectionId]
    };

    Object.entries(mapping).forEach(([reactKey, apiKey]) => {
        if (
            apiData[apiKey] !== undefined &&
            apiData[apiKey] !== null
        ) {
            updatedSection[reactKey] = apiData[apiKey];
        }
    });

    const item = getSeriesItem(sectionId);

    if (!item) return updatedSection;

    const prefix = updatedSection[item.prefixKey];
    let series = apiData.number_series;

    if (!Array.isArray(series) || series.length === 0) {
        series = [
            {
                prefix,
                start: item.startKey
                    ? updatedSection[item.startKey]
                    : item.startDef
            }
        ];
    }

    const active = Math.max(
        series.findIndex((row) => row.prefix === prefix),
        0
    );

    return withSeries(item, updatedSection, series, active);
};

// =====================================================
// REACT TO API CONVERSION
// =====================================================

const convertToAPI = (sectionId, sectionValues) => {
    const mapping = FIELD_MAP[sectionId];
    const result = {};

    Object.entries(mapping).forEach(([reactKey, apiKey]) => {
        const value = sectionValues[reactKey];

        result[apiKey] =
            typeof value === "number"
                ? Number(value)
                : value;
    });

    if (getSeriesItem(sectionId)) {
        result.number_series = sectionValues.series;
    }

    return result;
};

// =====================================================
// ICON
// =====================================================

const IconCheck = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <path d="M20 6L9 17l-5-5" />
    </svg>
);

// =====================================================
// SETTINGS COMPONENT
// =====================================================

export default function Setting({ companyName }) {
    const company = companyName || getCompanyName();

    const [values, setValues] = useState(buildDefaults);
    const [saved, setSaved] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    // =================================================
    // GET SETTINGS
    // =================================================

    useEffect(() => {
        let mounted = true;

        const fetchSettings = async () => {
            setLoading(true);
            setError("");

            try {
                const responses = await Promise.all(
                    SECTIONS.map(async (section) => {
                        const response = await api.get(section.endpoint);

                        const data = response.data || {};

                        return {
                            sectionId: section.id,
                            settings: data.settings || data
                        };
                    })
                );

                if (!mounted) return;

                setValues((previousValues) => {
                    const updatedValues = {
                        ...previousValues
                    };

                    responses.forEach((result) => {
                        updatedValues[result.sectionId] =
                            convertFromAPI(
                                result.sectionId,
                                result.settings,
                                previousValues
                            );
                    });

                    return updatedValues;
                });
            } catch (err) {
                console.error(
                    "Settings loading error:",
                    err.response?.data || err
                );

                const message =
                    err.response?.data?.detail ||
                    err.response?.data?.message ||
                    "Unable to load settings. Please check your backend server.";

                if (mounted) {
                    setError(message);
                    toastError(message);
                }
            } finally {
                if (mounted) {
                    setLoading(false);
                }
            }
        };

        fetchSettings();

        return () => {
            mounted = false;
        };
    }, []);

    // =================================================
    // UPDATE INPUT VALUE
    // =================================================

    const setValue = (sectionId, key, value) => {
        setValues((current) => ({
            ...current,
            [sectionId]: {
                ...current[sectionId],
                [key]: value
            }
        }));

        setSaved(false);
        setError("");
    };

    // =================================================
    // NUMBER SERIES
    // SELECT / EDIT / ADD / REMOVE
    // =================================================

    const changeSeries = (
        sectionId,
        item,
        series,
        activeSeries
    ) => {
        setValues((current) => ({
            ...current,
            [sectionId]: withSeries(
                item,
                current[sectionId],
                series,
                activeSeries
            )
        }));

        setSaved(false);
        setError("");
    };

    const renderSeries = (section, item) => {
        const sectionValues = values[section.id];

        const series = sectionValues.series || [];
        const activeSeries = Math.min(
            sectionValues.activeSeries || 0,
            Math.max(series.length - 1, 0)
        );

        const current = series[activeSeries];

        if (!current) return null;

        const update = (field, value) => {
            changeSeries(
                section.id,
                item,
                series.map((row, i) =>
                    i === activeSeries
                        ? { ...row, [field]: value }
                        : row
                ),
                activeSeries
            );
        };

        return (
            <div key={item.key} className="st-row st-series">
                <div className="st-text">
                    <strong>{item.label}</strong>
                    <span>{item.desc}</span>
                </div>

                <div className="st-series-controls">
                    <select
                        className="st-input"
                        aria-label={item.label}
                        value={activeSeries}
                        onChange={(e) =>
                            changeSeries(
                                section.id,
                                item,
                                series,
                                Number(e.target.value)
                            )
                        }
                    >
                        {series.map((row, i) => (
                            <option key={i} value={i}>
                                {row.prefix
                                    ? `${row.prefix}${row.start}`
                                    : "New series"}
                            </option>
                        ))}
                    </select>

                    <input
                        className="st-input"
                        type="text"
                        aria-label="Prefix"
                        placeholder="Prefix"
                        value={current.prefix}
                        onChange={(e) =>
                            update("prefix", e.target.value)
                        }
                    />

                    <input
                        className="st-input"
                        type="number"
                        min={1}
                        aria-label="Start number"
                        placeholder="Start No."
                        value={current.start}
                        onChange={(e) =>
                            update("start", Number(e.target.value))
                        }
                    />

                    <button
                        type="button"
                        className="st-series-btn"
                        onClick={() =>
                            changeSeries(
                                section.id,
                                item,
                                [
                                    ...series,
                                    {
                                        prefix: "",
                                        start: 1
                                    }
                                ],
                                series.length
                            )
                        }
                    >
                        + Add
                    </button>

                    <button
                        type="button"
                        className="st-series-btn st-series-remove"
                        disabled={series.length === 1}
                        onClick={() =>
                            changeSeries(
                                section.id,
                                item,
                                series.filter(
                                    (_, i) => i !== activeSeries
                                ),
                                0
                            )
                        }
                    >
                        Remove
                    </button>
                </div>
            </div>
        );
    };

    // =================================================
    // SAVE SETTINGS
    // =================================================

    const handleSave = async () => {
        if (saving || loading) return;

        // Number series validation
        for (const section of SECTIONS) {
            const rows = values[section.id].series;

            if (!rows) continue;

            const prefixes = rows.map((row) =>
                String(row.prefix || "").trim().toUpperCase()
            );

            const invalid =
                prefixes.some((prefix) => !prefix) ||
                new Set(prefixes).size !== prefixes.length ||
                rows.some(
                    (row) =>
                        !Number.isInteger(Number(row.start)) ||
                        Number(row.start) < 1
                );

            if (invalid) {
                const message =
                    `${section.title}: each series needs a unique prefix and a start number of 1 or more.`;

                setError(message);
                toastError(message);
                return;
            }
        }

        setSaving(true);
        setSaved(false);
        setError("");

        try {
            await Promise.all(
                SECTIONS.map(async (section) => {
                    const payload = convertToAPI(
                        section.id,
                        values[section.id]
                    );

                    const response = await api.put(
                        section.endpoint,
                        payload
                    );

                    return response.data;
                })
            );

            setSaved(true);
            toastSuccess("All settings saved successfully!");
        } catch (err) {
            console.error(
                "Settings saving error:",
                err.response?.data || err
            );

            const message =
                err.response?.data?.detail ||
                err.response?.data?.message ||
                err.message ||
                "Settings save failed!";

            setError(message);
            toastError(message);
        } finally {
            setSaving(false);
        }
    };

    // =================================================
    // UI
    // =================================================

    return (
        <main className="st-page">
            <div className="st-container">

                <header className="st-header">
                    <div>
                        <h1>Application Settings</h1>

                        {company && (
                            <p>Company: {company}</p>
                        )}
                    </div>

                    <div className="st-save-wrap">

                        {saved && (
                            <span className="st-saved">
                                Settings saved
                            </span>
                        )}

                        <button
                            type="button"
                            className="st-save"
                            onClick={handleSave}
                            disabled={saving || loading}
                        >
                            <IconCheck />

                            {saving
                                ? "Saving..."
                                : "Save Settings"}
                        </button>

                    </div>
                </header>

                {loading && (
                    <p>Loading settings...</p>
                )}

                {error && (
                    <p
                        style={{
                            color: "red",
                            marginBottom: "15px"
                        }}
                    >
                        {error}
                    </p>
                )}

                {SECTIONS.map((section) => (
                    <section
                        key={section.id}
                        className="st-section"
                        style={{
                            "--st-color": section.color
                        }}
                    >
                        <h2>{section.title}</h2>

                        <div className="st-list">
                            {section.items.map((item) => {
                                if (item.type === "series") {
                                    return renderSeries(section, item);
                                }

                                const value =
                                    values[section.id][item.key];

                                const inputId =
                                    `${section.id}-${item.key}`;

                                return (
                                    <label
                                        key={item.key}
                                        className="st-row"
                                        htmlFor={inputId}
                                    >
                                        <div className="st-text">
                                            <strong>
                                                {item.label}
                                            </strong>

                                            <span>
                                                {item.desc}
                                            </span>
                                        </div>

                                        {item.type === "check" ? (
                                            <input
                                                id={inputId}
                                                type="checkbox"
                                                className="st-check"
                                                checked={!!value}
                                                onChange={(e) =>
                                                    setValue(
                                                        section.id,
                                                        item.key,
                                                        e.target.checked
                                                    )
                                                }
                                            />
                                        ) : (
                                            <input
                                                id={inputId}
                                                className="st-input"
                                                type={
                                                    item.type === "number"
                                                        ? "number"
                                                        : "text"
                                                }
                                                min={
                                                    item.type === "number"
                                                        ? 1
                                                        : undefined
                                                }
                                                value={value}
                                                onChange={(e) =>
                                                    setValue(
                                                        section.id,
                                                        item.key,
                                                        item.type === "number"
                                                            ? Number(e.target.value)
                                                            : e.target.value
                                                    )
                                                }
                                            />
                                        )}
                                    </label>
                                );
                            })}
                        </div>
                    </section>
                ))}

                {/* KEYBOARD SHORTCUTS */}
                <section
                    className="st-section"
                    style={{ "--st-color": "#7c3aed" }}
                >
                    <h2>Keyboard Shortcuts</h2>

                    <div className="st-list">
                        {[...PAGE_SHORTCUTS, ...ACTION_SHORTCUTS].map((shortcut) => (
                            <div key={shortcut.keys} className="st-row">
                                <div className="st-text">
                                    <strong>{shortcut.label}</strong>
                                </div>

                                <kbd
                                    style={{
                                        border: "1px solid #cbd5e1",
                                        borderBottomWidth: 3,
                                        borderRadius: 6,
                                        padding: "3px 10px",
                                        background: "#f8fafc",
                                        whiteSpace: "nowrap"
                                    }}
                                >
                                    {shortcut.keys}
                                </kbd>
                            </div>
                        ))}
                    </div>
                </section>

            </div>
        </main>
    );
}
