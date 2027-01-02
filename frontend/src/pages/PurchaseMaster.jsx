import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import api from "../api/axios";
import "../css/PurchaseMaster.css";

/* =====================================================
   PURCHASE ENTRY FORM
===================================================== */

const states = [
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar",
    "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh",
    "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh",
    "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland",
    "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
    "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
    "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
    "Dadra and Nagar Haveli and Daman and Diu", "Delhi",
    "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry"
];

const regularRates = [0, 0.25, 1.5, 3, 5, 12, 18, 40];
const compositionRates = [1, 5, 6];
const GST2_DATE = "2025-09-22";

const taxGroups = (billDate, currentTax, isComposition) => {
    const regular = [...regularRates];
    const current = Number(currentTax || 0);

    if (billDate && billDate < GST2_DATE) regular.push(28);

    if (!regular.includes(current) && !compositionRates.includes(current)) {
        regular.push(current);
    }

    const groups = [
        { label: "Regular", rates: regular.sort((a, b) => a - b) },
        { label: "Composition", rates: compositionRates }
    ];

    return isComposition ? groups.reverse() : groups;
};

const todayISO = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
};

const addDays = (isoDate, days) => {
    if (!isoDate) return "";
    const d = new Date(isoDate);
    d.setDate(d.getDate() + Number(days || 0));
    return d.toISOString().slice(0, 10);
};

const showDate = (iso) => {
    if (!iso) return "";
    const [y, m, d] = String(iso).slice(0, 10).split("-");
    return `${d}/${m}/${y.slice(2)}`;
};

const toISODate = (text) => {
    const match = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(text || "");
    if (!match) return "";

    const [, d, m, y] = match;
    const date = new Date(Date.UTC(2000 + Number(y), m - 1, d));

    return date.getUTCDate() === Number(d) &&
        date.getUTCMonth() === m - 1
        ? `20${y}-${m}-${d}`
        : "";
};

const maskDate = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
        .filter(Boolean)
        .join("/");
};

const svgProps = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round"
};

// server field name -> form field
const API_FIELDS = {
    partyLedgerId: "party",
    partyName: "party",
    party_name: "party",
    stateOfSupply: "stateOfSupply",
    date: "date",
    invoiceNo: "invoiceNo",
    inwardNo: "inwardNo",
    creditDays: "creditDays",
    dueDate: "dueDate",
    physicalTotal: "physicalTotal"
};

const ERROR_WORDS = [
    [/Invoice No\. already/i, "invoiceNo"],
    [/Inward No\. already/i, "inwardNo"]
];

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

// finds which inputs a server error message is about
const serverFieldErrors = (message) => {
    const found = {};

    String(message)
        .split(" | ")
        .forEach((part) => {
            const name = /^(\w+):/.exec(part)?.[1];
            if (API_FIELDS[name]) found[API_FIELDS[name]] = true;

            ERROR_WORDS.forEach(([pattern, field]) => {
                if (pattern.test(part)) found[field] = true;
            });
        });

    return found;
};

function DateInput({ value, onChange, className, readOnly, hasError }) {
    const [text, setText] = useState(showDate(value));
    const picker = useRef(null);

    useEffect(() => {
        setText((current) =>
            toISODate(current) === (value || "") ? current : showDate(value)
        );
    }, [value]);

    return (
        <span style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            position: "relative"
        }}>
            <input
                type="text"
                inputMode="numeric"
                placeholder="dd/mm/yy"
                className={className}
                value={text}
                style={errorBorder(
                    hasError || (text.length === 8 && !toISODate(text))
                )}
                onChange={(e) => {
                    const next = maskDate(e.target.value);
                    setText(next);
                    onChange(toISODate(next));
                }}
            />

            {!readOnly && (
                <button
                    type="button"
                    className="pe-icon-link"
                    title="Open calendar"
                    onClick={() => picker.current?.showPicker()}
                >
                    <svg {...svgProps}>
                        <rect x="3" y="4" width="18" height="18" rx="2" />
                        <path d="M16 2v4M8 2v4M3 10h18" />
                    </svg>
                </button>
            )}

            <input
                ref={picker}
                type="date"
                tabIndex={-1}
                aria-hidden="true"
                value={value || ""}
                onChange={(e) => onChange(e.target.value)}
                style={{
                    position: "absolute",
                    right: 0,
                    bottom: 0,
                    width: 1,
                    height: 1,
                    padding: 0,
                    border: 0,
                    opacity: 0,
                    pointerEvents: "none"
                }}
            />
        </span>
    );
}

const groupName = (ledger) => {
    const group =
        ledger.group_name ??
        ledger.groupName ??
        ledger.under_group_name ??
        ledger.under_group ??
        ledger.underGroup ??
        ledger.group ??
        "";

    return String(
        group && typeof group === "object" ? group.name ?? "" : group
    ).trim().toLowerCase();
};

// HSN field name can differ in the item master API
const hsnOf = (item) =>
    String(
        [
            item?.hsn,
            item?.hsn_code,
            item?.hsnCode,
            item?.hsn_sac,
            item?.hsnSac,
            item?.hsn_sac_code
        ].find((value) => value !== undefined && value !== null && value !== "") ?? ""
    );

const newRow = () => ({
    key: Date.now() + Math.random(),
    itemId: null,
    name: "",
    hsn: "",
    qty: 1,
    unit: "NOS",
    price: 0,
    tax: 0
});

const money = (value) =>
    Number(value || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

const ledgerAddress = (ledger) => {
    if (!ledger) return "";

    const direct =
        ledger.address ??
        ledger.address_line ??
        ledger.addressLine ??
        ledger.contact_info ??
        ledger.contactInfo ??
        ledger.billing_address ??
        "";

    if (direct) return String(direct);

    return [
        ledger.address1 ?? ledger.address_line1,
        ledger.address2 ?? ledger.address_line2,
        ledger.city,
        ledger.state,
        ledger.pincode ?? ledger.pin_code
    ]
        .filter(Boolean)
        .join(", ");
};

/* ---------- SVG ICONS ---------- */

const IconTrash = () => (
    <svg {...svgProps}>
        <path d="M3 6h18" />
        <path d="M8 6V4h8v2" />
        <path d="M19 6l-1 14H6L5 6" />
        <path d="M10 11v6M14 11v6" />
    </svg>
);

const IconBack = () => (
    <svg {...svgProps} width={20} height={20}>
        <path d="M19 12H5" />
        <path d="M12 19l-7-7 7-7" />
    </svg>
);

const IconPencil = () => (
    <svg {...svgProps}>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
);

function ItemHistory({ item, rect, history, currentId, onSelect, onMouseEnter, onMouseLeave }) {
    const entries = history
        .filter((p) => p.id !== currentId)
        .map((p) => ({
            purchase: p,
            line: p.items.find((i) =>
                i.itemId
                    ? String(i.itemId) === String(item.id)
                    : i.name === item.name
            )
        }))
        .filter((e) => e.line)
        .sort((a, b) =>
            String(b.purchase.date).localeCompare(String(a.purchase.date)) ||
            b.purchase.id - a.purchase.id
        )
        .slice(0, 3);

    const width = 320;

    const left = rect.right + width + 8 > window.innerWidth
        ? Math.max(8, rect.left - width - 4)
        : rect.right + 4;

    const position = rect.bottom > 250
        ? { bottom: Math.max(8, window.innerHeight - rect.bottom) }
        : { top: Math.max(8, rect.top) };

    return (
        <div
            style={{
                position: "fixed", left, ...position, width, zIndex: 2000,
                background: "#fcfcfc", color: "#1f1f1f", padding: 6,
                border: "1px solid #e5e5e5", borderRadius: 8,
                boxShadow: "0 8px 24px rgba(0,0,0,.14)",
                textAlign: "left"
            }}
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
            // keeps the item search open while clicking here
            onMouseDown={(e) => e.preventDefault()}
        >
            <div style={{ padding: "6px 10px", fontSize: 12, color: "#666", borderBottom: "1px solid #eee" }}>
                Last purchases: <strong>{item.name}</strong>
            </div>

            {entries.length === 0 && (
                <div style={{ padding: 10, fontSize: 13 }}>No previous purchase.</div>
            )}

            {entries.map(({ purchase, line }) => (
                <button
                    key={purchase.id}
                    type="button"
                    disabled={!onSelect}
                    title={onSelect ? "Click to use this price" : undefined}
                    onClick={() => onSelect?.(line.price)}
                    onMouseEnter={(e) => {
                        if (onSelect) e.currentTarget.style.background = "#eef4ff";
                    }}
                    onMouseLeave={(e) => {
                        e.currentTarget.style.background = "transparent";
                    }}
                    style={{
                        display: "flex", justifyContent: "space-between", gap: 10,
                        width: "100%", padding: "8px 10px", border: 0, borderRadius: 6,
                        background: "transparent", color: "inherit", font: "inherit",
                        textAlign: "left", cursor: onSelect ? "pointer" : "default"
                    }}
                >
                    <div>
                        <div style={{ fontSize: 14 }}>{purchase.partyName}</div>
                        <div style={{ fontSize: 12, color: "#666" }}>
                            {showDate(purchase.date)} · Inv {purchase.invoiceNo}
                        </div>
                    </div>
                    <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        <div style={{ fontSize: 14 }}>₹{money(line.price)}</div>
                        <div style={{ fontSize: 12, color: "#666" }}>
                            Qty {Number(line.qty)} · {Number(line.tax || 0)}% tax
                        </div>
                    </div>
                </button>
            ))}
        </div>
    );
}

function PurchaseEntry({
    mode = "add",
    data = null,
    nextInwardNo = "P-1001",
    ledgers = [],
    itemMaster = [],
    history = [],
    onSave,
    onCancel
}) {
    const readOnly = mode === "view";

    const title =
        mode === "view"
            ? "View Purchase"
            : mode === "edit"
                ? "Edit Purchase"
                : "Purchase Entry";

    const [isCash, setIsCash] = useState(data?.cash ?? false);
    const [inwardNo, setInwardNo] = useState(data?.inwardNo ?? nextInwardNo);
    const [editingInward, setEditingInward] = useState(false);
    const [partyId, setPartyId] = useState(
        data?.partyLedgerId ? String(data.partyLedgerId) : ""
    );
    const [address, setAddress] = useState(data?.address ?? "");
    const [stateOfSupply, setStateOfSupply] = useState(data?.stateOfSupply ?? "");
    const [purchaseLedger, setPurchaseLedger] = useState(
        data?.purchaseLedger ?? "Local Purchase"
    );
    const [date, setDate] = useState(data?.date ?? todayISO());
    const [invoiceNo, setInvoiceNo] = useState(data?.invoiceNo ?? "");

    const [rows, setRows] = useState(() => {
        if (data?.items?.length) {
            const items = data.items.map((item) => {
                const master = itemMaster.find(
                    (m) => String(m.id) === String(item.itemId)
                );

                return {
                    ...item,
                    hsn: item.hsn || hsnOf(master) || data.hsn || ""
                };
            });
            return readOnly ? items : [...items, newRow()];
        }
        return [newRow()];
    });

    const [activeSearch, setActiveSearch] = useState(null);
    const [hover, setHover] = useState(null);
    const [searchRect, setSearchRect] = useState(null);
    const searchInput = useRef(null);

    const openSearch = (event, key) => {
        searchInput.current = event.target;
        setSearchRect(event.target.getBoundingClientRect());
        setActiveSearch(key);
    };

    useEffect(() => {
        if (activeSearch === null) return;
        const onScroll = (event) => {
            if (event.target.classList?.contains("pe-dropdown")) return;
            setSearchRect(searchInput.current.getBoundingClientRect());
            setHover(null);
        };
        window.addEventListener("scroll", onScroll, true);
        return () => window.removeEventListener("scroll", onScroll, true);
    }, [activeSearch]);

    const openUp = searchRect && searchRect.top > 130;

    const dropdownStyle = searchRect && {
        position: "fixed",
        left: searchRect.left,
        right: "auto",
        top: openUp ? "auto" : searchRect.bottom + 4,
        bottom: openUp ? window.innerHeight - searchRect.top + 4 : "auto",
        width: Math.max(searchRect.width, 280),
        maxHeight: openUp ? Math.min(260, searchRect.top - 12) : 260,
        overflowY: "auto",
        margin: 0,
        zIndex: 1500
    };

    // small delay so the mouse can move from the item into the history box
    const hideTimer = useRef(null);
    const keepHistory = () => clearTimeout(hideTimer.current);
    const hideHistory = () => {
        keepHistory();
        hideTimer.current = setTimeout(() => setHover(null), 250);
    };
    const showHistory = (event, item, rowKey) => {
        keepHistory();
        setHover({ item, rowKey, rect: event.currentTarget.getBoundingClientRect() });
    };

    useEffect(() => () => clearTimeout(hideTimer.current), []);

    const [creditDays, setCreditDays] = useState(String(data?.creditDays ?? "0"));
    const [dueDate, setDueDate] = useState(data?.dueDate ?? "");
    const [remark, setRemark] = useState(data?.remark ?? "");
    const [physicalTotal, setPhysicalTotal] = useState(
        data?.physicalTotal !== undefined && data?.physicalTotal !== null
            ? String(data.physicalTotal)
            : ""
    );
    const [autoRound, setAutoRound] = useState(data?.autoRound ?? true);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    const [fieldErrors, setFieldErrors] = useState({});

    const clearErrors = (...names) =>
        setFieldErrors((current) => {
            const next = { ...current };
            names.forEach((name) => delete next[name]);
            return next;
        });

    const showError = (message) => {
        setError(message);
        toast.error(message);
    };

    const [showAddressModal, setShowAddressModal] = useState(false);
    const [addressDraft, setAddressDraft] = useState("");

    const openAddressModal = () => {
        setAddressDraft(address);
        setShowAddressModal(true);
    };
    const closeAddressModal = () => setShowAddressModal(false);
    const saveAddressModal = () => {
        setAddress(addressDraft.trim());
        setShowAddressModal(false);
        toast.success("Address updated successfully.");
    };

    const [entrySettings, setEntrySettings] = useState({
        show_sku: false,
        show_batch: false,
        show_expiry: false,
        show_remark: false,
        merge_similar: false,
        auto_open_details: false,
        allow_negative_stock: false,
        negative_stock_warning: true,
        inward_prefix: "P-",
        inward_start_sequence: 1001
    });

    useEffect(() => {
        api.get("settings/purchase-entry/")
            .then(({ data: result }) => {
                setEntrySettings((current) => ({ ...current, ...(result.settings || result) }));
            })
            .catch((err) => {
                console.error("Purchase Entry settings:", err);
                toast.error("Unable to load Purchase Entry settings.");
            });
    }, []);

    const selectedParty = ledgers.find((l) => String(l.id) === partyId);
    const partyRegType = selectedParty?.reg_type ?? selectedParty?.regType ?? "";
    const isComposition = partyRegType === "Composition";

    // Party Ledger: show ledgers under Sundry Creditors or Sundry Debtors.
    const partyOptions = ledgers.filter((ledger) => {
        const group = groupName(ledger);
        return group === "sundry creditors" || group === "sundry debtors";
    });

    // Purchase Ledger: show only ledgers under the Purchase group.
    const purchaseLedgerOptions = ledgers.filter(
        (ledger) => groupName(ledger) === "purchase"
    );

    const handlePartyChange = (value) => {
        clearErrors("party");
        setPartyId(value);
        const ledger = ledgers.find((l) => String(l.id) === value);
        setAddress(ledgerAddress(ledger));
    };

    const handleCashToggle = () => {
        clearErrors("party");
        setIsCash((current) => {
            const next = !current;
            if (next) {
                setPartyId("");
                setAddress("");
            }
            return next;
        });
    };

    const handleCreditDays = (value) => {
        clearErrors("creditDays", "dueDate");
        setCreditDays(value);
        setDueDate(value === "" ? "" : addDays(date, value));
    };

    const handleDateChange = (value) => {
        clearErrors("date", "dueDate");
        setDate(value);
        if (Number(creditDays) > 0 && value) {
            setDueDate(addDays(value, creditDays));
        }
    };

    const updateRow = (key, changes) => {
        clearErrors(...Object.keys(changes).map((field) => `${field}-${key}`));
        setRows((current) =>
            current.map((row) =>
                row.key === key ? { ...row, ...changes } : row
            )
        );
    };

    const rateForItem = (item) => Number(item.tax || 0);

    const pickItem = (rowKey, item, oldPrice) => {
        clearErrors(`name-${rowKey}`, `price-${rowKey}`, `hsn-${rowKey}`);
        setRows((current) => {
            const updated = current.map((row) =>
                row.key === rowKey
                    ? {
                        ...row,
                        itemId: String(item.id ?? item._id ?? ""),
                        name: item.name,
                        hsn: hsnOf(item),
                        unit: item.unit,
                        price: oldPrice ?? item.price,
                        tax: rateForItem(item),
                        sku: item.sku || "",
                        batch: item.batch || "",
                        expiry: item.expiry || "",
                        itemRemark: item.remark || ""
                    }
                    : row
            );

            if (entrySettings.merge_similar) {
                const selected = updated.find((row) => row.key === rowKey);
                const duplicate = updated.find(
                    (row) => row.key !== rowKey && row.itemId === item.id
                );
                if (duplicate && selected) {
                    return updated
                        .filter((row) => row.key !== rowKey)
                        .map((row) =>
                            row.key === duplicate.key
                                ? {
                                    ...row,
                                    qty: Number(row.qty || 0) + Number(selected.qty || 0),
                                    price: oldPrice ?? row.price
                                }
                                : row
                        );
                }
            }

            const last = updated[updated.length - 1];
            return last.itemId ? [...updated, newRow()] : updated;
        });
        setActiveSearch(null);
    };

    // click on a history line -> fill its price in that row
    const applyHistoryPrice = (price) => {
        const { rowKey, item } = hover;
        const row = rows.find((r) => r.key === rowKey);

        if (row?.itemId) {
            updateRow(rowKey, { price });
        } else if (row) {
            // clicked from the search list: select the item with this price
            pickItem(rowKey, item, price);
        }

        keepHistory();
        setHover(null);
    };

    const removeRow = (key) => {
        setRows((current) => {
            const remaining = current.filter((row) => row.key !== key);
            return remaining.length ? remaining : [newRow()];
        });
    };

    const totals = useMemo(() => {
        const filled = rows.filter((row) => row.itemId);
        const taxable = filled.reduce(
            (sum, row) => sum + Number(row.qty || 0) * Number(row.price || 0),
            0
        );
        const tax = filled.reduce(
            (sum, row) =>
                sum +
                (Number(row.qty || 0) * Number(row.price || 0) * Number(row.tax || 0)) / 100,
            0
        );
        const gross = taxable + tax;
        const net = autoRound ? Math.round(gross) : gross;
        const roundOff = net - gross;
        return { items: filled.length, taxable, tax, roundOff, net };
    }, [rows, autoRound]);

    const resetForm = () => {
        setIsCash(false);
        setPartyId("");
        setAddress("");
        setStateOfSupply("");
        setPurchaseLedger("Local Purchase");
        setDate(todayISO());
        setInvoiceNo("");
        setRows([newRow()]);
        setCreditDays("0");
        setDueDate("");
        setRemark("");
        setPhysicalTotal("");
        setAutoRound(true);
        setError("");
        setFieldErrors({});
    };

    const handleCancel = () => {
        if (onCancel) onCancel();
        else resetForm();
    };

    const handleSave = async () => {
        if (readOnly || saving) return;
        setError("");

        const invalid = {};
        let firstError = "";
        const fail = (field, message) => {
            if (field) invalid[field] = true;
            firstError ||= message;
        };

        if (!isCash && !partyId) fail("party", "Please select Party Ledger.");
        if (!stateOfSupply) fail("stateOfSupply", "Please select State of Supply.");
        if (!date) fail("date", "Please enter Date as dd/mm/yy.");
        if (!invoiceNo.trim()) fail("invoiceNo", "Please enter Invoice No.");
        if (!inwardNo.trim()) fail("inwardNo", "Please enter Inward No.");

        rows.forEach((row) => {
            if (!row.itemId) {
                if (row.name.trim()) {
                    fail(`name-${row.key}`, `Select "${row.name}" from the item list.`);
                }
                return;
            }
            if (row.hsn && !/^(\d{4}|\d{6}|\d{8})$/.test(row.hsn)) {
                fail(`hsn-${row.key}`, `HSN Code of ${row.name} must be 4, 6 or 8 digits.`);
            }
            if (!(Number(row.qty) > 0)) {
                fail(`qty-${row.key}`, `Enter a quantity greater than zero for ${row.name}.`);
            }
            if (Number(row.price) < 0) {
                fail(`price-${row.key}`, `Price of ${row.name} cannot be negative.`);
            }
        });

        if (totals.items === 0) {
            fail(`name-${rows[0].key}`, "Please add at least one item.");
        }
        if (Number(creditDays) < 0) {
            fail("creditDays", "Credit Days cannot be negative.");
        }
        if (dueDate && date && dueDate < date) {
            fail("dueDate", "Due Date cannot be before the bill date.");
        }
        if (
            totals.items > 0 &&
            physicalTotal !== "" &&
            Math.abs(Number(physicalTotal) - totals.net) > 0.5
        ) {
            fail("physicalTotal", "Physical Bill Total does not match Net Amount.");
        }

        setFieldErrors(invalid);
        if (firstError) {
            showError(firstError);
            return;
        }

        const party = ledgers.find((l) => String(l.id) === partyId);
        const partyName = isCash ? "Cash Purchase" : party?.name ?? data?.partyName ?? "";

        if (!isCash && !partyName) {
            showError("Ledger list is not loaded. Close this form and open it again.");
            return;
        }

        const payload = {
            inwardNo: inwardNo.trim(),
            cash: isCash,
            partyLedgerId: isCash ? null : String(partyId),
            partyName,
            party_name: partyName,
            address,
            stateOfSupply,
            purchaseLedger,
            hsn: rows.find((row) => row.itemId && row.hsn)?.hsn ?? "",
            date,
            invoiceNo: invoiceNo.trim(),
            items: rows.filter((row) => row.itemId),
            creditDays: Number(creditDays || 0),
            dueDate,
            remark,
            physicalTotal: physicalTotal === "" ? null : Number(physicalTotal),
            autoRound,
            totals
        };

        if (onSave) {
            setSaving(true);
            try {
                const message = await onSave(payload);
                if (message) {
                    setFieldErrors(serverFieldErrors(message));
                    showError(message);
                } else {
                    toast.success(
                        mode === "edit"
                            ? "Purchase updated successfully."
                            : "Purchase saved successfully."
                    );
                }
            } catch (err) {
                console.error("Purchase save error:", err);
                showError("Unable to save purchase. Please try again.");
            } finally {
                setSaving(false);
            }
        } else {
            console.log("Purchase Entry:", payload);
            toast.success("Purchase saved successfully.");
            resetForm();
        }
    };

    const handleEnterKey = (e) => {
        const current = e.target;
        if (e.key !== "Enter" || e.shiftKey) return;
        if (!current.matches("input, select, textarea")) return;
        if (current.closest(".pe-modal")) return;

        e.preventDefault();

        const fields = Array.from(
            e.currentTarget.querySelectorAll("input, select, textarea")
        ).filter(
            (field) =>
                !field.matches(":disabled") &&
                !field.readOnly &&
                field.type !== "checkbox" &&
                field.tabIndex !== -1
        );

        let next = fields[fields.indexOf(current) + 1];

        if (current.matches(".pe-item-input") && !current.value) {
            next = fields.find((field) => field.closest(".pe-footer"));
        }

        if (next) next.focus();
        else e.currentTarget.querySelector(".pe-actions .pe-btn-primary")?.focus();
    };

    useEffect(() => {
        const onKeyDown = (event) => {
            if (event.key === "F2" && !readOnly) {
                event.preventDefault();
                handleSave();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    });

    return (
        <main className="pe-page" onKeyDown={handleEnterKey}>
            <header className="pe-header">
                <div className="pe-header-left">
                    <button
                        type="button"
                        className="pe-icon-link"
                        title="Back to List"
                        onClick={handleCancel}
                    >
                        <IconBack />
                    </button>
                    <h1>{title}</h1>
                    <span className="pe-divider" />
                    <label className="pe-switch">
                        <input
                            type="checkbox"
                            checked={isCash}
                            disabled={readOnly}
                            onChange={handleCashToggle}
                        />
                        <span className="pe-slider" />
                        <span className="pe-switch-label">Cash</span>
                    </label>
                </div>
                <div className="pe-inward">
                    <span>INWARD NO</span>
                    <div
                        className="pe-inward-box"
                        style={errorBorder(fieldErrors.inwardNo)}
                    >
                        {editingInward ? (
                            <input
                                autoFocus
                                value={inwardNo}
                                style={errorBorder(fieldErrors.inwardNo)}
                                onChange={(e) => {
                                    clearErrors("inwardNo");
                                    setInwardNo(e.target.value);
                                }}
                                onBlur={() => setEditingInward(false)}
                                onKeyDown={(e) =>
                                    e.key === "Enter" && setEditingInward(false)
                                }
                            />
                        ) : (
                            <strong>{inwardNo}</strong>
                        )}
                        {!readOnly && (
                            <button
                                type="button"
                                title="Edit Inward No"
                                onClick={() => setEditingInward(true)}
                            >
                                <IconPencil />
                            </button>
                        )}
                    </div>
                </div>
            </header>

            <fieldset className="pe-fieldset" disabled={readOnly}>
                <section className="pe-top">
                    <div className="pe-row">
                        <div className="pe-field pe-grow-3">
                            <label>Party Ledger {!isCash && "*"}</label>
                            <select
                                value={partyId}
                                disabled={isCash}
                                style={errorBorder(fieldErrors.party)}
                                onChange={(e) => handlePartyChange(e.target.value)}
                            >
                                <option value="">
                                    {isCash ? "Cash Purchase" : "Select Ledger..."}
                                </option>
                                {partyOptions.map((ledger) => (
                                    <option key={ledger.id} value={ledger.id}>
                                        {ledger.name}
                                    </option>
                                ))}
                                {partyId &&
                                    !partyOptions.some((l) => String(l.id) === partyId) && (
                                        <option value={partyId}>
                                            {selectedParty?.name ||
                                                data?.partyName ||
                                                `Ledger #${partyId}`}
                                        </option>
                                    )}
                            </select>
                            {!isCash && partyOptions.length === 0 && (
                                <small className="pe-error">
                                    No ledger found under Purchase group.
                                </small>
                            )}
                            {partyRegType && <small>GST Type: {partyRegType}</small>}
                            {isComposition && totals.tax > 0 && (
                                <small className="pe-error">
                                    Composition dealer bill ma GST charge na kari shake. Bill check karo.
                                </small>
                            )}
                        </div>
                        <div className="pe-field pe-grow-2">
                            <label>Purchase Ledger *</label>
                            <select
                                value={purchaseLedger}
                                onChange={(e) => setPurchaseLedger(e.target.value)}
                            >
                                <option value="">Select Purchase Ledger...</option>
                                {purchaseLedgerOptions.map((ledger) => (
                                    <option key={ledger.id} value={ledger.name}>
                                        {ledger.name}
                                    </option>
                                ))}
                            </select>
                            {purchaseLedgerOptions.length === 0 && (
                                <small className="pe-error">
                                    No ledger found under Purchase group.
                                </small>
                            )}
                        </div>
                    </div>
                    <div className="pe-row">
                        <div className="pe-field pe-grow-3 pe-address-field">
                            <div className="pe-label-row">
                                <label>Address / Contact Info</label>
                                {!readOnly && (
                                    <button
                                        type="button"
                                        className="pe-icon-link"
                                        title="Edit address"
                                        onClick={openAddressModal}
                                    >
                                        <IconPencil />
                                    </button>
                                )}
                            </div>
                            <textarea
                                readOnly
                                rows="2"
                                placeholder="Auto-fills from ledger..."
                                value={address}
                            />
                        </div>
                        <div className="pe-field pe-state-field">
                            <label>State of Supply *</label>
                            <select
                                value={stateOfSupply}
                                style={errorBorder(fieldErrors.stateOfSupply)}
                                onChange={(e) => {
                                    clearErrors("stateOfSupply");
                                    setStateOfSupply(e.target.value);
                                }}
                            >
                                <option value="">Select State...</option>
                                {states.map((name) => (
                                    <option key={name} value={name}>{name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="pe-field pe-grow-2">
                            <label>Date *</label>
                            <DateInput
                                value={date}
                                readOnly={readOnly}
                                hasError={fieldErrors.date}
                                onChange={handleDateChange}
                            />
                        </div>
                        <div className="pe-field pe-grow-1">
                            <label>Invoice No. *</label>
                            <input
                                type="text"
                                value={invoiceNo}
                                style={errorBorder(fieldErrors.invoiceNo)}
                                onChange={(e) => {
                                    clearErrors("invoiceNo");
                                    setInvoiceNo(e.target.value);
                                }}
                            />
                        </div>
                    </div>
                </section>

                <section className="pe-items">
                    <table className="pe-table">
                        <thead>
                            <tr>
                                <th className="pe-col-no">#</th>
                                <th>Item Name</th>
                                {entrySettings.show_sku && <th>SKU</th>}
                                {entrySettings.show_batch && <th>Batch</th>}
                                {entrySettings.show_expiry && <th>Expiry</th>}
                                {entrySettings.show_remark && <th>Item Remark</th>}
                                <th className="pe-col-hsn">HSN Code</th>
                                <th className="pe-col-qty">Qty</th>
                                <th className="pe-col-unit">Unit</th>
                                <th className="pe-col-price">Price/Unit</th>
                                <th className="pe-col-tax">Tax %</th>
                                <th className="pe-col-taxamt">Tax Amt</th>
                                <th className="pe-col-amount">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row, index) => {
                                const base = Number(row.qty || 0) * Number(row.price || 0);
                                const taxAmt = (base * Number(row.tax || 0)) / 100;
                                const amount = base + taxAmt;
                                const matches = itemMaster.filter((item) =>
                                    (item.name || "")
                                        .toLowerCase()
                                        .includes((row.name || "").toLowerCase())
                                );

                                return (
                                    <tr key={row.key}>
                                        <td className="pe-col-no">
                                            <span className="pe-index">{index + 1}</span>
                                            {!readOnly && (
                                                <button
                                                    type="button"
                                                    className="pe-row-delete"
                                                    title="Remove row"
                                                    onClick={() => removeRow(row.key)}
                                                >
                                                    <IconTrash />
                                                </button>
                                            )}
                                        </td>
                                        <td
                                            className="pe-item-cell"
                                            onMouseEnter={(e) =>
                                                row.itemId &&
                                                showHistory(e, { id: row.itemId, name: row.name }, row.key)
                                            }
                                            onMouseLeave={hideHistory}
                                        >
                                            <input
                                                type="text"
                                                className="pe-item-input"
                                                placeholder="Search Item..."
                                                value={row.name}
                                                style={errorBorder(fieldErrors[`name-${row.key}`])}
                                                onFocus={(e) => openSearch(e, row.key)}
                                                onClick={(e) => openSearch(e, row.key)}
                                                onChange={(e) => {
                                                    updateRow(row.key, {
                                                        name: e.target.value,
                                                        itemId: null
                                                    });
                                                    openSearch(e, row.key);
                                                }}
                                                onKeyDown={(e) => {
                                                    if (
                                                        e.key === "Enter" &&
                                                        !row.itemId &&
                                                        row.name &&
                                                        matches.length
                                                    ) {
                                                        setHover(null);
                                                        pickItem(row.key, matches[0]);
                                                    }
                                                }}
                                                onBlur={() =>
                                                    setTimeout(
                                                        () =>
                                                            setActiveSearch((c) =>
                                                                c === row.key ? null : c
                                                            ),
                                                        150
                                                    )
                                                }
                                            />
                                            {activeSearch === row.key &&
                                                matches.length > 0 &&
                                                !row.itemId && (
                                                    <ul
                                                        className="pe-dropdown"
                                                        style={dropdownStyle}
                                                        onMouseDown={(e) => e.preventDefault()}
                                                    >
                                                        {matches.map((item) => (
                                                            <li
                                                                key={item.id}
                                                                onMouseEnter={(e) =>
                                                                    showHistory(e, item, row.key)
                                                                }
                                                                onMouseLeave={hideHistory}
                                                                onMouseDown={() => {
                                                                    setHover(null);
                                                                    pickItem(row.key, item);
                                                                }}
                                                            >
                                                                <span>{item.name}</span>
                                                                <small>
                                                                    ₹{money(item.price)} / {item.unit}
                                                                </small>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                )}
                                        </td>
                                        {entrySettings.show_sku && (
                                            <td>
                                                <input
                                                    className="pe-num"
                                                    value={row.sku || ""}
                                                    onChange={(e) =>
                                                        updateRow(row.key, { sku: e.target.value })
                                                    }
                                                />
                                            </td>
                                        )}
                                        {entrySettings.show_batch && (
                                            <td>
                                                <input
                                                    className="pe-num"
                                                    value={row.batch || ""}
                                                    onChange={(e) =>
                                                        updateRow(row.key, { batch: e.target.value })
                                                    }
                                                />
                                            </td>
                                        )}
                                        {entrySettings.show_expiry && (
                                            <td>
                                                <DateInput
                                                    className="pe-num"
                                                    value={row.expiry || ""}
                                                    readOnly={readOnly}
                                                    onChange={(value) =>
                                                        updateRow(row.key, { expiry: value })
                                                    }
                                                />
                                            </td>
                                        )}
                                        {entrySettings.show_remark && (
                                            <td>
                                                <input
                                                    className="pe-num"
                                                    value={row.itemRemark || ""}
                                                    onChange={(e) =>
                                                        updateRow(row.key, {
                                                            itemRemark: e.target.value
                                                        })
                                                    }
                                                />
                                            </td>
                                        )}
                                        <td className="pe-col-hsn">
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                maxLength="8"
                                                placeholder="HSN"
                                                className="pe-num"
                                                style={{ width: 100, ...errorBorder(fieldErrors[`hsn-${row.key}`]) }}
                                                value={row.hsn || ""}
                                                onChange={(e) =>
                                                    updateRow(row.key, {
                                                        hsn: e.target.value.replace(/\D/g, "")
                                                    })
                                                }
                                            />
                                        </td>
                                        <td className="pe-col-qty">
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.001"
                                                className="pe-num pe-blue"
                                                value={row.qty}
                                                style={errorBorder(fieldErrors[`qty-${row.key}`])}
                                                onChange={(e) =>
                                                    updateRow(row.key, { qty: e.target.value })
                                                }
                                            />
                                        </td>
                                        <td className="pe-col-unit">
                                            <span className="pe-center">{row.unit}</span>
                                        </td>
                                        <td className="pe-col-price">
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                className="pe-num"
                                                value={row.price}
                                                style={errorBorder(fieldErrors[`price-${row.key}`])}
                                                onChange={(e) =>
                                                    updateRow(row.key, { price: e.target.value })
                                                }
                                            />
                                        </td>
                                        <td className="pe-col-tax">
                                            <select
                                                className="pe-tax-select"
                                                value={Number(row.tax || 0)}
                                                onChange={(e) =>
                                                    updateRow(row.key, {
                                                        tax: Number(e.target.value)
                                                    })
                                                }
                                            >
                                                {taxGroups(date, row.tax, isComposition).map(
                                                    (group) => (
                                                        <optgroup
                                                            key={group.label}
                                                            label={group.label}
                                                        >
                                                            {group.rates.map((rate) => (
                                                                <option key={rate} value={rate}>
                                                                    {rate}%
                                                                </option>
                                                            ))}
                                                        </optgroup>
                                                    )
                                                )}
                                            </select>
                                        </td>
                                        <td className="pe-col-taxamt pe-muted">
                                            {money(taxAmt)}
                                        </td>
                                        <td className="pe-col-amount pe-amount">
                                            {money(amount)}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </section>

                <section className="pe-footer">
                    <div className="pe-footer-left">
                        <div className="pe-row">
                            <div className="pe-field pe-grow-1">
                                <label>Credit Days</label>
                                <input
                                    type="number"
                                    min="0"
                                    value={creditDays}
                                    style={errorBorder(fieldErrors.creditDays)}
                                    onChange={(e) => handleCreditDays(e.target.value)}
                                />
                            </div>
                            <div className="pe-field pe-grow-1">
                                <label>Due Date</label>
                                <DateInput
                                    value={dueDate}
                                    readOnly={readOnly}
                                    hasError={fieldErrors.dueDate}
                                    onChange={(value) => {
                                        clearErrors("dueDate");
                                        setDueDate(value);
                                    }}
                                />
                            </div>
                        </div>
                        <div className="pe-field">
                            <label>Overall Purchase Remark</label>
                            <textarea
                                rows="2"
                                placeholder="Add notes here..."
                                value={remark}
                                onChange={(e) => setRemark(e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="pe-footer-right">
                        <div className="pe-total-line">
                            <div>
                                Total Items: <strong>{totals.items}</strong>
                            </div>
                            <div className="pe-total-right">
                                <span>Total Taxable:</span>
                                <strong>{money(totals.taxable)}</strong>
                            </div>
                        </div>
                        <div className="pe-total-line pe-end">
                            <div className="pe-total-right">
                                <span>Total Tax:</span>
                                <strong>{money(totals.tax)}</strong>
                            </div>
                        </div>
                        <div className="pe-physical">
                            <label>Physical Bill Total:</label>
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="0.00"
                                value={physicalTotal}
                                style={errorBorder(fieldErrors.physicalTotal)}
                                onChange={(e) => {
                                    clearErrors("physicalTotal");
                                    setPhysicalTotal(e.target.value);
                                }}
                            />
                            <span className="pe-spacer" />
                            <label className="pe-check">
                                <input
                                    type="checkbox"
                                    checked={autoRound}
                                    onChange={(e) => setAutoRound(e.target.checked)}
                                />
                                Auto Round-Off:
                            </label>
                            <input
                                type="text"
                                readOnly
                                className="pe-roundoff"
                                value={money(autoRound ? totals.roundOff : 0)}
                            />
                        </div>
                        <div className="pe-net">
                            <span>Net Amount:</span>
                            <strong>₹ {money(totals.net)}</strong>
                        </div>
                    </div>
                </section>
            </fieldset>

            <footer className="pe-actions">
                {error && <p className="pe-error">{error}</p>}
                {readOnly ? (
                    <button
                        type="button"
                        className="pe-btn pe-btn-primary"
                        onClick={handleCancel}
                    >
                        Close
                    </button>
                ) : (
                    <>
                        <button
                            type="button"
                            className="pe-btn pe-btn-light"
                            onClick={handleCancel}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="pe-btn pe-btn-primary"
                            onClick={handleSave}
                            disabled={saving}
                        >
                            {saving
                                ? "Saving..."
                                : mode === "edit"
                                    ? "Update (F2)"
                                    : "Save (F2)"}
                        </button>
                    </>
                )}
            </footer>

            {hover && (
                <ItemHistory
                    item={hover.item}
                    rect={hover.rect}
                    history={history}
                    currentId={data?.id}
                    onSelect={readOnly ? undefined : applyHistoryPrice}
                    onMouseEnter={keepHistory}
                    onMouseLeave={hideHistory}
                />
            )}

            {showAddressModal && (
                <div className="pe-modal-overlay" onMouseDown={closeAddressModal}>
                    <div
                        className="pe-modal"
                        role="dialog"
                        aria-modal="true"
                        onMouseDown={(e) => e.stopPropagation()}
                    >
                        <div className="pe-modal-header">
                            <h2>Edit Contact Info</h2>
                            <button
                                type="button"
                                className="pe-modal-close"
                                title="Close"
                                onClick={closeAddressModal}
                            >
                                ×
                            </button>
                        </div>
                        <div className="pe-modal-body">
                            <label>Full Address & Contact Info</label>
                            <textarea
                                autoFocus
                                rows="6"
                                value={addressDraft}
                                onChange={(e) => setAddressDraft(e.target.value)}
                                onKeyDown={(e) =>
                                    e.key === "Escape" && closeAddressModal()
                                }
                            />
                        </div>
                        <div className="pe-modal-footer">
                            <button
                                type="button"
                                className="pe-btn pe-btn-light"
                                onClick={closeAddressModal}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="pe-btn pe-btn-primary"
                                onClick={saveAddressModal}
                            >
                                Update Info
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}

/* =====================================================
   PURCHASE LIST
===================================================== */

const IconPlus = () => (
    <svg {...svgProps}>
        <path d="M12 5v14M5 12h14" />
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

const sortableColumns = {
    date: (p) => p.date,
    invoiceNo: (p) => p.invoiceNo,
    partyName: (p) => p.partyName,
    inwardNo: (p) => p.inwardNo
};

const formatCurrency = (amount) =>
    Number(amount || 0).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2
    });

export default function PurchaseMaster() {
    const [purchases, setPurchases] = useState([]);
    const [deletedPurchases, setDeletedPurchases] = useState([]);
    const [loading, setLoading] = useState(true);
    const [listError, setListError] = useState("");
    const [ledgers, setLedgers] = useState([]);
    const [itemMaster, setItemMaster] = useState([]);

    const normalizePurchase = (purchase) => ({
        ...purchase,
        items: (purchase.items || []).map((item, index) => ({
            ...item,
            key: item.id ?? `${purchase.id}-${index}`,
            itemId: item.itemId ?? item.item_master_id ?? null,
            qty: item.qty ?? 1,
            tax: item.tax ?? 0
        })),
        totals: purchase.totals || {},
        status: purchase.status || "POSTED"
    });

    const fetchPurchases = async () => {
        setLoading(true);
        setListError("");
        try {
            const response = await api.get("purchases/?deleted=all");
            const records = (
                Array.isArray(response.data)
                    ? response.data
                    : response.data.results || []
            ).map(normalizePurchase);
            setPurchases(records.filter((item) => !item.deleted));
            setDeletedPurchases(records.filter((item) => item.deleted));
        } catch (error) {
            console.error("Fetch purchases error:", error.response?.data || error);
            setListError(
                "Unable to load purchases. Check that the Django API is running."
            );
            toast.error("Unable to load purchases.");
        } finally {
            setLoading(false);
        }
    };

    const loadLookups = async () => {
        try {
            const { data } = await api.get("purchase-lookups/");

            const normalizedItems = (data.items || []).map((item) => ({
                ...item,
                id: String(item.id ?? item._id ?? ""),
            }));

            const normalizedLedgers = (data.ledgers || []).map((ledger) => ({
                ...ledger,
                id: String(ledger.id ?? ledger._id ?? ""),
            }));

            console.log("Purchase lookup items:", normalizedItems);

            setLedgers(normalizedLedgers);
            setItemMaster(normalizedItems);
        } catch (error) {
            console.error("Lookups error:", error.response?.data || error);
            setListError("Unable to load ledgers and items.");
            toast.error("Unable to load ledgers and items.");
        }
    };

    useEffect(() => {
        fetchPurchases();
        loadLookups();
    }, []);

    const [screen, setScreen] = useState({ mode: "list", record: null });
    const [showDeleted, setShowDeleted] = useState(false);
    const [search, setSearch] = useState("");
    const [sort, setSort] = useState({ key: null, dir: "asc" });
    const [columnFilters, setColumnFilters] = useState({});
    const [openFilter, setOpenFilter] = useState(null);
    const [purchaseEntryConfig, setPurchaseEntryConfig] = useState({
        inward_prefix: "P-",
        inward_start_sequence: 1001
    });

    useEffect(() => {
        api.get("settings/purchase-entry/")
            .then(({ data }) => setPurchaseEntryConfig(data.settings || data))
            .catch((err) => {
                console.error("Purchase settings:", err);
                toast.error("Unable to load Purchase settings.");
            });
    }, []);

    const visiblePurchases = useMemo(() => {
        const source = showDeleted ? deletedPurchases : purchases;
        let rows = source.filter((purchase) =>
            `${purchase.invoiceNo} ${purchase.partyName} ${purchase.inwardNo}`
                .toLowerCase()
                .includes(search.toLowerCase())
        );

        Object.entries(columnFilters).forEach(([key, text]) => {
            if (!text) return;
            rows = rows.filter((purchase) =>
                String(
                    key === "date"
                        ? showDate(purchase.date)
                        : sortableColumns[key](purchase)
                )
                    .toLowerCase()
                    .includes(text.toLowerCase())
            );
        });

        if (sort.key) {
            const getValue = sortableColumns[sort.key];
            rows = [...rows].sort((a, b) => {
                const result = String(getValue(a)).localeCompare(
                    String(getValue(b)),
                    undefined,
                    { numeric: true }
                );
                return sort.dir === "asc" ? result : -result;
            });
        }
        return rows;
    }, [purchases, deletedPurchases, search, showDeleted, columnFilters, sort]);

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

    const getNextInwardNo = () => {
        const highest = [...purchases, ...deletedPurchases].reduce(
            (max, purchase) => {
                const number =
                    parseInt(String(purchase.inwardNo).replace(/\D/g, ""), 10) || 0;
                return Math.max(max, number);
            },
            Number(purchaseEntryConfig.inward_start_sequence || 1001) - 1
        );
        return `${purchaseEntryConfig.inward_prefix || "P-"}${highest + 1}`;
    };

    const openAdd = () => {
        loadLookups();
        setScreen({ mode: "add", record: null });
    };
    const openEdit = (purchase) => {
        loadLookups();
        setScreen({ mode: "edit", record: purchase });
    };
    const openView = (purchase) => setScreen({ mode: "view", record: purchase });
    const backToList = () => setScreen({ mode: "list", record: null });

    const handleSave = async (payload) => {
        const editingId = screen.record?.id ?? null;

        const duplicateInvoice = purchases.some(
            (purchase) =>
                purchase.id !== editingId &&
                purchase.partyName === payload.partyName &&
                String(purchase.invoiceNo).toLowerCase() ===
                    payload.invoiceNo.toLowerCase()
        );
        if (duplicateInvoice && !purchaseEntryConfig.allow_same_invoice) {
            return "This Invoice No. already exists for the selected ledger.";
        }

        const duplicateInward = [...purchases, ...deletedPurchases].some(
            (purchase) =>
                purchase.id !== editingId &&
                String(purchase.inwardNo).toLowerCase() ===
                    payload.inwardNo.toLowerCase()
        );
        if (duplicateInward) {
            return "This Inward No. already exists.";
        }

        const apiPayload = {
            ...payload,
            items: payload.items.map((row) => ({
                itemId: row.itemId || null,
                name: row.name,
                hsn: row.hsn || "",
                qty: Number(row.qty || 0),
                unit: row.unit || "NOS",
                price: Number(row.price || 0),
                tax: Number(row.tax || 0)
            }))
        };

        try {
            if (screen.mode === "edit") {
                await api.put(`purchases/${editingId}/`, apiPayload);
            } else {
                await api.post("purchases/", apiPayload);
            }
            await fetchPurchases();
            backToList();
            return undefined;
        } catch (error) {
            console.error("Save purchase error:", error.response?.data || error);
            const data = error.response?.data;
            if (data && typeof data === "object") {
                return Object.entries(data)
                    .map(
                        ([field, messages]) =>
                            `${field}: ${
                                Array.isArray(messages) ? messages.join(", ") : messages
                            }`
                    )
                    .join(" | ");
            }
            return "Unable to save purchase. Please check the server and try again.";
        }
    };

    const deletePurchase = async (purchase) => {
        if (
            !window.confirm(
                `Move purchase "${purchase.invoiceNo}" to Deleted Purchases?`
            )
        ) {
            return;
        }
        try {
            await api.delete(`purchases/${purchase.id}/`);
            await fetchPurchases();
            toast.success("Purchase deleted successfully.");
        } catch (error) {
            console.error("Delete purchase error:", error.response?.data || error);
            toast.error("Unable to delete this purchase.");
        }
    };

    const restorePurchase = async (purchase) => {
        try {
            await api.post(`purchases/${purchase.id}/restore/`);
            await fetchPurchases();
            toast.success("Purchase restored successfully.");
        } catch (error) {
            console.error("Restore purchase error:", error.response?.data || error);
            toast.error("Unable to restore this purchase.");
        }
    };

    const permanentlyDelete = async (purchase) => {
        if (
            !window.confirm(
                `Permanently delete purchase "${purchase.invoiceNo}"? This cannot be undone.`
            )
        ) {
            return;
        }
        try {
            await api.delete(`purchases/${purchase.id}/permanent-delete/`);
            await fetchPurchases();
            toast.success("Purchase permanently deleted.");
        } catch (error) {
            console.error("Permanent delete error:", error.response?.data || error);
            toast.error("Unable to permanently delete this purchase.");
        }
    };

    const toggleDeleted = () => {
        setShowDeleted((current) => !current);
        setSearch("");
        setOpenFilter(null);
    };

    const renderSortableTh = (label, key) => (
        <th>
            <div className="pm-th-inner">
                <span>{label}</span>
                <div className="pm-th-tools">
                    <button
                        type="button"
                        className={`pm-th-btn ${columnFilters[key] ? "active" : ""}`}
                        title="Filter"
                        onClick={() =>
                            setOpenFilter((current) => (current === key ? null : key))
                        }
                    >
                        <IconFilter />
                    </button>
                    <button
                        type="button"
                        className={`pm-th-btn ${sort.key === key ? "active" : ""} ${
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
                <div className="pm-filter-pop">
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

    if (screen.mode !== "list") {
        return (
            <PurchaseEntry
                key={`${screen.mode}-${screen.record?.id ?? "new"}`}
                mode={screen.mode}
                data={screen.record}
                nextInwardNo={getNextInwardNo()}
                ledgers={ledgers}
                itemMaster={itemMaster}
                history={purchases}
                onSave={handleSave}
                onCancel={backToList}
            />
        );
    }

    return (
        <main className="pm-page">
            <header className="pm-toolbar">
                <div className="pm-toolbar-left">
                    <h1>
                        {showDeleted ? "Deleted Purchases" : "Purchase Master"}
                    </h1>
                    {!showDeleted && (
                        <button className="pm-btn pm-btn-primary" onClick={openAdd}>
                            <IconPlus />
                            Add Purchase
                        </button>
                    )}
                    <button
                        className="pm-btn pm-btn-outline-danger"
                        onClick={toggleDeleted}
                    >
                        {showDeleted ? <IconRestore /> : <IconTrash />}
                        {showDeleted ? "Active Purchases" : "Deleted Purchases"}
                    </button>
                </div>
                <div className="pm-search">
                    <IconSearch />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search Invoice No, Ledger..."
                    />
                </div>
            </header>

            <div className="pm-table-wrap">
                {listError && <p className="pe-error">{listError}</p>}
                {loading ? (
                    <p className="pm-empty">Loading purchases...</p>
                ) : (
                    <table className="pm-table">
                        <thead>
                            <tr>
                                {renderSortableTh("Date", "date")}
                                {renderSortableTh("Invoice No.", "invoiceNo")}
                                {renderSortableTh("Ledger", "partyName")}
                                <th className="pm-amount-col">Amount</th>
                                {renderSortableTh("Inward No.", "inwardNo")}
                                <th>Status</th>
                                <th className="pm-action-col">View</th>
                                {!showDeleted && (
                                    <th className="pm-action-col">Edit</th>
                                )}
                                <th className="pm-action-col">
                                    {showDeleted ? "Restore" : "Delete"}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {visiblePurchases.map((purchase) => (
                                <tr key={purchase.id}>
                                    <td className="pm-muted">
                                        {showDate(purchase.date)}
                                    </td>
                                    <td className="pm-bold">{purchase.invoiceNo}</td>
                                    <td>
                                        <button
                                            className="pm-link"
                                            onClick={() => openView(purchase)}
                                        >
                                            {purchase.partyName}
                                        </button>
                                    </td>
                                    <td className="pm-amount-col pm-bold">
                                        {formatCurrency(purchase.totals.net)}
                                    </td>
                                    <td className="pm-muted">{purchase.inwardNo}</td>
                                    <td>
                                        <span
                                            className={`pm-status ${purchase.status.toLowerCase()}`}
                                        >
                                            {purchase.status}
                                        </span>
                                    </td>
                                    <td className="pm-action-col">
                                        <button
                                            className="pm-icon-btn"
                                            title="View"
                                            onClick={() => openView(purchase)}
                                        >
                                            <IconEye />
                                        </button>
                                    </td>
                                    {!showDeleted && (
                                        <td className="pm-action-col">
                                            <button
                                                className="pm-icon-btn"
                                                title="Edit"
                                                onClick={() => openEdit(purchase)}
                                            >
                                                <IconPencil />
                                            </button>
                                        </td>
                                    )}
                                    <td className="pm-action-col">
                                        {showDeleted ? (
                                            <>
                                                <button
                                                    className="pm-icon-btn restore"
                                                    title="Restore"
                                                    onClick={() => restorePurchase(purchase)}
                                                >
                                                    <IconRestore />
                                                </button>
                                                <button
                                                    className="pm-icon-btn danger"
                                                    title="Permanently Delete"
                                                    onClick={() =>
                                                        permanentlyDelete(purchase)
                                                    }
                                                >
                                                    <IconTrash />
                                                </button>
                                            </>
                                        ) : (
                                            <button
                                                className="pm-icon-btn danger"
                                                title="Delete"
                                                onClick={() => deletePurchase(purchase)}
                                            >
                                                <IconTrash />
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {visiblePurchases.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={showDeleted ? 8 : 9}
                                        className="pm-empty"
                                    >
                                        No purchases found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </main>
    );
}