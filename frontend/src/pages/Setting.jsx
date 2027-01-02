import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import api from "../api/axios";
import "../css/Setting.css";
import { GlobalShortcuts, ShortcutSection } from "./Shortcuts";

// App.jsx can keep importing GlobalShortcuts from this file
export { GlobalShortcuts };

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
// INPUT ERRORS
// =====================================================

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

// one { prefix, start } error entry per number series row
const getSeriesErrors = (rows = []) => {
    const prefixes = rows.map((row) =>
        String(row.prefix || "").trim().toUpperCase()
    );

    return rows.map((row, i) => ({
        prefix:
            !prefixes[i] ||
            prefixes.indexOf(prefixes[i]) !== prefixes.lastIndexOf(prefixes[i]),
        start:
            !Number.isInteger(Number(row.start)) ||
            Number(row.start) < 1
    }));
};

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
    const [showErrors, setShowErrors] = useState(false);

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

        // errors show only after Save is clicked, and clear once fixed
        const errors = showErrors ? getSeriesErrors(series) : [];
        const rowError = errors[activeSeries] || {};
        const anyError = errors.some((e) => e.prefix || e.start);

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
                        style={errorBorder(anyError)}
                        aria-invalid={anyError}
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
                        style={errorBorder(rowError.prefix)}
                        aria-invalid={!!rowError.prefix}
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
                        style={errorBorder(rowError.start)}
                        aria-invalid={!!rowError.start}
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
        const badSection = SECTIONS.find((section) =>
            getSeriesErrors(values[section.id].series).some(
                (e) => e.prefix || e.start
            )
        );

        if (badSection) {
            const message =
                `${badSection.title}: each series needs a unique prefix and a start number of 1 or more.`;

            setShowErrors(true);
            setError(message);
            toastError(message);
            setTimeout(
                () => document.querySelector('[aria-invalid="true"]')?.focus(),
                0
            );
            return;
        }

        setShowErrors(false);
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
                <ShortcutSection />

            </div>
        </main>
    );
}