import { useEffect, useMemo, useState } from "react";
import "../css/ItemMaster.css";
import { authFetch } from "../api/auth";
import { canSeeField } from "../api/permissions";
import { useCompany } from "../context/CompanyContext";

const API = "http://127.0.0.1:8000/api/";

// Django data -> format used in this component
const fromApi = (i) => ({
    id: i.id,
    name: i.name,
    shortName: i.short_name,
    sku: i.sku,
    group: i.group_name,
    uom: i.uom,
    hsn: i.hsn,
    // Number() turns "5.00" into "5" so it matches the dropdown
    gstRate: String(Number(i.gst_rate ?? 18)),
    salesPrice: i.sales_price,
    purchasePrice: i.purchase_price,
    salesTaxInclusive: i.sales_tax_inclusive,
    purchaseTaxInclusive: i.purchase_tax_inclusive,
    openingQty: i.opening_qty,
    stock: i.stock,
    valuationRate: i.valuation_rate,
    reorderLevel: i.reorder_level,
    maintainBatch: i.maintain_batch,
    maintainExpiry: i.maintain_expiry,
    status: i.status || "Active",
    deleted: i.is_deleted
});

// Helper to send JSON to Django
const sendJson = (url, body = {}) =>
    authFetch(url, {
        method: "POST",
        body: JSON.stringify(body)
    });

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

const IconClose = () => (
    <svg {...svgProps}>
        <path d="M18 6L6 18M6 6l12 12" />
    </svg>
);

// Columns that support sort + filter
const sortableColumns = {
    name: (i) => i.name,
    sku: (i) => i.sku || "",
    group: (i) => i.group || "",
    uom: (i) => i.uom || "",
    salesPrice: (i) => i.salesPrice ?? 0,
    stock: (i) => i.stock ?? 0,
    status: (i) => i.status || ""
};

// Shows "Out of Stock" when the quantity is 0 or less
const stockText = (qty) =>
    Number(qty || 0) <= 0
        ? <span className="item-out-of-stock">Out of Stock</span>
        : qty;

export default function ItemMaster() {

    // Selected company information
    const { openedCompany } = useCompany();

    // Registration Type from Company Master
    const registrationType =
        openedCompany?.registrationType || "Regular";

    const type = registrationType.trim().toLowerCase();
    const isComposition = type === "composition";

    // Unregistered company: HSN and GST are disabled
    const isUnregistered = type.replace(/[^a-z]/g, "").startsWith("unregist");

    // GST rates based on Registration Type
    const gstRateOptions = useMemo(() => {
        if (isComposition) {
            return ["0", "1", "2", "3", "4", "5"];
        }

        return ["0", "5", "12", "18", "28"];
    }, [isComposition]);

    // can the logged-in user see this item field?
    const show = (field) => canSeeField("item", field);

    const [items, setItems] = useState([]);
    const [deletedItems, setDeletedItems] = useState([]);
    const [groupList, setGroupList] = useState([]);
    const [unitList, setUnitList] = useState([]);
    const [unitError, setUnitError] = useState("");

    const [panelOpen, setPanelOpen] = useState(false);
    const [showDeleted, setShowDeleted] = useState(false);

    const [editingId, setEditingId] = useState(null);
    const [viewingItem, setViewingItem] = useState(null);

    const [search, setSearch] = useState("");
    const [error, setError] = useState("");

    const [form, setForm] = useState({ ...emptyForm });

    // Column sort / filter state
    const [sort, setSort] = useState({ key: null, dir: "asc" });
    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);

    // Dropdown options for Item Group
    const itemGroups = groupList.map((g) => g.groupName);

    // UOM options from Unit Master. An item saved with a unit that is
    // no longer in the list keeps it, so editing does not blank the field
    const uomOptions =
        form.uom && !unitList.some((u) => u.code === form.uom)
            ? [...unitList, { code: form.uom, name: "" }]
            : unitList;

    // which form sections have anything to show
    const showPricing =
        show("hsn") ||
        show("gst_rate") ||
        show("sales_price") ||
        show("purchase_price");

    const showPriceCards =
        show("sales_price") || show("purchase_price");

    const showStock =
        show("opening_qty") ||
        show("valuation_rate") ||
        show("reorder_level") ||
        show("maintain_batch") ||
        show("maintain_expiry");

    const showStockNumbers =
        show("opening_qty") ||
        show("valuation_rate") ||
        show("reorder_level");

    const showControls =
        show("maintain_batch") || show("maintain_expiry");

    /* ---------- REGISTRATION TYPE CHANGE ---------- */

    useEffect(() => {
        setForm((prev) => {
            const currentRate = String(prev.gstRate);

            if (!gstRateOptions.includes(currentRate)) {
                return {
                    ...prev,
                    gstRate: isComposition ? "1" : "0"
                };
            }

            return prev;
        });
    }, [isComposition, gstRateOptions]);

    /* ---------- LOAD DATA FROM DJANGO ---------- */

    const loadItems = async () => {
        try {
            const res = await authFetch(`${API}items/`);

            if (!res.ok) {
                throw new Error("Unable to load items.");
            }

            const responseData = await res.json();
            const data = responseData.map(fromApi);

            setItems(data.filter((i) => !i.deleted));
            setDeletedItems(data.filter((i) => i.deleted));

        } catch (err) {
            console.error("Load Items Error:", err);
            setError("Cannot load items from server.");
        }
    };

    const loadGroups = async () => {
        try {
            const res = await authFetch(`${API}groups/`);

            if (!res.ok) {
                throw new Error("Unable to load item groups.");
            }

            const data = await res.json();

            setGroupList(
                data
                    .filter((g) => !g.is_deleted)
                    .map((g) => ({
                        id: g.id,
                        groupName: g.group_name
                    }))
            );

        } catch (err) {
            console.error("Load Groups Error:", err);
            setError("Cannot load item groups.");
        }
    };

    // Active units from the Unit model
    const loadUnits = async () => {
        try {
            const res = await authFetch(`${API}units/`);

            if (!res.ok) {
                throw new Error("Unable to load units.");
            }

            const data = await res.json();

            setUnitList(
                data.filter((u) => !u.is_deleted && u.status === "Active")
            );
            setUnitError("");

        } catch (err) {
            console.error("Load Units Error:", err);
            setUnitError("Cannot load units from server.");
        }
    };

    useEffect(() => {
        loadItems();
        loadGroups();
        loadUnits();
    }, []);

    // Search, filter and sort items
    const visibleItems = useMemo(() => {

        const source = showDeleted ? deletedItems : items;

        let rows = source.filter((item) =>
            [
                item.name,
                show("short_name") ? item.shortName : "",
                show("sku") ? item.sku : "",
                show("group") ? item.group : "",
                show("hsn") ? item.hsn : ""
            ]
                .join(" ")
                .toLowerCase()
                .includes(search.toLowerCase())
        );

        // Column filters
        Object.entries(columnFilters).forEach(([key, text]) => {
            if (!text || !sortableColumns[key]) return;

            rows = rows.filter((item) =>
                String(sortableColumns[key](item))
                    .toLowerCase()
                    .includes(text.toLowerCase())
            );
        });

        // Sorting
        if (sort.key) {
            const getValue = sortableColumns[sort.key];

            rows = [...rows].sort((a, b) => {
                const x = getValue(a);
                const y = getValue(b);

                const result =
                    typeof x === "number"
                        ? x - y
                        : String(x).localeCompare(String(y));

                return sort.dir === "asc" ? result : -result;
            });
        }

        return rows;

    }, [
        items,
        deletedItems,
        search,
        showDeleted,
        columnFilters,
        sort
    ]);

    // Toggle sort on a column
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

    // Update a column filter
    const updateColumnFilter = (key, value) => {
        setColumnFilters((current) => ({
            ...current,
            [key]: value
        }));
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

        setForm({
            ...emptyForm,
            gstRate: isComposition ? "1" : "18"
        });

        setError("");
        setViewingItem(null);
        setPanelOpen(true);
    };

    // Open Edit Item form
    const openEdit = (item) => {

        const present = Object.fromEntries(
            Object.entries(item).filter(
                ([, v]) => v !== undefined && v !== null
            )
        );

        const itemRate = String(item.gstRate ?? "18");

        setEditingId(item.id);

        setForm({
            ...emptyForm,
            ...present,

            gstRate: gstRateOptions.includes(itemRate)
                ? itemRate
                : isComposition
                    ? "1"
                    : "0",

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
    const saveItem = async (event) => {

        event.preventDefault();

        const name = form.name.trim();
        const sku = (form.sku || "").trim();

        if (!name) {
            setError("Please enter Item Name.");
            return;
        }

        if (show("group") && !form.group) {
            setError("Please select Item Group.");
            return;
        }

        if (show("uom") && !form.uom) {
            setError("Please select UOM.");
            return;
        }

        if (
            show("sales_price") &&
            (form.salesPrice === "" || Number(form.salesPrice) < 0)
        ) {
            setError("Please enter a valid sales price.");
            return;
        }

        if (
            show("purchase_price") &&
            (form.purchasePrice === "" || Number(form.purchasePrice) < 0)
        ) {
            setError("Please enter a valid purchase price.");
            return;
        }

        if (
            !isUnregistered &&
            show("hsn") &&
            !/^\d{4,8}$/.test((form.hsn || "").trim())
        ) {
            setError("Enter a valid HSN code (4 to 8 digits).");
            return;
        }

        // GST rate validation based on company registration type
        if (
            !isUnregistered &&
            show("gst_rate") &&
            !gstRateOptions.includes(String(form.gstRate))
        ) {
            setError(
                `Invalid GST Rate for ${registrationType} Registration Type.`
            );
            return;
        }

        if (
            (show("opening_qty") && Number(form.openingQty) < 0) ||
            (show("valuation_rate") &&
                Number(form.valuationRate || 0) < 0) ||
            (show("reorder_level") &&
                Number(form.reorderLevel || 0) < 0)
        ) {
            setError("Stock and rate values cannot be negative.");
            return;
        }

        // Check duplicate SKU
        const duplicateSKU =
            show("sku") &&
            sku &&
            items.some(
                (item) =>
                    (item.sku || "").toLowerCase() === sku.toLowerCase() &&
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

        // Django needs the group ID
        const selectedGroup = groupList.find(
            (g) => g.groupName === form.group
        );

        if (show("group") && !selectedGroup) {
            setError("Please select a valid Item Group.");
            return;
        }

        const payload = {
            name,
            short_name: (form.shortName || "").trim(),
            sku,
            group: selectedGroup?.id,
            uom: form.uom,
            hsn: (form.hsn || "").trim(),
            gst_rate: form.gstRate,
            sales_price: Number(form.salesPrice || 0),
            purchase_price: Number(form.purchasePrice || 0),
            sales_tax_inclusive: form.salesTaxInclusive,
            purchase_tax_inclusive: form.purchaseTaxInclusive,
            opening_qty: Number(form.openingQty || 0),
            valuation_rate: Number(form.valuationRate || 0),
            reorder_level: Number(form.reorderLevel || 0),
            maintain_batch: form.maintainBatch,
            maintain_expiry: form.maintainExpiry,
            status: form.status
        };

        // Unregistered company: a new item gets no HSN and 0% GST,
        // an existing item keeps what is already saved
        if (isUnregistered) {
            if (editingId) {
                delete payload.hsn;
                delete payload.gst_rate;
            } else {
                payload.hsn = "";
                payload.gst_rate = "0";
            }
        }

        // Do not send fields this user cannot see
        Object.keys(payload).forEach((key) => {
            if (key !== "name" && !show(key)) {
                delete payload[key];
            }
        });

        try {

            const url = editingId
                ? `${API}items/update/${editingId}/`
                : `${API}items/add/`;

            const res = await sendJson(url, payload);

            if (!res.ok) {
                const data = await res.json();
                setError(
                    data.error ||
                    data.message ||
                    "Something went wrong."
                );
                return;
            }

            await loadItems();

            setPanelOpen(false);
            setEditingId(null);
            setForm({ ...emptyForm });
            setError("");

        } catch (err) {
            console.error("Save Item Error:", err);
            setError("Cannot connect to server.");
        }
    };

    // Delete item
    const deleteItem = async (item) => {

        if (!window.confirm(`Move "${item.name}" to Deleted Items?`)) {
            return;
        }

        try {
            const res = await sendJson(`${API}items/trash/${item.id}/`);

            if (!res.ok) {
                const data = await res.json();
                alert(data.error || "Unable to delete item.");
                return;
            }

            await loadItems();

        } catch (err) {
            console.error(err);
            alert("Cannot connect to server.");
        }
    };

    // Restore deleted item
    const restoreItem = async (item) => {

        try {
            const res = await sendJson(`${API}items/restore/${item.id}/`);

            if (!res.ok) {
                const data = await res.json();
                alert(data.error || "Cannot restore this item.");
                return;
            }

            await loadItems();

        } catch (err) {
            console.error(err);
            alert("Cannot connect to server.");
        }
    };

    // Permanently delete
    const permanentlyDelete = async (item) => {

        if (!window.confirm(`Permanently delete "${item.name}"?`)) {
            return;
        }

        try {
            const res = await sendJson(`${API}items/delete/${item.id}/`);

            if (!res.ok) {
                const data = await res.json();
                alert(data.error || "Cannot permanently delete item.");
                return;
            }

            await loadItems();

        } catch (err) {
            console.error(err);
            alert("Cannot connect to server.");
        }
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

    // Header cell with filter + sort icons
    const renderSortableTh = (label, key) => (
        <th key={key}>
            <div className="item-th-inner">
                <span>{label}</span>

                <div className="item-th-tools">

                    <button
                        type="button"
                        className={`item-th-btn ${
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
                        className={`item-th-btn ${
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
                <div className="item-filter-pop">
                    <input
                        type="text"
                        autoFocus
                        placeholder={`Filter ${label}...`}
                        value={columnFilters[key] || ""}
                        onChange={(e) =>
                            updateColumnFilter(key, e.target.value)
                        }
                        onKeyDown={(e) =>
                            e.key === "Enter" && setOpenFilter(null)
                        }
                    />
                </div>
            )}
        </th>
    );

    return (
        <main className="item-master-page">

            {/* LEFT SIDE - ITEM MASTER TABLE */}

            <section className="item-main">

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
                                {show("sku") && renderSortableTh("SKU", "sku")}
                                {show("group") && renderSortableTh("Item Group", "group")}
                                {show("uom") && renderSortableTh("UOM", "uom")}
                                {show("sales_price") && renderSortableTh("Sales Price", "salesPrice")}
                                {show("opening_qty") && renderSortableTh("Stock", "stock")}
                                {show("status") && renderSortableTh("Status", "status")}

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

                                    {show("sku") && (
                                        <td>{item.sku || "—"}</td>
                                    )}

                                    {show("group") && (
                                        <td>{item.group}</td>
                                    )}

                                    {show("uom") && (
                                        <td>{item.uom}</td>
                                    )}

                                    {show("sales_price") && (
                                        <td className="item-price">
                                            {formatPrice(item.salesPrice)}
                                        </td>
                                    )}

                                    {show("opening_qty") && (
                                        <td className="item-stock">
                                            {stockText(item.stock)}
                                        </td>
                                    )}

                                    {show("status") && (
                                        <td>
                                            <span
                                                className={`item-status ${
                                                    (item.status || "").toLowerCase()
                                                }`}
                                            >
                                                {(item.status || "").toUpperCase()}
                                            </span>
                                        </td>
                                    )}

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
                                    <td colSpan={12} className="item-empty">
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

                        {show("status") && (
                            <span
                                className={`item-status ${
                                    (form.status || "").toLowerCase()
                                }`}
                            >
                                {(form.status || "").toUpperCase()}
                            </span>
                        )}

                        <button
                            type="button"
                            className="item-close-btn"
                            onClick={() => setPanelOpen(false)}
                        >
                            <IconClose />
                        </button>

                    </div>

                    <form className="item-form" onSubmit={saveItem}>

                        {/* BASIC DETAILS */}

                        <div className="item-form-section">

                            <h3>BASIC DETAILS & CATEGORIZATION</h3>

                            <div className="item-form-grid two-columns">

                                <div className="item-field">
                                    <label>Item Name *</label>

                                    <input
                                        type="text"
                                        value={form.name}
                                        onChange={(e) =>
                                            updateField("name", e.target.value)
                                        }
                                        placeholder="e.g., Wireless Mouse"
                                        autoFocus
                                    />
                                </div>

                                {show("short_name") && (
                                    <div className="item-field">
                                        <label>Short Name</label>

                                        <input
                                            type="text"
                                            value={form.shortName}
                                            onChange={(e) =>
                                                updateField("shortName", e.target.value)
                                            }
                                            placeholder="For POS print"
                                        />
                                    </div>
                                )}

                            </div>

                            {(show("sku") || show("group") || show("uom")) && (
                                <div className="item-form-grid three-columns">

                                    {show("sku") && (
                                        <div className="item-field">
                                            <label>Alias / SKU</label>

                                            <input
                                                type="text"
                                                value={form.sku}
                                                onChange={(e) =>
                                                    updateField("sku", e.target.value)
                                                }
                                                placeholder="BARCODE / SKU"
                                            />
                                        </div>
                                    )}

                                    {show("group") && (
                                        <div className="item-field">
                                            <label>Item Group *</label>

                                            <select
                                                value={form.group}
                                                onChange={(e) =>
                                                    updateField("group", e.target.value)
                                                }
                                            >
                                                <option value="">
                                                    -- Select Group --
                                                </option>

                                                {itemGroups.map((group) => (
                                                    <option key={group} value={group}>
                                                        {group}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    {show("uom") && (
                                        <div className="item-field">
                                            <label>UOM (Unit) *</label>

                                            <select
                                                value={form.uom}
                                                onChange={(e) =>
                                                    updateField("uom", e.target.value)
                                                }
                                            >
                                                <option value="">
                                                    -- Select UOM --
                                                </option>

                                                {uomOptions.map((u) => (
                                                    <option key={u.code} value={u.code}>
                                                        {u.name ? `${u.code} - ${u.name}` : u.code}
                                                    </option>
                                                ))}
                                            </select>

                                            {unitError && <small>{unitError}</small>}
                                        </div>
                                    )}

                                </div>
                            )}

                        </div>

                        {/* TAX AND PRICING */}

                        {showPricing && (
                            <div className="item-form-section">

                                <h3>TAX & PRICING</h3>

                                {(show("hsn") || show("gst_rate")) && (
                                    <div className="item-form-grid two-columns">

                                        {show("hsn") && (
                                            <div className="item-field">
                                                <label>HSN Code{!isUnregistered && " *"}</label>

                                                <input
                                                    type="text"
                                                    maxLength="8"
                                                    value={isUnregistered ? "" : form.hsn}
                                                    onChange={(e) =>
                                                        updateField(
                                                            "hsn",
                                                            e.target.value.replace(/\D/g, "")
                                                        )
                                                    }
                                                    placeholder={isUnregistered ? "Not applicable" : "Enter HSN Code"}
                                                    disabled={isUnregistered}
                                                />
                                            </div>
                                        )}

                                        {show("gst_rate") && (
                                            <div className="item-field">
                                                <label>GST Rate %</label>

                                                <select
                                                    value={isUnregistered ? "" : form.gstRate}
                                                    onChange={(e) =>
                                                        updateField("gstRate", e.target.value)
                                                    }
                                                    disabled={isUnregistered}
                                                >
                                                    {isUnregistered && (
                                                        <option value="">Not applicable</option>
                                                    )}

                                                    {gstRateOptions.map((rate) => (
                                                        <option key={rate} value={rate}>
                                                            {rate}%
                                                        </option>
                                                    ))}
                                                </select>

                                                <small>
                                                    Registration Type: {registrationType}
                                                </small>
                                            </div>
                                        )}

                                    </div>
                                )}

                                {showPriceCards && (
                                    <div className="item-form-grid two-columns price-cards">

                                        {show("sales_price") && (
                                            <div className="price-card">

                                                <label>Min. Sales Price</label>

                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    value={form.salesPrice}
                                                    onChange={(e) =>
                                                        updateField("salesPrice", e.target.value)
                                                    }
                                                    placeholder="0.00"
                                                />

                                                {show("sales_tax_inclusive") && (
                                                    <label className="item-checkbox">
                                                        <input
                                                            type="checkbox"
                                                            checked={form.salesTaxInclusive}
                                                            onChange={(e) =>
                                                                updateField(
                                                                    "salesTaxInclusive",
                                                                    e.target.checked
                                                                )
                                                            }
                                                        />
                                                        Sales Price is Tax Inclusive
                                                    </label>
                                                )}

                                            </div>
                                        )}

                                        {show("purchase_price") && (
                                            <div className="price-card">

                                                <label>Purchase Price</label>

                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    value={form.purchasePrice}
                                                    onChange={(e) =>
                                                        updateField("purchasePrice", e.target.value)
                                                    }
                                                    placeholder="0.00"
                                                />

                                                {show("purchase_tax_inclusive") && (
                                                    <label className="item-checkbox">
                                                        <input
                                                            type="checkbox"
                                                            checked={form.purchaseTaxInclusive}
                                                            onChange={(e) =>
                                                                updateField(
                                                                    "purchaseTaxInclusive",
                                                                    e.target.checked
                                                                )
                                                            }
                                                        />
                                                        Purchase Price is Tax Inclusive
                                                    </label>
                                                )}

                                            </div>
                                        )}

                                    </div>
                                )}

                            </div>
                        )}

                        {/* OPENING STOCK */}

                        {showStock && (
                            <div className="item-form-section">

                                <h3>OPENING STOCK & CONTROLS</h3>

                                {showStockNumbers && (
                                    <div className="item-form-grid three-columns">

                                        {show("opening_qty") && (
                                            <div className="item-field">
                                                <label>Opening Qty</label>

                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.001"
                                                    value={form.openingQty}
                                                    onChange={(e) =>
                                                        updateField("openingQty", e.target.value)
                                                    }
                                                    placeholder="0"
                                                />
                                            </div>
                                        )}

                                        {show("valuation_rate") && (
                                            <div className="item-field">
                                                <label>Valuation Rate</label>

                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    value={form.valuationRate}
                                                    onChange={(e) =>
                                                        updateField("valuationRate", e.target.value)
                                                    }
                                                    placeholder="Cost Price"
                                                />
                                            </div>
                                        )}

                                        {show("reorder_level") && (
                                            <div className="item-field">
                                                <label>Reorder Level</label>

                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.001"
                                                    value={form.reorderLevel}
                                                    onChange={(e) =>
                                                        updateField("reorderLevel", e.target.value)
                                                    }
                                                    placeholder="Alert at"
                                                />
                                            </div>
                                        )}

                                    </div>
                                )}

                                {showControls && (
                                    <div className="item-control-box">

                                        {show("maintain_batch") && (
                                            <label className="item-checkbox">
                                                <input
                                                    type="checkbox"
                                                    checked={form.maintainBatch}
                                                    onChange={(e) =>
                                                        updateField(
                                                            "maintainBatch",
                                                            e.target.checked
                                                        )
                                                    }
                                                />
                                                Maintain Batch
                                            </label>
                                        )}

                                        {show("maintain_expiry") && (
                                            <label className="item-checkbox">
                                                <input
                                                    type="checkbox"
                                                    checked={form.maintainExpiry}
                                                    onChange={(e) =>
                                                        updateField(
                                                            "maintainExpiry",
                                                            e.target.checked
                                                        )
                                                    }
                                                />
                                                Maintain Expiry
                                            </label>
                                        )}

                                    </div>
                                )}

                            </div>
                        )}

                        {/* STATUS */}

                        {show("status") && (
                            <div className="item-form-section">

                                <div className="item-field">
                                    <label>Item Status</label>

                                    <select
                                        value={form.status}
                                        onChange={(e) =>
                                            updateField("status", e.target.value)
                                        }
                                    >
                                        <option value="Active">Active</option>
                                        <option value="Inactive">Inactive</option>
                                    </select>
                                </div>

                            </div>
                        )}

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

                            <div>
                                <span>Item Name</span>
                                <strong>{viewingItem.name}</strong>
                            </div>

                            {show("short_name") && (
                                <div>
                                    <span>Short Name</span>
                                    <strong>{viewingItem.shortName || "—"}</strong>
                                </div>
                            )}

                            {show("sku") && (
                                <div>
                                    <span>SKU</span>
                                    <strong>{viewingItem.sku || "—"}</strong>
                                </div>
                            )}

                            {show("group") && (
                                <div>
                                    <span>Item Group</span>
                                    <strong>{viewingItem.group}</strong>
                                </div>
                            )}

                            {show("uom") && (
                                <div>
                                    <span>UOM</span>
                                    <strong>{viewingItem.uom}</strong>
                                </div>
                            )}

                            {show("hsn") && (
                                <div>
                                    <span>HSN Code</span>
                                    <strong>{viewingItem.hsn}</strong>
                                </div>
                            )}

                            {show("gst_rate") && (
                                <div>
                                    <span>GST Rate</span>
                                    <strong>{viewingItem.gstRate}%</strong>
                                </div>
                            )}

                            {show("sales_price") && (
                                <div>
                                    <span>Sales Price</span>
                                    <strong>{formatPrice(viewingItem.salesPrice)}</strong>
                                </div>
                            )}

                            {show("purchase_price") && (
                                <div>
                                    <span>Purchase Price</span>
                                    <strong>{formatPrice(viewingItem.purchasePrice)}</strong>
                                </div>
                            )}

                            {show("opening_qty") && (
                                <div>
                                    <span>Opening Qty</span>
                                    <strong>{viewingItem.openingQty}</strong>
                                </div>
                            )}

                            {show("opening_qty") && (
                                <div>
                                    <span>Current Stock</span>
                                    <strong>{stockText(viewingItem.stock)}</strong>
                                </div>
                            )}

                            {show("valuation_rate") && (
                                <div>
                                    <span>Valuation Rate</span>
                                    <strong>{formatPrice(viewingItem.valuationRate)}</strong>
                                </div>
                            )}

                            {show("reorder_level") && (
                                <div>
                                    <span>Reorder Level</span>
                                    <strong>{viewingItem.reorderLevel}</strong>
                                </div>
                            )}

                            {show("maintain_batch") && (
                                <div>
                                    <span>Maintain Batch</span>
                                    <strong>
                                        {viewingItem.maintainBatch ? "Yes" : "No"}
                                    </strong>
                                </div>
                            )}

                            {show("maintain_expiry") && (
                                <div>
                                    <span>Maintain Expiry</span>
                                    <strong>
                                        {viewingItem.maintainExpiry ? "Yes" : "No"}
                                    </strong>
                                </div>
                            )}

                            {show("status") && (
                                <div>
                                    <span>Status</span>
                                    <strong>
                                        <span
                                            className={`item-status ${
                                                (viewingItem.status || "").toLowerCase()
                                            }`}
                                        >
                                            {(viewingItem.status || "").toUpperCase()}
                                        </span>
                                    </strong>
                                </div>
                            )}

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