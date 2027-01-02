import { useState, useEffect } from "react";
import { toast } from "react-toastify";
import {
    Plus,
    Trash2,
    Search,
    Eye,
    Pencil,
    Trash,
    Filter,
    ChevronUp,
    Check,
    ArrowLeft,
    AlertTriangle,
    Ban,
    RotateCcw
} from "lucide-react";

import { useCompany } from "../context/CompanyContext";
import "../css/ItemGroup.css";

const API = "http://127.0.0.1:8000/api/groups/";

const emptyGroup = {
    groupName: "",
    parentGroup: "",
    hsn: "",
    gst: "",
    status: "Active"
};

// Convert Django data -> format used in JSX
const fromApi = (g) => ({
    id: g.id,
    groupName: g.group_name,
    parentGroup: g.parent_name || "",
    hsn: g.hsn || "",
    gst: g.gst || "",
    status: g.status || "Active",
    deleted: g.is_deleted
});

// Helper to send JSON to Django
const sendJson = (url, body = {}) =>
    fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });

// Error toast (the same message is not shown twice)
const toastError = (message) =>
    toast.error(message, { toastId: message });

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

// Django field name -> form field name
const API_FIELDS = {
    group_name: "groupName",
    parent: "parentGroup",
    hsn: "hsn",
    gst: "gst",
};

// words in a Django message -> form field name (first match wins)
const ERROR_WORDS = [
    [/parent/i, "parentGroup"],
    [/hsn/i, "hsn"],
    [/gst/i, "gst"],
    [/name/i, "groupName"],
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

function ItemGroup() {

    // Move to the next input when Enter is pressed
const handleEnterKey = (e) => {
    if (e.key === "Enter") {
        e.preventDefault();

        const form = e.currentTarget.form;

        const fields = Array.from(
            form.querySelectorAll(
                "input:not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled])"
            )
        );

        const currentIndex = fields.indexOf(e.currentTarget);

        if (currentIndex >= 0 && currentIndex < fields.length - 1) {
            fields[currentIndex + 1].focus();
        } else {
            form.querySelector('button[type="submit"]')?.focus();
        }
    }
};

    // Company Context
    const { openedCompany } = useCompany();

    // Get selected company's registration type
    const registrationType = openedCompany?.registrationType || "Regular";
    const type = registrationType.trim().toLowerCase();

    // Unregistered company: HSN and GST are disabled
    const isUnregistered = type.replace(/[^a-z]/g, "").startsWith("unregist");

    // GST rates based on registration type
    const gstOptions =
        type === "composition"
            ? ["0%", "1%", "2%", "3%", "4%", "5%"]
            : ["0%", "5%", "12%", "18%", "28%"];

    const [groups, setGroups] = useState([]);
    const [panel, setPanel] = useState("");
    const [selectedGroup, setSelectedGroup] = useState(null);
    const [form, setForm] = useState(emptyGroup);
    const [search, setSearch] = useState("");
    const [showDeleted, setShowDeleted] = useState(false);
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});

    // show the error in the panel and as a toast
    const showError = (message) => {
        setError(message);
        toastError(message);
    };

    // ---------- LOAD DATA FROM DJANGO ----------
    const loadGroups = async () => {
        try {
            const res = await fetch(API);

            if (!res.ok) {
                throw new Error("Failed to load groups");
            }

            const data = await res.json();

            setGroups(
                Array.isArray(data)
                    ? data.map(fromApi)
                    : (data.results || []).map(fromApi)
            );

        } catch (err) {
            console.error("Load groups error:", err);
            showError("Cannot connect to server.");
        }
    };

    useEffect(() => {
        loadGroups();
    }, []);

    // If company registration type changes,
    // clear GST value if it is not valid for the new type.
    useEffect(() => {
        if (
            !isUnregistered &&
            form.gst &&
            !gstOptions.includes(form.gst)
        ) {
            setForm(prev => ({
                ...prev,
                gst: ""
            }));
        }
    }, [registrationType]);

    const activeGroups = groups.filter(
        group => !group.deleted
    );

    const deletedGroups = groups.filter(
        group => group.deleted
    );

    const visibleGroups = (showDeleted ? deletedGroups : activeGroups)
        .filter(group =>
            `${group.groupName} ${group.parentGroup} ${group.hsn}`
                .toLowerCase()
                .includes(search.toLowerCase())
        );

    // ---------- OPEN ADD ----------
    const openAdd = () => {
        setForm({ ...emptyGroup });
        setSelectedGroup(null);
        setError("");
        setFieldErrors({});
        setPanel("add");
    };

    // ---------- OPEN EDIT ----------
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
        setFieldErrors({});
        setPanel("edit");
    };

    // ---------- OPEN VIEW ----------
    const openView = (group) => {
        setSelectedGroup(group);
        setPanel("view");
    };

    // ---------- OPEN DELETE ----------
    const openDelete = (group) => {
        setSelectedGroup(group);
        setPanel("delete");
    };

    // ---------- HANDLE CHANGE ----------
    const handleChange = (e) => {
        const { name, value } = e.target;

        setForm(prev => ({
            ...prev,
            [name]: value
        }));

        setError("");
        setFieldErrors(prev => ({ ...prev, [name]: false }));
    };

    // ---------- CLOSE PANEL ----------
    const closePanel = () => {
        setPanel("");
        setSelectedGroup(null);
        setForm({ ...emptyGroup });
        setError("");
        setFieldErrors({});
    };

    // ---------- ADD / UPDATE ----------
    const handleSave = async (e) => {
        e.preventDefault();

        // check every field, so all wrong inputs turn red together
        const invalid = {};

        const duplicate = groups.some(group =>
            !group.deleted &&
            group.groupName.toLowerCase() ===
            form.groupName.trim().toLowerCase() &&
            group.id !== selectedGroup?.id
        );

        if (!form.groupName.trim()) {
            invalid.groupName = "Group Name is required.";
        } else if (duplicate) {
            invalid.groupName = "This group name already exists.";
        }

        if (!isUnregistered && form.hsn && !/^(\d{4}|\d{6}|\d{8})$/.test(form.hsn)) {
            invalid.hsn = "HSN/SAC must be 4, 6 or 8 digits.";
        }

        if (!isUnregistered && (!form.gst || !gstOptions.includes(form.gst))) {
            invalid.gst = "Please select a valid GST rate for this company.";
        }

        setFieldErrors(invalid);

        if (Object.keys(invalid).length) {
            showError(Object.values(invalid)[0]);
            return;
        }

        // Dropdown stores parent NAME, Django needs parent ID
        const parent = groups.find(
            g =>
                g.groupName === form.parentGroup &&
                !g.deleted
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

                setFieldErrors(serverFieldErrors(data));

                showError(
                    data.error ||
                    data.message ||
                    "Something went wrong."
                );

                return;
            }

            toast.success(
                selectedGroup
                    ? "Group updated successfully!"
                    : "Group added successfully!"
            );

            await loadGroups();
            closePanel();

        } catch (err) {
            console.error("Save group error:", err);
            showError("Cannot connect to server.");
        }
    };

    // ---------- DELETE (MOVE TO DELETED GROUPS) ----------
    const confirmDelete = async () => {
        if (!selectedGroup) return;

        try {
            const res = await sendJson(
                `${API}trash/${selectedGroup.id}/`
            );

            if (!res.ok) {
                const data = await res.json();

                showError(
                    data.error ||
                    "Cannot delete this group."
                );

                return;
            }

            toast.success("Group moved to Deleted Groups.");

            await loadGroups();
            closePanel();

        } catch (err) {
            console.error("Delete group error:", err);
            showError("Cannot connect to server.");
        }
    };

    // ---------- RESTORE ----------
    const restoreGroup = async (group) => {
        try {
            const res = await sendJson(
                `${API}restore/${group.id}/`
            );

            if (!res.ok) {
                const data = await res.json();

                toastError(
                    data.error ||
                    "Cannot restore this group."
                );

                return;
            }

            toast.success("Group restored successfully!");

            await loadGroups();

        } catch (err) {
            console.error("Restore group error:", err);
            toastError("Cannot connect to server.");
        }
    };

    // ---------- PERMANENT DELETE ----------
    const permanentlyDelete = async (group) => {
        const confirmed = window.confirm(
            `Permanently delete ${group.groupName}?`
        );

        if (!confirmed) return;

        try {
            const res = await sendJson(
                `${API}delete/${group.id}/`
            );

            if (!res.ok) {
                const data = await res.json();

                toastError(
                    data.error ||
                    "Cannot delete this group."
                );

                return;
            }

            toast.success("Group permanently deleted.");

            await loadGroups();

        } catch (err) {
            console.error("Permanent delete error:", err);
            toastError("Cannot connect to server.");
        }
    };

    // ---------- ENABLE / DISABLE ----------
    const toggleStatus = async () => {
        if (!selectedGroup) return;

        const newStatus =
            selectedGroup.status === "Active"
                ? "Inactive"
                : "Active";

        try {
            const res = await sendJson(
                `${API}update/${selectedGroup.id}/`,
                { status: newStatus }
            );

            if (!res.ok) {
                const data = await res.json();

                showError(
                    data.error ||
                    "Cannot update status."
                );

                return;
            }

            toast.success(
                newStatus === "Active"
                    ? "Group enabled."
                    : "Group disabled."
            );

            setSelectedGroup(prev => ({
                ...prev,
                status: newStatus
            }));

            setForm(prev => ({
                ...prev,
                status: newStatus
            }));

            await loadGroups();

        } catch (err) {
            console.error("Toggle status error:", err);
            showError("Cannot connect to server.");
        }
    };

    const parentGroups = activeGroups.filter(
        group => group.id !== selectedGroup?.id
    );

    return (
        <div className="item-group-page">

            {/* PAGE HEADER */}
            <div className="ig-toolbar">

                <div className="ig-toolbar-left">

                    <h2>
                        {showDeleted
                            ? "Deleted Groups"
                            : "Item Groups"}
                    </h2>

                    {!showDeleted && (
                        <button
                            className="ig-primary-btn"
                            onClick={openAdd}
                        >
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
                                <td
                                    colSpan={showDeleted ? 7 : 8}
                                    className="ig-empty"
                                >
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

                                    <td>
                                        {group.hsn || "—"}
                                    </td>

                                    <td>
                                        {group.gst || "—"}
                                    </td>

                                    <td>
                                        <span
                                            className={
                                                group.status === "Active"
                                                    ? "ig-status active"
                                                    : "ig-status inactive"
                                            }
                                        >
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

                            {panel === "edit" &&
                                `Edit: ${selectedGroup?.groupName}`}

                            {panel === "view" &&
                                `View: ${selectedGroup?.groupName}`}

                            {panel === "delete" &&
                                `Delete: ${selectedGroup?.groupName}`}
                        </h3>

                        <span
                            className={
                                `ig-status ${
                                    selectedGroup?.status === "Inactive"
                                        ? "inactive"
                                        : "active"
                                }`
                            }
                        >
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
                                style={errorBorder(fieldErrors.groupName)}
                                placeholder="E.g., Hardware"
                                value={form.groupName}
                                onChange={handleChange}
                                onKeyDown={handleEnterKey}
                                autoFocus
                            />

                            <label>
                                Parent Group <span>(select any group)</span>
                            </label>

                            <select
                                name="parentGroup"
                                style={errorBorder(fieldErrors.parentGroup)}
                                value={form.parentGroup}
                                onChange={handleChange}
                                onKeyDown={handleEnterKey}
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
                                        style={errorBorder(fieldErrors.hsn)}
                                        placeholder={isUnregistered ? "Not applicable" : "E.G., 8443"}
                                        value={isUnregistered ? "" : form.hsn}
                                        maxLength={8}
                                        onChange={handleChange}
                                        onKeyDown={handleEnterKey}
                                        disabled={isUnregistered}
                                    />
                                </div>

                                <div>
                                    <label>GST %{!isUnregistered && " *"}</label>

                                    <select
                                        name="gst"
                                        style={errorBorder(fieldErrors.gst)}
                                        value={isUnregistered ? "" : form.gst}
                                        onChange={handleChange}
                                        onKeyDown={handleEnterKey}
                                        disabled={isUnregistered}
                                    >
                                        <option value="">
                                            {isUnregistered ? "Not applicable" : "Select GST Rate"}
                                        </option>

                                        {gstOptions.map(rate => (
                                            <option
                                                key={rate}
                                                value={rate}
                                            >
                                                {rate}
                                            </option>
                                        ))}

                                    </select>
                                </div>

                            </div>

                            {error && (
                                <p className="ig-error">
                                    {error}
                                </p>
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
                                value={
                                    selectedGroup.parentGroup ||
                                    "Primary (No Parent)"
                                }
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
                                <span
                                    className={
                                        `ig-status ${
                                            selectedGroup.status === "Active"
                                                ? "active"
                                                : "inactive"
                                        }`
                                    }
                                >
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
                                value={
                                    selectedGroup.parentGroup ||
                                    "Primary (No Parent)"
                                }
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