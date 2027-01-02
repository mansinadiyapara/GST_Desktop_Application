import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Plus, Search, X } from "lucide-react";
import "../css/StockSummary.css";
import { authFetch } from "../api/auth";
import { canSeeField } from "../api/permissions";
import { useCompany } from "../context/CompanyContext";
import ItemTransactions from "./ItemTransactions";

const API = "http://127.0.0.1:8000/api/";

// can the logged-in user see this item field?
const show = (field) => canSeeField("item", field);

const round3 = (value) => Number(Number(value || 0).toFixed(3));

// Error toast (the same message is not shown twice)
const toastError = (message) =>
    toast.error(message, { toastId: message });

const emptyForm = {
    itemName: "",
    sku: "",
    group: "",
    hsn: "",
    unit: "",
    gstRate: "",
    salesPrice: "",
    purchasePrice: "",
    opening: 0,
    valuationRate: 0,
    reorderLevel: 10,
    status: "Active"
};

// Django item -> format used in this table
const fromApi = (i) => ({
    id: i.id,
    itemName: i.name,
    sku: i.sku || "",
    group: i.group_name || "",
    groupId: i.group,
    hsn: i.hsn || "",
    unit: i.uom || "",
    gstRate: String(Number(i.gst_rate || 0)),
    salesPrice: i.sales_price,
    purchasePrice: i.purchase_price,
    opening: i.opening_qty,
    inward: i.inward,
    outward: i.outward,
    closing: i.stock,
    valuationRate: i.valuation_rate,
    reorderLevel: i.reorder_level,
    status: i.status || "Active"
});

const getJson = async (path) => {
    const res = await authFetch(`${API}${path}`);
    if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || data.message || `Unable to load ${path}`);
    }
    return res.json();
};

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

// Django field name -> form field name
const API_FIELDS = {
    name: "itemName",
    sku: "sku",
    group: "group",
    hsn: "hsn",
    gst_rate: "gstRate",
    uom: "unit",
    sales_price: "salesPrice",
    purchase_price: "purchasePrice",
    opening_qty: "opening",
    valuation_rate: "valuationRate",
    reorder_level: "reorderLevel",
};

// words in a Django message -> form field name (first match wins)
const ERROR_WORDS = [
    [/sku/i, "sku"],
    [/hsn/i, "hsn"],
    [/gst/i, "gstRate"],
    [/uom|unit/i, "unit"],
    [/sales.?price/i, "salesPrice"],
    [/purchase.?price/i, "purchasePrice"],
    [/opening/i, "opening"],
    [/valuation/i, "valuationRate"],
    [/reorder/i, "reorderLevel"],
    [/group/i, "group"],
    [/name/i, "itemName"],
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

function StockSummary() {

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

    // same GST / HSN rules as Item Master
    const { openedCompany } = useCompany();
    const type = (openedCompany?.registrationType || "Regular").trim().toLowerCase();
    const isComposition = type === "composition";
    const isUnregistered = type.replace(/[^a-z]/g, "").startsWith("unregist");
    const gstRates = isComposition
        ? ["0", "1", "2", "3", "4", "5"]
        : ["0", "5", "12", "18", "28"];

    const [items, setItems] = useState([]);
    const [groupList, setGroupList] = useState([]);
    const [unitList, setUnitList] = useState([]);
    const [search, setSearch] = useState("");
    const [groupFilter, setGroupFilter] = useState("All Item Groups");
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [loadError, setLoadError] = useState("");
    const [formError, setFormError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [selectedItem, setSelectedItem] = useState(null);

    const loadItems = async () => {
        try {
            const data = await getJson("items/");
            setItems(data.filter((i) => !i.is_deleted).map(fromApi));
            setLoadError("");
        } catch (err) {
            console.error("Load Items Error:", err);
            setLoadError(err.message);
            toastError(err.message);
        }
    };

    // Item Group and Unit dropdowns
    const loadLookups = async () => {
        try {
            const [groupData, unitData] = await Promise.all([
                getJson("groups/"),
                getJson("units/")
            ]);
            setGroupList(groupData.filter((g) => !g.is_deleted));
            setUnitList(unitData.filter((u) => !u.is_deleted && u.status === "Active"));
        } catch (err) {
            console.error("Load Lookups Error:", err);
            setLoadError(err.message);
            toastError(err.message);
        }
    };

    useEffect(() => {
        loadItems();
        loadLookups();
    }, []);

    // closing stock is calculated by Django
    const getClosingStock = (item) => round3(item.closing);

    const filteredItems = useMemo(() => {
        return items.filter((item) => {
            const searchText = search.toLowerCase();

            const matchesSearch =
                item.itemName.toLowerCase().includes(searchText) ||
                item.sku.toLowerCase().includes(searchText) ||
                item.hsn.toLowerCase().includes(searchText);

            const matchesGroup =
                groupFilter === "All Item Groups" ||
                item.group === groupFilter;

            return matchesSearch && matchesGroup;
        });
    }, [items, search, groupFilter]);

    const groups = [
        ...new Set(items.map((item) => item.group).filter(Boolean))
    ];

    const totalValuation = items.reduce(
        (total, item) =>
            total + getClosingStock(item) * Number(item.valuationRate || 0),
        0
    );

    const totalItems = items.filter(
        (item) => item.status === "Active"
    ).length;

    const inStock = items.filter(
        (item) =>
            item.status === "Active" && getClosingStock(item) > Number(item.reorderLevel || 0)
    ).length;

    const lowStock = items.filter(
        (item) =>
            item.status === "Active" &&
            getClosingStock(item) > 0 &&
            getClosingStock(item) <= Number(item.reorderLevel || 0)
    ).length;

    const outOfStock = items.filter(
        (item) =>
            item.status === "Active" && getClosingStock(item) <= 0
    ).length;

    const openAddModal = () => {
        setEditingId(null);
        setForm({ ...emptyForm, gstRate: isComposition ? "1" : "18" });
        setFormError("");
        setFieldErrors({});
        loadLookups();
        setShowModal(true);
    };

    const openEditModal = (item) => {
        setEditingId(item.id);
        setForm({
            ...emptyForm,
            ...Object.fromEntries(
                Object.entries(item).filter(([, v]) => v !== undefined && v !== null)
            ),
            group: item.groupId ?? ""
        });
        setFormError("");
        setFieldErrors({});
        loadLookups();
        setShowModal(true);
    };

    // Insert / update in the Item model (also shown in Item Master)
    const handleSubmit = async (e) => {
        e.preventDefault();

        const name = form.itemName.trim();
        const fail = (message) => {
            setFormError(message);
            toastError(message);
        };

        // check every field, so all wrong inputs turn red together
        const invalid = {};

        if (!name) invalid.itemName = "Please enter item description.";
        if (show("group") && !form.group) invalid.group = "Please select Item Group.";
        if (show("uom") && !form.unit) invalid.unit = "Please select Unit.";
        if (!isUnregistered && show("hsn") && !/^\d{4,8}$/.test(form.hsn)) {
            invalid.hsn = "Enter a valid HSN code (4 to 8 digits).";
        }
        if (!isUnregistered && show("gst_rate") && !gstRates.includes(form.gstRate)) {
            invalid.gstRate = "Please select a valid GST Rate.";
        }
        if (show("sales_price") && (form.salesPrice === "" || Number(form.salesPrice) < 0)) {
            invalid.salesPrice = "Please enter a valid sales price.";
        }
        if (show("purchase_price") && (form.purchasePrice === "" || Number(form.purchasePrice) < 0)) {
            invalid.purchasePrice = "Please enter a valid purchase price.";
        }
        ["opening", "valuationRate", "reorderLevel"].forEach((field) => {
            if (Number(form[field]) < 0) {
                invalid[field] = "Stock and rate values cannot be negative.";
            }
        });

        setFieldErrors(invalid);

        if (Object.keys(invalid).length) return fail(Object.values(invalid)[0]);

        const payload = {
            name,
            sku: form.sku.trim(),
            group: form.group, // MongoDB id is text
            uom: form.unit,
            hsn: form.hsn,
            gst_rate: form.gstRate,
            sales_price: Number(form.salesPrice || 0),
            purchase_price: Number(form.purchasePrice || 0),
            opening_qty: Number(form.opening || 0),
            valuation_rate: Number(form.valuationRate || 0),
            reorder_level: Number(form.reorderLevel || 0),
            status: form.status
        };

        // Unregistered company: no HSN and 0% GST on a new item,
        // an existing item keeps what is already saved
        if (isUnregistered) {
            if (editingId !== null) {
                delete payload.hsn;
                delete payload.gst_rate;
            } else {
                payload.hsn = "";
                payload.gst_rate = "0";
            }
        }

        // do not send fields this user cannot see
        Object.keys(payload).forEach((key) => {
            if (key !== "name" && !show(key)) delete payload[key];
        });

        setSaving(true);
        try {
            const res = await authFetch(
                editingId !== null
                    ? `${API}items/update/${editingId}/`
                    : `${API}items/add/`,
                { method: "POST", body: JSON.stringify(payload) }
            );

            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                setFieldErrors(serverFieldErrors(data));
                return fail(data.error || data.message || "Unable to save item.");
            }

            toast.success(
                editingId !== null
                    ? "Item updated successfully!"
                    : "Item added successfully!"
            );

            await loadItems();
            setShowModal(false);
            setForm(emptyForm);
            setEditingId(null);
        } catch (err) {
            console.error("Save Item Error:", err);
            fail("Cannot connect to server.");
        } finally {
            setSaving(false);
        }
    };

    // Move to Deleted Items (can be restored from Item Master)
    const handleDelete = async (item) => {
        if (!window.confirm(`Move "${item.itemName}" to Deleted Items?`)) return;

        try {
            const res = await authFetch(`${API}items/trash/${item.id}/`, {
                method: "POST",
                body: JSON.stringify({})
            });

            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                toastError(data.error || data.message || "Unable to delete item.");
                return;
            }

            toast.success("Item moved to Deleted Items.");
            await loadItems();
        } catch (err) {
            console.error("Delete Item Error:", err);
            toastError("Cannot connect to server.");
        }
    };

    const updateField = (field, value) => {
        setForm((prev) => ({
            ...prev,
            [field]: value
        }));
        setFieldErrors((prev) => ({ ...prev, [field]: false }));
    };

    const formatCurrency = (value) =>
        Number(value).toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
            minimumFractionDigits: 2
        });

    const stockStatus = (item) => {
        const closing = getClosingStock(item);

        if (closing <= 0) return "Out of Stock";
        if (closing <= Number(item.reorderLevel || 0)) return "Low Stock";
        return "In Stock";
    };

    // item clicked: show its transaction page
    if (selectedItem) {
        return (
            <ItemTransactions
                item={selectedItem}
                onBack={() => setSelectedItem(null)}
            />
        );
    }

    return (
        <div className="stock-summary">

            {/* Header */}
            <div className="stock-header">
                <div className="stock-heading-left">
                    <h2>Stock Management &amp; Summary</h2>

                    <button
                        className="stock-add-btn"
                        onClick={openAddModal}
                    >
                        <Plus size={19} />
                        Add
                    </button>
                </div>

                <div className="stock-header-search">
                    <Search size={16} />
                    <input
                        type="text"
                        placeholder="Search..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
            </div>

            {/* Dashboard Cards */}
            <div className="stock-dashboard">

                <div className="stock-card valuation">
                    <span>TOTAL STOCK VALUATION</span>
                    <h2>{formatCurrency(totalValuation)}</h2>
                    <p>Based on purchase / valuation rates</p>
                </div>

                <div className="stock-card tracked">
                    <span>TOTAL ITEMS TRACKED</span>
                    <h2>{totalItems}</h2>
                    <p>Active inventory catalog</p>
                </div>

                <div className="stock-card in-stock">
                    <span>IN STOCK</span>
                    <h2>{inStock}</h2>
                    <p>Sufficient inventory level</p>
                </div>

                <div className="stock-card low-stock">
                    <span>LOW STOCK</span>
                    <h2>{lowStock}</h2>
                    <p>Below reorder alert level</p>
                </div>

                <div className="stock-card out-stock">
                    <span>OUT OF STOCK</span>
                    <h2>{outOfStock}</h2>
                    <p>0 or negative quantity</p>
                </div>

            </div>

            {/* Search and Filter */}
            <div className="stock-toolbar">

                <div className="stock-filter-search">
                    <input
                        type="text"
                        placeholder="Search Item name, SKU, HSN..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                <select
                    value={groupFilter}
                    onChange={(e) => setGroupFilter(e.target.value)}
                >
                    <option>All Item Groups</option>

                    {groups.map((group) => (
                        <option key={group} value={group}>
                            {group}
                        </option>
                    ))}
                </select>

                <div className="stock-showing">
                    Showing <strong>{filteredItems.length}</strong> items
                </div>

            </div>

            {loadError && <p style={{ color: "#dc2626" }}>{loadError}</p>}

            {/* Stock Table */}
            <div className="stock-table-container">
                <table className="stock-table">

                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Item Description</th>
                            <th>Group</th>
                            <th>HSN</th>
                            <th>Unit</th>
                            <th>Opening</th>
                            <th className="inward-heading">Inward (+)</th>
                            <th className="outward-heading">Outward (-)</th>
                            <th>Closing Stock</th>
                            <th>Val. Rate</th>
                            <th>Stock Value</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>

                    <tbody>
                        {filteredItems.length > 0 ? (
                            filteredItems.map((item, index) => {
                                const closing = getClosingStock(item);
                                const status = stockStatus(item);
                                const stockValue =
                                    closing * Number(item.valuationRate || 0);

                                return (
                                    <tr key={item.id}>
                                        <td>{index + 1}</td>

                                        <td className="stock-item-name">
                                            <button
                                                type="button"
                                                title="View transactions"
                                                onClick={() => setSelectedItem(item)}
                                                style={{ background: "none", border: "none", padding: 0, font: "inherit", color: "#2563eb", cursor: "pointer" }}
                                            >
                                                {item.itemName}
                                            </button>
                                            {item.sku && (
                                                <small>{item.sku}</small>
                                            )}
                                        </td>

                                        <td>{item.group || "-"}</td>
                                        <td>{item.hsn || "-"}</td>
                                        <td>{item.unit}</td>
                                        <td>{item.opening ?? "-"}</td>
                                        <td className="inward-value">
                                            {item.inward !== undefined ? round3(item.inward) : "-"}
                                        </td>
                                        <td className="outward-value">
                                            {item.outward !== undefined ? round3(item.outward) : "-"}
                                        </td>
                                        <td className="closing-value">
                                            {closing}
                                        </td>
                                        <td>
                                            {formatCurrency(item.valuationRate)}
                                        </td>
                                        <td className="stock-value">
                                            {formatCurrency(stockValue)}
                                        </td>

                                        <td>
                                            <span
                                                className={`stock-status ${
                                                    status === "In Stock"
                                                        ? "status-in"
                                                        : status === "Low Stock"
                                                        ? "status-low"
                                                        : "status-out"
                                                }`}
                                            >
                                                {status}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="stock-actions">
                                                <button
                                                    onClick={() => openEditModal(item)}
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    onClick={() => handleDelete(item)}
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td
                                    colSpan="13"
                                    className="stock-empty"
                                >
                                    No items found matching criteria.
                                </td>
                            </tr>
                        )}
                    </tbody>

                </table>
            </div>

            {/* Add / Edit Modal */}
            {showModal && (
                <div className="stock-modal-overlay">
                    <div className="stock-modal">

                        <div className="stock-modal-header">
                            <h3>
                                {editingId ? "Edit Stock Item" : "Add Stock Item"}
                            </h3>

                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} noValidate>

                            <div className="stock-form-grid">

                                <div className="stock-form-group full-width">
                                    <label>Item Description *</label>
                                    <input
                                        value={form.itemName}
                                        style={errorBorder(fieldErrors.itemName)}
                                        onChange={(e) =>
                                            updateField("itemName", e.target.value)
                                        }
                                        onKeyDown={handleEnterKey}
                                        placeholder="Enter item name"
                                    />
                                </div>

                                <div className="stock-form-group">
                                    <label>SKU / Item Code</label>
                                    <input
                                        value={form.sku}
                                        style={errorBorder(fieldErrors.sku)}
                                        onChange={(e) =>
                                            updateField("sku", e.target.value)
                                        }
                                        onKeyDown={handleEnterKey}
                                        placeholder="Enter SKU"
                                    />
                                </div>

                                <div className="stock-form-group">
                                    <label>Item Group *</label>
                                    <select
                                        value={form.group}
                                        style={errorBorder(fieldErrors.group)}
                                        onChange={(e) =>
                                            updateField("group", e.target.value)
                                        }
                                        onKeyDown={handleEnterKey}
                                    >
                                        <option value="">-- Select Group --</option>
                                        {groupList.map((g) => (
                                            <option key={g.id} value={g.id}>
                                                {g.group_name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="stock-form-group">
                                    <label>HSN Code{!isUnregistered && " *"}</label>
                                    <input
                                        maxLength="8"
                                        value={isUnregistered ? "" : form.hsn}
                                        disabled={isUnregistered}
                                        style={errorBorder(fieldErrors.hsn)}
                                        onChange={(e) =>
                                            updateField("hsn", e.target.value.replace(/\D/g, ""))
                                        }
                                        onKeyDown={handleEnterKey}
                                        placeholder={isUnregistered ? "Not applicable" : "Enter HSN"}
                                    />
                                </div>

                                <div className="stock-form-group">
                                    <label>GST Rate %</label>
                                    <select
                                        value={isUnregistered ? "" : form.gstRate}
                                        disabled={isUnregistered}
                                        style={errorBorder(fieldErrors.gstRate)}
                                        onChange={(e) =>
                                            updateField("gstRate", e.target.value)
                                        }
                                        onKeyDown={handleEnterKey}
                                    >
                                        {isUnregistered && (
                                            <option value="">Not applicable</option>
                                        )}
                                        {!isUnregistered && !gstRates.includes(form.gstRate) && (
                                            <option value={form.gstRate}>-- Select Rate --</option>
                                        )}
                                        {gstRates.map((rate) => (
                                            <option key={rate} value={rate}>
                                                {rate}%
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="stock-form-group">
                                    <label>Unit *</label>
                                    <select
                                        value={form.unit}
                                        style={errorBorder(fieldErrors.unit)}
                                        onChange={(e) =>
                                            updateField("unit", e.target.value)
                                        }
                                        onKeyDown={handleEnterKey}
                                    >
                                        <option value="">-- Select Unit --</option>
                                        {unitList.map((u) => (
                                            <option key={u.code} value={u.code}>
                                                {u.code} - {u.name}
                                            </option>
                                        ))}
                                        {form.unit && !unitList.some((u) => u.code === form.unit) && (
                                            <option value={form.unit}>{form.unit}</option>
                                        )}
                                    </select>
                                </div>

                                <div className="stock-form-group">
                                    <label>Sales Price (₹) *</label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="any"
                                        value={form.salesPrice}
                                        style={errorBorder(fieldErrors.salesPrice)}
                                        onChange={(e) =>
                                            updateField("salesPrice", e.target.value)
                                        }
                                        onKeyDown={handleEnterKey}
                                    />
                                </div>

                                <div className="stock-form-group">
                                    <label>Purchase Price (₹) *</label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="any"
                                        value={form.purchasePrice}
                                        style={errorBorder(fieldErrors.purchasePrice)}
                                        onChange={(e) =>
                                            updateField("purchasePrice", e.target.value)
                                        }
                                        onKeyDown={handleEnterKey}
                                    />
                                </div>

                                <div className="stock-form-group">
                                    <label>Opening Stock</label>
                                    <input
                                        type="number"
                                        step="any"
                                        value={form.opening}
                                        style={errorBorder(fieldErrors.opening)}
                                        onChange={(e) =>
                                            updateField("opening", e.target.value)
                                        }
                                        onKeyDown={handleEnterKey}
                                    />
                                </div>

                                <div className="stock-form-group">
                                    <label>Valuation Rate (₹)</label>
                                    <input
                                        type="number"
                                        step="any"
                                        value={form.valuationRate}
                                        style={errorBorder(fieldErrors.valuationRate)}
                                        onChange={(e) =>
                                            updateField("valuationRate", e.target.value)
                                        }
                                        onKeyDown={handleEnterKey}
                                    />
                                </div>

                                <div className="stock-form-group">
                                    <label>Reorder Level</label>
                                    <input
                                        type="number"
                                        step="any"
                                        value={form.reorderLevel}
                                        style={errorBorder(fieldErrors.reorderLevel)}
                                        onChange={(e) =>
                                            updateField("reorderLevel", e.target.value)
                                        }
                                        onKeyDown={handleEnterKey}
                                    />
                                </div>

                                <div className="stock-form-group">
                                    <label>Status</label>
                                    <select
                                        value={form.status}
                                        onChange={(e) =>
                                            updateField("status", e.target.value)
                                        }
                                        onKeyDown={handleEnterKey}
                                    >
                                        <option value="Active">Active</option>
                                        <option value="Inactive">Inactive</option>
                                    </select>
                                </div>

                            </div>

                            {formError && (
                                <p style={{ color: "#dc2626" }}>{formError}</p>
                            )}

                            <div className="stock-modal-footer">
                                <button
                                    type="button"
                                    className="stock-cancel-btn"
                                    onClick={() => setShowModal(false)}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="stock-save-btn"
                                    disabled={saving}
                                >
                                    {editingId ? "Update" : "Save"}
                                </button>
                            </div>

                        </form>
                    </div>
                </div>
            )}

        </div>
    );
}

export default StockSummary;