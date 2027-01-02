import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import "../css/LedgerMaster.css";
import LedgerStatement from "./LedgerStatement";

const SERVER = "http://127.0.0.1:8000";
const API = `${SERVER}/api/`;

const toastError = (message) =>
    toast.error(message, { toastId: message });

const toastSuccess = (message) => toast.success(message);

// Send token and opened company with every request
const authFetch = (url, options = {}) => {
    const token = localStorage.getItem("access");
    const company = JSON.parse(localStorage.getItem("openedCompany") || "null");

    return fetch(url, {
        ...options,
        headers: {
            ...options.headers,
            ...(token && { Authorization: `Bearer ${token}` }),
            ...(company && { "X-Company-ID": String(company.id) })
        }
    });
};

// Ledger groups are loaded from Ledger Group Master.
const LEDGER_GROUPS_API = `${API}ledger-groups/`;

const DEFAULT_LEDGER_GROUP_NAMES = [
    "Sundry Creditors",
    "Sundry Debtors",
    "Sales",
    "Purchase",
    "Expense",
    "Cash",
    "Bank",
    "Credit Card"
];

const getPanFromGstin = (gstin) => {
    const value = String(gstin || "").trim().toUpperCase();

    if (value.length !== 15) return "";

    // GSTIN ના 3 થી 12 નંબર PAN હોય છે.
    return value.substring(2, 12);
};

const partyGroups = [
    "Current Assets",
    "Current Liabilities",
    "Duties & Taxes",
    "Sundry Creditors",
    "Sundry Debtors",
    "Sundry Creditors(Current Liabilities)",
    "Sundry Debtors(Current Assets)"
];

// group names are matched without caring about capital letters
const sameGroup = (names, group) =>
    names.includes(String(group || "").trim().toLowerCase());

const isBankGroup = (group) =>
    sameGroup(["bank", "banks", "bank accounts", "bank od a/c"], group);

const isCardGroup = (group) =>
    sameGroup(["credit card", "credit cards"], group);

const openingOnlyGroups = {
    expense: "Dr",
    expenses: "Dr",
    "direct expense": "Dr",
    "direct expenses": "Dr",
    cash: "Dr",
    sale: "Cr",
    sales: "Cr"
};

const groupBalanceType = {
    "Sundry Creditors": "Cr",
    "Sundry Debtors": "Dr",
    "Sundry Creditors(Current Liabilities)": "Cr",
    "Sundry Debtors(Current Assets)": "Dr"
};

const regTypes = [
    "Regular",
    "Composition",
    "Unregistered",
    "Consumer",
    "Overseas",
    "SEZ"
];

const enterpriseTypes = ["Micro", "Small", "Medium"];

const indianStates = [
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

// Django data formatting
const fromApi = (l) => ({
    id: l.id,
    group: l.group_name,
    shortCode: l.short_code,
    name: l.name,
    openingBalance: Number(l.opening_balance || 0),
    balanceType: l.balance_type || "Dr",
    closingBalance: Number(
        l.closing_balance ?? l.opening_balance ?? 0
    ),
    closingBalanceType:
        l.closing_balance_type ?? l.balance_type ?? "Dr",
    totalDebit: Number(l.total_debit || 0),
    totalCredit: Number(l.total_credit || 0),
    status: l.status,
    deleted: l.is_deleted,

    // bank fields
    accountNo: l.account_no || "",
    ifscCode: l.ifsc_code || "",
    upiId: l.upi_id || "",
    branchAddress: l.branch_address || "",
    bankContactPerson: l.bank_contact_person || "",
    bankMobile: l.bank_mobile || "",

    // tax / msme / party fields
    regType: l.reg_type || "Regular",
    gstin: l.gstin || "",
    panNo: l.pan_no || "",
    enterpriseType: l.enterprise_type || "",
    udyamRegNo: l.udyam_reg_no || "",
    majorActivity: l.major_activity || "",
    address: l.address || "",
    city: l.city || "",
    state: l.state || "",
    partyMobile: l.party_mobile || "",
    partyContactPerson: l.party_contact_person || "",
    email: l.email || "",
    creditLimit: l.credit_limit ?? "",
    creditDays: l.credit_days ?? ""
});

// Send JSON to Django
const sendJson = (url, body = {}) =>
    authFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });

// Safely read API error messages
const getResponseMessage = async (res, fallback) => {
    try {
        const data = await res.json();
        return data.error || data.message || fallback;
    } catch {
        return fallback;
    }
};

// Calculate payment and receipt balances

// Calculate ledger balances using the Ledger Statement API
const withBalances = async (ledger) => {
    if (ledger.is_deleted) return fromApi(ledger);

    try {
        const res = await authFetch(
            `${API}ledger-statement/${ledger.id}/`
        );

        if (!res.ok) {
            const message = await getResponseMessage(
                res,
                `Ledger Statement API failed (${res.status})`
            );
            throw new Error(message);
        }

        const data = await res.json();

        if (!data.success) {
            throw new Error(data.message || "Invalid ledger response");
        }

        return fromApi({
            ...ledger,
            closing_balance: data.summary?.closingBalance ?? ledger.opening_balance,
            closing_balance_type:
                data.summary?.closingBalanceType ?? ledger.balance_type,
            total_debit: data.summary?.totalDebit ?? 0,
            total_credit: data.summary?.totalCredit ?? 0
        });

    } catch (err) {
        console.error(
            "Ledger calculation error:",
            ledger.id,
            err
        );

        return fromApi(ledger);
    }
};


const emptyForm = {
    group: "",
    shortCode: "",
    name: "",
    openingBalance: "0",
    balanceType: "Dr",
    status: "Active",

    // bank fields
    accountNo: "",
    ifscCode: "",
    upiId: "",
    branchAddress: "",
    bankContactPerson: "",
    bankMobile: "",

    // tax / msme / party fields
    regType: "Regular",
    gstin: "",
    panNo: "",
    enterpriseType: "",
    udyamRegNo: "",
    majorActivity: "",
    address: "",
    city: "",
    state: "",
    partyMobile: "",
    partyContactPerson: "",
    email: "",
    creditLimit: "",
    creditDays: ""
};

// SVG ICONS
const svgProps = {
    width: 18,
    height: 18,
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
    <svg {...svgProps} width={15} height={15}>
        <path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3z" />
    </svg>
);

const IconChevronUp = () => (
    <svg {...svgProps} width={15} height={15}>
        <path d="M18 15l-6-6-6 6" />
    </svg>
);

const IconRestore = () => (
    <svg {...svgProps}>
        <path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8" />
        <path d="M3 3v5h5" />
    </svg>
);

const IconClose = () => (
    <svg {...svgProps}>
        <path d="M18 6L6 18M6 6l12 12" />
    </svg>
);

const sortableColumns = {
    name: (l) => l.name,
    group: (l) => l.group,
    openingBalance: (l) => l.closingBalance,
    status: (l) => l.status
};

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

// Django field name -> form field name
const API_FIELDS = {
    group_name: "group",
    short_code: "shortCode",
    name: "name",
    opening_balance: "openingBalance",
    account_no: "accountNo",
    ifsc_code: "ifscCode",
    upi_id: "upiId",
    bank_mobile: "bankMobile",
    gstin: "gstin",
    pan_no: "panNo",
    udyam_reg_no: "udyamRegNo",
    party_mobile: "partyMobile",
    email: "email",
    credit_limit: "creditLimit",
    credit_days: "creditDays",
};

// words in a Django message -> form field name (first match wins)
const ERROR_WORDS = [
    [/short.?code/i, "shortCode"],
    [/ifsc/i, "ifscCode"],
    [/account/i, "accountNo"],
    [/gstin/i, "gstin"],
    [/\bpan\b/i, "panNo"],
    [/udyam/i, "udyamRegNo"],
    [/email/i, "email"],
    [/credit.?limit/i, "creditLimit"],
    [/credit.?days/i, "creditDays"],
    [/opening/i, "openingBalance"],
    [/group/i, "group"],
    [/name/i, "name"],
];

// finds which inputs a Django error response is about
const serverFieldErrors = (data) => {
    const found = {};

    Object.keys(data || {}).forEach((key) => {
        if (API_FIELDS[key]) found[API_FIELDS[key]] = true;
    });

    const message = String(data?.error || data?.message || "");
    const match = ERROR_WORDS.find(([pattern]) => pattern.test(message));
    if (match) found[match[1]] = true;

    return found;
};

export default function LedgerMaster() {

    const handleEnterKey = (e) => {
        if (e.key === "Enter") {
            e.preventDefault();

            const formElement = e.currentTarget.form;

            const fields = Array.from(
                formElement.querySelectorAll(
                    'input:not([type="checkbox"]):not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled])'
                )
            );

            const currentIndex = fields.indexOf(e.currentTarget);

            if (currentIndex >= 0 && currentIndex < fields.length - 1) {
                fields[currentIndex + 1].focus();
            } else {
                formElement.querySelector('button[type="submit"]')?.focus();
            }
        }
    };

    const [ledgers, setLedgers] = useState([]);
    const [deletedLedgers, setDeletedLedgers] = useState([]);
    const [ledgerGroups, setLedgerGroups] = useState([]);
    const [groupsLoading, setGroupsLoading] = useState(false);

    const [panelOpen, setPanelOpen] = useState(false);
    const [showDeleted, setShowDeleted] = useState(false);

    const [editingId, setEditingId] = useState(null);
    const [viewingLedger, setViewingLedger] = useState(null);
    const [selectedStatementLedger, setSelectedStatementLedger] = useState(null);

    const [search, setSearch] = useState("");
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});

    const [form, setForm] = useState(emptyForm);

    const [sort, setSort] = useState({
        key: null,
        dir: "asc"
    });

    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);

    // Show error in form and toast
    const showError = (message) => {
        setError(message);
        toastError(message);
    };

    // Bank group select thay tyare bank design khule
    const isBank = isBankGroup(form.group);
    const isCard = isCardGroup(form.group);

    // Current Assets select thay tyare Tax / MSME / Party design khule
    const isParty = partyGroups.includes(form.group);

    // Bank / Current Assets mate "FINANCIALS"
    const hasFinancials = isBank || isParty || isCard;

    // Purchase select thay tyare fakt "Opening Stock" vali simple design khule
    const isPurchase = form.group === "Purchase";

    // Expense / Sales / Cash / Direct Expense
    const openingOnlyType = openingOnlyGroups[form.group.trim().toLowerCase()];

    // LOAD LEDGER GROUPS FROM LEDGER GROUP MASTER
    const loadLedgerGroups = async () => {
        setGroupsLoading(true);

        try {
            const res = await authFetch(LEDGER_GROUPS_API);

            if (!res.ok) {
                throw new Error("Cannot load ledger groups.");
            }

            const responseData = await res.json();

            const rows = Array.isArray(responseData)
                ? responseData
                : responseData.results || responseData.data || [];

            const names = rows
                .filter((group) => !group.is_deleted)
                .map((group) => group.name || group.group_name)
                .filter(Boolean);

            setLedgerGroups([
                ...new Set([...DEFAULT_LEDGER_GROUP_NAMES, ...names])
            ]);
        } catch (err) {
            console.error("Ledger groups loading error:", err);
            setLedgerGroups(DEFAULT_LEDGER_GROUP_NAMES);

            toastError(
                "Ledger Group API could not be loaded. Showing default groups; custom groups may be missing."
            );
        } finally {
            setGroupsLoading(false);
        }
    };

    // LOAD LEDGERS
    const loadLedgers = async () => {
        try {
            const res = await authFetch(`${API}ledgers/`);

            if (!res.ok) {
                throw new Error("Cannot load ledgers");
            }

            const rawData = await res.json();

            const data = await Promise.all(
                rawData.map(withBalances)
            );

            setLedgers(data.filter((l) => !l.deleted));
            setDeletedLedgers(data.filter((l) => l.deleted));

        } catch (err) {
            console.error(err);
            toastError("Cannot connect to server.");
        }
    };

    useEffect(() => {
        loadLedgers();
        loadLedgerGroups();
    }, []);

    // SEARCH, FILTER AND SORT
    const visibleLedgers = useMemo(() => {
        const source = showDeleted
            ? deletedLedgers
            : ledgers;

        let rows = source.filter((ledger) =>
            `${ledger.name} ${ledger.group} ${ledger.shortCode}`
                .toLowerCase()
                .includes(search.toLowerCase())
        );

        Object.entries(columnFilters).forEach(([key, text]) => {
            if (!text) return;

            rows = rows.filter((ledger) =>
                String(sortableColumns[key](ledger))
                    .toLowerCase()
                    .includes(text.toLowerCase())
            );
        });

        if (sort.key) {
            const getValue = sortableColumns[sort.key];

            rows = [...rows].sort((a, b) => {
                const x = getValue(a);
                const y = getValue(b);

                const result =
                    typeof x === "number"
                        ? x - y
                        : String(x).localeCompare(String(y));

                return sort.dir === "asc"
                    ? result
                    : -result;
            });
        }

        return rows;
    }, [
        ledgers,
        deletedLedgers,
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

    const updateColumnFilter = (key, value) => {
        setColumnFilters((current) => ({
            ...current,
            [key]: value
        }));
    };

    const updateField = (field, value) => {
        // a new group shows different fields, so clear all borders
        setFieldErrors((current) =>
            field === "group" ? {} : { ...current, [field]: false }
        );
        setForm((current) => ({
            ...current,
            [field]: value,
            // suggested Dr / Cr when the group changes
            ...(field === "group"
                ? {
                    balanceType: isCardGroup(value)
                        ? "Cr"
                        : groupBalanceType[value] || "Dr"
                }
                : {})
        }));
    };

    // ADD LEDGER
    const openAdd = () => {
        setEditingId(null);
        setForm({ ...emptyForm });
        setError("");
        setFieldErrors({});
        setViewingLedger(null);
        setPanelOpen(true);
    };

    // EDIT LEDGER
    const openEdit = (ledger) => {
        setEditingId(ledger.id);

        setForm({
            group: ledger.group,
            shortCode: ledger.shortCode || "",
            name: ledger.name,
            openingBalance: String(ledger.openingBalance),
            balanceType: ledger.balanceType,
            status: ledger.status,

            accountNo: ledger.accountNo || "",
            ifscCode: ledger.ifscCode || "",
            upiId: ledger.upiId || "",
            branchAddress: ledger.branchAddress || "",
            bankContactPerson: ledger.bankContactPerson || "",
            bankMobile: ledger.bankMobile || "",

            regType: ledger.regType || "Regular",
            gstin: ledger.gstin || "",
            panNo: ledger.panNo || "",
            enterpriseType: ledger.enterpriseType || "",
            udyamRegNo: ledger.udyamRegNo || "",
            majorActivity: ledger.majorActivity || "",
            address: ledger.address || "",
            city: ledger.city || "",
            state: ledger.state || "",
            partyMobile: ledger.partyMobile || "",
            partyContactPerson: ledger.partyContactPerson || "",
            email: ledger.email || "",
            creditLimit:
                ledger.creditLimit === "" || ledger.creditLimit == null
                    ? ""
                    : String(ledger.creditLimit),
            creditDays:
                ledger.creditDays === "" || ledger.creditDays == null
                    ? ""
                    : String(ledger.creditDays)
        });

        setError("");
        setFieldErrors({});
        setViewingLedger(null);
        setPanelOpen(true);
    };

    // SAVE LEDGER
    const saveLedger = async (event) => {
        event.preventDefault();
        setError("");

        const name = form.name.trim();
        const shortCode = form.shortCode.trim();

        // check every field, so all wrong inputs turn red together
        const invalid = {};
        const fail = (field, message) => {
            if (!invalid[field]) invalid[field] = message;
        };

        if (!form.group || !ledgerGroups.includes(form.group)) {
            fail("group", "Please select a valid Under Group.");
        }

        if (!name) {
            fail("name", "Please enter Ledger Name.");
        }

        if (
            form.openingBalance === "" ||
            !Number.isFinite(Number(form.openingBalance)) ||
            Number(form.openingBalance) < 0
        ) {
            fail("openingBalance", "Please enter a valid opening balance.");
        }

        // Bank validation
        if (isBank) {
            if (!form.accountNo.trim()) {
                fail("accountNo", "Please enter Account No.");
            }

            if (!/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(form.ifscCode.trim())) {
                fail("ifscCode", "Please enter a valid IFSC Code (e.g., HDFC0001234).");
            }

            if (form.bankMobile && form.bankMobile.length !== 10) {
                fail("bankMobile", "Mobile No. must be 10 digits.");
            }
        }

        if (isCard && !(Number(form.creditLimit) > 0)) {
            fail("creditLimit", "Please enter the Credit Card limit.");
        }

        // Credit Limit / Credit Days validation
        if (isParty) {
            if (
                form.creditLimit !== "" &&
                (!Number.isFinite(Number(form.creditLimit)) ||
                    Number(form.creditLimit) < 0)
            ) {
                fail("creditLimit", "Please enter a valid Credit Limit.");
            }

            if (
                form.creditDays !== "" &&
                (!Number.isInteger(Number(form.creditDays)) ||
                    Number(form.creditDays) < 0)
            ) {
                fail("creditDays", "Credit Days must be a whole number.");
            }
        }

        // Tax / MSME / Party validation
        if (isParty) {
            const gstin = form.gstin.trim().toUpperCase();
            const pan = form.panNo.trim().toUpperCase();
            const udyam = form.udyamRegNo.trim().toUpperCase();

            if (form.regType === "Regular" && !gstin) {
                fail("gstin", "GSTIN is required for Regular registration.");
            }

            if (
                gstin &&
                !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)
            ) {
                fail("gstin", "Please enter a valid 15 character GSTIN.");
            }

            if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
                fail("panNo", "Please enter a valid PAN (e.g., ABCDE1234F).");
            }

            if (udyam && !/^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(udyam)) {
                fail("udyamRegNo", "Udyam Reg. No. format: UDYAM-XX-00-0000000");
            }

            if (form.partyMobile && form.partyMobile.length !== 10) {
                fail("partyMobile", "Mobile No. must be 10 digits.");
            }

            if (
                form.email.trim() &&
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
            ) {
                fail("email", "Please enter a valid Email Address.");
            }
        }

        const duplicateName = ledgers.some(
            (ledger) =>
                ledger.name.toLowerCase() === name.toLowerCase() &&
                ledger.id !== editingId
        );

        if (duplicateName) {
            fail("name", "This Ledger Name already exists.");
        }

        const duplicateCode = shortCode && ledgers.some(
            (ledger) =>
                (ledger.shortCode || "").toLowerCase() ===
                shortCode.toLowerCase() &&
                ledger.id !== editingId
        );

        if (duplicateCode) {
            fail("shortCode", "This Short Code already exists.");
        }

        // at most 2 decimal places (the browser no longer checks this)
        ["openingBalance", "creditLimit"].forEach((field) => {
            const decimals = String(form[field] ?? "").split(".")[1] || "";
            if (decimals.replace(/0+$/, "").length > 2) {
                fail(field, "Only 2 decimal places are allowed.");
            }
        });

        setFieldErrors(invalid);

        if (Object.keys(invalid).length) {
            showError(Object.values(invalid)[0]);
            return;
        }

        const payload = {
            group_name: form.group,
            short_code: shortCode,
            name,
            opening_balance: Number(form.openingBalance),
            balance_type:
                openingOnlyType ||
                (isPurchase ? "Dr" : isCard ? "Cr" : form.balanceType),
            status: form.status,

            account_no: isBank ? form.accountNo.trim() : "",
            ifsc_code: isBank ? form.ifscCode.trim().toUpperCase() : "",
            upi_id: isBank ? form.upiId.trim() : "",
            branch_address: isBank ? form.branchAddress.trim() : "",
            bank_contact_person: isBank ? form.bankContactPerson.trim() : "",
            bank_mobile: isBank ? form.bankMobile.trim() : "",

            reg_type: isParty ? form.regType : "",
            gstin: isParty ? form.gstin.trim().toUpperCase() : "",
            pan_no: isParty ? form.panNo.trim().toUpperCase() : "",
            enterprise_type: isParty ? form.enterpriseType : "",
            udyam_reg_no: isParty ? form.udyamRegNo.trim().toUpperCase() : "",
            major_activity: isParty ? form.majorActivity.trim() : "",
            address: isParty ? form.address.trim() : "",
            city: isParty ? form.city.trim() : "",
            state: isParty ? form.state : "",
            party_mobile: isParty ? form.partyMobile.trim() : "",
            party_contact_person: isParty ? form.partyContactPerson.trim() : "",
            email: isParty ? form.email.trim() : "",

            credit_limit:
                (isParty || isCard) && form.creditLimit !== ""
                    ? Number(form.creditLimit)
                    : 0,
            credit_days:
                isParty && form.creditDays !== ""
                    ? Number(form.creditDays)
                    : 0
        };

        try {
            const wasEditing = Boolean(editingId);

            const url = editingId
                ? `${API}ledgers/update/${editingId}/`
                : `${API}ledgers/add/`;

            const res = await sendJson(url, payload);

            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                const message =
                    data.error || data.message || "Something went wrong.";
                setFieldErrors(serverFieldErrors(data));
                showError(message);
                return;
            }

            await loadLedgers();

            setPanelOpen(false);
            setEditingId(null);
            setForm({ ...emptyForm });
            setError("");

            toastSuccess(
                wasEditing
                    ? "Ledger updated successfully!"
                    : "Ledger added successfully!"
            );

        } catch (err) {
            console.error(err);
            showError("Cannot connect to server.");
        }
    };

    // DELETE LEDGER
    const deleteLedger = async (ledger) => {
        if (
            !window.confirm(
                `Move "${ledger.name}" to Deleted Ledgers?`
            )
        ) return;

        try {
            const res = await sendJson(
                `${API}ledgers/trash/${ledger.id}/`
            );

            if (!res.ok) {
                const message = await getResponseMessage(
                    res,
                    "Unable to delete ledger."
                );
                toastError(message);
                return;
            }

            await loadLedgers();
            toastSuccess(`"${ledger.name}" moved to Deleted Ledgers!`);

        } catch (err) {
            console.error(err);
            toastError("Unable to connect to server. Ledger was not deleted.");
        }
    };

    // RESTORE LEDGER
    const restoreLedger = async (ledger) => {
        try {
            const res = await sendJson(
                `${API}ledgers/restore/${ledger.id}/`
            );

            if (!res.ok) {
                const message = await getResponseMessage(
                    res,
                    "Cannot restore this ledger."
                );
                toastError(message);
                return;
            }

            await loadLedgers();
            toastSuccess(`"${ledger.name}" restored successfully!`);

        } catch (err) {
            console.error(err);
            toastError("Unable to connect to server. Ledger was not restored.");
        }
    };

    // PERMANENT DELETE
    const permanentlyDelete = async (ledger) => {
        if (
            !window.confirm(
                `Permanently delete "${ledger.name}"?`
            )
        ) return;

        try {
            const res = await sendJson(
                `${API}ledgers/delete/${ledger.id}/`
            );

            if (!res.ok) {
                const message = await getResponseMessage(
                    res,
                    "Cannot permanently delete this ledger."
                );
                toastError(message);
                return;
            }

            await loadLedgers();
            toastSuccess(`"${ledger.name}" permanently deleted!`);

        } catch (err) {
            console.error(err);
            toastError("Unable to connect to server. Ledger was not permanently deleted.");
        }
    };

    // TOGGLE DELETED LEDGERS
    const toggleDeleted = () => {
        setShowDeleted((current) => !current);
        setSearch("");
        setPanelOpen(false);
        setViewingLedger(null);
        setOpenFilter(null);
    };

    // FORMAT CURRENCY
    const formatCurrency = (amount) =>
        Number(amount || 0).toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
            minimumFractionDigits: 2
        });

    const formatBalance = (amount, type) =>
        `${formatCurrency(amount)} ${type || ""}`;

    // SORTABLE TABLE HEADER
    const renderSortableTh = (
        label,
        key,
        extraClass = ""
    ) => (
        <th className={extraClass}>
            <div className="lm-th-inner">
                <span className="lm-th-label">
                    {label}
                </span>

                <div className="lm-th-tools">
                    <button
                        type="button"
                        className={`lm-th-btn ${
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
                        className={`lm-th-btn ${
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
                <div className="lm-filter-pop">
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

    if (selectedStatementLedger) {
        return (
            <LedgerStatement
                ledger={selectedStatementLedger}
                onBack={() => setSelectedStatementLedger(null)}
            />
        );
    }

    // FULL-PAGE VIEW LEDGER
    if (viewingLedger) {
        return (
            <main className="lm-view-page">
                <header className="lm-view-header">
                    <h2>View Ledger: {viewingLedger.name}</h2>
                    <span className={`lm-view-status ${(viewingLedger.status || "").toLowerCase()}`}>
                        {viewingLedger.status?.toUpperCase() || "ACTIVE"}
                    </span>
                </header>

                <section className="lm-view-content">
                    <div className="lm-view-top-grid">
                        <label className="lm-view-field">
                            <span>Under Group</span>
                            <input type="text" value={viewingLedger.group || ""} readOnly />
                        </label>
                        <label className="lm-view-field">
                            <span>Short Code</span>
                            <input type="text" value={viewingLedger.shortCode || ""} readOnly />
                        </label>
                    </div>

                    <label className="lm-view-field lm-view-name-field">
                        <span>Ledger Name</span>
                        <input type="text" value={viewingLedger.name || ""} readOnly />
                    </label>

                    <div className="lm-view-section-title">FINANCIALS</div>
                    <div className="lm-view-financial-row">
                        <label className="lm-view-field lm-view-opening-field">
                            <span>Opening Balance</span>
                            <input
                                type="text"
                                value={formatCurrency(viewingLedger.openingBalance)}
                                readOnly
                            />
                        </label>

                        {!isCardGroup(viewingLedger.group) && (
                            <div className="lm-view-balance-type" aria-label="Opening balance type">
                                <label>
                                    <input type="radio" checked={viewingLedger.balanceType === "Dr"} readOnly />
                                    <span>Dr</span>
                                </label>
                                <label>
                                    <input type="radio" checked={viewingLedger.balanceType === "Cr"} readOnly />
                                    <span>Cr</span>
                                </label>
                            </div>
                        )}
                    </div>

                    {partyGroups.includes(viewingLedger.group) && (
                        <div className="lm-view-extra-grid">
                            <label className="lm-view-field"><span>Registration Type</span><input value={viewingLedger.regType || "—"} readOnly /></label>
                            <label className="lm-view-field"><span>GSTIN</span><input value={viewingLedger.gstin || "—"} readOnly /></label>
                            <label className="lm-view-field"><span>PAN No.</span><input value={viewingLedger.panNo || "—"} readOnly /></label>
                            <label className="lm-view-field"><span>Mobile No.</span><input value={viewingLedger.partyMobile || "—"} readOnly /></label>
                            <label className="lm-view-field"><span>Email</span><input value={viewingLedger.email || "—"} readOnly /></label>
                        </div>
                    )}

                    {isCardGroup(viewingLedger.group) && (
                        <div className="lm-view-extra-grid">
                            <label className="lm-view-field"><span>Credit Limit</span><input value={formatCurrency(viewingLedger.creditLimit)} readOnly /></label>
                        </div>
                    )}

                    {isBankGroup(viewingLedger.group) && (
                        <div className="lm-view-extra-grid">
                            <label className="lm-view-field"><span>Account No.</span><input value={viewingLedger.accountNo || "—"} readOnly /></label>
                            <label className="lm-view-field"><span>IFSC Code</span><input value={viewingLedger.ifscCode || "—"} readOnly /></label>
                            <label className="lm-view-field"><span>UPI ID</span><input value={viewingLedger.upiId || "—"} readOnly /></label>
                        </div>
                    )}
                </section>

                <footer className="lm-view-footer">
                    <button
                        type="button"
                        className="lm-view-back-btn"
                        onClick={() => setViewingLedger(null)}
                    >
                        <span aria-hidden="true">←</span> Back to List
                    </button>
                </footer>
            </main>
        );
    }

    return (
        <main className="ledger-master-page">

            {/* MAIN LEDGER TABLE */}
            <section className="ledger-master-main">

                {/* TOOLBAR */}
                <header className="ledger-master-toolbar">
                    <div className="ledger-master-left">

                        <h1>
                            {showDeleted
                                ? "Deleted Ledgers"
                                : "Ledger Master"}
                        </h1>

                        {!showDeleted && (
                            <button
                                className="lm-btn lm-btn-primary"
                                onClick={openAdd}
                            >
                                <IconPlus />
                                Add Ledger
                            </button>
                        )}

                        <button
                            className="lm-btn lm-btn-outline-danger"
                            onClick={toggleDeleted}
                        >
                            {showDeleted
                                ? <IconRestore />
                                : <IconTrash />}

                            {showDeleted
                                ? "Active Ledgers"
                                : "Deleted Ledgers"}
                        </button>
                    </div>

                    <div className="ledger-master-search">
                        <IconSearch />

                        <input
                            type="text"
                            placeholder="Search ledgers..."
                            value={search}
                            onChange={(e) =>
                                setSearch(e.target.value)
                            }
                        />
                    </div>
                </header>

                {/* TABLE */}
                <div className="ledger-master-table-wrap">
                    <table className="ledger-master-table">

                        <thead>
                            <tr>
                                {renderSortableTh("Ledger Name", "name")}
                                {renderSortableTh("Under Group", "group")}
                                {renderSortableTh(
                                    "Closing Bal.",
                                    "openingBalance",
                                    "lm-balance-col"
                                )}
                                {renderSortableTh("Status", "status")}

                                <th className="lm-action-col">View</th>

                                {!showDeleted && (
                                    <th className="lm-action-col">Edit</th>
                                )}

                                <th className="lm-action-col">
                                    {showDeleted ? "Restore" : "Delete"}
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            {visibleLedgers.map((ledger) => (
                                <tr key={ledger.id}>

                                    <td>
                                        <button
                                            className="lm-name-link"
                                            onClick={() =>
                                                setSelectedStatementLedger(ledger)
                                            }
                                        >
                                            {ledger.name}
                                        </button>
                                    </td>

                                    <td className="lm-group-cell">
                                        {ledger.group}
                                    </td>

                                    <td className="lm-balance-cell">
                                        {formatBalance(
                                            ledger.closingBalance,
                                            ledger.closingBalanceType
                                        )}
                                    </td>

                                    <td>
                                        <span
                                            className={`lm-status ${
                                                (ledger.status || "").toLowerCase()
                                            }`}
                                        >
                                            {ledger.status?.toUpperCase()}
                                        </span>
                                    </td>

                                    <td className="lm-action-col">
                                        <button
                                            className="lm-icon-btn lm-view"
                                            title="View Ledger"
                                            onClick={() =>
                                                setViewingLedger(ledger)
                                            }
                                        >
                                            <IconEye />
                                        </button>
                                    </td>

                                    {!showDeleted && (
                                        <td className="lm-action-col">
                                            <button
                                                className="lm-icon-btn"
                                                title="Edit Ledger"
                                                onClick={() =>
                                                    openEdit(ledger)
                                                }
                                            >
                                                <IconPencil />
                                            </button>
                                        </td>
                                    )}

                                    <td className="lm-action-col">
                                        {showDeleted ? (
                                            <>
                                                <button
                                                    className="lm-icon-btn lm-restore"
                                                    title="Restore"
                                                    onClick={() =>
                                                        restoreLedger(ledger)
                                                    }
                                                >
                                                    <IconRestore />
                                                </button>

                                                <button
                                                    className="lm-icon-btn lm-danger"
                                                    title="Permanently Delete"
                                                    onClick={() =>
                                                        permanentlyDelete(ledger)
                                                    }
                                                >
                                                    <IconTrash />
                                                </button>
                                            </>
                                        ) : (
                                            <button
                                                className="lm-icon-btn lm-danger"
                                                title="Delete"
                                                onClick={() =>
                                                    deleteLedger(ledger)
                                                }
                                            >
                                                <IconTrash />
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}

                            {visibleLedgers.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={showDeleted ? 6 : 7}
                                        className="lm-empty-state"
                                    >
                                        No ledgers found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* ADD / EDIT PANEL */}
            {panelOpen && !showDeleted && (
                <aside className="ledger-master-panel">

                    <div className="lm-panel-header">
                        <h2>
                            {editingId
                                ? "Edit Ledger"
                                : "Add New Ledger"}
                        </h2>

                        <span
                            className={`lm-status ${
                                form.status.toLowerCase()
                            }`}
                        >
                            {form.status.toUpperCase()}
                        </span>

                        <button
                            type="button"
                            className="lm-close-btn"
                            onClick={() => setPanelOpen(false)}
                        >
                            <IconClose />
                        </button>
                    </div>

                    <form
                        className="lm-form"
                        onSubmit={saveLedger}
                        noValidate
                    >

                        {/* BASIC DETAILS */}
                        <div className="lm-section">
                            <h3>BASIC DETAILS</h3>

                            <div className="lm-form-grid group-code-grid">

                                <div className="lm-field">
                                    <label>
                                        Under Group <b>*</b>
                                    </label>

                                    <select
                                        value={form.group}
                                        style={errorBorder(fieldErrors.group)}
                                        onChange={(e) =>
                                            updateField(
                                                "group",
                                                e.target.value
                                            )
                                        }
                                        onKeyDown={handleEnterKey}
                                    >
                                        <option value="">
                                            {groupsLoading ? "Loading groups..." : "Select Group..."}
                                        </option>

                                        {ledgerGroups.map((group) => (
                                            <option
                                                key={group}
                                                value={group}
                                            >
                                                {group}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="lm-field">
                                    <label>Short Code</label>

                                    <input
                                        type="text"
                                        placeholder="Optional"
                                        value={form.shortCode}
                                        style={errorBorder(fieldErrors.shortCode)}
                                        onChange={(e) =>
                                            updateField(
                                                "shortCode",
                                                e.target.value
                                            )
                                        }
                                        onKeyDown={handleEnterKey}
                                    />
                                </div>
                            </div>

                            <div className="lm-field lm-name-field">
                                <label>
                                    Ledger Name <b>*</b>
                                </label>

                                <input
                                    type="text"
                                    autoFocus
                                    placeholder={
                                        isBank
                                            ? "e.g., HDFC Current A/c"
                                            : isPurchase
                                                ? "e.g., Inter-state Purchase"
                                                : form.group.startsWith("Sundry Creditors")
                                                    ? "e.g., Alpha Suppliers"
                                                    : "e.g., General Ledger"
                                    }
                                    value={form.name}
                                    style={errorBorder(fieldErrors.name)}
                                    onChange={(e) =>
                                        updateField(
                                            "name",
                                            e.target.value
                                        )
                                    }
                                    onKeyDown={handleEnterKey}
                                />
                            </div>
                        </div>

                        {/* TAX / MSME / PARTY */}
                        {isParty && (
                            <>
                                {/* TAX & REGISTRATION */}
                                <div className="lm-section">
                                    <h3>TAX &amp; REGISTRATION</h3>

                                    <div className="lm-form-grid tax-grid">

                                        <div className="lm-field">
                                            <label>
                                                Reg. Type <b>*</b>
                                            </label>

                                            <select
                                                value={form.regType}
                                                style={errorBorder(fieldErrors.regType)}
                                                onChange={(e) =>
                                                    updateField(
                                                        "regType",
                                                        e.target.value
                                                    )
                                                }
                                                onKeyDown={handleEnterKey}
                                            >
                                                {regTypes.map((type) => (
                                                    <option key={type} value={type}>
                                                        {type}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                       <div className="lm-field">
                                            <label>
                                                GSTIN{" "}
                                                {form.regType === "Regular" && <b>*</b>}
                                            </label>

                                            <input
                                                type="text"
                                                placeholder="15 ALPHANUMERIC"
                                                maxLength={15}
                                                value={form.gstin}
                                                style={errorBorder(fieldErrors.gstin)}
                                                onChange={(e) => {
                                                    const gstin = e.target.value
                                                        .toUpperCase()
                                                        .slice(0, 15);

                                                    const pan = getPanFromGstin(gstin);

                                                    setForm((current) => ({
                                                        ...current,
                                                        gstin,
                                                        panNo: pan
                                                    }));

                                                    setFieldErrors((current) => ({
                                                        ...current,
                                                        gstin: false,
                                                        panNo: false
                                                    }));
                                                }}
                                                onKeyDown={handleEnterKey}
                                            />
                                        </div>

                                        <div className="lm-field">
                                            <label>PAN No.</label>

                                            <input
                                                type="text"
                                                placeholder="10 ALPHANUMERIC"
                                                maxLength={10}
                                                value={form.panNo}
                                                style={errorBorder(fieldErrors.panNo)}
                                                onChange={(e) =>
                                                    updateField(
                                                        "panNo",
                                                        e.target.value.toUpperCase()
                                                    )
                                                }
                                                onKeyDown={handleEnterKey}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* MSME DETAILS */}
                                <div className="lm-section">
                                    <h3>MSME DETAILS</h3>

                                    <div className="lm-form-grid tax-grid">

                                        <div className="lm-field">
                                            <label>Enterprise Type</label>

                                            <select
                                                value={form.enterpriseType}
                                                style={errorBorder(fieldErrors.enterpriseType)}
                                                onChange={(e) =>
                                                    updateField(
                                                        "enterpriseType",
                                                        e.target.value
                                                    )
                                                }
                                                onKeyDown={handleEnterKey}
                                            >
                                                <option value="">-- Select --</option>

                                                {enterpriseTypes.map((type) => (
                                                    <option key={type} value={type}>
                                                        {type}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="lm-field">
                                            <label>Udyam Reg. No.</label>

                                            <input
                                                type="text"
                                                placeholder="UDYAM-XX-00-0000000"
                                                maxLength={19}
                                                value={form.udyamRegNo}
                                                style={errorBorder(fieldErrors.udyamRegNo)}
                                                onChange={(e) =>
                                                    updateField(
                                                        "udyamRegNo",
                                                        e.target.value.toUpperCase()
                                                    )
                                                }
                                                onKeyDown={handleEnterKey}
                                            />
                                        </div>

                                        <div className="lm-field">
                                            <label>Major Activity</label>

                                            <input
                                                type="text"
                                                placeholder="Mfg / Services / Trading"
                                                value={form.majorActivity}
                                                style={errorBorder(fieldErrors.majorActivity)}
                                                onChange={(e) =>
                                                    updateField(
                                                        "majorActivity",
                                                        e.target.value
                                                    )
                                                }
                                                onKeyDown={handleEnterKey}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* PARTY & CONTACT DETAILS */}
                                <div className="lm-section">
                                    <h3>PARTY &amp; CONTACT DETAILS</h3>

                                    <div className="lm-field">
                                        <textarea
                                            rows={3}
                                            placeholder="Street Address"
                                            value={form.address}
                                            style={errorBorder(fieldErrors.address)}
                                            onChange={(e) =>
                                                updateField(
                                                    "address",
                                                    e.target.value
                                                )
                                            }
                                            onKeyDown={handleEnterKey}
                                        />
                                    </div>

                                    <div className="lm-form-grid tax-grid">

                                        <div className="lm-field">
                                            <input
                                                type="text"
                                                placeholder="City"
                                                value={form.city}
                                                style={errorBorder(fieldErrors.city)}
                                                onChange={(e) =>
                                                    updateField(
                                                        "city",
                                                        e.target.value
                                                    )
                                                }
                                                onKeyDown={handleEnterKey}
                                            />
                                        </div>

                                        <div className="lm-field">
                                            <select
                                                value={form.state}
                                                style={errorBorder(fieldErrors.state)}
                                                onChange={(e) =>
                                                    updateField(
                                                        "state",
                                                        e.target.value
                                                    )
                                                }
                                                onKeyDown={handleEnterKey}
                                            >
                                                <option value="">
                                                    -- Select State --
                                                </option>

                                                {indianStates.map((st) => (
                                                    <option key={st} value={st}>
                                                        {st}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="lm-field">
                                            <input
                                                type="tel"
                                                placeholder="Mobile No."
                                                maxLength={10}
                                                value={form.partyMobile}
                                                style={errorBorder(fieldErrors.partyMobile)}
                                                onChange={(e) =>
                                                    updateField(
                                                        "partyMobile",
                                                        e.target.value.replace(/\D/g, "")
                                                    )
                                                }
                                                onKeyDown={handleEnterKey}
                                            />
                                        </div>
                                    </div>

                                    <div className="lm-form-grid">

                                        <div className="lm-field">
                                            <input
                                                type="text"
                                                placeholder="Contact Person"
                                                value={form.partyContactPerson}
                                                style={errorBorder(fieldErrors.partyContactPerson)}
                                                onChange={(e) =>
                                                    updateField(
                                                        "partyContactPerson",
                                                        e.target.value
                                                    )
                                                }
                                                onKeyDown={handleEnterKey}
                                            />
                                        </div>

                                        <div className="lm-field">
                                            <input
                                                type="email"
                                                placeholder="Email Address"
                                                value={form.email}
                                                style={errorBorder(fieldErrors.email)}
                                                onChange={(e) =>
                                                    updateField(
                                                        "email",
                                                        e.target.value
                                                    )
                                                }
                                                onKeyDown={handleEnterKey}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </>
                        )}

                        {/* BANK & CONTACT DETAILS */}
                        {isBank && (
                            <div className="lm-section">
                                <h3>BANK &amp; CONTACT DETAILS</h3>

                                <div className="lm-form-grid bank-grid">

                                    <div className="lm-field">
                                        <label>
                                            Account No. <b>*</b>
                                        </label>

                                        <input
                                            type="text"
                                            placeholder="A/c Number"
                                            value={form.accountNo}
                                            style={errorBorder(fieldErrors.accountNo)}
                                            onChange={(e) =>
                                                updateField(
                                                    "accountNo",
                                                    e.target.value.replace(/\D/g, "")
                                                )
                                            }
                                            onKeyDown={handleEnterKey}
                                        />
                                    </div>

                                    <div className="lm-field">
                                        <label>
                                            IFSC Code <b>*</b>
                                        </label>

                                        <input
                                            type="text"
                                            placeholder="IFSC"
                                            maxLength={11}
                                            value={form.ifscCode}
                                            style={errorBorder(fieldErrors.ifscCode)}
                                            onChange={(e) =>
                                                updateField(
                                                    "ifscCode",
                                                    e.target.value.toUpperCase()
                                                )
                                            }
                                            onKeyDown={handleEnterKey}
                                        />
                                    </div>

                                    <div className="lm-field">
                                        <label>UPI ID</label>

                                        <input
                                            type="text"
                                            placeholder="Optional"
                                            value={form.upiId}
                                            style={errorBorder(fieldErrors.upiId)}
                                            onChange={(e) =>
                                                updateField(
                                                    "upiId",
                                                    e.target.value
                                                )
                                            }
                                            onKeyDown={handleEnterKey}
                                        />
                                    </div>
                                </div>

                                <div className="lm-field lm-name-field">
                                    <label>Branch Address</label>

                                    <textarea
                                        rows={3}
                                        placeholder="Branch Address"
                                        value={form.branchAddress}
                                        style={errorBorder(fieldErrors.branchAddress)}
                                        onChange={(e) =>
                                            updateField(
                                                "branchAddress",
                                                e.target.value
                                            )
                                        }
                                        onKeyDown={handleEnterKey}
                                    />
                                </div>

                                <div className="lm-form-grid">

                                    <div className="lm-field">
                                        <label>Contact Person</label>

                                        <input
                                            type="text"
                                            placeholder="Contact Person"
                                            value={form.bankContactPerson}
                                            style={errorBorder(fieldErrors.bankContactPerson)}
                                            onChange={(e) =>
                                                updateField(
                                                    "bankContactPerson",
                                                    e.target.value
                                                )
                                            }
                                            onKeyDown={handleEnterKey}
                                        />
                                    </div>

                                    <div className="lm-field">
                                        <label>Mobile No.</label>

                                        <input
                                            type="tel"
                                            placeholder="Mobile No."
                                            maxLength={10}
                                            value={form.bankMobile}
                                            style={errorBorder(fieldErrors.bankMobile)}
                                            onChange={(e) =>
                                                updateField(
                                                    "bankMobile",
                                                    e.target.value.replace(/\D/g, "")
                                                )
                                            }
                                            onKeyDown={handleEnterKey}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* FINANCIALS (Bank / Party) */}
                        {hasFinancials && (
                            <div className="lm-section">
                                <h3>FINANCIALS</h3>

                                <div className="lm-form-grid fin-grid">

                                    <div className="lm-field">
                                        <label>{isCard ? "Amount Already Used" : "Opening Balance"}</label>

                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            placeholder="0.00"
                                            value={form.openingBalance}
                                            style={errorBorder(fieldErrors.openingBalance)}
                                            onChange={(e) =>
                                                updateField(
                                                    "openingBalance",
                                                    e.target.value
                                                )
                                            }
                                            onKeyDown={handleEnterKey}
                                        />
                                    </div>

                                    {(isParty || isBank) && (
                                            <div className="lm-radio-group">
                                                <label>
                                                    <input
                                                        type="radio"
                                                        name="balanceType"
                                                        value="Dr"
                                                        checked={form.balanceType === "Dr"}
                                                        onChange={() =>
                                                            updateField("balanceType", "Dr")
                                                        }
                                                        onKeyDown={handleEnterKey}
                                                    />
                                                    Dr
                                                </label>

                                                <label>
                                                    <input
                                                        type="radio"
                                                        name="balanceType"
                                                        value="Cr"
                                                        checked={form.balanceType === "Cr"}
                                                        onChange={() =>
                                                            updateField("balanceType", "Cr")
                                                        }
                                                        onKeyDown={handleEnterKey}
                                                    />
                                                    Cr
                                                </label>
                                            </div>
                                    )}

                                    {(isParty || isCard) && (
                                            <div className="lm-field">
                                                <label>Credit Limit{isCard && <b> *</b>}</label>

                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    placeholder={isCard ? "Card limit" : "0.00 (No Limit)"}
                                                    value={form.creditLimit}
                                                    style={errorBorder(fieldErrors.creditLimit)}
                                                    onChange={(e) =>
                                                        updateField(
                                                            "creditLimit",
                                                            e.target.value
                                                        )
                                                    }
                                                    onKeyDown={handleEnterKey}
                                                />
                                            </div>
                                    )}

                                    {isParty && (
                                            <div className="lm-field">
                                                <label>Credit Days</label>

                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="1"
                                                    placeholder="Days"
                                                    value={form.creditDays}
                                                    style={errorBorder(fieldErrors.creditDays)}
                                                    onChange={(e) =>
                                                        updateField(
                                                            "creditDays",
                                                            e.target.value
                                                        )
                                                    }
                                                    onKeyDown={handleEnterKey}
                                                />
                                            </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* FINANCIALS (Purchase : only Opening Stock) */}
                        {isPurchase && (
                            <div className="lm-section">
                                <h3>FINANCIALS</h3>

                                <div className="lm-form-grid tax-grid">
                                    <div className="lm-field">
                                        <label>Opening Stock</label>

                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            placeholder="0.00"
                                            value={form.openingBalance}
                                            style={errorBorder(fieldErrors.openingBalance)}
                                            onChange={(e) =>
                                                updateField(
                                                    "openingBalance",
                                                    e.target.value
                                                )
                                            }
                                            onKeyDown={handleEnterKey}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* FINANCIALS (Expense / Sales / Cash / Direct Expense) */}
                        {openingOnlyType && (
                            <div className="lm-section">
                                <h3>FINANCIALS</h3>

                                <div className="lm-form-grid tax-grid">
                                    <div className="lm-field">
                                        <label>Opening Balance</label>

                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            placeholder="0.00"
                                            value={form.openingBalance}
                                            style={errorBorder(fieldErrors.openingBalance)}
                                            onChange={(e) =>
                                                updateField(
                                                    "openingBalance",
                                                    e.target.value
                                                )
                                            }
                                            onKeyDown={handleEnterKey}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ERROR */}
                        {error && (
                            <p className="lm-form-error">
                                {error}
                            </p>
                        )}

                        {/* BUTTONS */}
                        <div className="lm-form-actions">
                            {editingId && (
                                <button
                                    type="button"
                                    className="lm-btn lm-btn-outline-danger"
                                    onClick={() =>
                                        updateField(
                                            "status",
                                            form.status === "Active"
                                                ? "Inactive"
                                                : "Active"
                                        )
                                    }
                                >
                                    {form.status === "Active"
                                        ? "Disable"
                                        : "Enable"}
                                </button>
                            )}

                            <button
                                type="button"
                                className="lm-btn lm-btn-light"
                                onClick={() => setPanelOpen(false)}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="lm-btn lm-btn-primary"
                            >
                                {editingId
                                    ? "Update Ledger"
                                    : "Save Ledger"}
                            </button>
                        </div>
                    </form>
                </aside>
            )}
        </main>
    );
}