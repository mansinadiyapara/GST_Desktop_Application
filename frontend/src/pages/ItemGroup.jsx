import { useState, useEffect } from "react";
import {
    Plus, Trash2, Search, Eye, Pencil, Trash, Filter,
    ChevronUp, Check, ArrowLeft, AlertTriangle, Ban, RotateCcw
} from "lucide-react";

import "../css/ItemGroup.css";

const API = "http://127.0.0.1:8000/api/groups/";

const emptyGroup = {
    groupName: "",
    parentGroup: "",
    hsn: "",
    gst: "",
    status: "Active"
};

// convert Django data -> format used in your JSX
const fromApi = (g) => ({
    id: g.id,
    groupName: g.group_name,
    parentGroup: g.parent_name || "",
    hsn: g.hsn,
    gst: g.gst,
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

function ItemGroup() {
    const [groups, setGroups] = useState([]);
    const [panel, setPanel] = useState("");
    const [selectedGroup, setSelectedGroup] = useState(null);
    const [form, setForm] = useState(emptyGroup);
    const [search, setSearch] = useState("");
    const [showDeleted, setShowDeleted] = useState(false);
    const [error, setError] = useState("");

    // ---------- LOAD DATA FROM DJANGO ----------
    const loadGroups = async () => {
        try {
            const res = await fetch(API);
            const data = await res.json();
            setGroups(data.map(fromApi));
        } catch (err) {
            setError("Cannot connect to server.");
        }
    };

    useEffect(() => {
        loadGroups();
    }, []);

    const activeGroups = groups.filter(group => !group.deleted);
    const deletedGroups = groups.filter(group => group.deleted);

    const visibleGroups = (showDeleted ? deletedGroups : activeGroups)
        .filter(group =>
            `${group.groupName} ${group.parentGroup} ${group.hsn}`
                .toLowerCase()
                .includes(search.toLowerCase())
        );

    const openAdd = () => {
        setForm({ ...emptyGroup });
        setSelectedGroup(null);
        setError("");
        setPanel("add");
    };

    const openEdit = (group) => {
        setSelectedGroup(group);
        setForm({
            groupName: group.groupName,
            parentGroup: group.parentGroup,
            hsn: group.hsn,
            gst: group.gst,
            status: group.status
        });
        setError("");
        setPanel("edit");
    };

    const openView = (group) => {
        setSelectedGroup(group);
        setPanel("view");
    };

    const openDelete = (group) => {
        setSelectedGroup(group);
        setPanel("delete");
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
        setError("");
    };

    const closePanel = () => {
        setPanel("");
        setSelectedGroup(null);
        setForm({ ...emptyGroup });
        setError("");
    };

    // ---------- ADD / UPDATE ----------
    const handleSave = async (e) => {
        e.preventDefault();

        if (!form.groupName.trim()) {
            setError("Group Name is required.");
            return;
        }

        if (!form.gst) {
            setError("Please select a GST rate.");
            return;
        }

        const duplicate = groups.some(group =>
            !group.deleted &&
            group.groupName.toLowerCase() === form.groupName.trim().toLowerCase() &&
            group.id !== selectedGroup?.id
        );

        if (duplicate) {
            setError("This group name already exists.");
            return;
        }

        // your dropdown stores parent NAME, Django needs parent ID
        const parent = groups.find(
            g => g.groupName === form.parentGroup && !g.deleted
        );

        const payload = {
            group_name: form.groupName.trim(),
            parent: parent ? parent.id : null,
            hsn: form.hsn,
            gst: form.gst,
            status: form.status
        };

        try {
            const url = selectedGroup
                ? `${API}update/${selectedGroup.id}/`
                : `${API}add/`;

            const res = await sendJson(url, payload);

            if (!res.ok) {
                const data = await res.json();
                setError(data.error || "Something went wrong.");
                return;
            }

            await loadGroups();
            closePanel();
        } catch (err) {
            setError("Cannot connect to server.");
        }
    };

    // ---------- DELETE (move to Deleted Groups) ----------
    const confirmDelete = async () => {
        if (!selectedGroup) return;

        const res = await sendJson(`${API}trash/${selectedGroup.id}/`);

        if (!res.ok) {
            const data = await res.json();
            setError(data.error || "Cannot delete this group.");
            return;
        }

        await loadGroups();
        closePanel();
    };

    // ---------- RESTORE ----------
    const restoreGroup = async (group) => {
        const res = await sendJson(`${API}restore/${group.id}/`);

        if (!res.ok) {
            const data = await res.json();
            alert(data.error || "Cannot restore this group.");
            return;
        }

        await loadGroups();
    };

    // ---------- PERMANENT DELETE ----------
    const permanentlyDelete = async (group) => {
        const confirmed = window.confirm(
            `Permanently delete ${group.groupName}?`
        );

        if (!confirmed) return;

        const res = await sendJson(`${API}delete/${group.id}/`);

        if (!res.ok) {
            const data = await res.json();
            alert(data.error || "Cannot delete this group.");
            return;
        }

        await loadGroups();
    };

    // ---------- ENABLE / DISABLE ----------
    const toggleStatus = async () => {
        if (!selectedGroup) return;

        const newStatus =
            selectedGroup.status === "Active" ? "Inactive" : "Active";

        await sendJson(`${API}update/${selectedGroup.id}/`, { status: newStatus });

        setSelectedGroup(prev => ({ ...prev, status: newStatus }));
        setForm(prev => ({ ...prev, status: newStatus }));
        await loadGroups();
    };

    const parentGroups = activeGroups.filter(group =>
        group.id !== selectedGroup?.id
    );

    return (
        <div className="item-group-page">

            {/* PAGE HEADER */}
            <div className="ig-toolbar">

                <div className="ig-toolbar-left">
                    <h2>
                        {showDeleted ? "Deleted Groups" : "Item Groups"}
                    </h2>

                    {!showDeleted && (
                        <button className="ig-primary-btn" onClick={openAdd}>
                            <Plus size={17} />
                            Add Group
                        </button>
                    )}

                    <button
                        className="ig-deleted-btn"
                        onClick={() => {
                            setShowDeleted(prev => !prev);
                            setSearch("");
                            closePanel();
                        }}
                    >
                        {showDeleted ? (
                            <>
                                <ArrowLeft size={16} />
                                Active Groups
                            </>
                        ) : (
                            <>
                                <Trash2 size={16} />
                                Deleted Groups
                            </>
                        )}
                    </button>
                </div>

                <div className="ig-search">
                    <Search size={16} />
                    <input
                        type="text"
                        placeholder="Search groups..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                </div>

            </div>

            {/* GROUP TABLE */}
            <div className="ig-table-wrapper">
                <table className="ig-table">

                    <thead>
                        <tr>
                            <th>
                                Group Name
                                <span className="ig-filter-icons">
                                    <Filter size={13} />
                                    <ChevronUp size={13} />
                                </span>
                            </th>

                            <th>
                                Parent Group
                                <span className="ig-filter-icons">
                                    <Filter size={13} />
                                    <ChevronUp size={13} />
                                </span>
                            </th>

                            <th>
                                Def. HSN
                                <span className="ig-filter-icons">
                                    <Filter size={13} />
                                    <ChevronUp size={13} />
                                </span>
                            </th>

                            <th>
                                GST %
                                <span className="ig-filter-icons">
                                    <Filter size={13} />
                                    <ChevronUp size={13} />
                                </span>
                            </th>

                            <th>Status</th>
                            <th>View</th>
                            {!showDeleted && <th>Edit</th>}
                            <th>Delete</th>
                        </tr>
                    </thead>

                    <tbody>
                        {visibleGroups.length === 0 ? (
                            <tr>
                                <td colSpan={showDeleted ? 7 : 8}
                                    className="ig-empty">
                                    No groups found.
                                </td>
                            </tr>
                        ) : (
                            visibleGroups.map(group => (
                                <tr key={group.id}>

                                    <td className="ig-group-name">
                                        {group.groupName}
                                    </td>

                                    <td>
                                        {group.parentGroup || (
                                            <span className="ig-primary-text">
                                                Primary
                                            </span>
                                        )}
                                    </td>

                                    <td>{group.hsn || "—"}</td>
                                    <td>{group.gst || "—"}</td>

                                    <td>
                                        <span className={
                                            group.status === "Active"
                                                ? "ig-status active"
                                                : "ig-status inactive"
                                        }>
                                            {group.status.toUpperCase()}
                                        </span>
                                    </td>

                                    <td>
                                        <button
                                            className="ig-icon-btn"
                                            onClick={() => openView(group)}
                                            title="View"
                                        >
                                            <Eye size={17} />
                                        </button>
                                    </td>

                                    {!showDeleted && (
                                        <td>
                                            <button
                                                className="ig-icon-btn"
                                                onClick={() => openEdit(group)}
                                                title="Edit"
                                            >
                                                <Pencil size={17} />
                                            </button>
                                        </td>
                                    )}

                                    <td>
                                        {showDeleted ? (
                                            <div className="ig-delete-actions">
                                                <button
                                                    className="ig-restore-btn"
                                                    onClick={() => restoreGroup(group)}
                                                    title="Restore"
                                                >
                                                    <RotateCcw size={16} />
                                                </button>

                                                <button
                                                    className="ig-icon-btn danger"
                                                    onClick={() => permanentlyDelete(group)}
                                                    title="Permanently delete"
                                                >
                                                    <Trash size={17} />
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                className="ig-icon-btn danger"
                                                onClick={() => openDelete(group)}
                                                title="Delete"
                                            >
                                                <Trash size={17} />
                                            </button>
                                        )}
                                    </td>

                                </tr>
                            ))
                        )}
                    </tbody>

                </table>
            </div>

            {/* FOOTER */}
            <div className="ig-record-footer">
                Showing {visibleGroups.length} records
            </div>

            {/* RIGHT SIDE PANEL */}
            {panel && (
                <div className="ig-panel">

                    <div className="ig-panel-header">
                        <h3>
                            {panel === "add" && "Add New Group"}
                            {panel === "edit" && `Edit: ${selectedGroup?.groupName}`}
                            {panel === "view" && `View: ${selectedGroup?.groupName}`}
                            {panel === "delete" && `Delete: ${selectedGroup?.groupName}`}
                        </h3>

                        <span className={
                            `ig-status ${selectedGroup?.status === "Inactive"
                                ? "inactive" : "active"}`
                        }>
                            {(selectedGroup?.status || "Active").toUpperCase()}
                        </span>
                    </div>

                    {/* ADD / EDIT FORM */}
                    {(panel === "add" || panel === "edit") && (
                        <form
                            className="ig-panel-body"
                            onSubmit={handleSave}
                        >

                            <label>
                                Group Name *
                            </label>

                            <input
                                type="text"
                                name="groupName"
                                placeholder="E.g., Hardware"
                                value={form.groupName}
                                onChange={handleChange}
                                autoFocus
                            />

                            <label>
                                Parent Group <span>(select any group)</span>
                            </label>

                            <select
                                name="parentGroup"
                                value={form.parentGroup}
                                onChange={handleChange}
                            >
                                <option value="">
                                    Primary (No Parent)
                                </option>

                                {parentGroups.map(group => (
                                    <option
                                        key={group.id}
                                        value={group.groupName}
                                    >
                                        {group.groupName}
                                    </option>
                                ))}
                            </select>

                            <div className="ig-field-row">

                                <div>
                                    <label>
                                        Default HSN/SAC
                                        <span> (4, 6 or 8 digits)</span>
                                    </label>

                                    <input
                                        type="text"
                                        name="hsn"
                                        placeholder="E.G., 8443"
                                        value={form.hsn}
                                        maxLength={8}
                                        onChange={handleChange}
                                    />
                                </div>

                                <div>
                                    <label>GST % *</label>

                                    <select
                                        name="gst"
                                        value={form.gst}
                                        onChange={handleChange}
                                    >
                                        <option value="">Select GST Rate</option>
                                        <option value="0%">0%</option>
                                        <option value="5%">5%</option>
                                        <option value="12%">12%</option>
                                        <option value="18%">18%</option>
                                        <option value="28%">28%</option>
                                    </select>
                                </div>

                            </div>

                            {error && (
                                <p className="ig-error">{error}</p>
                            )}

                            <div className="ig-panel-footer">

                                {panel === "edit" && (
                                    <button
                                        type="button"
                                        className="ig-disable-btn"
                                        onClick={toggleStatus}
                                    >
                                        <Ban size={15} />
                                        {form.status === "Active"
                                            ? "Disable"
                                            : "Enable"}
                                    </button>
                                )}

                                <div className="ig-footer-right">
                                    <button
                                        type="submit"
                                        className="ig-primary-btn"
                                    >
                                        <Check size={16} />
                                        Save (F2)
                                    </button>

                                    <button
                                        type="button"
                                        className="ig-cancel-btn"
                                        onClick={closePanel}
                                    >
                                        Cancel
                                    </button>
                                </div>

                            </div>

                        </form>
                    )}

                    {/* VIEW PANEL */}
                    {panel === "view" && selectedGroup && (
                        <div className="ig-panel-body">

                            <label>Group Name</label>
                            <input
                                value={selectedGroup.groupName}
                                readOnly
                            />

                            <label>Parent Group</label>
                            <input
                                value={selectedGroup.parentGroup || "Primary (No Parent)"}
                                readOnly
                            />

                            <div className="ig-field-row">

                                <div>
                                    <label>Default HSN/SAC</label>
                                    <input
                                        value={selectedGroup.hsn}
                                        readOnly
                                    />
                                </div>

                                <div>
                                    <label>GST %</label>
                                    <input
                                        value={selectedGroup.gst}
                                        readOnly
                                    />
                                </div>

                            </div>

                            <label>Status</label>

                            <div>
                                <span className={
                                    `ig-status ${selectedGroup.status === "Active"
                                        ? "active" : "inactive"}`
                                }>
                                    {selectedGroup.status.toUpperCase()}
                                </span>
                            </div>

                            <div className="ig-panel-footer">
                                <button
                                    className="ig-cancel-btn"
                                    onClick={closePanel}
                                >
                                    <ArrowLeft size={15} />
                                    Back
                                </button>
                            </div>

                        </div>
                    )}

                    {/* DELETE CONFIRMATION PANEL */}
                    {panel === "delete" && selectedGroup && (
                        <div className="ig-panel-body">

                            <div className="ig-delete-warning">
                                <AlertTriangle size={21} />

                                <div>
                                    <strong>Delete Group</strong>
                                    <p>
                                        This group will be moved to the deleted
                                        list. You can restore it later.
                                    </p>
                                </div>
                            </div>

                            <label>Group Name</label>
                            <input
                                value={selectedGroup.groupName}
                                readOnly
                            />

                            <label>Parent Group</label>
                            <input
                                value={selectedGroup.parentGroup || "Primary (No Parent)"}
                                readOnly
                            />

                            <div className="ig-field-row">

                                <div>
                                    <label>Default HSN/SAC</label>
                                    <input
                                        value={selectedGroup.hsn}
                                        readOnly
                                    />
                                </div>

                                <div>
                                    <label>GST %</label>
                                    <input
                                        value={selectedGroup.gst}
                                        readOnly
                                    />
                                </div>

                            </div>

                            <label>Status</label>

                            <div>
                                <span className="ig-status active">
                                    {selectedGroup.status.toUpperCase()}
                                </span>
                            </div>

                            <div className="ig-panel-footer">
                                <button
                                    className="ig-confirm-delete"
                                    onClick={confirmDelete}
                                >
                                    Confirm Delete
                                </button>

                                <button
                                    className="ig-cancel-btn"
                                    onClick={closePanel}
                                >
                                    Cancel
                                </button>
                            </div>

                        </div>
                    )}

                </div>
            )}

        </div>
    );
}

export default ItemGroup;
