import { useCallback, useEffect, useState } from "react";
import api from "../api/axios";

const ENDPOINT = "settings/shortcuts/";
const CHANGED = "shortcuts-changed";

// "page" must match the tab name in App.jsx
const PAGES = [
    "Dashboard", "Company Master", "Ledger Groups", "Ledger Master",
    "Item Master", "Item Groups", "Unit Master", "Purchase Master",
    "Purchase Return", "Sales Master", "Sales Return", "Receipt",
    "Payment", "Payment Ledger", "Expense Master", "Stock Summary", "Settings"
];

// Used until the backend answers (or if it is down)
const DEFAULTS = [
    ...[
        ["KeyH", false, "Dashboard"],
        ["KeyC", false, "Company Master"],
        ["KeyG", false, "Ledger Groups"],
        ["KeyL", false, "Ledger Master"],
        ["KeyI", false, "Item Master"],
        ["KeyI", true, "Item Groups"],
        ["KeyU", false, "Unit Master"],
        ["KeyP", false, "Purchase Master"],
        ["KeyP", true, "Purchase Return"],
        ["KeyS", false, "Sales Master"],
        ["KeyS", true, "Sales Return"],
        ["KeyR", false, "Receipt"],
        ["KeyY", false, "Payment"],
        ["KeyY", true, "Payment Ledger"],
        ["KeyX", false, "Expense Master"],
        ["KeyK", false, "Stock Summary"],
        ["Comma", false, "Settings"]
    ].map(([code, shift, page]) => ({
        code, shift, ctrl: false, alt: true, page, action: ""
    })),
    { code: "KeyN", shift: false, ctrl: false, alt: true, page: "", action: "new" },
    { code: "KeyS", shift: false, ctrl: true, alt: false, page: "", action: "save" },
    { code: "Slash", shift: false, ctrl: false, alt: false, page: "", action: "search" },
    { code: "Escape", shift: false, ctrl: false, alt: false, page: "", action: "back" }
];

const KEY_NAMES = { Comma: ",", Period: ".", Slash: "/", Escape: "Esc" };

const keyText = ({ code, ctrl, alt, shift }) => {
    if (!code) return "";
    return [
        ctrl && "Ctrl",
        alt && "Alt",
        shift && "Shift",
        KEY_NAMES[code] || code.replace(/^(Key|Digit)/, "")
    ].filter(Boolean).join(" + ");
};

const errorText = (err) => {
    const data = err.response?.data;
    if (data && typeof data === "object") {
        return Object.values(data).flat().join(" ");
    }
    return "Could not reach the server.";
};

// first enabled button on the open screen whose text matches
const findButton = (pattern) =>
    [...document.querySelectorAll(".workspace button")].find(
        (button) =>
            !button.disabled &&
            button.offsetParent !== null &&
            pattern.test(button.textContent.trim())
    );

// =====================================================
// WHAT EACH ACTION DOES
// =====================================================

const ACTIONS = {
    new: (event) => {
        event.preventDefault();
        findButton(/^\W*(add|new)\b/i)?.click();
    },

    save: (event) => {
        event.preventDefault();
        findButton(/^\W*(save|update)\b/i)?.click();
    },

    search: (event) => {
        const box = document.querySelector('.workspace input[placeholder*="Search" i]');
        if (box) {
            event.preventDefault();
            box.focus();
        }
    },

    // back to list (an open dialog is left alone)
    back: (event) => {
        if (document.querySelector('[role="dialog"]')) return;

        const back = document.querySelector('button[title="Back to List"]');
        if (!back) return;

        event.preventDefault();
        const editing = findButton(/^\W*(save|update)\b/i);
        if (!editing || window.confirm("Leave this form? Unsaved changes will be lost.")) {
            back.click();
        }
    }
};

// =====================================================
// GLOBAL KEY LISTENER (mount once in App.jsx)
// =====================================================

export function GlobalShortcuts({ onOpenPage }) {
    const [shortcuts, setShortcuts] = useState(DEFAULTS);

    useEffect(() => {
        const load = () =>
            api.get(ENDPOINT)
                .then((res) => setShortcuts(res.data))
                .catch((err) => console.error("Shortcut loading error:", err));

        load();
        window.addEventListener(CHANGED, load);
        return () => window.removeEventListener(CHANGED, load);
    }, []);

    useEffect(() => {
        const onKeyDown = (event) => {
            if (event.repeat) return;

            // do not run anything while a new shortcut is being recorded
            if (event.target.dataset?.shortcutCapture) return;

            const ctrl = event.ctrlKey || event.metaKey;
            const alt = event.altKey;

            // a plain typing key must not fire inside a text field
            const typing = event.target.closest?.("input, textarea, select");
            if (typing && !ctrl && !alt && event.key.length === 1) return;

            const match = shortcuts.find(
                (s) =>
                    s.code === event.code &&
                    s.ctrl === ctrl &&
                    s.alt === alt &&
                    s.shift === event.shiftKey
            );

            if (!match) return;

            if (match.action) {
                ACTIONS[match.action]?.(event);
            } else {
                event.preventDefault();
                onOpenPage(match.page);
            }
        };

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [onOpenPage, shortcuts]);

    return null;
}

// =====================================================
// SETTINGS SECTION : LIST / ADD / EDIT / DELETE
// =====================================================

const kbdStyle = {
    border: "1px solid #cbd5e1",
    borderBottomWidth: 3,
    borderRadius: 6,
    padding: "3px 10px",
    background: "#f8fafc",
    whiteSpace: "nowrap"
};

export function ShortcutSection() {
    const [rows, setRows] = useState([]);
    const [form, setForm] = useState(null); // null = form closed
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try {
            const res = await api.get(ENDPOINT);
            setRows(res.data);
        } catch (err) {
            setError(errorText(err));
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const open = (row) => {
        setForm({ ...row });
        setError("");
    };

    const afterChange = async () => {
        await load();
        window.dispatchEvent(new Event(CHANGED));
    };

    const capture = (e) => {
        if (e.key === "Tab" || e.key === "Enter") return;
        if (/^(Alt|Shift|Control|Meta)/.test(e.code)) return;
        e.preventDefault();
        e.stopPropagation();

        setForm((f) => ({
            ...f,
            code: e.code,
            ctrl: e.ctrlKey || e.metaKey,
            alt: e.altKey,
            shift: e.shiftKey
        }));
    };

    const save = async () => {
        const needsPage = !form.action && !form.page;
        if (needsPage || !form.label.trim() || !form.code) {
            setError("Choose a screen, enter a name and press the keys.");
            return;
        }

        setBusy(true);
        setError("");
        try {
            await api.put(`${ENDPOINT}${form.id}/`, form);
            setForm(null);
            await afterChange();
        } catch (err) {
            setError(errorText(err));
        } finally {
            setBusy(false);
        }
    };

    const remove = async (row) => {
        if (!window.confirm(`Delete the shortcut for ${row.label}?`)) return;
        try {
            await api.delete(`${ENDPOINT}${row.id}/`);
            if (form?.id === row.id) setForm(null);
            await afterChange();
        } catch (err) {
            setError(errorText(err));
        }
    };

    return (
        <section className="st-section" style={{ "--st-color": "#7c3aed" }}>
            <h2>Keyboard Shortcuts</h2>

            <div className="st-list">
                {error && <p style={{ color: "red" }}>{error}</p>}

                {form && (
                    <div className="st-row st-series">
                        <div className="st-series-controls">
                            {!form.action && (
                                <select
                                    className="st-input"
                                    aria-label="Screen"
                                    value={form.page}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            page: e.target.value,
                                            label: form.label || e.target.value
                                        })
                                    }
                                >
                                    <option value="">Select screen</option>
                                    {PAGES.map((page) => (
                                        <option key={page} value={page}>{page}</option>
                                    ))}
                                </select>
                            )}

                            <input
                                className="st-input"
                                aria-label="Name"
                                placeholder="Name"
                                value={form.label}
                                onChange={(e) => setForm({ ...form, label: e.target.value })}
                            />

                            <input
                                className="st-input"
                                aria-label="Keys"
                                placeholder="Click here, press keys"
                                data-shortcut-capture="true"
                                readOnly
                                value={keyText(form)}
                                onKeyDown={capture}
                            />

                            <button type="button" className="st-series-btn" onClick={save} disabled={busy}>
                                Update
                            </button>
                            <button type="button" className="st-series-btn" onClick={() => setForm(null)}>
                                Cancel
                            </button>
                        </div>
                    </div>
                )}

                {rows.map((row) => (
                    <div key={row.id} className="st-row">
                        <div className="st-text">
                            <strong>{row.label}</strong>
                        </div>
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                            <kbd style={kbdStyle}>{keyText(row)}</kbd>
                            <button type="button" className="st-series-btn" onClick={() => open(row)}>
                                Edit
                            </button>
                            <button
                                type="button"
                                className="st-series-btn st-series-remove"
                                onClick={() => remove(row)}
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}