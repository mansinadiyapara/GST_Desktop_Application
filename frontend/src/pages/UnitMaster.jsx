import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Plus, Search, Pencil, Trash2, RotateCcw, ArrowLeft, Eye, X } from "lucide-react";
import { authFetch } from "../api/auth";
import "../css/UnitMaster.css";

const API = "http://127.0.0.1:8000/api/units/";

const emptyForm = { code: "", name: "", decimal: 0, status: "Active" };

// Django data -> screen format
const fromApi = (u) => ({
    id: u.id,
    code: u.code,
    name: u.name,
    decimal: u.decimal_places,
    status: u.status,
    deleted: u.is_deleted
});

// shows how a quantity looks with this unit, e.g. 12.500 KGS
const sample = (unit) => `${(12.5).toFixed(unit.decimal)} ${unit.code || "UQC"}`;

// Error toast (the same message is not shown twice)
const toastError = (message) =>
    toast.error(message, { toastId: message });

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

// Django field name -> form field name
const API_FIELDS = {
    code: "code",
    name: "name",
    decimal_places: "decimal",
};

// words in a Django message -> form field name (first match wins)
const ERROR_WORDS = [
    [/code|uqc/i, "code"],
    [/decimal/i, "decimal"],
    [/name|description/i, "name"],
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

function UnitMaster() {
    const [units, setUnits] = useState([]);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("All");
    const [showDeleted, setShowDeleted] = useState(false);
    const [panel, setPanel] = useState(null); // null | "add" | "edit" | "view"
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [pageError, setPageError] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // show the error in the drawer and as a toast
    const showError = (message) => {
        setError(message);
        toastError(message);
    };

    // send a request and return the data, or throw a readable error
    const request = async (path, options) => {
        const res = await authFetch(`${API}${path}`, options);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            const err = new Error(data.error || data.message || "Server error.");
            err.data = data; // used to mark the wrong inputs
            throw err;
        }
        return data;
    };

    const post = (path, body = {}) =>
        request(path, { method: "POST", body: JSON.stringify(body) });

    const loadUnits = async () => {
        try {
            const data = await request("");
            setUnits(data.map(fromApi));
            setPageError("");
        } catch (err) {
            setPageError(err.message);
            toastError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadUnits();
    }, []);

    const current = units.filter((u) => u.deleted === showDeleted);

    const visible = current.filter((u) =>
        (filter === "All" || u.status === filter) &&
        `${u.code} ${u.name}`.toLowerCase().includes(search.toLowerCase())
    );

    const openPanel = (mode, unit = null) => {
        setPanel(mode);
        setEditingId(unit?.id ?? null);
        setForm(unit ? { ...unit } : emptyForm);
        setError("");
        setFieldErrors({});
    };

    const change = (field, value) => {
        setForm((f) => ({ ...f, [field]: value }));
        setError("");
        setFieldErrors((f) => ({ ...f, [field]: false }));
    };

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

    // INSERT / UPDATE
    const handleSubmit = async (e) => {
        e.preventDefault();

        // check every field, so all wrong inputs turn red together
        const invalid = {};
        if (!form.code.trim()) invalid.code = "Please enter UQC code.";
        if (!form.name.trim()) invalid.name = "Please enter unit name.";

        setFieldErrors(invalid);

        if (Object.keys(invalid).length) {
            showError(Object.values(invalid).join(" "));
            return;
        }

        setSaving(true);
        try {
            await post(editingId ? `update/${editingId}/` : "add/", {
                code: form.code,
                name: form.name,
                decimal_places: form.decimal,
                status: form.status
            });
            toast.success(
                editingId ? "Unit updated successfully!" : "Unit added successfully!"
            );
            await loadUnits();
            setPanel(null);
        } catch (err) {
            setFieldErrors(serverFieldErrors(err.data));
            showError(err.message);
        } finally {
            setSaving(false);
        }
    };

    // DELETE / RESTORE / PERMANENT DELETE
    const runAction = async (path, success, question) => {
        if (question && !window.confirm(question)) return;
        try {
            await post(path);
            toast.success(success);
            setPanel(null);
            await loadUnits();
        } catch (err) {
            toastError(err.message);
        }
    };

    const readOnly = panel === "view";

    return (
        <div className="um-page">

            <header className="um-hero">
                <div>
                    <h1>{showDeleted ? "Deleted Units" : "Unit Master"}</h1>
                    <p>Unit Quantity Codes (UQC) used on your items and bills</p>
                </div>

                <div className="um-hero-actions">
                    <button
                        className="um-btn um-btn-ghost"
                        onClick={() => {
                            setShowDeleted((v) => !v);
                            setFilter("All");
                            setPanel(null);
                        }}
                    >
                        {showDeleted ? <ArrowLeft size={17} /> : <Trash2 size={17} />}
                        {showDeleted ? "Back to Units" : "Deleted Units"}
                    </button>

                    {!showDeleted && (
                        <button className="um-btn um-btn-light" onClick={() => openPanel("add")}>
                            <Plus size={18} />
                            Add Unit
                        </button>
                    )}
                </div>
            </header>

            <div className="um-toolbar">
                <div className="um-search">
                    <Search size={17} />
                    <input
                        placeholder="Search code or name..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                <div className="um-chips">
                    {["All", "Active", "Inactive"].map((name) => (
                        <button
                            key={name}
                            className={filter === name ? "um-chip on" : "um-chip"}
                            onClick={() => setFilter(name)}
                        >
                            {name}
                            <b>{current.filter((u) => name === "All" || u.status === name).length}</b>
                        </button>
                    ))}
                </div>
            </div>

            {pageError && <p className="um-error">{pageError}</p>}

            {loading ? (
                <p className="um-empty">Loading units...</p>
            ) : visible.length === 0 ? (
                <p className="um-empty">No units found.</p>
            ) : (
                <div className="um-grid">
                    {visible.map((unit) => (
                        <article
                            key={unit.id}
                            className={unit.status === "Active" ? "um-card" : "um-card off"}
                        >
                            <div className="um-card-top">
                                <span className="um-code">{unit.code}</span>
                                <span className="um-status">{unit.status}</span>
                            </div>

                            <h3>{unit.name}</h3>
                            <p>{sample(unit)}</p>

                            <div className="um-card-actions">
                                <button title="View" aria-label="View" onClick={() => openPanel("view", unit)}>
                                    <Eye size={17} />
                                </button>

                                {showDeleted ? (
                                    <>
                                        <button
                                            title="Restore"
                                            aria-label="Restore"
                                            onClick={() => runAction(`restore/${unit.id}/`, "Unit restored successfully!")}
                                        >
                                            <RotateCcw size={17} />
                                        </button>
                                        <button
                                            className="danger"
                                            title="Delete forever"
                                            aria-label="Delete forever"
                                            onClick={() => runAction(
                                                `delete/${unit.id}/`,
                                                "Unit permanently deleted.",
                                                `Permanently delete ${unit.code}?`
                                            )}
                                        >
                                            <X size={17} />
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button title="Edit" aria-label="Edit" onClick={() => openPanel("edit", unit)}>
                                            <Pencil size={17} />
                                        </button>
                                        <button
                                            className="danger"
                                            title="Delete"
                                            aria-label="Delete"
                                            onClick={() => runAction(
                                                `trash/${unit.id}/`,
                                                "Unit moved to Deleted Units.",
                                                `Move ${unit.code} to Deleted Units?`
                                            )}
                                        >
                                            <Trash2 size={17} />
                                        </button>
                                    </>
                                )}
                            </div>
                        </article>
                    ))}
                </div>
            )}

            {panel && (
                <div className="um-overlay" onMouseDown={() => setPanel(null)}>
                    <aside className="um-drawer" onMouseDown={(e) => e.stopPropagation()}>

                        <div className="um-drawer-head">
                            <button type="button" className="um-back" onClick={() => setPanel(null)}>
                                <ArrowLeft size={17} />
                                Back
                            </button>
                            <h2>{panel === "add" ? "Add Unit" : panel === "edit" ? "Edit Unit" : "View Unit"}</h2>
                        </div>

                        {/* live preview */}
                        <div className="um-preview">
                            <span>{form.code || "UQC"}</span>
                            <strong>{sample(form)}</strong>
                            <small>{form.name || "Unit name"}</small>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <label>
                                UQC Code *
                                <input
                                    value={form.code}
                                    maxLength={10}
                                    placeholder="e.g. KGS"
                                    disabled={readOnly}
                                    autoFocus
                                    style={errorBorder(fieldErrors.code)}
                                    onChange={(e) => change("code", e.target.value.toUpperCase())}
                                    onKeyDown={handleEnterKey}
                                />
                            </label>

                            <label>
                                Description / Name *
                                <input
                                    value={form.name}
                                    maxLength={100}
                                    placeholder="e.g. Kilograms"
                                    disabled={readOnly}
                                    style={errorBorder(fieldErrors.name)}
                                    onChange={(e) => change("name", e.target.value)}
                                    onKeyDown={handleEnterKey}
                                />
                            </label>

                            <div className="um-field">
                                Decimal Places
                                <div className="um-segment" style={errorBorder(fieldErrors.decimal)}>
                                    {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                                        <button
                                            type="button"
                                            key={n}
                                            className={form.decimal === n ? "on" : ""}
                                            disabled={readOnly}
                                            onClick={() => change("decimal", n)}
                                            onKeyDown={handleEnterKey}
                                        >
                                            {n}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <label className="um-switch">
                                <input
                                    type="checkbox"
                                    checked={form.status === "Active"}
                                    disabled={readOnly}
                                    onChange={(e) => change("status", e.target.checked ? "Active" : "Inactive")}
                                    onKeyDown={handleEnterKey}
                                />
                                {form.status}
                            </label>

                            {error && <p className="um-error">{error}</p>}

                            {!readOnly && (
                                <button type="submit" className="um-btn um-btn-primary" disabled={saving}>
                                    {saving ? "Saving..." : panel === "edit" ? "Update Unit" : "Save Unit"}
                                </button>
                            )}
                        </form>
                    </aside>
                </div>
            )}
        </div>
    );
}

export default UnitMaster;