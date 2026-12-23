
import { useEffect, useState } from "react";
import api from "../api/axios";
import "../css/Setting.css";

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
    // -------------------------------------------------
    // PURCHASE ENTRY
    // -------------------------------------------------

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
                key: "inwardPrefix",
                type: "text",
                label: "Inward Prefix",
                desc: "Prefix for purchase inward numbers",
                def: "P-"
            },
            {
                key: "inwardStart",
                type: "number",
                label: "Inward Start Sequence",
                desc: "Starting sequence number",
                def: 1001
            }
        ]
    },

    // -------------------------------------------------
    // PURCHASE RETURN
    // -------------------------------------------------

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
                key: "debitNotePrefix",
                type: "text",
                label: "Debit Note Prefix",
                desc: "Prefix used for Purchase Return Debit Note",
                def: "DN-"
            }
        ]
    },

    // -------------------------------------------------
    // SALES ENTRY
    // Same structure as Purchase Entry
    // -------------------------------------------------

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
                key: "invoicePrefix",
                type: "text",
                label: "Invoice Prefix",
                desc: "Prefix for sales invoice numbers",
                def: "SAL-"
            },
            {
                key: "invoiceStart",
                type: "number",
                label: "Invoice Start Sequence",
                desc: "Starting invoice sequence number",
                def: 10001
            }
        ]
    },

    // -------------------------------------------------
    // SALES RETURN
    // -------------------------------------------------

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
                key: "creditNotePrefix",
                type: "text",
                label: "Credit Note Prefix",
                desc: "Prefix for credit note numbers",
                def: "CN-"
            },
            {
                key: "creditNoteStart",
                type: "number",
                label: "Credit Note Start Sequence",
                desc: "Starting credit note sequence",
                def: 1001
            }
        ]
    },

    // -------------------------------------------------
    // RECEIPT VOUCHER
    // -------------------------------------------------

    {
        id: "receipt",
        title: "Receipt Voucher",
        color: "#059669",
        endpoint: "settings/receipt-voucher/",
        items: [
            {
                key: "receiptPrefix",
                type: "text",
                label: "Receipt Prefix",
                desc: "Prefix for receipt voucher numbers",
                def: "RCT-"
            },
            {
                key: "receiptStart",
                type: "number",
                label: "Receipt Start Sequence",
                desc: "Starting receipt voucher sequence",
                def: 26001
            }
        ]
    },

    // -------------------------------------------------
    // PAYMENT VOUCHER
    // -------------------------------------------------

    {
        id: "payment",
        title: "Payment Voucher",
        color: "#dc2626",
        endpoint: "settings/payment-voucher/",
        items: [
            {
                key: "paymentPrefix",
                type: "text",
                label: "Payment Prefix",
                desc: "Prefix for payment voucher numbers",
                def: "PMT-"
            },
            {
                key: "paymentStart",
                type: "number",
                label: "Payment Start Sequence",
                desc: "Starting payment voucher sequence",
                def: 27001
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
// DEFAULT VALUES
// =====================================================

const buildDefaults = () => {
    const result = {};

    SECTIONS.forEach((section) => {
        result[section.id] = {};

        section.items.forEach((item) => {
            result[section.id][item.key] = item.def;
        });
    });

    return result;
};

// =====================================================
// LOAD DEFAULT SETTINGS
// =====================================================

export const loadSettings = () => {
    return buildDefaults();
};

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

    return updatedSection;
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
        const fetchSettings = async () => {
            setLoading(true);
            setError("");

            try {
                const responses = await Promise.all(
                    SECTIONS.map(async (section) => {
                        const response = await api.get(
                            section.endpoint
                        );

                        const data = response.data || {};

                        return {
                            sectionId: section.id,
                            settings: data.settings || data
                        };
                    })
                );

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

                setError(
                    err.response?.data?.detail ||
                    err.response?.data?.message ||
                    "Unable to load settings. Please check your backend server."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchSettings();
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
    // SAVE SETTINGS
    // =================================================

    const handleSave = async () => {
        if (saving) return;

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
            alert("All settings saved successfully!");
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
            alert(message);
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

            </div>
        </main>
    );
}
