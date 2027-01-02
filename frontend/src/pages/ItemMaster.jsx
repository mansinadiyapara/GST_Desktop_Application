import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import "../css/ItemMaster.css";
import { authFetch } from "../api/auth";
import { canSeeField } from "../api/permissions";
import { useCompany } from "../context/CompanyContext";

const API = "http://127.0.0.1:8000/api/";

const fromApi = (i) => ({
    id: i.id,
    name: i.name,
    shortName: i.short_name,
    sku: i.sku,
    group: i.group_name,
    uom: i.uom,
    hsn: i.hsn,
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

const sendJson = (url, body = {}) =>
    authFetch(url, {
        method: "POST",
        body: JSON.stringify(body)
    });

// Error toast (the same message is not shown twice)
const toastError = (message) =>
    toast.error(message, { toastId: message });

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
    <svg {...svgProps}><path d="M18 6L6 18M6 6l12 12" /></svg>
);

const sortableColumns = {
    name: (i) => i.name,
    sku: (i) => i.sku || "",
    group: (i) => i.group || "",
    uom: (i) => i.uom || "",
    salesPrice: (i) => Number(i.salesPrice || 0),
    stock: (i) => Number(i.stock || 0),
    status: (i) => i.status || ""
};

const stockText = (qty) =>
    Number(qty || 0) <= 0
        ? <span className="item-out-of-stock">Out of Stock</span>
        : qty;

const ReadField = ({ label, value }) => (
    <div className="item-view-field">
        <label>{label}</label>
        <input type="text" value={value ?? ""} readOnly />
    </div>
);

const ReadCheck = ({ label, checked }) => (
    <label className="item-view-checkbox">
        <input type="checkbox" checked={!!checked} disabled readOnly />
        <span>{label}</span>
    </label>
);

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

// Django field name -> form field name
const API_FIELDS = {
    name: "name",
    sku: "sku",
    group: "group",
    uom: "uom",
    hsn: "hsn",
    gst_rate: "gstRate",
    sales_price: "salesPrice",
    purchase_price: "purchasePrice",
    opening_qty: "openingQty",
    valuation_rate: "valuationRate",
    reorder_level: "reorderLevel",
};

// words in a Django message -> form field name (first match wins)
const ERROR_WORDS = [
    [/sku/i, "sku"],
    [/hsn/i, "hsn"],
    [/gst/i, "gstRate"],
    [/uom|unit/i, "uom"],
    [/sales.?price/i, "salesPrice"],
    [/purchase.?price/i, "purchasePrice"],
    [/opening/i, "openingQty"],
    [/valuation/i, "valuationRate"],
    [/reorder/i, "reorderLevel"],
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

export default function ItemMaster() {

    // Move to next input when Enter is pressed
    const handleEnterKey = (e) => {
        if (e.key === "Enter") {
            e.preventDefault();

            const formElement = e.currentTarget.form;

            const fields = Array.from(
                formElement.querySelectorAll(
                    'input:not([disabled]):not([readonly]):not([type="checkbox"]), select:not([disabled]), textarea:not([disabled])'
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

    const { openedCompany } = useCompany();

    const registrationType = openedCompany?.registrationType || "Regular";
    const type = registrationType.trim().toLowerCase();
    const isComposition = type === "composition";
    const isUnregistered = type.replace(/[^a-z]/g, "").startsWith("unregist");

    const gstRateOptions = useMemo(
        () => isComposition ? ["0", "1", "2", "3", "4", "5"] : ["0", "5", "12", "18", "28"],
        [isComposition]
    );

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
    const [fieldErrors, setFieldErrors] = useState({});
    const [form, setForm] = useState({ ...emptyForm });

    const [sort, setSort] = useState({ key: null, dir: "asc" });
    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);

    // show the error in the form and as a toast
    const showError = (message) => {
        setError(message);
        toastError(message);
    };

    const itemGroups = groupList.map((g) => g.groupName);

    const uomOptions =
        form.uom && !unitList.some((u) => u.code === form.uom)
            ? [...unitList, { code: form.uom, name: "" }]
            : unitList;

    const showPricing =
        show("hsn") || show("gst_rate") || show("sales_price") || show("purchase_price");

    const showPriceCards = show("sales_price") || show("purchase_price");

    const showStock =
        show("opening_qty") || show("valuation_rate") || show("reorder_level") ||
        show("maintain_batch") || show("maintain_expiry");

    const showStockNumbers =
        show("opening_qty") || show("valuation_rate") || show("reorder_level");

    const showControls = show("maintain_batch") || show("maintain_expiry");

    useEffect(() => {
        setForm((prev) => {
            const currentRate = String(prev.gstRate);
            if (!gstRateOptions.includes(currentRate)) {
                return { ...prev, gstRate: isComposition ? "1" : "0" };
            }
            return prev;
        });
    }, [isComposition, gstRateOptions]);

    const loadItems = async () => {
        try {
            const res = await authFetch(`${API}items/`);
            if (!res.ok) throw new Error("Unable to load items.");

            const responseData = await res.json();
            const data = responseData.map(fromApi);

            setItems(data.filter((i) => !i.deleted));
            setDeletedItems(data.filter((i) => i.deleted));
        } catch (err) {
            console.error("Load Items Error:", err);
            showError("Cannot load items from server.");
        }
    };

    const loadGroups = async () => {
        try {
            const res = await authFetch(`${API}groups/`);
            if (!res.ok) throw new Error("Unable to load item groups.");

            const data = await res.json();
            setGroupList(
                data
                    .filter((g) => !g.is_deleted)
                    .map((g) => ({ id: g.id, groupName: g.group_name }))
            );
        } catch (err) {
            console.error("Load Groups Error:", err);
            showError("Cannot load item groups.");
        }
    };

    const loadUnits = async () => {
        try {
            const res = await authFetch(`${API}units/`);
            if (!res.ok) throw new Error("Unable to load units.");

            const data = await res.json();
            setUnitList(data.filter((u) => !u.is_deleted && u.status === "Active"));
            setUnitError("");
        } catch (err) {
            console.error("Load Units Error:", err);
            setUnitError("Cannot load units from server.");
            toastError("Cannot load units from server.");
        }
    };

    useEffect(() => {
        loadItems();
        loadGroups();
        loadUnits();
    }, []);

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

        Object.entries(columnFilters).forEach(([key, text]) => {
            if (!text || !sortableColumns[key]) return;
            rows = rows.filter((item) =>
                String(sortableColumns[key](item)).toLowerCase().includes(text.toLowerCase())
            );
        });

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

    const toggleSort = (key) => {
        setSort((current) =>
            current.key === key
                ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
                : { key, dir: "asc" }
        );
    };

    const updateColumnFilter = (key, value) => {
        setColumnFilters((current) => ({ ...current, [key]: value }));
    };

    const updateField = (field, value) => {
        setForm((current) => ({ ...current, [field]: value }));
        setFieldErrors((current) => ({ ...current, [field]: false }));
    };

    const openAdd = () => {
        setEditingId(null);
        setForm({ ...emptyForm, gstRate: isComposition ? "1" : "18" });
        setError("");
        setFieldErrors({});
        setViewingItem(null);
        setPanelOpen(true);
    };

    const openEdit = (item) => {
        const present = Object.fromEntries(
            Object.entries(item).filter(([, v]) => v !== undefined && v !== null)
        );

        const itemRate = String(item.gstRate ?? "18");

        setEditingId(item.id);
        setForm({
            ...emptyForm,
            ...present,
            gstRate: gstRateOptions.includes(itemRate)
                ? itemRate
                : isComposition ? "1" : "0",
            salesPrice: String(item.salesPrice ?? ""),
            purchasePrice: String(item.purchasePrice ?? ""),
            openingQty: String(item.openingQty ?? "0"),
            valuationRate: String(item.valuationRate ?? ""),
            reorderLevel: String(item.reorderLevel ?? "")
        });

        setError("");
        setFieldErrors({});
        setViewingItem(null);
        setPanelOpen(true);
    };

    const closePanel = () => {
        setPanelOpen(false);
        setViewingItem(null);
        setEditingId(null);
        setError("");
        setFieldErrors({});
    };

    const saveItem = async (event) => {
        event.preventDefault();

        const name = form.name.trim();
        const sku = (form.sku || "").trim();

        // check every field, so all wrong inputs turn red together
        const invalid = {};
        const fail = (field, message) => {
            if (!invalid[field]) invalid[field] = message;
        };

        if (!name) fail("name", "Please enter Item Name.");
        if (show("group") && !form.group) fail("group", "Please select Item Group.");
        if (show("uom") && !form.uom) fail("uom", "Please select UOM.");

        if (show("sales_price") && (form.salesPrice === "" || Number(form.salesPrice) < 0)) {
            fail("salesPrice", "Please enter a valid sales price.");
        }

        if (show("purchase_price") && (form.purchasePrice === "" || Number(form.purchasePrice) < 0)) {
            fail("purchasePrice", "Please enter a valid purchase price.");
        }

        if (!isUnregistered && show("hsn") && !/^\d{4,8}$/.test((form.hsn || "").trim())) {
            fail("hsn", "Enter a valid HSN code (4 to 8 digits).");
        }

        if (!isUnregistered && show("gst_rate") && !gstRateOptions.includes(String(form.gstRate))) {
            fail("gstRate", `Invalid GST Rate for ${registrationType} Registration Type.`);
        }

        const negative = "Stock and rate values cannot be negative.";
        if (show("opening_qty") && Number(form.openingQty) < 0) fail("openingQty", negative);
        if (show("valuation_rate") && Number(form.valuationRate || 0) < 0) fail("valuationRate", negative);
        if (show("reorder_level") && Number(form.reorderLevel || 0) < 0) fail("reorderLevel", negative);

        // decimal places allowed (the browser no longer checks this)
        const tooPrecise = (value, places) =>
            (String(value ?? "").split(".")[1] || "").replace(/0+$/, "").length > places;

        [
            ["sales_price", "salesPrice", 2],
            ["purchase_price", "purchasePrice", 2],
            ["valuation_rate", "valuationRate", 2],
            ["opening_qty", "openingQty", 3],
            ["reorder_level", "reorderLevel", 3]
        ].forEach(([permission, field, places]) => {
            if (show(permission) && tooPrecise(form[field], places)) {
                fail(field, `Only ${places} decimal places are allowed.`);
            }
        });

        const duplicateSKU =
            show("sku") && sku &&
            items.some((item) =>
                (item.sku || "").toLowerCase() === sku.toLowerCase() &&
                item.id !== editingId
            );

        if (duplicateSKU) fail("sku", "This SKU already exists.");

        const duplicateName = items.some((item) =>
            item.name.toLowerCase() === name.toLowerCase() &&
            item.id !== editingId
        );

        if (duplicateName) fail("name", "This Item Name already exists.");

        const selectedGroup = groupList.find((g) => g.groupName === form.group);
        if (show("group") && !selectedGroup) {
            fail("group", "Please select a valid Item Group.");
        }

        setFieldErrors(invalid);

        if (Object.keys(invalid).length) {
            return showError(Object.values(invalid)[0]);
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

        if (isUnregistered) {
            if (editingId) {
                delete payload.hsn;
                delete payload.gst_rate;
            } else {
                payload.hsn = "";
                payload.gst_rate = "0";
            }
        }

        Object.keys(payload).forEach((key) => {
            if (key !== "name" && !show(key)) delete payload[key];
        });

        try {
            const url = editingId
                ? `${API}items/update/${editingId}/`
                : `${API}items/add/`;

            const res = await sendJson(url, payload);

            if (!res.ok) {
                const data = await res.json();
                setFieldErrors(serverFieldErrors(data));
                showError(data.error || data.message || "Something went wrong.");
                return;
            }

            toast.success(
                editingId
                    ? "Item updated successfully!"
                    : "Item added successfully!"
            );

            await loadItems();
            closePanel();
            setForm({ ...emptyForm });
        } catch (err) {
            console.error("Save Item Error:", err);
            showError("Cannot connect to server.");
        }
    };

    const deleteItem = async (item) => {
        if (!window.confirm(`Move "${item.name}" to Deleted Items?`)) return;

        try {
            const res = await sendJson(`${API}items/trash/${item.id}/`);
            if (!res.ok) {
                const data = await res.json();
                toastError(data.error || "Unable to delete item.");
                return;
            }
            toast.success("Item moved to Deleted Items.");
            if (viewingItem?.id === item.id) closePanel();
            await loadItems();
        } catch (err) {
            console.error(err);
            toastError("Cannot connect to server.");
        }
    };

    const restoreItem = async (item) => {
        try {
            const res = await sendJson(`${API}items/restore/${item.id}/`);
            if (!res.ok) {
                const data = await res.json();
                toastError(data.error || "Cannot restore this item.");
                return;
            }
            toast.success("Item restored successfully!");
            await loadItems();
        } catch (err) {
            console.error(err);
            toastError("Cannot connect to server.");
        }
    };

    const permanentlyDelete = async (item) => {
        if (!window.confirm(`Permanently delete "${item.name}"?`)) return;

        try {
            const res = await sendJson(`${API}items/delete/${item.id}/`);
            if (!res.ok) {
                const data = await res.json();
                toastError(data.error || "Cannot permanently delete item.");
                return;
            }
            toast.success("Item permanently deleted.");
            await loadItems();
        } catch (err) {
            console.error(err);
            toastError("Cannot connect to server.");
        }
    };

    const toggleDeleted = () => {
        setShowDeleted((current) => !current);
        setSearch("");
        closePanel();
        setOpenFilter(null);
    };

    const formatPrice = (price) =>
        Number(price || 0).toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
            minimumFractionDigits: 2
        });

    const renderSortableTh = (label, key) => (
        <th key={key}>
            <div className="item-th-inner">
                <span>{label}</span>
                <div className="item-th-tools">
                    <button
                        type="button"
                        className={`item-th-btn ${columnFilters[key] ? "active" : ""}`}
                        title="Filter"
                        onClick={() => setOpenFilter((current) => current === key ? null : key)}
                    >
                        <IconFilter />
                    </button>

                    <button
                        type="button"
                        className={`item-th-btn ${sort.key === key ? "active" : ""} ${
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
        <main className={`item-master-page ${viewingItem || panelOpen ? "has-side-panel" : ""}`}>
            {/* LEFT SIDE - ITEM MASTER TABLE */}
            <section className="item-main">
                <header className="item-toolbar">
                    <div className="item-toolbar-left">
                        <h1>{showDeleted ? "Deleted Items" : "Item Master"}</h1>

                        {!showDeleted && (
                            <button className="item-btn item-btn-primary" onClick={openAdd}>
                                <IconPlus /> Add Item
                            </button>
                        )}

                        <button className="item-btn item-btn-outline-danger" onClick={toggleDeleted}>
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
                                {!showDeleted && <th className="item-action-col">Edit</th>}
                                <th className="item-action-col">{showDeleted ? "Restore" : "Delete"}</th>
                            </tr>
                        </thead>

                        <tbody>
                            {visibleItems.map((item) => (
                                <tr key={item.id}>
                                    <td>
                                        <button
                                            className="item-name-link"
                                            onClick={() => {
                                                setPanelOpen(false);
                                                setViewingItem(item);
                                                setError("");
                                            }}
                                        >
                                            {item.name}
                                        </button>
                                    </td>

                                    {show("sku") && <td>{item.sku || "—"}</td>}
                                    {show("group") && <td>{item.group}</td>}
                                    {show("uom") && <td>{item.uom}</td>}

                                    {show("sales_price") && (
                                        <td className="item-price">{formatPrice(item.salesPrice)}</td>
                                    )}

                                    {show("opening_qty") && (
                                        <td className="item-stock">{stockText(item.stock)}</td>
                                    )}

                                    {show("status") && (
                                        <td>
                                            <span className={`item-status ${(item.status || "").toLowerCase()}`}>
                                                {(item.status || "").toUpperCase()}
                                            </span>
                                        </td>
                                    )}

                                    <td className="item-action-col">
                                        <button
                                            className="item-icon-btn"
                                            title="View"
                                            onClick={() => {
                                                setPanelOpen(false);
                                                setViewingItem(item);
                                                setError("");
                                            }}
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
                                    <td colSpan={12} className="item-empty">No items found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* RIGHT SIDE PANEL: VIEW OR ADD / EDIT */}
            {(viewingItem || panelOpen) && !showDeleted && (
                <aside className={`item-panel ${viewingItem ? "item-view-sidepanel" : ""}`}>
                    {viewingItem ? (
                        <>
                            <div className="item-panel-header">
                                <div className="item-view-heading">
                                    <h2>View Item</h2>
                                    <span className="item-view-subtitle">
                                        {viewingItem.sku || `Item ID: ${viewingItem.id}`}
                                    </span>
                                </div>

                                {show("status") && (
                                    <span className={`item-status ${(viewingItem.status || "").toLowerCase()}`}>
                                        {(viewingItem.status || "Active").toUpperCase()}
                                    </span>
                                )}

                                <button type="button" className="item-close-btn" onClick={closePanel}>
                                    <IconClose />
                                </button>
                            </div>

                            <div className="item-view-content">
                                <section className="item-form-section">
                                    <h3>BASIC DETAILS & CATEGORIZATION</h3>

                                    <div className="item-view-grid two-columns">
                                        <ReadField label="Item Name" value={viewingItem.name} />
                                        {show("short_name") && (
                                            <ReadField label="Short Name" value={viewingItem.shortName} />
                                        )}
                                    </div>

                                    {(show("sku") || show("group") || show("uom")) && (
                                        <div className="item-view-grid three-columns">
                                            {show("sku") && <ReadField label="Alias / SKU" value={viewingItem.sku} />}
                                            {show("group") && <ReadField label="Item Group" value={viewingItem.group} />}
                                            {show("uom") && <ReadField label="UOM (Unit)" value={viewingItem.uom} />}
                                        </div>
                                    )}
                                </section>

                                {showPricing && (
                                    <section className="item-form-section">
                                        <h3>TAX & PRICING</h3>

                                        {(show("hsn") || show("gst_rate")) && (
                                            <div className="item-view-grid two-columns">
                                                {show("hsn") && (
                                                    <ReadField
                                                        label="HSN Code"
                                                        value={isUnregistered ? "Not applicable" : viewingItem.hsn}
                                                    />
                                                )}
                                                {show("gst_rate") && (
                                                    <ReadField
                                                        label={isComposition ? "Composition Rate %" : "GST Rate %"}
                                                        value={isUnregistered ? "Not applicable" : `${viewingItem.gstRate}%`}
                                                    />
                                                )}
                                            </div>
                                        )}

                                        {showPriceCards && (
                                            <div className="item-view-grid two-columns item-view-price-grid">
                                                {show("sales_price") && (
                                                    <div className="item-view-price-card">
                                                        <ReadField label="Min. Sales Price" value={formatPrice(viewingItem.salesPrice)} />
                                                        {show("sales_tax_inclusive") && (
                                                            <ReadCheck
                                                                label="Sales Price is Tax Inclusive"
                                                                checked={viewingItem.salesTaxInclusive}
                                                            />
                                                        )}
                                                    </div>
                                                )}

                                                {show("purchase_price") && (
                                                    <div className="item-view-price-card">
                                                        <ReadField label="Purchase Price" value={formatPrice(viewingItem.purchasePrice)} />
                                                        {show("purchase_tax_inclusive") && (
                                                            <ReadCheck
                                                                label="Purchase Price is Tax Inclusive"
                                                                checked={viewingItem.purchaseTaxInclusive}
                                                            />
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </section>
                                )}

                                {showStock && (
                                    <section className="item-form-section">
                                        <h3>OPENING STOCK & CONTROLS</h3>

                                        {showStockNumbers && (
                                            <div className="item-view-grid three-columns">
                                                {show("opening_qty") && (
                                                    <ReadField label="Opening Qty" value={viewingItem.openingQty} />
                                                )}
                                                {show("valuation_rate") && (
                                                    <ReadField label="Valuation Rate" value={formatPrice(viewingItem.valuationRate)} />
                                                )}
                                                {show("reorder_level") && (
                                                    <ReadField label="Reorder Level" value={viewingItem.reorderLevel} />
                                                )}
                                            </div>
                                        )}

                                        {showControls && (
                                            <div className="item-view-controls">
                                                {show("maintain_batch") && (
                                                    <ReadCheck label="Maintain Batch" checked={viewingItem.maintainBatch} />
                                                )}
                                                {show("maintain_expiry") && (
                                                    <ReadCheck label="Maintain Expiry" checked={viewingItem.maintainExpiry} />
                                                )}
                                            </div>
                                        )}
                                    </section>
                                )}

                                {show("status") && (
                                    <section className="item-form-section">
                                        <h3>STATUS</h3>
                                        <div className="item-view-grid two-columns">
                                            <ReadField label="Item Status" value={viewingItem.status} />
                                        </div>
                                    </section>
                                )}
                            </div>

                            <footer className="item-view-footer">
                                <button type="button" className="item-btn item-btn-light" onClick={closePanel}>
                                    Close
                                </button>
                                <button
                                    type="button"
                                    className="item-btn item-btn-primary"
                                    onClick={() => openEdit(viewingItem)}
                                >
                                    <IconPencil /> Edit Item
                                </button>
                            </footer>
                        </>
                    ) : (
                        <>
                            <div className="item-panel-header">
                                <h2>{editingId ? "Edit Item" : "Add New Item"}</h2>

                                {show("status") && (
                                    <span className={`item-status ${(form.status || "").toLowerCase()}`}>
                                        {(form.status || "").toUpperCase()}
                                    </span>
                                )}

                                <button type="button" className="item-close-btn" onClick={closePanel}>
                                    <IconClose />
                                </button>
                            </div>

                            <form className="item-form" onSubmit={saveItem} noValidate>
                                <div className="item-form-section">
                                    <h3>BASIC DETAILS & CATEGORIZATION</h3>

                                    <div className="item-form-grid two-columns">
                                        <div className="item-field">
                                            <label>Item Name *</label>
                                            <input
                                                type="text"
                                                value={form.name}
                                                style={errorBorder(fieldErrors.name)}
                                                onChange={(e) => updateField("name", e.target.value)}
                                                onKeyDown={handleEnterKey}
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
                                                    onChange={(e) => updateField("shortName", e.target.value)}
                                                    onKeyDown={handleEnterKey}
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
                                                        style={errorBorder(fieldErrors.sku)}
                                                        onChange={(e) => updateField("sku", e.target.value)}
                                                        onKeyDown={handleEnterKey}
                                                        placeholder="BARCODE / SKU"
                                                    />
                                                </div>
                                            )}

                                            {show("group") && (
                                                <div className="item-field">
                                                    <label>Item Group *</label>
                                                    <select value={form.group} style={errorBorder(fieldErrors.group)} onChange={(e) => updateField("group", e.target.value)} onKeyDown={handleEnterKey}>
                                                        <option value="">-- Select Group --</option>
                                                        {itemGroups.map((group) => (
                                                            <option key={group} value={group}>{group}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            )}

                                            {show("uom") && (
                                                <div className="item-field">
                                                    <label>UOM (Unit) *</label>
                                                    <select value={form.uom} style={errorBorder(fieldErrors.uom)} onChange={(e) => updateField("uom", e.target.value)} onKeyDown={handleEnterKey}>
                                                        <option value="">-- Select UOM --</option>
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
                                                            style={errorBorder(fieldErrors.hsn)}
                                                            onChange={(e) => updateField("hsn", e.target.value.replace(/\D/g, ""))}
                                                            onKeyDown={handleEnterKey}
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
                                                            style={errorBorder(fieldErrors.gstRate)}
                                                            onChange={(e) => updateField("gstRate", e.target.value)}
                                                            onKeyDown={handleEnterKey}
                                                            disabled={isUnregistered}
                                                        >
                                                            {isUnregistered && <option value="">Not applicable</option>}
                                                            {gstRateOptions.map((rate) => (
                                                                <option key={rate} value={rate}>{rate}%</option>
                                                            ))}
                                                        </select>
                                                        <small>Registration Type: {registrationType}</small>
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
                                                            style={errorBorder(fieldErrors.salesPrice)}
                                                            onChange={(e) => updateField("salesPrice", e.target.value)}
                                                            onKeyDown={handleEnterKey}
                                                            placeholder="0.00"
                                                        />
                                                        {show("sales_tax_inclusive") && (
                                                            <label className="item-checkbox">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={form.salesTaxInclusive}
                                                                    onChange={(e) => updateField("salesTaxInclusive", e.target.checked)}
                                                                    onKeyDown={handleEnterKey}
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
                                                            style={errorBorder(fieldErrors.purchasePrice)}
                                                            onChange={(e) => updateField("purchasePrice", e.target.value)}
                                                            onKeyDown={handleEnterKey}
                                                            placeholder="0.00"
                                                        />
                                                        {show("purchase_tax_inclusive") && (
                                                            <label className="item-checkbox">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={form.purchaseTaxInclusive}
                                                                    onChange={(e) => updateField("purchaseTaxInclusive", e.target.checked)}
                                                                    onKeyDown={handleEnterKey}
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
                                                            style={errorBorder(fieldErrors.openingQty)}
                                                            onChange={(e) => updateField("openingQty", e.target.value)}
                                                            onKeyDown={handleEnterKey}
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
                                                            style={errorBorder(fieldErrors.valuationRate)}
                                                            onChange={(e) => updateField("valuationRate", e.target.value)}
                                                            onKeyDown={handleEnterKey}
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
                                                            style={errorBorder(fieldErrors.reorderLevel)}
                                                            onChange={(e) => updateField("reorderLevel", e.target.value)}
                                                            onKeyDown={handleEnterKey}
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
                                                            onChange={(e) => updateField("maintainBatch", e.target.checked)}
                                                            onKeyDown={handleEnterKey}
                                                        />
                                                        Maintain Batch
                                                    </label>
                                                )}

                                                {show("maintain_expiry") && (
                                                    <label className="item-checkbox">
                                                        <input
                                                            type="checkbox"
                                                            checked={form.maintainExpiry}
                                                            onChange={(e) => updateField("maintainExpiry", e.target.checked)}
                                                            onKeyDown={handleEnterKey}
                                                        />
                                                        Maintain Expiry
                                                    </label>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {show("status") && (
                                    <div className="item-form-section">
                                        <div className="item-field">
                                            <label>Item Status</label>
                                            <select value={form.status} onChange={(e) => updateField("status", e.target.value)} onKeyDown={handleEnterKey}>
                                                <option value="Active">Active</option>
                                                <option value="Inactive">Inactive</option>
                                            </select>
                                        </div>
                                    </div>
                                )}

                                {error && <p className="item-form-error">{error}</p>}

                                <div className="item-form-actions">
                                    <button type="button" className="item-btn item-btn-light" onClick={closePanel}>
                                        Cancel
                                    </button>
                                    <button type="submit" className="item-btn item-btn-primary">
                                        {editingId ? "Update Item" : "Save Item"}
                                    </button>
                                </div>
                            </form>
                        </>
                    )}
                </aside>
            )}
        </main>
    );
}