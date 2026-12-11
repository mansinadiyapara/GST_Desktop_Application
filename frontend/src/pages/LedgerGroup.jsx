import { useEffect, useMemo, useState } from "react";
import "../css/LedgerGroup.css";

const API = "http://127.0.0.1:8000/api/ledger-groups/";

// Django data -> format used in this component
const fromApi = (g) => ({
    id: g.id,
    name: g.name,
    parent: g.parent_name || "Primary",
    status: g.status,
    deleted: g.is_deleted
});

// helper to send JSON to Django
const sendJson = (url, body = {}) =>
    fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });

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
    name: (g) => g.name,
    parent: (g) => g.parent,
    status: (g) => g.status
};

export default function LedgerGroups() {

    const [groups, setGroups] = useState([]);
    const [deletedGroups, setDeletedGroups] = useState([]);

    const [panelOpen, setPanelOpen] = useState(false);
    const [showDeleted, setShowDeleted] = useState(false);

    const [editingId, setEditingId] = useState(null);
    const [viewingGroup, setViewingGroup] = useState(null);

    const [search, setSearch] = useState("");

    const [form, setForm] = useState({
        name: "",
        parent: "",
        status: "Active"
    });

    const [error, setError] = useState("");

    // Column sort / filter state
    const [sort, setSort] = useState({ key: null, dir: "asc" });
    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);


    /* ---------- LOAD DATA FROM DJANGO ---------- */

    const loadGroups = async () => {
        try {
            const res = await fetch(API);
            const data = (await res.json()).map(fromApi);
            setGroups(data.filter((g) => !g.deleted));
            setDeletedGroups(data.filter((g) => g.deleted));
        } catch {
            setError("Cannot connect to server.");
        }
    };

    useEffect(() => {
        loadGroups();
    }, []);


    // Search + filter + sort Groups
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
                const result = String(getValue(a)).localeCompare(String(getValue(b)));
                return sort.dir === "asc" ? result : -result;
            });
        }

        return rows;

    }, [groups, deletedGroups, search, showDeleted, columnFilters, sort]);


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


    // Open Add Group Form
    const openAdd = () => {

        setEditingId(null);

        setForm({
            name: "",
            parent: "",
            status: "Active"
        });

        setError("");
        setViewingGroup(null);
        setPanelOpen(true);

    };


    // Open Edit Group Form
    const openEdit = (group) => {

        setEditingId(group.id);

        setForm({
            name: group.name,
            parent: group.parent === "Primary" ? "" : group.parent,
            status: group.status
        });

        setError("");
        setViewingGroup(null);
        setPanelOpen(true);

    };


    // Save or Update Group
    const saveGroup = async (event) => {

        event.preventDefault();

        const name = form.name.trim();

        if (!name) {
            setError("Please enter a group name.");
            return;
        }

        const exists = groups.some(
            (group) =>
                group.name.toLowerCase() === name.toLowerCase() &&
                group.id !== editingId
        );

        if (exists) {
            setError("This Ledger Group already exists.");
            return;
        }

        // Django needs the parent ID, the dropdown holds the parent name
        const parent = groups.find((g) => g.name === form.parent);

        const payload = {
            name,
            parent: parent ? parent.id : null,
            status: form.status
        };

        try {
            const url = editingId
                ? `${API}update/${editingId}/`
                : `${API}add/`;

            const res = await sendJson(url, payload);

            if (!res.ok) {
                const data = await res.json();
                setError(data.error || "Something went wrong.");
                return;
            }

            await loadGroups();

            setPanelOpen(false);
            setEditingId(null);

            setForm({
                name: "",
                parent: "",
                status: "Active"
            });

            setError("");
        } catch {
            setError("Cannot connect to server.");
        }

    };


    // Delete Group (move to Deleted Groups)
    const deleteGroup = async (group) => {

        if (!window.confirm(`Move "${group.name}" to Deleted Groups?`)) {
            return;
        }

        const res = await sendJson(`${API}trash/${group.id}/`);

        if (!res.ok) {
            const data = await res.json();
            alert(data.error || "Cannot delete this group.");
            return;
        }

        await loadGroups();

    };


    // Restore Group
    const restoreGroup = async (group) => {

        const res = await sendJson(`${API}restore/${group.id}/`);

        if (!res.ok) {
            const data = await res.json();
            alert(data.error || "Cannot restore this group.");
            return;
        }

        await loadGroups();

    };


    // Permanently Delete Group
    const permanentlyDelete = async (group) => {

        if (!window.confirm(`Permanently delete "${group.name}"?`)) {
            return;
        }

        const res = await sendJson(`${API}delete/${group.id}/`);

        if (!res.ok) {
            const data = await res.json();
            alert(data.error || "Cannot delete this group.");
            return;
        }

        await loadGroups();

    };


    // Switch Deleted Groups
    const toggleDeleted = () => {

        setShowDeleted((current) => !current);
        setSearch("");
        setPanelOpen(false);
        setViewingGroup(null);
        setOpenFilter(null);

    };


    // Header cell with filter + sort icons
    const renderSortableTh = (label, key) => (

        <th>

            <div className="th-inner">

                <span>{label}</span>

                <div className="th-tools">

                    <button
                        type="button"
                        className={`th-btn ${columnFilters[key] ? "active" : ""}`}
                        title="Filter"
                        onClick={() =>
                            setOpenFilter((current) => (current === key ? null : key))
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
                        onChange={(e) => updateColumnFilter(key, e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && setOpenFilter(null)}
                    />

                </div>

            )}

        </th>

    );


    return (

        <main className="ledger-page">

            {/* LEFT SIDE - LEDGER GROUP TABLE */}

            <section className="ledger-main">

                {/* TOOLBAR : title + buttons (left), search (right) */}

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
                            {showDeleted ? <IconRestore /> : <IconTrash />}
                            {showDeleted ? "Active Groups" : "Deleted Groups"}
                        </button>

                    </div>


                    <div className="ledger-search">

                        <IconSearch />

                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search ledger groups..."
                        />

                    </div>

                </header>


                {/* GROUP TABLE */}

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
                                            onClick={() => setViewingGroup(group)}
                                        >
                                            {group.name}
                                        </button>

                                    </td>


                                    <td className={group.parent === "Primary" ? "parent-cell primary" : "parent-cell"}>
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
                                            onClick={() => setViewingGroup(group)}
                                        >
                                            <IconEye />
                                        </button>

                                    </td>


                                    {!showDeleted && (

                                        <td className="action-col">

                                            <button
                                                className="icon-btn"
                                                title="Edit"
                                                onClick={() => openEdit(group)}
                                            >
                                                <IconPencil />
                                            </button>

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

                                            <button
                                                className="icon-btn danger-icon"
                                                title="Delete"
                                                onClick={() => deleteGroup(group)}
                                            >
                                                <IconTrash />
                                            </button>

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

            </section>


            {/* RIGHT SIDE - ADD / EDIT FORM */}

            {panelOpen && !showDeleted && (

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
                            type="text"
                            autoFocus
                            value={form.name}
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    name: e.target.value
                                })
                            }
                            placeholder="e.g., Sundry Debtors"
                        />


                        <label htmlFor="parentGroup">
                            Parent Group
                        </label>

                        <select
                            id="parentGroup"
                            value={form.parent}
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    parent: e.target.value
                                })
                            }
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
                                    status: e.target.value
                                })
                            }
                        >

                            <option value="Active">Active</option>
                            <option value="Inactive">Inactive</option>

                        </select>


                        {error && (

                            <p className="form-error">
                                {error}
                            </p>

                        )}


                        <div className="form-actions">

                            <button
                                type="button"
                                className="btn btn-light"
                                onClick={() => setPanelOpen(false)}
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

            )}


            {/* VIEW GROUP DETAILS MODAL */}

            {viewingGroup && (

                <div
                    className="modal-backdrop"
                    onClick={() => setViewingGroup(null)}
                >

                    <section
                        className="view-modal"
                        onClick={(e) => e.stopPropagation()}
                    >

                        <div className="panel-header">

                            <h2>Ledger Group Details</h2>

                            <button
                                className="close-btn"
                                onClick={() => setViewingGroup(null)}
                            >
                                <IconClose />
                            </button>

                        </div>


                        <div className="detail-row">
                            <span>Group Name</span>
                            <strong>{viewingGroup.name}</strong>
                        </div>


                        <div className="detail-row">
                            <span>Parent Group</span>
                            <strong>{viewingGroup.parent}</strong>
                        </div>


                        <div className="detail-row">

                            <span>Status</span>

                            <span className={`status-pill ${viewingGroup.status.toLowerCase()}`}>
                                {viewingGroup.status.toUpperCase()}
                            </span>

                        </div>


                        <button
                            className="btn btn-primary modal-done"
                            onClick={() => setViewingGroup(null)}
                        >
                            Done
                        </button>

                    </section>

                </div>

            )}

        </main>

    );

}