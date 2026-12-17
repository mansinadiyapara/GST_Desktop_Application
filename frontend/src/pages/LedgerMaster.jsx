import { useMemo, useState } from "react";
import "../css/LedgerMaster.css";

// Demo ledger groups.
// Later these can be loaded from your Ledger Groups API.
const ledgerGroups = [
    "Cash",
    "Bank Accounts",
    "Current Assets",
    "Current Liabilities",
    "Capital Account",
    "Sundry Debtors",
    "Sundry Creditors",
    "Fixed Assets",
    "Direct Expenses",
    "Indirect Expenses",
    "Direct Incomes",
    "Indirect Incomes",
    "Purchase",
    "Sales",
    "Duties & Taxes",
    "Loans"
];

<<<<<<< Updated upstream
// Initial demo ledger
const initialLedgers = [
    {
        id: 1,
        group: "Cash",
        shortCode: "AS001",
        name: "AS Infotech",
        openingBalance: 500000,
        balanceType: "Cr",
        status: "Active"
    }
];
=======
// Django data -> format used in this component

const fromApi = (l) => ({
    id: l.id,
    group: l.group_name,
    shortCode: l.short_code,
    name: l.name,

    // Opening Balance
    openingBalance: Number(l.opening_balance || 0),
    balanceType: l.balance_type || "Dr",

    // Closing Balance
    closingBalance: Number(
        l.closing_balance ?? l.opening_balance ?? 0
    ),
    closingBalanceType:
        l.closing_balance_type || l.balance_type || "Dr",

    // Transactions
    totalDebit: Number(l.total_debit || 0),
    totalCredit: Number(l.total_credit || 0),

    status: l.status,
    deleted: l.is_deleted
});


// helper to send JSON to Django
const sendJson = (url, body = {}) =>
    fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });
>>>>>>> Stashed changes

const emptyForm = {
    group: "",
    shortCode: "",
    name: "",
    openingBalance: "0",
    balanceType: "Dr",
    status: "Active"
};

/* ---------- SVG ICONS (no extra library needed) ---------- */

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
    <svg {...svgProps} width={15} height={15}>
        <path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3z" />
    </svg>
);

const IconChevronUp = () => (
    <svg {...svgProps} width={15} height={15}><path d="M18 15l-6-6-6 6" /></svg>
);

const IconRestore = () => (
    <svg {...svgProps}><path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8" /><path d="M3 3v5h5" /></svg>
);

const IconClose = () => (
    <svg {...svgProps}><path d="M18 6L6 18M6 6l12 12" /></svg>
);

// Columns that support sort + filter
const sortableColumns = {
    name: (l) => l.name,
    group: (l) => l.group,
    openingBalance: (l) => l.closingBalance,
    status: (l) => l.status
};

export default function LedgerMaster() {

    const [ledgers, setLedgers] = useState(initialLedgers);
    const [deletedLedgers, setDeletedLedgers] = useState([]);

    const [panelOpen, setPanelOpen] = useState(false);
    const [showDeleted, setShowDeleted] = useState(false);

    const [editingId, setEditingId] = useState(null);
    const [viewingLedger, setViewingLedger] = useState(null);

    const [search, setSearch] = useState("");
    const [error, setError] = useState("");

    const [form, setForm] = useState(emptyForm);

    // Column sort / filter state
    const [sort, setSort] = useState({ key: null, dir: "asc" });
    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);

<<<<<<< Updated upstream
=======
    // Dropdown options for Under Group
    const ledgerGroups = groupList.map((g) => g.name);


    /* ---------- LOAD DATA FROM DJANGO ---------- */

   

        const loadLedgers = async () => {
            try {
                const res = await fetch(`${API}ledgers/`);

                if (!res.ok) {
                    throw new Error("Cannot load ledgers");
                }

                const rawData = await res.json();

                const data = await Promise.all(
                    rawData.map(async (ledger) => {

                        if (ledger.is_deleted) {
                            return fromApi(ledger);
                        }

                        try {
                            // Payment Ledger API
                            const paymentRes = await fetch(
                                `http://127.0.0.1:8000/payment/ledger/${ledger.id}/`
                            );

                            // Receipt Ledger API
                            const receiptRes = await fetch(
                                `http://127.0.0.1:8000/receipt/ledger/${ledger.id}/`
                            );

                            if (!paymentRes.ok || !receiptRes.ok) {
                                throw new Error("Ledger API failed");
                            }

                            const payment = await paymentRes.json();
                            const receipt = await receiptRes.json();

                            if (!payment.success || !receipt.success) {
                                throw new Error("Invalid ledger response");
                            }

                            // Payment totals
                            const paymentDebit = Number(
                                payment.totalDebit || 0
                            );

                            const paymentCredit = Number(
                                payment.totalCredit || 0
                            );

                            // Receipt totals
                            const receiptDebit = Number(
                                receipt.totalDebit || 0
                            );

                            const receiptCredit = Number(
                                receipt.totalCredit || 0
                            );

                            // Combine Payment + Receipt
                            const totalDebit =
                                paymentDebit + receiptDebit;

                            const totalCredit =
                                paymentCredit + receiptCredit;

                            // Opening balance with Dr / Cr sign
                            const openingAmount = Number(
                                ledger.opening_balance || 0
                            );

                            const openingSigned =
                                ledger.balance_type === "Cr"
                                    ? -openingAmount
                                    : openingAmount;

                            // Calculate final balance
                            const closingSigned =
                                openingSigned + totalDebit - totalCredit;

                            const closingBalance =
                                Math.abs(closingSigned);

                            const closingBalanceType =
                                closingSigned > 0
                                    ? "Dr"
                                    : closingSigned < 0
                                    ? "Cr"
                                    : "";

                            return fromApi({
                                ...ledger,

                                closing_balance: closingBalance,
                                closing_balance_type: closingBalanceType,

                                total_debit: totalDebit,
                                total_credit: totalCredit
                            });

                        } catch (error) {
                            console.error(
                                "Ledger calculation error:",
                                ledger.id,
                                error
                            );

                            return fromApi(ledger);
                        }
                    })
                );

                setLedgers(data.filter((l) => !l.deleted));
                setDeletedLedgers(data.filter((l) => l.deleted));

            } catch (error) {
                console.error(error);
                setError("Cannot connect to server.");
            }
        };


        const loadGroups = async () => {
        try {
            const res = await fetch(`${API}ledger-groups/`);
            const data = await res.json();
            setGroupList(
                data
                    .filter((g) => !g.is_deleted)
                    .map((g) => ({ id: g.id, name: g.name }))
            );
        } catch {
            setError("Cannot load ledger groups.");
        }
    };

    useEffect(() => {
        loadLedgers();
        loadGroups();
    }, []);

>>>>>>> Stashed changes

    // Filter + sort ledgers
    const visibleLedgers = useMemo(() => {

        const source = showDeleted ? deletedLedgers : ledgers;

        let rows = source.filter((ledger) =>
            `${ledger.name} ${ledger.group} ${ledger.shortCode}`
                .toLowerCase()
                .includes(search.toLowerCase())
        );

        // column filters
        Object.entries(columnFilters).forEach(([key, text]) => {
            if (!text) return;
            rows = rows.filter((ledger) =>
                String(sortableColumns[key](ledger))
                    .toLowerCase()
                    .includes(text.toLowerCase())
            );
        });

        // sorting
        if (sort.key) {
            const getValue = sortableColumns[sort.key];
            rows = [...rows].sort((a, b) => {
                const x = getValue(a);
                const y = getValue(b);
                const result = typeof x === "number"
                    ? x - y
                    : String(x).localeCompare(String(y));
                return sort.dir === "asc" ? result : -result;
            });
        }

        return rows;

    }, [ledgers, deletedLedgers, search, showDeleted, columnFilters, sort]);


    // Toggle sort on a column
    const toggleSort = (key) => {
        setSort((current) =>
            current.key === key
                ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
                : { key, dir: "asc" }
        );
    };

    // Update a column filter
    const updateColumnFilter = (key, value) => {
        setColumnFilters((current) => ({ ...current, [key]: value }));
    };


    // Update form fields
    const updateField = (field, value) => {

        setForm((current) => ({
            ...current,
            [field]: value
        }));

    };


    // Open Add Ledger form
    const openAdd = () => {

        setEditingId(null);
        setForm({ ...emptyForm });
        setError("");
        setViewingLedger(null);
        setPanelOpen(true);

    };


    // Open Edit Ledger form
    const openEdit = (ledger) => {

        setEditingId(ledger.id);

        setForm({
            group: ledger.group,
            shortCode: ledger.shortCode,
            name: ledger.name,
            openingBalance: String(ledger.openingBalance),
            balanceType: ledger.balanceType,
            status: ledger.status
        });

        setError("");
        setViewingLedger(null);
        setPanelOpen(true);

    };


    // Save Ledger
    const saveLedger = (event) => {

        event.preventDefault();

        const name = form.name.trim();
        const shortCode = form.shortCode.trim();

        if (!form.group) {
            setError("Please select Under Group.");
            return;
        }

        if (!name) {
            setError("Please enter Ledger Name.");
            return;
        }

        if (
            form.openingBalance === "" ||
            !Number.isFinite(Number(form.openingBalance)) ||
            Number(form.openingBalance) < 0
        ) {
            setError("Please enter a valid opening balance.");
            return;
        }

        // Duplicate ledger name check
        const duplicateName = ledgers.some(
            (ledger) =>
                ledger.name.toLowerCase() === name.toLowerCase() &&
                ledger.id !== editingId
        );

        if (duplicateName) {
            setError("This Ledger Name already exists.");
            return;
        }

        // Duplicate short code check
        const duplicateCode = shortCode && ledgers.some(
            (ledger) =>
                ledger.shortCode.toLowerCase() === shortCode.toLowerCase() &&
                ledger.id !== editingId
        );

        if (duplicateCode) {
            setError("This Short Code already exists.");
            return;
        }

        const updatedLedger = {
            id: editingId ?? Date.now(),
            group: form.group,
            shortCode,
            name,
            openingBalance: Number(form.openingBalance),
            balanceType: form.balanceType,
            status: form.status
        };

        if (editingId) {

            setLedgers((current) =>
                current.map((ledger) =>
                    ledger.id === editingId
                        ? updatedLedger
                        : ledger
                )
            );

        } else {

            setLedgers((current) => [
                ...current,
                updatedLedger
            ]);

        }

        setPanelOpen(false);
        setEditingId(null);
        setForm({ ...emptyForm });
        setError("");

    };


    // Delete Ledger
    const deleteLedger = (ledger) => {

        if (!window.confirm(`Move "${ledger.name}" to Deleted Ledgers?`)) {
            return;
        }

        setLedgers((current) =>
            current.filter((item) => item.id !== ledger.id)
        );

        setDeletedLedgers((current) => [
            ...current,
            ledger
        ]);

    };


    // Restore Ledger
    const restoreLedger = (ledger) => {

        const duplicate = ledgers.some(
            (item) =>
                item.name.toLowerCase() === ledger.name.toLowerCase() ||
                (
                    ledger.shortCode &&
                    item.shortCode.toLowerCase() === ledger.shortCode.toLowerCase()
                )
        );

        if (duplicate) {
            alert("A ledger with the same name or short code already exists.");
            return;
        }

        setDeletedLedgers((current) =>
            current.filter((item) => item.id !== ledger.id)
        );

        setLedgers((current) => [
            ...current,
            ledger
        ]);

    };


    // Permanently Delete Ledger
    const permanentlyDelete = (ledger) => {

        if (!window.confirm(`Permanently delete "${ledger.name}"?`)) {
            return;
        }

        setDeletedLedgers((current) =>
            current.filter((item) => item.id !== ledger.id)
        );

    };


    // Switch deleted and active ledgers
    const toggleDeleted = () => {

        setShowDeleted((current) => !current);
        setSearch("");
        setPanelOpen(false);
        setViewingLedger(null);
        setOpenFilter(null);

    };


    // Format currency
    const formatCurrency = (amount) => {

        return Number(amount || 0).toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
            minimumFractionDigits: 2
        });

    };

    // Show balance with Dr / Cr type
    const formatBalance = (amount, type) => {
        return `${formatCurrency(amount)} ${type || ""}`;
    };



    // Header cell with filter + sort icons (like Item Groups)
    const renderSortableTh = (label, key, extraClass = "") => (

        <th className={extraClass}>

            <div className="lm-th-inner">

                <span className="lm-th-label">{label}</span>

                <div className="lm-th-tools">

                    <button
                        type="button"
                        className={`lm-th-btn ${columnFilters[key] ? "active" : ""}`}
                        title="Filter"
                        onClick={() =>
                            setOpenFilter((current) => (current === key ? null : key))
                        }
                    >
                        <IconFilter />
                    </button>

                    <button
                        type="button"
                        className={`lm-th-btn ${sort.key === key ? "active" : ""} ${sort.key === key && sort.dir === "desc" ? "desc" : ""}`}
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
                        onChange={(e) => updateColumnFilter(key, e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && setOpenFilter(null)}
                    />

                </div>

            )}

        </th>

    );


    return (

        <main className="ledger-master-page">

            {/* MAIN LEDGER TABLE */}

            <section className="ledger-master-main">

                {/* TOOLBAR (title + buttons + search in one row) */}

                <header className="ledger-master-toolbar">

                    <div className="ledger-master-left">

                        <h1>
                            {showDeleted ? "Deleted Ledgers" : "Ledger Master"}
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
                            {showDeleted ? <IconRestore /> : <IconTrash />}
                            {showDeleted ? "Active Ledgers" : "Deleted Ledgers"}
                        </button>

                    </div>


                    <div className="ledger-master-search">

                        <IconSearch />

                        <input
                            type="text"
                            placeholder="Search ledgers..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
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

                                {renderSortableTh("Closing Bal.", "openingBalance", "lm-balance-col")}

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
                                            onClick={() => setViewingLedger(ledger)}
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

                                        <span className={`lm-status ${ledger.status.toLowerCase()}`}>
                                            {ledger.status.toUpperCase()}
                                        </span>

                                    </td>


                                    <td className="lm-action-col">

                                        <button
                                            className="lm-icon-btn lm-view"
                                            title="View Ledger"
                                            onClick={() => setViewingLedger(ledger)}
                                        >
                                            <IconEye />
                                        </button>

                                    </td>


                                    {!showDeleted && (

                                        <td className="lm-action-col">

                                            <button
                                                className="lm-icon-btn"
                                                title="Edit Ledger"
                                                onClick={() => openEdit(ledger)}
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
                                                    onClick={() => restoreLedger(ledger)}
                                                >
                                                    <IconRestore />
                                                </button>

                                                <button
                                                    className="lm-icon-btn lm-danger"
                                                    title="Permanently Delete"
                                                    onClick={() => permanentlyDelete(ledger)}
                                                >
                                                    <IconTrash />
                                                </button>
                                            </>

                                        ) : (

                                            <button
                                                className="lm-icon-btn lm-danger"
                                                title="Delete"
                                                onClick={() => deleteLedger(ledger)}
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


            {/* RIGHT SIDE ADD / EDIT PANEL */}

            {panelOpen && !showDeleted && (

                <aside className="ledger-master-panel">

                    <div className="lm-panel-header">

                        <h2>
                            {editingId ? "Edit Ledger" : "Add New Ledger"}
                        </h2>

                        <span className={`lm-status ${form.status.toLowerCase()}`}>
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
                                        onChange={(e) => updateField("group", e.target.value)}
                                    >

                                        <option value="">
                                            Select Group...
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
                                        onChange={(e) => updateField("shortCode", e.target.value)}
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
                                    placeholder="e.g., General Ledger"
                                    value={form.name}
                                    onChange={(e) => updateField("name", e.target.value)}
                                />

                            </div>

                        </div>


                        {/* OPENING BALANCE */}

                        <div className="lm-section">

                            <h3>OPENING BALANCE</h3>

                            <div className="lm-form-grid balance-grid">

                                <div className="lm-field">

                                    <label>Opening Balance (₹)</label>

                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        placeholder="0.00"
                                        value={form.openingBalance}
                                        onChange={(e) => updateField("openingBalance", e.target.value)}
                                    />

                                </div>


                                <div className="lm-field">

                                    <label>Balance Type</label>

                                    <select
                                        value={form.balanceType}
                                        onChange={(e) => updateField("balanceType", e.target.value)}
                                    >

                                        <option value="Dr">Debit (Dr.)</option>
                                        <option value="Cr">Credit (Cr.)</option>

                                    </select>

                                </div>

                            </div>


                            <div className="lm-balance-note">

                                <span>ⓘ</span>

                                <p>
                                    Enter the opening balance of this ledger.
                                    Select Debit or Credit according to your
                                    account balance.
                                </p>

                            </div>

                        </div>


                        {/* STATUS */}

                        <div className="lm-section">

                            <h3>LEDGER STATUS</h3>

                            <div className="lm-field">

                                <label>Status</label>

                                <select
                                    value={form.status}
                                    onChange={(e) => updateField("status", e.target.value)}
                                >

                                    <option value="Active">Active</option>
                                    <option value="Inactive">Inactive</option>

                                </select>

                            </div>

                        </div>


                        {/* ERROR */}

                        {error && (

                            <p className="lm-form-error">
                                {error}
                            </p>

                        )}


                        {/* BUTTONS */}

                        <div className="lm-form-actions">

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
                                {editingId ? "Update Ledger" : "Save Ledger"}
                            </button>

                        </div>

                    </form>

                </aside>

            )}


            {/* VIEW LEDGER MODAL */}

            {/* VIEW LEDGER MODAL */}

            {viewingLedger && (
                <div
                    className="lm-modal-backdrop"
                    onClick={() => setViewingLedger(null)}
                >

                    <section
                        className="lm-view-modal"
                        onClick={(e) => e.stopPropagation()}
                    >

                        {/* MODAL HEADER */}

                        <div className="lm-panel-header">

                            <h2>Ledger Details</h2>

                            <button
                                className="lm-close-btn"
                                onClick={() => setViewingLedger(null)}
                            >
                                <IconClose />
                            </button>

                        </div>


                        {/* LEDGER DETAILS */}

                        <div className="lm-detail-list">

                            {/* Ledger Name */}

                            <div>
                                <span>Ledger Name</span>
                                <strong>
                                    {viewingLedger.name}
                                </strong>
                            </div>


                            {/* Under Group */}

                            <div>
                                <span>Under Group</span>
                                <strong>
                                    {viewingLedger.group}
                                </strong>
                            </div>


                            {/* Short Code */}

                            <div>
                                <span>Short Code</span>
                                <strong>
                                    {viewingLedger.shortCode || "—"}
                                </strong>
                            </div>


                            {/* OPENING BALANCE */}

                            <div>
                                <span>Opening Balance</span>

                                <strong>
                                    {formatBalance(
                                        viewingLedger.openingBalance,
                                        viewingLedger.balanceType
                                    )}
                                </strong>
                            </div>


                            {/* TOTAL DEBIT */}

                            <div>
                                <span>Total Debit</span>

                                <strong>
                                    {formatCurrency(
                                        viewingLedger.totalDebit
                                    )}
                                </strong>
                            </div>


                            {/* TOTAL CREDIT */}

                            <div>
                                <span>Total Credit</span>

                                <strong>
                                    {formatCurrency(
                                        viewingLedger.totalCredit
                                    )}
                                </strong>
                            </div>


                            {/* CLOSING BALANCE */}

                            <div>
                                <span>Closing Balance</span>

                                <strong>
                                    {formatBalance(
                                        viewingLedger.closingBalance,
                                        viewingLedger.closingBalanceType
                                    )}
                                </strong>
                            </div>


                            {/* STATUS */}

                            <div>
                                <span>Status</span>

                                <span
                                    className={`lm-status ${viewingLedger.status.toLowerCase()}`}
                                >
                                    {viewingLedger.status.toUpperCase()}
                                </span>
                            </div>

                        </div>


                        {/* DONE BUTTON */}

                        <button
                            className="lm-btn lm-btn-primary lm-modal-done"
                            onClick={() => setViewingLedger(null)}
                        >
                            Done
                        </button>

                    </section>

                </div>
            )}

        </main>

    );

}