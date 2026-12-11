import { useMemo, useState } from "react";
import "../css/ItemMaster.css";

// Initial demo items
const initialItems = [
    {
        id: 1,
        name: "HP gr0012au",
        shortName: "HP Laptop",
        sku: "HP0012AU",
        group: "HP",
        uom: "PCS",
        hsn: "84713010",
        gstRate: "18",
        salesPrice: 43500,
        purchasePrice: 39000,
        salesTaxInclusive: false,
        purchaseTaxInclusive: false,
        openingQty: 10,
        valuationRate: 39000,
        reorderLevel: 2,
        maintainBatch: false,
        maintainExpiry: false,
        status: "Active"
    }
];

const itemGroups = [
    "HP",
    "Electronics",
    "Computer Accessories",
    "Mobile",
    "Furniture",
    "Stationery",
    "Clothing",
    "Other"
];

const uomOptions = [
    "PCS",
    "NOS",
    "KG",
    "GRAM",
    "LTR",
    "ML",
    "BOX",
    "SET",
    "MTR",
    "DOZEN"
];

const emptyForm = {
    name: "",
    shortName: "",
    sku: "",
    group: "",
    uom: "",
    hsn: "",
    gstRate: "18",
    salesPrice: "",
    purchasePrice: "",
    salesTaxInclusive: false,
    purchaseTaxInclusive: false,
    openingQty: "0",
    valuationRate: "",
    reorderLevel: "",
    maintainBatch: false,
    maintainExpiry: false,
    status: "Active"
};

/* ---------- SVG ICONS (no extra library needed) ---------- */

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
    <svg {...svgProps} width={14} height={14}>
        <path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3z" />
    </svg>
);

const IconChevronUp = () => (
    <svg {...svgProps} width={14} height={14}><path d="M18 15l-6-6-6 6" /></svg>
);

const IconRestore = () => (
    <svg {...svgProps}><path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8" /><path d="M3 3v5h5" /></svg>
);

const IconClose = () => (
    <svg {...svgProps}><path d="M18 6L6 18M6 6l12 12" /></svg>
);

// Columns that support sort + filter
const sortableColumns = {
    name: (i) => i.name,
    sku: (i) => i.sku || "",
    group: (i) => i.group,
    uom: (i) => i.uom,
    salesPrice: (i) => i.salesPrice,
    openingQty: (i) => i.openingQty,
    status: (i) => i.status
};

export default function ItemMaster() {

    const [items, setItems] = useState(initialItems);
    const [deletedItems, setDeletedItems] = useState([]);

    const [panelOpen, setPanelOpen] = useState(false);
    const [showDeleted, setShowDeleted] = useState(false);

    const [editingId, setEditingId] = useState(null);
    const [viewingItem, setViewingItem] = useState(null);

    const [search, setSearch] = useState("");
    const [error, setError] = useState("");

    const [form, setForm] = useState(emptyForm);

    // Column sort / filter state
    const [sort, setSort] = useState({ key: null, dir: "asc" });
    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);

    // Search, filter and sort items
    const visibleItems = useMemo(() => {

        const source = showDeleted ? deletedItems : items;

        let rows = source.filter((item) =>
            [
                item.name,
                item.shortName,
                item.sku,
                item.group,
                item.hsn
            ]
                .join(" ")
                .toLowerCase()
                .includes(search.toLowerCase())
        );

        // column filters
        Object.entries(columnFilters).forEach(([key, text]) => {
            if (!text) return;
            rows = rows.filter((item) =>
                String(sortableColumns[key](item))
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

    }, [items, deletedItems, search, showDeleted, columnFilters, sort]);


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


    // Open Add Item form
    const openAdd = () => {

        setEditingId(null);
        setForm({ ...emptyForm });
        setError("");
        setViewingItem(null);
        setPanelOpen(true);

    };


    // Open Edit Item form
    const openEdit = (item) => {

        setEditingId(item.id);

        setForm({
            ...item,
            salesPrice: String(item.salesPrice ?? ""),
            purchasePrice: String(item.purchasePrice ?? ""),
            openingQty: String(item.openingQty ?? "0"),
            valuationRate: String(item.valuationRate ?? ""),
            reorderLevel: String(item.reorderLevel ?? "")
        });

        setError("");
        setViewingItem(null);
        setPanelOpen(true);

    };


    // Validate and save item
    const saveItem = (event) => {

        event.preventDefault();

        const name = form.name.trim();
        const sku = form.sku.trim();

        if (!name) {
            setError("Please enter Item Name.");
            return;
        }

        if (!form.group) {
            setError("Please select Item Group.");
            return;
        }

        if (!form.uom) {
            setError("Please select UOM.");
            return;
        }

        if (
            form.salesPrice === "" ||
            Number(form.salesPrice) < 0 ||
            form.purchasePrice === "" ||
            Number(form.purchasePrice) < 0
        ) {
            setError("Please enter valid sales and purchase prices.");
            return;
        }

        if (
            !/^\d{4,8}$/.test(form.hsn.trim())
        ) {
            setError("Enter a valid HSN code (4 to 8 digits).");
            return;
        }

        if (
            Number(form.openingQty) < 0 ||
            Number(form.valuationRate || 0) < 0 ||
            Number(form.reorderLevel || 0) < 0
        ) {
            setError("Stock and rate values cannot be negative.");
            return;
        }

        // Check duplicate SKU
        const duplicateSKU = sku && items.some(
            (item) =>
                item.sku.toLowerCase() === sku.toLowerCase() &&
                item.id !== editingId
        );

        if (duplicateSKU) {
            setError("This SKU already exists.");
            return;
        }

        // Check duplicate item name
        const duplicateName = items.some(
            (item) =>
                item.name.toLowerCase() === name.toLowerCase() &&
                item.id !== editingId
        );

        if (duplicateName) {
            setError("This Item Name already exists.");
            return;
        }

        const updatedItem = {
            ...form,
            id: editingId ?? Date.now(),
            name,
            shortName: form.shortName.trim(),
            sku,
            hsn: form.hsn.trim(),
            salesPrice: Number(form.salesPrice),
            purchasePrice: Number(form.purchasePrice),
            openingQty: Number(form.openingQty || 0),
            valuationRate: Number(form.valuationRate || 0),
            reorderLevel: Number(form.reorderLevel || 0)
        };

        if (editingId) {

            setItems((current) =>
                current.map((item) =>
                    item.id === editingId ? updatedItem : item
                )
            );

        } else {

            setItems((current) => [
                ...current,
                updatedItem
            ]);

        }

        setPanelOpen(false);
        setEditingId(null);
        setForm({ ...emptyForm });
        setError("");

    };


    // Delete item
    const deleteItem = (item) => {

        if (!window.confirm(`Move "${item.name}" to Deleted Items?`)) {
            return;
        }

        setItems((current) =>
            current.filter((i) => i.id !== item.id)
        );

        setDeletedItems((current) => [
            ...current,
            item
        ]);

    };


    // Restore deleted item
    const restoreItem = (item) => {

        const duplicate = items.some(
            (existing) =>
                existing.name.toLowerCase() === item.name.toLowerCase() ||
                (item.sku &&
                    existing.sku.toLowerCase() === item.sku.toLowerCase())
        );

        if (duplicate) {
            alert("An item with the same name or SKU already exists. Please resolve the duplicate first.");
            return;
        }

        setDeletedItems((current) =>
            current.filter((i) => i.id !== item.id)
        );

        setItems((current) => [
            ...current,
            item
        ]);

    };


    // Permanently delete
    const permanentlyDelete = (item) => {

        if (!window.confirm(`Permanently delete "${item.name}"?`)) {
            return;
        }

        setDeletedItems((current) =>
            current.filter((i) => i.id !== item.id)
        );

    };


    // Switch deleted items
    const toggleDeleted = () => {

        setShowDeleted((current) => !current);
        setSearch("");
        setPanelOpen(false);
        setViewingItem(null);
        setOpenFilter(null);

    };


    // Format currency
    const formatPrice = (price) => {

        return Number(price || 0).toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
            minimumFractionDigits: 2
        });

    };


    // Header cell with filter + sort icons (like Item Groups)
    const renderSortableTh = (label, key) => (

        <th>

            <div className="item-th-inner">

                <span>{label}</span>

                <div className="item-th-tools">

                    <button
                        type="button"
                        className={`item-th-btn ${columnFilters[key] ? "active" : ""}`}
                        title="Filter"
                        onClick={() =>
                            setOpenFilter((current) => (current === key ? null : key))
                        }
                    >
                        <IconFilter />
                    </button>

                    <button
                        type="button"
                        className={`item-th-btn ${sort.key === key ? "active" : ""} ${sort.key === key && sort.dir === "desc" ? "desc" : ""}`}
                        title="Sort"
                        onClick={() => toggleSort(key)}
                    >
                        <IconChevronUp />
                    </button>

                </div>

            </div>

            {openFilter === key && (

                <div className="item-filter-pop">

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

        <main className="item-master-page">

            {/* LEFT SIDE - ITEM MASTER TABLE */}

            <section className="item-main">

                {/* TOOLBAR : title + buttons (left), search (right) */}

                <header className="item-toolbar">

                    <div className="item-toolbar-left">

                        <h1>
                            {showDeleted ? "Deleted Items" : "Item Master"}
                        </h1>

                        {!showDeleted && (

                            <button
                                className="item-btn item-btn-primary"
                                onClick={openAdd}
                            >
                                <IconPlus />
                                Add Item
                            </button>

                        )}

                        <button
                            className="item-btn item-btn-outline-danger"
                            onClick={toggleDeleted}
                        >
                            {showDeleted ? <IconRestore /> : <IconTrash />}
                            {showDeleted ? "Active Items" : "Deleted Items"}
                        </button>

                    </div>


                    <div className="item-search-area">

                        <IconSearch />

                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search item name, SKU, group or HSN..."
                            aria-label="Search items"
                        />

                    </div>

                </header>


                {/* ITEM TABLE */}

                <div className="item-table-wrap">

                    <table className="item-table">

                        <thead>

                            <tr>
                                {renderSortableTh("Item Name", "name")}
                                {renderSortableTh("SKU", "sku")}
                                {renderSortableTh("Item Group", "group")}
                                {renderSortableTh("UOM", "uom")}
                                {renderSortableTh("Sales Price", "salesPrice")}
                                {renderSortableTh("Stock", "openingQty")}
                                {renderSortableTh("Status", "status")}

                                <th className="item-action-col">View</th>

                                {!showDeleted && (
                                    <th className="item-action-col">Edit</th>
                                )}

                                <th className="item-action-col">
                                    {showDeleted ? "Restore" : "Delete"}
                                </th>
                            </tr>

                        </thead>


                        <tbody>

                            {visibleItems.map((item) => (

                                <tr key={item.id}>

                                    <td>
                                        <button
                                            className="item-name-link"
                                            onClick={() => setViewingItem(item)}
                                        >
                                            {item.name}
                                        </button>
                                    </td>

                                    <td>{item.sku || "—"}</td>

                                    <td>{item.group}</td>

                                    <td>{item.uom}</td>

                                    <td className="item-price">
                                        {formatPrice(item.salesPrice)}
                                    </td>

                                    <td className="item-stock">
                                        {item.openingQty}
                                    </td>

                                    <td>
                                        <span className={`item-status ${item.status.toLowerCase()}`}>
                                            {item.status.toUpperCase()}
                                        </span>
                                    </td>


                                    <td className="item-action-col">

                                        <button
                                            className="item-icon-btn"
                                            title="View"
                                            onClick={() => setViewingItem(item)}
                                        >
                                            <IconEye />
                                        </button>

                                    </td>


                                    {!showDeleted && (

                                        <td className="item-action-col">

                                            <button
                                                className="item-icon-btn"
                                                title="Edit"
                                                onClick={() => openEdit(item)}
                                            >
                                                <IconPencil />
                                            </button>

                                        </td>

                                    )}


                                    <td className="item-action-col">

                                        {showDeleted ? (

                                            <>
                                                <button
                                                    className="item-icon-btn restore"
                                                    title="Restore"
                                                    onClick={() => restoreItem(item)}
                                                >
                                                    <IconRestore />
                                                </button>

                                                <button
                                                    className="item-icon-btn danger"
                                                    title="Permanently Delete"
                                                    onClick={() => permanentlyDelete(item)}
                                                >
                                                    <IconTrash />
                                                </button>
                                            </>

                                        ) : (

                                            <button
                                                className="item-icon-btn danger"
                                                title="Delete"
                                                onClick={() => deleteItem(item)}
                                            >
                                                <IconTrash />
                                            </button>

                                        )}

                                    </td>

                                </tr>

                            ))}


                            {visibleItems.length === 0 && (

                                <tr>

                                    <td
                                        colSpan={showDeleted ? 9 : 10}
                                        className="item-empty"
                                    >
                                        No items found.
                                    </td>

                                </tr>

                            )}

                        </tbody>

                    </table>

                </div>

            </section>


            {/* RIGHT SIDE - ADD / EDIT ITEM PANEL */}

            {panelOpen && !showDeleted && (

                <aside className="item-panel">

                    <div className="item-panel-header">

                        <h2>
                            {editingId ? "Edit Item" : "Add New Item"}
                        </h2>

                        <span className={`item-status ${form.status.toLowerCase()}`}>
                            {form.status.toUpperCase()}
                        </span>

                        <button
                            type="button"
                            className="item-close-btn"
                            onClick={() => setPanelOpen(false)}
                        >
                            <IconClose />
                        </button>

                    </div>


                    <form
                        className="item-form"
                        onSubmit={saveItem}
                    >

                        {/* BASIC DETAILS */}

                        <div className="item-form-section">

                            <h3>BASIC DETAILS & CATEGORIZATION</h3>

                            <div className="item-form-grid two-columns">

                                <div className="item-field">
                                    <label>Item Name *</label>

                                    <input
                                        type="text"
                                        value={form.name}
                                        onChange={(e) => updateField("name", e.target.value)}
                                        placeholder="e.g., Wireless Mouse"
                                        autoFocus
                                    />
                                </div>

                                <div className="item-field">
                                    <label>Short Name</label>

                                    <input
                                        type="text"
                                        value={form.shortName}
                                        onChange={(e) => updateField("shortName", e.target.value)}
                                        placeholder="For POS print"
                                    />
                                </div>

                            </div>


                            <div className="item-form-grid three-columns">

                                <div className="item-field">
                                    <label>Alias / SKU</label>

                                    <input
                                        type="text"
                                        value={form.sku}
                                        onChange={(e) => updateField("sku", e.target.value)}
                                        placeholder="BARCODE / SKU"
                                    />
                                </div>


                                <div className="item-field">
                                    <label>Item Group *</label>

                                    <select
                                        value={form.group}
                                        onChange={(e) => updateField("group", e.target.value)}
                                    >
                                        <option value="">-- Select Group --</option>

                                        {itemGroups.map((group) => (
                                            <option key={group} value={group}>
                                                {group}
                                            </option>
                                        ))}

                                    </select>
                                </div>


                                <div className="item-field">
                                    <label>UOM (Unit) *</label>

                                    <select
                                        value={form.uom}
                                        onChange={(e) => updateField("uom", e.target.value)}
                                    >
                                        <option value="">-- Select UOM --</option>

                                        {uomOptions.map((uom) => (
                                            <option key={uom} value={uom}>
                                                {uom}
                                            </option>
                                        ))}

                                    </select>
                                </div>

                            </div>

                        </div>


                        {/* TAX AND PRICING */}

                        <div className="item-form-section">

                            <h3>TAX & PRICING</h3>

                            <div className="item-form-grid two-columns">

                                <div className="item-field">
                                    <label>HSN Code *</label>

                                    <input
                                        type="text"
                                        maxLength="8"
                                        value={form.hsn}
                                        onChange={(e) => updateField("hsn", e.target.value.replace(/\D/g, ""))}
                                        placeholder="Enter HSN Code"
                                    />
                                </div>


                                <div className="item-field">
                                    <label>GST Rate %</label>

                                    <select
                                        value={form.gstRate}
                                        onChange={(e) => updateField("gstRate", e.target.value)}
                                    >
                                        <option value="0">0%</option>
                                        <option value="0.25">0.25%</option>
                                        <option value="3">3%</option>
                                        <option value="5">5%</option>
                                        <option value="12">12%</option>
                                        <option value="18">18%</option>
                                        <option value="28">28%</option>
                                    </select>
                                </div>

                            </div>


                            <div className="item-form-grid two-columns price-cards">

                                <div className="price-card">

                                    <label>Min. Sales Price</label>

                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={form.salesPrice}
                                        onChange={(e) => updateField("salesPrice", e.target.value)}
                                        placeholder="0.00"
                                    />

                                    <label className="item-checkbox">
                                        <input
                                            type="checkbox"
                                            checked={form.salesTaxInclusive}
                                            onChange={(e) => updateField("salesTaxInclusive", e.target.checked)}
                                        />
                                        Sales Price is Tax Inclusive
                                    </label>

                                </div>


                                <div className="price-card">

                                    <label>Purchase Price</label>

                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={form.purchasePrice}
                                        onChange={(e) => updateField("purchasePrice", e.target.value)}
                                        placeholder="0.00"
                                    />

                                    <label className="item-checkbox">
                                        <input
                                            type="checkbox"
                                            checked={form.purchaseTaxInclusive}
                                            onChange={(e) => updateField("purchaseTaxInclusive", e.target.checked)}
                                        />
                                        Purchase Price is Tax Inclusive
                                    </label>

                                </div>

                            </div>

                        </div>


                        {/* OPENING STOCK */}

                        <div className="item-form-section">

                            <h3>OPENING STOCK & CONTROLS</h3>

                            <div className="item-form-grid three-columns">

                                <div className="item-field">
                                    <label>Opening Qty</label>

                                    <input
                                        type="number"
                                        min="0"
                                        step="0.001"
                                        value={form.openingQty}
                                        onChange={(e) => updateField("openingQty", e.target.value)}
                                        placeholder="0"
                                    />
                                </div>


                                <div className="item-field">
                                    <label>Valuation Rate</label>

                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={form.valuationRate}
                                        onChange={(e) => updateField("valuationRate", e.target.value)}
                                        placeholder="Cost Price"
                                    />
                                </div>


                                <div className="item-field">
                                    <label>Reorder Level</label>

                                    <input
                                        type="number"
                                        min="0"
                                        step="0.001"
                                        value={form.reorderLevel}
                                        onChange={(e) => updateField("reorderLevel", e.target.value)}
                                        placeholder="Alert at"
                                    />
                                </div>

                            </div>


                            <div className="item-control-box">

                                <label className="item-checkbox">

                                    <input
                                        type="checkbox"
                                        checked={form.maintainBatch}
                                        onChange={(e) => updateField("maintainBatch", e.target.checked)}
                                    />

                                    Maintain Batch

                                </label>


                                <label className="item-checkbox">

                                    <input
                                        type="checkbox"
                                        checked={form.maintainExpiry}
                                        onChange={(e) => updateField("maintainExpiry", e.target.checked)}
                                    />

                                    Maintain Expiry

                                </label>

                            </div>

                        </div>


                        {/* STATUS */}

                        <div className="item-form-section">

                            <div className="item-field">

                                <label>Item Status</label>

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
                            <p className="item-form-error">
                                {error}
                            </p>
                        )}


                        {/* FORM BUTTONS */}

                        <div className="item-form-actions">

                            <button
                                type="button"
                                className="item-btn item-btn-light"
                                onClick={() => setPanelOpen(false)}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="item-btn item-btn-primary"
                            >
                                {editingId ? "Update Item" : "Save Item"}
                            </button>

                        </div>

                    </form>

                </aside>

            )}


            {/* VIEW ITEM DETAILS */}

            {viewingItem && (

                <div
                    className="item-modal-backdrop"
                    onClick={() => setViewingItem(null)}
                >

                    <section
                        className="item-view-modal"
                        onClick={(e) => e.stopPropagation()}
                    >

                        <div className="item-panel-header">

                            <h2>Item Details</h2>

                            <button
                                className="item-close-btn"
                                onClick={() => setViewingItem(null)}
                            >
                                <IconClose />
                            </button>

                        </div>


                        <div className="item-detail-grid">

                            <div><span>Item Name</span><strong>{viewingItem.name}</strong></div>
                            <div><span>Short Name</span><strong>{viewingItem.shortName || "—"}</strong></div>
                            <div><span>SKU</span><strong>{viewingItem.sku || "—"}</strong></div>
                            <div><span>Item Group</span><strong>{viewingItem.group}</strong></div>
                            <div><span>UOM</span><strong>{viewingItem.uom}</strong></div>
                            <div><span>HSN Code</span><strong>{viewingItem.hsn}</strong></div>
                            <div><span>GST Rate</span><strong>{viewingItem.gstRate}%</strong></div>
                            <div><span>Sales Price</span><strong>{formatPrice(viewingItem.salesPrice)}</strong></div>
                            <div><span>Purchase Price</span><strong>{formatPrice(viewingItem.purchasePrice)}</strong></div>
                            <div><span>Opening Qty</span><strong>{viewingItem.openingQty}</strong></div>
                            <div><span>Valuation Rate</span><strong>{formatPrice(viewingItem.valuationRate)}</strong></div>
                            <div><span>Reorder Level</span><strong>{viewingItem.reorderLevel}</strong></div>
                            <div><span>Maintain Batch</span><strong>{viewingItem.maintainBatch ? "Yes" : "No"}</strong></div>
                            <div><span>Maintain Expiry</span><strong>{viewingItem.maintainExpiry ? "Yes" : "No"}</strong></div>

                            <div>
                                <span>Status</span>
                                <strong>
                                    <span className={`item-status ${viewingItem.status.toLowerCase()}`}>
                                        {viewingItem.status.toUpperCase()}
                                    </span>
                                </strong>
                            </div>

                        </div>


                        <button
                            className="item-btn item-btn-primary item-modal-done"
                            onClick={() => setViewingItem(null)}
                        >
                            Done
                        </button>

                    </section>

                </div>

            )}

        </main>

    );

}