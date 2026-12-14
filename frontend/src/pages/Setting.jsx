import { useEffect, useState } from "react";
import "../css/Setting.css";

/* =====================================================
   APPLICATION SETTINGS

   - Config-driven: add / change a setting in SECTIONS only
   - Save Settings stores values (localStorage for now)
   - Other pages can read the values with loadSettings()
       import { loadSettings } from "./Setting";
       const s = loadSettings();
       s.purchaseEntry.inwardPrefix   // "P-"
   ===================================================== */

const STORAGE_KEY = "app_settings";

// Company name is NOT fixed. Order: prop -> saved login/company data.
// TODO: replace with your real source (auth context / API) if different.
const getCompanyName = () => {
    try {
        const direct = localStorage.getItem("companyName");
        if (direct) return direct;

        const company = JSON.parse(localStorage.getItem("company") || "null");
        if (company?.name) return company.name;

        const user = JSON.parse(localStorage.getItem("user") || "null");
        return user?.companyName || user?.company?.name || "";
    } catch {
        return "";
    }
};

// each company keeps its own settings
const storageKeyFor = (company) => (company ? `${STORAGE_KEY}_${company}` : STORAGE_KEY);

// type: "check" (checkbox)  |  "text"  |  "number"
const SECTIONS = [
    {
        id: "purchaseEntry",
        title: "Purchase Entry",
        color: "#0b5fb5",
        items: [
            { key: "showSku", type: "check", label: "Show SKU Column", desc: "Display Item Code/SKU column in purchase grid", def: false },
            { key: "showBatch", type: "check", label: "Show Batch Column", desc: "Enable batch tracking in purchase entries", def: false },
            { key: "showExpiry", type: "check", label: "Show Expiry Column", desc: "Enable expiry date tracking", def: false },
            { key: "showRemark", type: "check", label: "Show Remark Column", desc: "Per-item remark field", def: false },
            { key: "allowNegativeStock", type: "check", label: "Allow Negative Stock", desc: "Allow items to go below zero stock", def: false },
            { key: "negativeStockWarning", type: "check", label: "Negative Stock Warning", desc: "Show warning when stock goes negative", def: true },
            { key: "mergeSimilar", type: "check", label: "Merge Similar Items", desc: "Auto-merge duplicate items in grid", def: false },
            { key: "autoOpenDetails", type: "check", label: "Auto-Open Item Details", desc: "Open batch/expiry modal on item select", def: false },
            { key: "inwardPrefix", type: "text", label: "Inward Prefix", desc: "Prefix for purchase inward numbers", def: "P-" },
            { key: "inwardStart", type: "number", label: "Inward Start Sequence", desc: "Starting sequence number", def: 1001 }
        ]
    },
    {
        id: "purchaseReturn",
        title: "Purchase Return",
        color: "#d92d20",
        items: [
            { key: "showSku", type: "check", label: "Show SKU Column", desc: "Display Item Code/SKU in return grid", def: false },
            { key: "showBatch", type: "check", label: "Show Batch Column", desc: "Batch tracking in return entries", def: false },
            { key: "showExpiry", type: "check", label: "Show Expiry Column", desc: "Expiry date in return entries", def: false },
            { key: "showRemark", type: "check", label: "Show Remark Column", desc: "Per-item remark in returns", def: false },
            { key: "debitNotePrefix", type: "text", label: "Debit Note Prefix", desc: "Prefix for debit note numbers", def: "DN-" }
        ]
    },
    {
        id: "salesEntry",
        title: "Sales Entry",
        color: "#16a34a",
        items: [
            { key: "showSku", type: "check", label: "Show SKU Column", desc: "Display Item Code/SKU in sales grid", def: false },
            { key: "showBatch", type: "check", label: "Show Batch Column", desc: "Batch tracking in sales entries", def: false },
            { key: "showExpiry", type: "check", label: "Show Expiry Column", desc: "Expiry date in sales entries", def: false },
            { key: "showRemark", type: "check", label: "Show Remark Column", desc: "Per-item remark in sales", def: false },
            { key: "mergeSimilar", type: "check", label: "Merge Similar Items", desc: "Auto-merge duplicate items", def: false },
            { key: "autoOpenDetails", type: "check", label: "Auto-Open Item Details", desc: "Open batch/expiry modal on item select", def: false },
            { key: "allowNegativeStock", type: "check", label: "Allow Negative Stock", desc: "Allow sales when stock is zero", def: false },
            { key: "negativeStockWarning", type: "check", label: "Negative Stock Warning", desc: "Show warning for low stock", def: true },
            { key: "invoicePrefix", type: "text", label: "Invoice Prefix", desc: "Prefix for sales invoice numbers", def: "SAL-" },
            { key: "invoiceStart", type: "number", label: "Invoice Start Sequence", desc: "Starting invoice number", def: 10001 }
        ]
    },
    {
        id: "salesReturn",
        title: "Sales Return / Credit Note",
        color: "#ea580c",
        items: [
            { key: "showSku", type: "check", label: "Show SKU Column", desc: "Display Item Code/SKU in sales return grid", def: false },
            { key: "showBatch", type: "check", label: "Show Batch Column", desc: "Batch tracking in sales return entries", def: false },
            { key: "showExpiry", type: "check", label: "Show Expiry Column", desc: "Expiry date in sales return entries", def: false },
            { key: "showRemark", type: "check", label: "Show Remark Column", desc: "Per-item remark in sales returns", def: false },
            { key: "creditNotePrefix", type: "text", label: "Credit Note Prefix", desc: "Prefix for credit note numbers", def: "CN-" },
            { key: "creditNoteStart", type: "number", label: "Credit Note Start Sequence", desc: "Starting credit note sequence", def: 1001 }
        ]
    },
    {
        id: "receipt",
        title: "Receipt Voucher",
        color: "#059669",
        items: [
            { key: "receiptPrefix", type: "text", label: "Receipt Prefix", desc: "Prefix for receipt voucher numbers", def: "RCT-" },
            { key: "receiptStart", type: "number", label: "Receipt Start Sequence", desc: "Starting receipt voucher sequence", def: 26001 }
        ]
    },
    {
        id: "payment",
        title: "Payment Voucher",
        color: "#dc2626",
        items: [
            { key: "paymentPrefix", type: "text", label: "Payment Prefix", desc: "Prefix for payment voucher numbers", def: "PMT-" },
            { key: "paymentStart", type: "number", label: "Payment Start Sequence", desc: "Starting payment voucher sequence", def: 27001 }
        ]
    }
];

// Default values built from SECTIONS
const buildDefaults = () => {
    const out = {};
    SECTIONS.forEach((section) => {
        out[section.id] = {};
        section.items.forEach((item) => {
            out[section.id][item.key] = item.def;
        });
    });
    return out;
};

// Read saved settings (merged over defaults). Use this from other pages.
export const loadSettings = (company = getCompanyName()) => {

    const defaults = buildDefaults();

    try {

        const saved = JSON.parse(localStorage.getItem(storageKeyFor(company)) || "{}");

        Object.keys(defaults).forEach((id) => {
            defaults[id] = { ...defaults[id], ...(saved[id] || {}) };
        });

    } catch {
        // storage blocked / bad JSON -> defaults
    }

    return defaults;

};

const IconCheck = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 6L9 17l-5-5" />
    </svg>
);


export default function Setting({ companyName }) {

    // prop wins, otherwise read the logged-in company
    const company = companyName || getCompanyName();

    const [values, setValues] = useState(() => loadSettings(company));
    const [saved, setSaved] = useState(false);

    const setValue = (sectionId, key, value) => {
        setValues((cur) => ({
            ...cur,
            [sectionId]: { ...cur[sectionId], [key]: value }
        }));
        setSaved(false);
    };

    const handleSave = () => {

        // TODO: send `values` to your Settings API
        try {
            localStorage.setItem(storageKeyFor(company), JSON.stringify(values));
        } catch {
            // ignore storage errors
        }

        setSaved(true);

    };

    // hide the "saved" message after 2.5 sec
    useEffect(() => {
        if (!saved) return undefined;
        const timer = setTimeout(() => setSaved(false), 2500);
        return () => clearTimeout(timer);
    }, [saved]);


    return (

        <main className="st-page">

            <div className="st-container">

                <header className="st-header">

                    <div>
                        <h1>Application Settings</h1>
                        {company && <p>Company: {company}</p>}
                    </div>

                    <div className="st-save-wrap">

                        {saved && <span className="st-saved">Settings saved</span>}

                        <button type="button" className="st-save" onClick={handleSave}>
                            <IconCheck />
                            Save Settings
                        </button>

                    </div>

                </header>


                {SECTIONS.map((section) => (

                    <section
                        key={section.id}
                        className="st-section"
                        style={{ "--st-color": section.color }}
                    >

                        <h2>{section.title}</h2>

                        <div className="st-list">

                            {section.items.map((item) => {

                                const value = values[section.id][item.key];
                                const inputId = `${section.id}-${item.key}`;

                                return (

                                    <label key={item.key} className="st-row" htmlFor={inputId}>

                                        <div className="st-text">
                                            <strong>{item.label}</strong>
                                            <span>{item.desc}</span>
                                        </div>

                                        {item.type === "check" ? (

                                            <input
                                                id={inputId}
                                                type="checkbox"
                                                className="st-check"
                                                checked={!!value}
                                                onChange={(e) => setValue(section.id, item.key, e.target.checked)}
                                            />

                                        ) : (

                                            <input
                                                id={inputId}
                                                className="st-input"
                                                type={item.type === "number" ? "number" : "text"}
                                                min={item.type === "number" ? 1 : undefined}
                                                value={value}
                                                onChange={(e) =>
                                                    setValue(
                                                        section.id,
                                                        item.key,
                                                        item.type === "number" ? Number(e.target.value) : e.target.value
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