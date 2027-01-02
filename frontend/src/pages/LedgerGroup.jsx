import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import "../css/LedgerGroup.css";

const API = "http://127.0.0.1:8000/api/ledger-groups/";

// =====================================================
// TOAST HELPERS
// =====================================================

const toastError = (message) => {
    toast.error(message, { toastId: message });
};

const toastSuccess = (message) => {
    toast.success(message);
};

// =====================================================
// STATIC DEFAULT LEDGER GROUPS
// =====================================================

const DEFAULT_GROUPS = [
    { id: "static-1", name: "Sundry Creditors", parent: "Primary", status: "Active", deleted: false, isStatic: true },
    { id: "static-2", name: "Sundry Debtors", parent: "Primary", status: "Active", deleted: false, isStatic: true },
    { id: "static-3", name: "Sales", parent: "Primary", status: "Active", deleted: false, isStatic: true },
    { id: "static-4", name: "Purchase", parent: "Primary", status: "Active", deleted: false, isStatic: true },
    { id: "static-5", name: "Expense", parent: "Primary", status: "Active", deleted: false, isStatic: true },
    { id: "static-6", name: "Cash", parent: "Primary", status: "Active", deleted: false, isStatic: true },
    { id: "static-7", name: "Bank", parent: "Primary", status: "Active", deleted: false, isStatic: true },
];

// =====================================================
// API FORMAT
// =====================================================

const fromApi = (g) => ({
    id: g.id,
    name: g.name,
    parent: g.parent_name || "Primary",
    status: g.status || "Active",
    deleted: Boolean(g.is_deleted),
    isStatic: false,
});

const sendJson = (url, body = {}) =>
    fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
    });

// =====================================================
// ICONS
// =====================================================

const svgProps = {
    width: 17,
    height: 17,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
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

// =====================================================
// SORTABLE COLUMNS
// =====================================================

const sortableColumns = {
    name: (g) => g.name,
    parent: (g) => g.parent,
    status: (g) => g.status,
};

// =====================================================
// MAIN COMPONENT
// =====================================================

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

// Django field name -> form field name
const API_FIELDS = {
    name: "name",
    parent: "parent",
};

// words in a Django message -> form field name (first match wins)
const ERROR_WORDS = [
    [/parent/i, "parent"],
    [/name|already exists/i, "name"],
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

export default function LedgerGroups() {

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

    const [groups, setGroups] = useState(DEFAULT_GROUPS);
    const [deletedGroups, setDeletedGroups] = useState([]);

    const [panelOpen, setPanelOpen] = useState(false);
    const [showDeleted, setShowDeleted] = useState(false);

    const [editingId, setEditingId] = useState(null);
    const [viewingGroup, setViewingGroup] = useState(null);

    const [search, setSearch] = useState("");

    const [form, setForm] = useState({
        name: "",
        parent: "",
        status: "Active",
    });

    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});

    // remove the red border when that field is edited
    useEffect(() => {
        setFieldErrors((current) => ({ ...current, name: false }));
    }, [form.name]);

    useEffect(() => {
        setFieldErrors((current) => ({ ...current, parent: false }));
    }, [form.parent]);

    const [sort, setSort] = useState({
        key: null,
        dir: "asc",
    });

    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);

    // =================================================
    // LOAD BACKEND GROUPS + STATIC GROUPS
    // =================================================

    const loadGroups = async () => {
        try {
            const res = await fetch(API);

            if (!res.ok) {
                throw new Error("Unable to load backend ledger groups.");
            }

            const responseData = await res.json();

            const data = Array.isArray(responseData)
                ? responseData
                : responseData.results || responseData.data || [];

            const formatted = data.map(fromApi);

            // Default groups keep their "static-" id on screen.
            // apiId is their real database id (null until saved).
            const staticGroups = DEFAULT_GROUPS.map((s) => ({
                ...s,
                apiId: formatted.find(
                    (g) => g.name.toLowerCase() === s.name.toLowerCase()
                )?.id ?? null,
            }));

            // Keep static groups and backend groups together.
            // If a backend group has the same name as a static
            // group, don't display it twice.
            const dynamicGroups = formatted.filter(
                (g) =>
                    !DEFAULT_GROUPS.some(
                        (s) => s.name.toLowerCase() === g.name.toLowerCase()
                    )
            );

            setGroups([
                ...staticGroups,
                ...dynamicGroups.filter((g) => !g.deleted),
            ]);

            setDeletedGroups(
                dynamicGroups.filter((g) => g.deleted)
            );

            setError("");
            return true;

        } catch (err) {
            setGroups(DEFAULT_GROUPS);
            setError(err.message || "Cannot connect to server.");
            return false;
        }
    };

    useEffect(() => {
        loadGroups();
    }, []);

    // =================================================
    // SEARCH + FILTER + SORT
    // =================================================

    const visibleGroups = useMemo(() => {

        const source = showDeleted ? deletedGroups : groups;

        let rows = source.filter((group) =>
            `${group.name} ${group.parent}`
                .toLowerCase()
                .includes(search.toLowerCase())
        );

        Object.entries(columnFilters).forEach(([key, text]) => {

            if (!text) return;

            rows = rows.filter((group) =>
                String(sortableColumns[key](group))
                    .toLowerCase()
                    .includes(text.toLowerCase())
            );

        });

        if (sort.key) {

            const getValue = sortableColumns[sort.key];

            rows = [...rows].sort((a, b) => {

                const result = String(getValue(a)).localeCompare(
                    String(getValue(b))
                );

                return sort.dir === "asc" ? result : -result;

            });

        }

        return rows;

    }, [
        groups,
        deletedGroups,
        search,
        showDeleted,
        columnFilters,
        sort,
    ]);

    // =================================================
    // SORT
    // =================================================

    const toggleSort = (key) => {

        setSort((current) =>
            current.key === key
                ? {
                    key,
                    dir: current.dir === "asc" ? "desc" : "asc",
                }
                : {
                    key,
                    dir: "asc",
                }
        );

    };

    const updateColumnFilter = (key, value) => {

        setColumnFilters((current) => ({
            ...current,
            [key]: value,
        }));

    };

    // =================================================
    // RESET FORM
    // =================================================

    const resetForm = () => {

        setForm({
            name: "",
            parent: "",
            status: "Active",
        });

        setEditingId(null);
        setError("");
        setFieldErrors({});

    };

    // =================================================
    // ADD GROUP
    // =================================================

    const openAdd = () => {

        resetForm();
        setViewingGroup(null);
        setPanelOpen(true);

    };

    // =================================================
    // EDIT GROUP
    // =================================================

    const openEdit = (group) => {

        if (group.isStatic) return;

        setEditingId(group.id);

        setForm({
            name: group.name,
            parent: group.parent === "Primary" ? "" : group.parent,
            status: group.status,
        });

        setError("");
        setFieldErrors({});
        setViewingGroup(null);
        setPanelOpen(true);

    };

    // =================================================
    // PARENT ID (Django needs a number, not "static-2")
    // =================================================

    const getParentId = async (parentName) => {

        if (!parentName) return null;

        const parent = groups.find((g) => g.name === parentName);

        if (!parent) {
            throw new Error("Selected parent group was not found.");
        }

        if (!parent.isStatic) return parent.id;
        if (parent.apiId) return parent.apiId;

        // Default group not in the database yet: save it first
        const addRes = await sendJson(`${API}add/`, {
            name: parent.name,
            parent: null,
            status: "Active",
        });

        const addData = await addRes.json().catch(() => ({}));

        if (!addRes.ok) {
            throw new Error(
                addData.error ||
                addData.message ||
                `Could not save parent group "${parent.name}".`
            );
        }

        const listRes = await fetch(API);

        if (!listRes.ok) {
            throw new Error("Unable to reload parent groups.");
        }

        const listData = await listRes.json().catch(() => []);

        const list = Array.isArray(listData)
            ? listData
            : listData.results || listData.data || [];

        const saved = list.find(
            (g) => g.name.toLowerCase() === parent.name.toLowerCase()
        );

        if (!saved) {
            throw new Error(
                `Could not find saved parent group "${parent.name}".`
            );
        }

        return saved.id;

    };

    // =================================================
    // SAVE GROUP
    // =================================================

    const saveGroup = async (event) => {

        event.preventDefault();

        const name = form.name.trim();

        setFieldErrors({});

        if (!name) {
            setFieldErrors({ name: true });
            setError("Please enter a group name.");
            toastError("Please enter a group name.");
            return;
        }

        const exists = groups.some(
            (group) =>
                group.name.toLowerCase() === name.toLowerCase() &&
                String(group.id) !== String(editingId)
        );

        if (exists) {
            setFieldErrors({ name: true });
            setError("This Ledger Group already exists.");
            toastError("This Ledger Group already exists.");
            return;
        }

        try {

            const payload = {
                name,
                parent: await getParentId(form.parent),
                status: form.status,
            };

            const url = editingId
                ? `${API}update/${editingId}/`
                : `${API}add/`;

            const res = await sendJson(url, payload);

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {

                const message =
                    data.error ||
                    data.message ||
                    "Something went wrong.";

                setFieldErrors(serverFieldErrors(data));
                setError(message);
                toastError(message);
                return;
            }

            const loaded = await loadGroups();

            if (!loaded) {
                toastError("Group saved, but the group list could not be refreshed.");
                return;
            }

            toastSuccess(
                editingId
                    ? "Ledger Group updated successfully!"
                    : "Ledger Group added successfully!"
            );

            setPanelOpen(false);
            resetForm();

        } catch (err) {

            // fetch throws TypeError when the server is unreachable
            const message =
                err instanceof TypeError
                    ? "Cannot connect to server."
                    : err.message || "Something went wrong.";

            setFieldErrors(serverFieldErrors({ error: message }));
            setError(message);
            toastError(message);

        }

    };

    // =================================================
    // DELETE GROUP
    // =================================================

    const deleteGroup = async (group) => {

        if (group.isStatic) return;

        if (!window.confirm(
            `Move "${group.name}" to Deleted Groups?`
        )) return;

        try {

            const res = await sendJson(
                `${API}trash/${group.id}/`
            );

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                toastError(
                    data.error ||
                    data.message ||
                    "Cannot delete this group."
                );
                return;
            }

            const loaded = await loadGroups();

            if (!loaded) {
                toastError("Group deleted, but the list could not be refreshed.");
                return;
            }

            toastSuccess("Ledger Group moved to Deleted Groups!");

        } catch {

            toastError("Cannot connect to server.");

        }

    };

    // =================================================
    // RESTORE GROUP
    // =================================================

    const restoreGroup = async (group) => {

        try {

            const res = await sendJson(
                `${API}restore/${group.id}/`
            );

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                toastError(
                    data.error ||
                    data.message ||
                    "Cannot restore this group."
                );
                return;
            }

            const loaded = await loadGroups();

            if (!loaded) {
                toastError("Group restored, but the list could not be refreshed.");
                return;
            }

            toastSuccess("Ledger Group restored successfully!");

        } catch {

            toastError("Cannot connect to server.");

        }

    };

    // =================================================
    // PERMANENT DELETE
    // =================================================

    const permanentlyDelete = async (group) => {

        if (!window.confirm(
            `Permanently delete "${group.name}"?`
        )) return;

        try {

            const res = await sendJson(
                `${API}delete/${group.id}/`
            );

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                toastError(
                    data.error ||
                    data.message ||
                    "Cannot delete this group."
                );
                return;
            }

            const loaded = await loadGroups();

            if (!loaded) {
                toastError("Group permanently deleted, but the list could not be refreshed.");
                return;
            }

            toastSuccess("Ledger Group permanently deleted!");

        } catch {

            toastError("Cannot connect to server.");

        }

    };

    // =================================================
    // TOGGLE DELETED
    // =================================================

    const toggleDeleted = () => {

        setShowDeleted((current) => !current);

        setSearch("");
        setPanelOpen(false);
        setViewingGroup(null);
        setOpenFilter(null);

    };

    // =================================================
    // VIEW GROUP
    // =================================================

    const openView = (group) => {

        setPanelOpen(false);
        setViewingGroup(group);

    };

    // =================================================
    // TABLE HEADER
    // =================================================

    const renderSortableTh = (label, key) => (

        <th key={key}>

            <div className="th-inner">

                <span>{label}</span>

                <div className="th-tools">

                    <button
                        type="button"
                        className={`th-btn ${columnFilters[key] ? "active" : ""}`}
                        title="Filter"
                        onClick={() =>
                            setOpenFilter(
                                (current) =>
                                    current === key ? null : key
                            )
                        }
                    >
                        <IconFilter />
                    </button>

                    <button
                        type="button"
                        className={`th-btn ${sort.key === key ? "active" : ""} ${sort.key === key && sort.dir === "desc" ? "desc" : ""}`}
                        title="Sort"
                        onClick={() => toggleSort(key)}
                    >
                        <IconChevronUp />
                    </button>

                </div>

            </div>

            {openFilter === key && (

                <div className="filter-pop">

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

    // =================================================
    // UI
    // =================================================

    return (

        <main className="ledger-page">

            <section className="ledger-main">

                {/* TOOLBAR */}

                <header className="ledger-toolbar">

                    <div className="toolbar-left">

                        <h1>
                            {showDeleted
                                ? "Deleted Ledger Groups"
                                : "Ledger Groups"}
                        </h1>

                        {!showDeleted && (

                            <button
                                className="btn btn-primary"
                                onClick={openAdd}
                            >
                                <IconPlus />
                                Add Group
                            </button>

                        )}

                        <button
                            className="btn btn-outline-danger"
                            onClick={toggleDeleted}
                        >
                            {showDeleted
                                ? <IconRestore />
                                : <IconTrash />
                            }

                            {showDeleted
                                ? "Active Groups"
                                : "Deleted Groups"}
                        </button>

                    </div>

                    <div className="ledger-search">

                        <IconSearch />

                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search groups..."
                        />

                    </div>

                </header>

                {/* TABLE */}

                <div className="table-wrap">

                    <table className="ledger-table">

                        <thead>

                            <tr>

                                {renderSortableTh("Group Name", "name")}

                                {renderSortableTh("Parent Group", "parent")}

                                {renderSortableTh("Status", "status")}

                                <th className="action-col">View</th>

                                {!showDeleted && (
                                    <th className="action-col">Edit</th>
                                )}

                                <th className="action-col">
                                    {showDeleted ? "Restore" : "Delete"}
                                </th>

                            </tr>

                        </thead>

                        <tbody>

                            {visibleGroups.map((group) => (

                                <tr key={group.id}>

                                    <td>

                                        <button
                                            className="name-link"
                                            onClick={() => openView(group)}
                                        >
                                            {group.name}
                                        </button>

                                    </td>

                                    <td className={
                                        group.parent === "Primary"
                                            ? "parent-cell primary"
                                            : "parent-cell"
                                    }>
                                        {group.parent}
                                    </td>

                                    <td>

                                        <span className={`status-pill ${group.status.toLowerCase()}`}>
                                            {group.status.toUpperCase()}
                                        </span>

                                    </td>

                                    <td className="action-col">

                                        <button
                                            className="icon-btn"
                                            title="View"
                                            onClick={() => openView(group)}
                                        >
                                            <IconEye />
                                        </button>

                                    </td>

                                    {!showDeleted && (

                                        <td className="action-col">

                                            {group.isStatic ? (

                                                <span className="disabled-action">—</span>

                                            ) : (

                                                <button
                                                    className="icon-btn"
                                                    title="Edit"
                                                    onClick={() => openEdit(group)}
                                                >
                                                    <IconPencil />
                                                </button>

                                            )}

                                        </td>

                                    )}

                                    <td className="action-col">

                                        {showDeleted ? (

                                            <>
                                                <button
                                                    className="icon-btn restore-btn"
                                                    title="Restore"
                                                    onClick={() => restoreGroup(group)}
                                                >
                                                    <IconRestore />
                                                </button>

                                                <button
                                                    className="icon-btn danger-icon"
                                                    title="Permanently Delete"
                                                    onClick={() => permanentlyDelete(group)}
                                                >
                                                    <IconTrash />
                                                </button>
                                            </>

                                        ) : (

                                            group.isStatic ? (

                                                <span className="disabled-action">—</span>

                                            ) : (

                                                <button
                                                    className="icon-btn danger-icon"
                                                    title="Delete"
                                                    onClick={() => deleteGroup(group)}
                                                >
                                                    <IconTrash />
                                                </button>

                                            )

                                        )}

                                    </td>

                                </tr>

                            ))}

                            {visibleGroups.length === 0 && (

                                <tr>

                                    <td
                                        colSpan={showDeleted ? 5 : 6}
                                        className="empty-state"
                                    >
                                        No ledger groups found.
                                    </td>

                                </tr>

                            )}

                        </tbody>

                    </table>

                </div>

                {error && !panelOpen && (
                    <p className="form-error page-error">
                        {error}
                    </p>
                )}

            </section>

            {/* VIEW PANEL */}

            {viewingGroup ? (

                <aside className="ledger-panel group-view-panel">

                    <div className="panel-header">

                        <h2>View: {viewingGroup.name}</h2>

                        <span className={`status-pill ${viewingGroup.status.toLowerCase()}`}>
                            {viewingGroup.status.toUpperCase()}
                        </span>

                    </div>

                    <div className="group-view-content">

                        <div className="group-view-field">

                            <label>Group Name</label>

                            <input
                                type="text"
                                value={viewingGroup.name}
                                readOnly
                            />

                        </div>

                        <div className="group-view-field">

                            <label>Parent Group</label>

                            <input
                                type="text"
                                value={
                                    viewingGroup.parent === "Primary"
                                        ? "Primary (No Parent)"
                                        : viewingGroup.parent
                                }
                                readOnly
                            />

                        </div>

                        <div className="group-view-status">

                            <label>Status</label>

                            <span className={`status-pill ${viewingGroup.status.toLowerCase()}`}>
                                {viewingGroup.status.toUpperCase()}
                            </span>

                        </div>

                    </div>

                    <div className="group-view-panel-footer">

                        <button
                            type="button"
                            className="btn btn-light"
                            onClick={() => setViewingGroup(null)}
                        >
                            Back
                        </button>

                    </div>

                </aside>

            ) : panelOpen && !showDeleted ? (

                /* ADD / EDIT PANEL */

                <aside className="ledger-panel">

                    <div className="panel-header">

                        <h2>
                            {editingId
                                ? "Edit Ledger Group"
                                : "Add New Ledger Group"}
                        </h2>

                        <button
                            className="close-btn"
                            onClick={() => setPanelOpen(false)}
                        >
                            <IconClose />
                        </button>

                    </div>

                    <form
                        className="ledger-form"
                        onSubmit={saveGroup}
                    >

                        <label htmlFor="groupName">
                            Group Name <b>*</b>
                        </label>

                        <input
                            id="groupName"
                            style={errorBorder(fieldErrors.name)}
                            type="text"
                            autoFocus
                            value={form.name}
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    name: e.target.value,
                                })
                            }
                            onKeyDown={handleEnterKey}
                            placeholder="e.g., Sundry Debtors"
                        />

                        <label htmlFor="parentGroup">
                            Parent Group
                        </label>

                        <select
                            id="parentGroup"
                            style={errorBorder(fieldErrors.parent)}
                            value={form.parent}
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    parent: e.target.value,
                                })
                            }
                            onKeyDown={handleEnterKey}
                        >

                            <option value="">
                                Primary (No Parent)
                            </option>

                            {groups
                                .filter((group) => group.id !== editingId)
                                .map((group) => (

                                    <option
                                        key={group.id}
                                        value={group.name}
                                    >
                                        {group.name}
                                    </option>

                                ))}

                        </select>

                        <label htmlFor="groupStatus">
                            Status
                        </label>

                        <select
                            id="groupStatus"
                            value={form.status}
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    status: e.target.value,
                                })
                            }
                            onKeyDown={handleEnterKey}
                        >

                            <option value="Active">Active</option>
                            <option value="Inactive">Inactive</option>

                        </select>

                        {error && (
                            <p className="form-error">{error}</p>
                        )}

                        <div className="form-actions">

                            <button
                                type="button"
                                className="btn btn-light"
                                onClick={() => {
                                    setPanelOpen(false);
                                    resetForm();
                                }}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="btn btn-primary"
                            >
                                {editingId
                                    ? "Update Group"
                                    : "Save Group"}
                            </button>

                        </div>

                    </form>

                </aside>

            ) : null}

        </main>

    );

}