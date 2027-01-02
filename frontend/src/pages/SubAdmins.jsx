import { useEffect, useState } from "react";
import api from "../api/axios";
import { can, canSeeField } from "../api/permissions";
import { toast } from "react-toastify";
import "../css/SubAdmins.css";

// same sections as the sidebar: [module key, label]
const GROUPS = [
    {
        name: "Company",
        modules: [["company", "Company Master"]],
    },
    {
        name: "Inventory",
        modules: [
            ["item_group", "Item Groups"],
            ["item", "Item Master"],
        ],
    },
    {
        name: "Accounts",
        modules: [
            ["ledger_group", "Ledger Groups"],
            ["ledger", "Ledger Master"],
        ],
    },
    {
        name: "Transactions",
        modules: [
            ["purchase", "Purchase Master"],
            ["purchase_return", "Purchase Return"],
            ["sales", "Sales Master"],
            ["sales_return", "Sales Return"],
            ["payment", "Payment / Payment Ledger"],
            ["receipt", "Receipt"],
            ["expense", "Expense Master"],
        ],
    },
    {
        name: "Settings",
        modules: [
            ["settings", "Settings"],
            ["users", "Sub Admins"],
        ],
    },
];

const MODULES = GROUPS.flatMap((g) => g.modules);
const ACTIONS = ["view", "add", "edit", "delete"];

const FIELDS = [
    ["username", "Username"],
    ["email", "Email"],
    ["first_name", "First name"],
    ["last_name", "Last name"],
    ["phone", "Phone"],
];

const empty = {
    username: "",
    email: "",
    first_name: "",
    last_name: "",
    phone: "",
    password: "",
    companies: [],
    module_permissions: {},
    field_permissions: {},
};

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

// focus the first input that has an error
const focusFirstError = () =>
    setTimeout(() => {
        const el = document.querySelector('[aria-invalid="true"]');
        (el?.matches("input") ? el : el?.querySelector("input"))?.focus();
    }, 0);

export default function SubAdmins() {
    const [list, setList] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [fieldOptions, setFieldOptions] = useState({});
    const [form, setForm] = useState(empty);
    const [editId, setEditId] = useState(null);
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [loading, setLoading] = useState(false);

    // ---------- LOAD DATA ----------
    const load = async () => {
        try {
            setLoading(true);
            const r = await api.get("users/");
            setList(r.data);
        } catch (e) {
            console.error("Sub Admin Load Error:", e);
            toast.error(
                e.response?.data?.detail ||
                e.response?.data?.message ||
                "Unable to load sub admins."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();

        api.get("companies/")
            .then((r) => setCompanies(r.data))
            .catch((e) => {
                console.error("Company Load Error:", e);
                toast.error("Unable to load companies.");
            });

        api.get("users/field-options/")
            .then((r) => setFieldOptions(r.data))
            .catch((e) => {
                console.error("Field Options Error:", e);
                setFieldOptions({});
            });
    }, []);

    const set = (k, v) => {
        setForm((f) => ({ ...f, [k]: v }));
        setError("");
        setFieldErrors((er) => ({ ...er, [k]: "" }));
    };

    // ---------- MODULE PERMISSIONS ----------
    const perms = form.module_permissions;
    const has = (m, a) => (perms[m] || []).includes(a);
    const hasAny = (m) => (perms[m] || []).length > 0;

    const giveable = (m) => ACTIONS.filter((a) => can(m, a));

    const rowFull = (m) =>
        giveable(m).length > 0 &&
        giveable(m).every((a) => has(m, a));

    const togglePerm = (module, action) => {
        const cur = perms[module] || [];

        const next = cur.includes(action)
            ? cur.filter((a) => a !== action)
            : [...cur, action];

        set("module_permissions", {
            ...perms,
            [module]: next,
        });
    };

    const toggleRow = (m) => {
        set("module_permissions", {
            ...perms,
            [m]: rowFull(m) ? [] : giveable(m),
        });
    };

    const groupKeys = (g) =>
        g.modules
            .map(([m]) => m)
            .filter((m) => giveable(m).length > 0);

    const groupFull = (g) =>
        groupKeys(g).length > 0 &&
        groupKeys(g).every(rowFull);

    const toggleGroup = (g) => {
        const full = groupFull(g);
        const next = { ...perms };

        groupKeys(g).forEach((m) => {
            next[m] = full ? [] : giveable(m);
        });

        set("module_permissions", next);
    };

    const columnModules = (a) =>
        MODULES.map(([m]) => m).filter((m) => can(m, a));

    const columnFull = (a) =>
        columnModules(a).length > 0 &&
        columnModules(a).every((m) => has(m, a));

    const toggleColumn = (a) => {
        const full = columnFull(a);
        const next = { ...perms };

        columnModules(a).forEach((m) => {
            const cur = next[m] || [];

            next[m] = full
                ? cur.filter((x) => x !== a)
                : [...new Set([...cur, a])];
        });

        set("module_permissions", next);
    };

    const allKeys = MODULES
        .map(([m]) => m)
        .filter((m) => giveable(m).length > 0);

    const allFull =
        allKeys.length > 0 &&
        allKeys.every(rowFull);

    const toggleAll = () => {
        const next = {};

        if (!allFull) {
            allKeys.forEach((m) => {
                next[m] = giveable(m);
            });
        }

        set("module_permissions", next);
    };

    // ---------- FIELD PERMISSIONS ----------
    const fp = form.field_permissions || {};

    const allFieldKeys = (m) =>
        (fieldOptions[m] || []).map((o) => o.key);

    const fieldOn = (m, f) =>
        (fp[m] || []).includes(f);

    const givableFields = (m) =>
        allFieldKeys(m).filter((f) => canSeeField(m, f));

    const toggleField = (m, f) => {
        const cur = fp[m] || [];

        const next = cur.includes(f)
            ? cur.filter((x) => x !== f)
            : [...cur, f];

        set("field_permissions", {
            ...fp,
            [m]: next,
        });
    };

    const fieldsAllOn = (m) =>
        givableFields(m).length > 0 &&
        givableFields(m).every((f) => fieldOn(m, f));

    const toggleFieldsAll = (m) => {
        set("field_permissions", {
            ...fp,
            [m]: fieldsAllOn(m) ? [] : givableFields(m),
        });
    };

    // ---------- COMPANIES ----------
    const toggleCompany = (id) => {
        set(
            "companies",
            form.companies.includes(id)
                ? form.companies.filter((c) => c !== id)
                : [...form.companies, id]
        );
    };

    // ---------- RESET ----------
    const reset = () => {
        setEditId(null);
        setForm(empty);
        setError("");
        setFieldErrors({});
    };

    // ---------- API ERROR MESSAGE ----------
    const getApiError = (e) => {
        const d = e.response?.data || {};

        if (typeof d === "string") return d;

        if (d.message) return d.message;
        if (d.detail) return d.detail;

        const messages = Object.entries(d)
            .map(([field, msg]) => {
                const value = Array.isArray(msg)
                    ? msg.join(" ")
                    : typeof msg === "object"
                        ? JSON.stringify(msg)
                        : String(msg);

                return `${field}: ${value}`;
            })
            .join(" | ");

        return messages || e.message || "Something went wrong.";
    };

    // ---------- SAVE / UPDATE ----------
    const save = async () => {
        if (saving) return;

        setError("");

        // check all fields, so all wrong inputs turn red together
        const errs = {};
        const email = form.email.trim();

        if (!form.username.trim()) {
            errs.username = "Please enter Username.";
        }

        if (!email) {
            errs.email = "Please enter Email.";
        } else if (!/^\S+@\S+\.\S+$/.test(email)) {
            errs.email = "Please enter a valid email address.";
        }

        if (!editId && !form.password.trim()) {
            errs.password = "Please enter Password.";
        }

        if (!form.companies.length) {
            errs.companies = "Please select at least one Company.";
        }

        setFieldErrors(errs);

        const firstError = Object.values(errs)[0];

        if (firstError) {
            setError(firstError);
            toast.error(firstError);
            focusFirstError();
            return;
        }

        const body = { ...form };

        if (editId && !body.password) {
            delete body.password;
        }

        // Send only valid field permissions.
        const cleanFp = {};

        Object.keys(body.module_permissions || {}).forEach((m) => {
            const valid = allFieldKeys(m);

            if (valid.length === 0) return;
            if ((body.module_permissions[m] || []).length === 0) return;

            cleanFp[m] = ((body.field_permissions || {})[m] || [])
                .filter((k) => valid.includes(k));
        });

        body.field_permissions = cleanFp;

        try {
            setSaving(true);

            if (editId) {
                await api.patch(`users/${editId}/`, body);
                toast.success("Sub Admin updated successfully.");
            } else {
                await api.post("users/", body);
                toast.success("Sub Admin created successfully.");
            }

            reset();
            await load();
        } catch (e) {
            console.error("Sub Admin Save Error:", e);

            const message = getApiError(e);
            setError(message);
            toast.error(message);

            // mark inputs that the backend rejected
            const data = e.response?.data?.errors || e.response?.data;

            if (data && typeof data === "object") {
                const next = {};

                [...FIELDS.map(([k]) => k), "password", "companies"].forEach((k) => {
                    if (data[k]) next[k] = [].concat(data[k]).join(" ");
                });

                setFieldErrors(next);
                focusFirstError();
            }
        } finally {
            setSaving(false);
        }
    };

    // ---------- EDIT ----------
    const edit = (u) => {
        const savedFp = u.field_permissions || {};
        const nextFp = {};

        Object.keys(u.module_permissions || {}).forEach((m) => {
            const valid = allFieldKeys(m);

            if (valid.length === 0) return;
            if ((u.module_permissions[m] || []).length === 0) return;

            nextFp[m] = savedFp[m] === undefined
                ? valid
                : savedFp[m].filter((k) => valid.includes(k));
        });

        setEditId(u.id);

        setForm({
            ...empty,
            ...u,
            password: "",
            companies: u.companies || [],
            module_permissions: u.module_permissions || {},
            field_permissions: nextFp,
        });

        setError("");
        setFieldErrors({});
        window.scrollTo?.(0, 0);

        toast.info(`Editing Sub Admin: ${u.username}`);
    };

    // ---------- DEACTIVATE ----------
    const remove = async (u) => {
        if (!window.confirm(`Deactivate ${u.username} and everyone under them?`)) {
            return;
        }

        try {
            await api.delete(`users/${u.id}/`);
            toast.success(`${u.username} deactivated successfully.`);

            if (editId === u.id) {
                reset();
            }

            await load();
        } catch (e) {
            console.error("Sub Admin Deactivate Error:", e);
            toast.error(getApiError(e));
        }
    };

    // Enter moves to the next input field instead of saving
    const handleEnterKey = (e) => {
        if (e.key !== "Enter" || e.shiftKey) return;

        const { target } = e;
        if (!["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) return;

        e.preventDefault();

        const card = target.closest(".sa-card");
        if (!card) return;

        // order: text fields, companies, permissions. Space ticks a checkbox.
        const fields = Array.from(card.querySelectorAll("input, select, textarea")).filter(
            (el) => !el.disabled && !el.readOnly && el.tabIndex !== -1
        );
        const next = fields[fields.indexOf(target) + 1];

        if (next) {
            next.focus();
            if (next.type !== "checkbox") next.select?.();
        } else {
            card.querySelector(".sa-actions .sa-btn.primary")?.focus();
        }
    };

    return (
        <div className="sa-page" onKeyDown={handleEnterKey}>
            <h2 className="sa-title">Sub Admins</h2>

            {/* ---------- FORM ---------- */}
            {can("users", editId ? "edit" : "add") && (
                <section className="sa-card">
                    <h3 className="sa-card-title">
                        {editId ? "Edit Sub Admin" : "New Sub Admin"}
                    </h3>

                    <div className="sa-form-grid">
                        {FIELDS.map(([key, label]) => (
                            <div className="sa-field" key={key}>
                                <label>{label}</label>
                                <input
                                    style={errorBorder(fieldErrors[key])}
                                    aria-invalid={!!fieldErrors[key]}
                                    value={form[key] || ""}
                                    onChange={(e) => set(key, e.target.value)}
                                />
                            </div>
                        ))}

                        <div className="sa-field">
                            <label>
                                {editId
                                    ? "New password (optional)"
                                    : "Password"}
                            </label>

                            <input
                                type="password"
                                style={errorBorder(fieldErrors.password)}
                                aria-invalid={!!fieldErrors.password}
                                value={form.password}
                                onChange={(e) =>
                                    set("password", e.target.value)
                                }
                            />
                        </div>
                    </div>

                    <div className="sa-section-title">
                        Companies this user can open
                    </div>

                    <div
                        className="sa-company-list"
                        style={errorBorder(fieldErrors.companies)}
                        aria-invalid={!!fieldErrors.companies}
                    >
                        {companies.length === 0 && (
                            <span className="sa-empty">
                                No companies yet.
                            </span>
                        )}

                        {companies.map((c) => (
                            <label
                                key={c.id}
                                className={`sa-chip ${
                                    form.companies.includes(c.id)
                                        ? "active"
                                        : ""
                                }`}
                            >
                                <input
                                    type="checkbox"
                                    checked={form.companies.includes(c.id)}
                                    onChange={() => toggleCompany(c.id)}
                                />
                                {c.companyName}
                            </label>
                        ))}
                    </div>

                    <div className="sa-section-title">
                        Permissions{" "}
                        <button
                            type="button"
                            className="sa-btn small"
                            onClick={toggleAll}
                        >
                            {allFull ? "Clear All" : "Select All"}
                        </button>
                    </div>

                    <div className="sa-table-wrap">
                        <table className="sa-table sa-perm-table">
                            <thead>
                                <tr>
                                    <th>Module</th>
                                    <th>All</th>

                                    {ACTIONS.map((a) => (
                                        <th key={a}>
                                            <label className="sa-col-head">
                                                <input
                                                    type="checkbox"
                                                    checked={columnFull(a)}
                                                    onChange={() =>
                                                        toggleColumn(a)
                                                    }
                                                />
                                                {a}
                                            </label>
                                        </th>
                                    ))}
                                </tr>
                            </thead>

                            <tbody>
                                {GROUPS.map((g) => (
                                    <GroupRows
                                        key={g.name}
                                        group={g}
                                        groupFull={groupFull(g)}
                                        groupDisabled={
                                            groupKeys(g).length === 0
                                        }
                                        onToggleGroup={() =>
                                            toggleGroup(g)
                                        }
                                        has={has}
                                        hasAny={hasAny}
                                        rowFull={rowFull}
                                        onToggleRow={toggleRow}
                                        onTogglePerm={togglePerm}
                                        fieldOptions={fieldOptions}
                                        fieldOn={fieldOn}
                                        fieldsAllOn={fieldsAllOn}
                                        onToggleField={toggleField}
                                        onToggleFieldsAll={toggleFieldsAll}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <p className="sa-note">
                        * Required field. If you hide it, this user can still
                        view records but cannot add new ones.
                    </p>

                    {error && (
                        <div className="sa-error">
                            {error}
                        </div>
                    )}

                    <div className="sa-actions">
                        <button
                            className="sa-btn primary"
                            onClick={save}
                            disabled={saving}
                        >
                            {saving
                                ? "Saving..."
                                : editId
                                    ? "Update Sub Admin"
                                    : "Create Sub Admin"}
                        </button>

                        {editId && (
                            <button
                                className="sa-btn"
                                onClick={reset}
                                disabled={saving}
                            >
                                Cancel
                            </button>
                        )}
                    </div>
                </section>
            )}

            {/* ---------- LIST ---------- */}
            <section className="sa-card">
                <h3 className="sa-card-title">
                    Your Sub Admins
                </h3>

                <div className="sa-table-wrap">
                    <table className="sa-table">
                        <thead>
                            <tr>
                                <th>Username</th>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Status</th>
                                <th />
                            </tr>
                        </thead>

                        <tbody>
                            {loading && list.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="sa-empty">
                                        Loading sub admins...
                                    </td>
                                </tr>
                            )}

                            {!loading && list.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="sa-empty">
                                        No sub admins yet.
                                    </td>
                                </tr>
                            )}

                            {list.map((u) => (
                                <tr key={u.id}>
                                    <td>{u.username}</td>

                                    <td>
                                        {`${u.first_name || ""} ${
                                            u.last_name || ""
                                        }`.trim() || "-"}
                                    </td>

                                    <td>{u.email}</td>

                                    <td>
                                        <span
                                            className={`sa-badge ${
                                                u.is_active
                                                    ? "active"
                                                    : "inactive"
                                            }`}
                                        >
                                            {u.is_active
                                                ? "Active"
                                                : "Inactive"}
                                        </span>
                                    </td>

                                    <td>
                                        <div className="sa-row-actions">
                                            {can("users", "edit") && (
                                                <button
                                                    className="sa-btn small"
                                                    onClick={() => edit(u)}
                                                >
                                                    Edit
                                                </button>
                                            )}

                                            {can("users", "delete") && (
                                                <button
                                                    className="sa-btn small danger"
                                                    onClick={() => remove(u)}
                                                >
                                                    Deactivate
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}

// ---------- GROUP ROWS ----------
function GroupRows({
    group,
    groupFull,
    groupDisabled,
    onToggleGroup,
    has,
    hasAny,
    rowFull,
    onToggleRow,
    onTogglePerm,
    fieldOptions,
    fieldOn,
    fieldsAllOn,
    onToggleField,
    onToggleFieldsAll,
}) {
    return (
        <>
            <tr className="sa-group-row">
                <td colSpan={2}>
                    <label className="sa-col-head">
                        <input
                            type="checkbox"
                            disabled={groupDisabled}
                            checked={groupFull}
                            onChange={onToggleGroup}
                        />
                        {group.name}
                    </label>
                </td>

                <td colSpan={4} />
            </tr>

            {group.modules.map(([key, label]) => {
                const options = fieldOptions[key] || [];

                return [
                    <tr key={key}>
                        <td className="sa-indent">
                            {label}
                        </td>

                        <td>
                            <input
                                type="checkbox"
                                disabled={
                                    !ACTIONS.some((a) => can(key, a))
                                }
                                checked={rowFull(key)}
                                onChange={() => onToggleRow(key)}
                            />
                        </td>

                        {ACTIONS.map((a) => (
                            <td key={a}>
                                <input
                                    type="checkbox"
                                    disabled={!can(key, a)}
                                    checked={has(key, a)}
                                    onChange={() =>
                                        onTogglePerm(key, a)
                                    }
                                />
                            </td>
                        ))}
                    </tr>,

                    options.length > 0 && hasAny(key) && (
                        <tr
                            key={`${key}-fields`}
                            className="sa-fields-row"
                        >
                            <td colSpan={6}>
                                <span className="sa-fields-title">
                                    Fields visible in {label}:
                                </span>

                                <button
                                    type="button"
                                    className="sa-btn small"
                                    onClick={() =>
                                        onToggleFieldsAll(key)
                                    }
                                >
                                    {fieldsAllOn(key)
                                        ? "Hide all"
                                        : "Show all"}
                                </button>

                                <div className="sa-fields-list">
                                    {options.map((o) => (
                                        <label
                                            key={o.key}
                                            className="sa-chip small"
                                        >
                                            <input
                                                type="checkbox"
                                                disabled={
                                                    !canSeeField(
                                                        key,
                                                        o.key
                                                    )
                                                }
                                                checked={fieldOn(
                                                    key,
                                                    o.key
                                                )}
                                                onChange={() =>
                                                    onToggleField(
                                                        key,
                                                        o.key
                                                    )
                                                }
                                            />

                                            {o.label}
                                            {o.required ? " *" : ""}
                                        </label>
                                    ))}
                                </div>
                            </td>
                        </tr>
                    ),
                ];
            })}
        </>
    );
}