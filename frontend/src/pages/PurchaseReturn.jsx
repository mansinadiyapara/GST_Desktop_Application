import React, { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import api from "../api/axios";
import "../css/PurchaseReturn.css";

// All Indian states and union territories
const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim",
  "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi",
  "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];

// GST rates and composition rates together
const TAX_RATES = [0, 1, 2, 3, 4, 5, 12, 18, 28];

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const round2 = (value) => Number(Number(value || 0).toFixed(2));
const round3 = (value) => Number(Number(value || 0).toFixed(3));

const today = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

// ---------- DATE HELPERS ----------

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

// ---------- ICONS ----------

const Icon = ({ children }) => (
  <svg
    width="17"
    height="17"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

const IconEye = () => (
  <Icon>
    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
);

const IconPencil = () => (
  <Icon>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
  </Icon>
);

const IconTrash = () => (
  <Icon>
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M19 6l-1 14H6L5 6" />
    <path d="M10 11v6M14 11v6" />
  </Icon>
);

const IconRestore = () => (
  <Icon>
    <path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8" />
    <path d="M3 3v5h5" />
  </Icon>
);

const IconDeleteForever = () => (
  <Icon>
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M19 6l-1 14H6L5 6" />
    <path d="M9.5 10.5l5 5M14.5 10.5l-5 5" />
  </Icon>
);

const IconCalendar = () => (
  <Icon>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </Icon>
);

// server field name -> form field
const API_FIELDS = {
  party_name: "partyLedger",
  state_of_supply: "stateOfSupply",
  return_date: "returnDate",
  debit_note_no: "debitNoteNo",
  original_invoice_no: "originalInvoiceNo",
  round_off: "roundOff",
};

const ERROR_WORDS = [
  [/debit note.*(exist|unique)/i, "debitNoteNo"],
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

// ---------- DATE INPUT ----------

function DateInput({ value, onChange, className, disabled, hasError }) {
  const [text, setText] = useState(showDate(value));
  const picker = useRef(null);

  useEffect(() => {
    setText((current) =>
      toISODate(current) === (value || "") ? current : showDate(value)
    );
  }, [value]);

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 4,
        position: "relative",
      }}
    >
      <input
        type="text"
        inputMode="numeric"
        placeholder="dd/mm/yy"
        className={className}
        value={text}
        disabled={disabled}
        style={{
          flex: 1,
          minWidth: 0,
          ...(text.length === 8 &&
            !toISODate(text) && { borderColor: "#dc2626" }),
          ...errorBorder(hasError),
        }}
        onChange={(e) => {
          const next = maskDate(e.target.value);
          setText(next);
          onChange(toISODate(next));
        }}
      />

      {!disabled && (
        <button
          type="button"
          title="Open calendar"
          style={{
            background: "none",
            border: 0,
            padding: 2,
            cursor: "pointer",
          }}
          onClick={() => picker.current?.showPicker()}
        >
          <IconCalendar />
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
          minWidth: 0,
          height: 1,
          padding: 0,
          border: 0,
          opacity: 0,
          pointerEvents: "none",
        }}
      />
    </div>
  );
}

const asList = (data) => (Array.isArray(data) ? data : data?.results || []);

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

function nextDebitNoteNumber(settings, rows) {
  const prefix = settings?.debit_note_prefix || "DN-";
  const start = 1001;

  const highest = rows.reduce((max, row) => {
    const number = parseInt(
      String(row.debitNoteNo || "").replace(/\D/g, ""),
      10
    );

    return Number.isNaN(number) ? max : Math.max(max, number);
  }, start - 1);

  return `${prefix}${String(highest + 1).padStart(4, "0")}`;
}

function calculateLine(item) {
  const taxable = Number(item.qty || 0) * Number(item.price || 0);
  const tax = taxable * (Number(item.taxRate || 0) / 100);

  return { taxable, tax, total: taxable + tax };
}

// ---------- RETURN QUANTITY LIMITS ----------

const itemKey = (name) => String(name || "").trim().toLowerCase();

function quantityLimits(purchase, returns, excludeReturnId) {
  const limits = new Map();

  purchase.items.forEach((item) => {
    const key = itemKey(item.itemName);
    const entry = limits.get(key) || { bought: 0, left: 0 };

    entry.bought = round3(entry.bought + item.qty);
    entry.left = entry.bought;
    limits.set(key, entry);
  });

  returns
    .filter(
      (r) =>
        r.id !== excludeReturnId &&
        r.form.originalInvoiceNo === purchase.inwardNo
    )
    .forEach((r) =>
      r.form.items.forEach((item) => {
        const entry = limits.get(itemKey(item.itemName));

        if (entry) {
          entry.left = Math.max(0, round3(entry.left - item.qty));
        }
      })
    );

  return limits;
}

function fromInvoice(purchase, returns) {
  const limits = quantityLimits(purchase, returns, null);

  const pool = new Map(
    [...limits].map(([key, entry]) => [key, entry.left])
  );

  const items = purchase.items.map((item) => {
    const key = itemKey(item.itemName);
    const qty = Math.min(item.qty, pool.get(key));

    pool.set(key, round3(pool.get(key) - qty));

    return {
      ...item,
      id: `p-${purchase.id}-${item.id}`,
      qty,
      returnReason: "",
    };
  });

  return {
    partyLedger: purchase.ledger || "",
    purchaseLedger: purchase.purchaseLedger || "Local Purchase",
    address: purchase.address || "",
    stateOfSupply: purchase.stateOfSupply || "Gujarat",
    originalInvoiceNo: purchase.inwardNo || "",
    supplierInvoiceNo: purchase.invoiceNo || "",
    hsnCode: purchase.hsnCode || "",
    items,
  };
}

const blankItem = () => ({
  id: `new-${Date.now()}-${Math.random()}`,
  itemName: "",
  qty: 1,
  unit: "PCS",
  price: 0,
  taxRate: 0,
  hsnCode: "",
  returnReason: "",
  sku: "",
  batch: "",
  expiry: "",
  itemRemark: "",
});

// ---------- API MAPPING ----------

const purchaseFromApi = (purchase) => ({
  id: purchase.id,
  inwardNo: purchase.inwardNo,
  invoiceDate: purchase.date,
  invoiceNo: purchase.invoiceNo,
  ledger: purchase.partyName,
  purchaseLedger: purchase.purchaseLedger,
  stateOfSupply: purchase.stateOfSupply,
  address: purchase.address || "",
  hsnCode: purchase.hsn || "",
  items: (purchase.items || []).map((item, index) => ({
    id: item.id ?? `${purchase.id}-${index}`,
    itemName: item.name,
    qty: Number(item.qty || 0),
    unit: item.unit || "PCS",
    price: Number(item.price || 0),
    taxRate: Number(item.tax || 0),
    hsnCode: item.hsn || purchase.hsn || "",
    sku: item.sku || "",
    batch: item.batch || "",
    expiry: item.expiry || "",
    itemRemark: item.item_remark || "",
  })),
});

const returnFromApi = (r) => ({
  id: r.id,
  date: r.return_date,
  originalInvoiceNo: r.original_invoice_no || "Manual",
  ledger: r.party_name,
  returnAmount: Number(r.return_amount || 0),
  debitNoteNo: r.debit_note_no,
  status: r.status || "Saved",
  deleted: r.deleted,
  form: {
    partyLedger: r.party_name,
    purchaseLedger: r.purchase_ledger || "Local Purchase",
    address: r.address || "",
    stateOfSupply: r.state_of_supply || "",
    returnDate: r.return_date,
    originalInvoiceNo: r.original_invoice_no || "",
    supplierInvoiceNo: r.supplier_invoice_no || "",
    hsnCode: r.hsn_code || "",
    debitNoteNo: r.debit_note_no,
    cash: r.cash,
    remark: r.remark || "",
    autoRoundOff: r.auto_round_off,
    roundOff: Number(r.round_off || 0),
    items: (r.items || []).map((i) => ({
      id: i.id,
      itemName: i.item_name,
      sku: i.sku || "",
      batch: i.batch || "",
      expiry: i.expiry || "",
      itemRemark: i.item_remark || "",
      qty: Number(i.qty),
      unit: i.unit || "PCS",
      price: Number(i.price),
      taxRate: Number(i.tax_rate),
      hsnCode: i.hsn_code || r.hsn_code || "",
      returnReason: i.return_reason || "",
    })),
  },
});

const returnToApi = (form, totals, roundOffValue, returnAmount) => ({
  debit_note_no: form.debitNoteNo.trim(),
  return_date: form.returnDate,
  original_invoice_no: form.originalInvoiceNo || "",
  supplier_invoice_no: form.supplierInvoiceNo || "",
  party_name: form.partyLedger.trim(),
  cash: form.cash,
  purchase_ledger: form.purchaseLedger,
  hsn_code:
    form.items.find((item) => item.itemName.trim() && item.hsnCode)?.hsnCode || "",
  address: form.address || "",
  state_of_supply: form.stateOfSupply || "",
  remark: form.remark || "",
  auto_round_off: form.autoRoundOff,
  round_off: round2(roundOffValue),
  taxable_amount: round2(totals.taxable),
  tax_amount: round2(totals.tax),
  return_amount: round2(returnAmount),
  status: "Saved",
  items: form.items
    .filter((item) => item.itemName.trim() && Number(item.qty) > 0)
    .map((item) => ({
      item_name: item.itemName.trim(),
      sku: item.sku || "",
      batch: item.batch || "",
      expiry: item.expiry || null,
      item_remark: item.itemRemark || "",
      qty: Number(item.qty || 0),
      unit: item.unit || "PCS",
      price: round2(item.price),
      tax_rate: round2(item.taxRate),
      hsn_code: item.hsnCode || "",
      return_reason: item.returnReason || "",
    })),
});

// ---------- DJANGO ERROR RESPONSE ----------

const errorText = (error, fallback) => {
  const data = error.response?.data;

  if (data && typeof data === "object") {
    return Object.entries(data)
      .map(([field, messages]) => {
        const message = Array.isArray(messages)
          ? messages
              .map((m) =>
                typeof m === "object" ? JSON.stringify(m) : m
              )
              .join(", ")
          : typeof messages === "object"
            ? JSON.stringify(messages)
            : messages;

        return field === "message" || field === "detail"
          ? message
          : `${field}: ${message}`;
      })
      .join(" | ");
  }

  return fallback;
};

// =====================================================
// PURCHASE RETURN COMPONENT
// =====================================================

export default function PurchaseReturn() {
  const [page, setPage] = useState("list");

  const [purchaseReturns, setPurchaseReturns] = useState([]);
  const [deletedReturns, setDeletedReturns] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [ledgers, setLedgers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const [showDeleted, setShowDeleted] = useState(false);

  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [invoiceSearch, setInvoiceSearch] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(null);

  const [returnSettings, setReturnSettings] = useState({
    show_sku: false,
    show_batch: false,
    show_expiry: false,
    show_remark: false,
    debit_note_prefix: "DN-",
  });

  // ---------- COMMON FORM ERROR ----------

  const showFormError = (message) => {
    setFormError(message);
    toast.error(message);
  };

  // ---------- LOAD PURCHASE RETURN LIST ----------

  const fetchReturns = async () => {
    setLoading(true);
    setListError("");

    try {
      const response = await api.get("purchase-returns/?deleted=all");
      const rows = asList(response.data).map(returnFromApi);

      setPurchaseReturns(rows.filter((row) => !row.deleted));
      setDeletedReturns(rows.filter((row) => row.deleted));
    } catch (error) {
      console.error(
        "Fetch purchase returns error:",
        error.response?.data || error
      );

      const message =
        "Unable to load purchase returns. Check that the Django API is running.";

      setListError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  // ---------- LOAD PURCHASE INVOICES ----------

  const fetchPurchases = async () => {
    try {
      const response = await api.get("purchases/");
      setPurchases(asList(response.data).map(purchaseFromApi));
    } catch (error) {
      console.error(
        "Fetch purchases error:",
        error.response?.data || error
      );

      setListError("Unable to load purchase invoices.");
      toast.error("Unable to load purchase invoices.");
    }
  };

  // ---------- LOAD LEDGERS ----------

  const fetchLedgers = async () => {
    try {
      const response = await api.get("purchase-lookups/");
      setLedgers(response.data?.ledgers || []);
    } catch (error) {
      console.error("Ledgers error:", error.response?.data || error);

      setListError("Unable to load ledgers.");
      toast.error("Unable to load ledgers.");
    }
  };

  // ---------- LOAD PURCHASE RETURN SETTINGS ----------

  const fetchReturnSettings = async () => {
    try {
      const response = await api.get("settings/purchase-return/");

      const data = response.data?.settings || response.data || {};

      setReturnSettings({
        show_sku: data.show_sku ?? false,
        show_batch: data.show_batch ?? false,
        show_expiry: data.show_expiry ?? false,
        show_remark: data.show_remark ?? false,
        debit_note_prefix: data.debit_note_prefix || "DN-",
      });
    } catch (error) {
      console.error(
        "Purchase Return settings error:",
        error.response?.data || error
      );

      toast.error("Unable to load Purchase Return settings.");
    }
  };

  useEffect(() => {
    fetchReturns();
    fetchPurchases();
    fetchLedgers();
    fetchReturnSettings();
  }, []);

  // ---------- DERIVED DATA ----------

  // Party Ledger: show only ledgers under Sundry Creditors / Sundry Debtors.
  const partyOptions = ledgers.filter((ledger) => {
    const group = groupName(ledger);
    return group === "sundry creditors" || group === "sundry debtors";
  });

  // Purchase Ledger: show only ledgers under the Purchase group.
  const purchaseLedgerOptions = ledgers.filter(
    (ledger) => groupName(ledger) === "purchase"
  );

  const visibleReturns = showDeleted
    ? deletedReturns
    : purchaseReturns;

  const filteredReturns = useMemo(() => {
    const q = search.toLowerCase();

    return visibleReturns.filter((row) =>
      [
        showDate(row.date),
        row.originalInvoiceNo,
        row.ledger,
        row.debitNoteNo,
        row.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [visibleReturns, search]);

  const filteredPurchases = useMemo(() => {
    const q = invoiceSearch.toLowerCase();

    return purchases.filter((p) => {
      const dateOk =
        (!fromDate || p.invoiceDate >= fromDate) &&
        (!toDate || p.invoiceDate <= toDate);

      const searchOk = [p.inwardNo, p.invoiceNo, p.ledger]
        .join(" ")
        .toLowerCase()
        .includes(q);

      return dateOk && searchOk;
    });
  }, [purchases, invoiceSearch, fromDate, toDate]);

  const totals = useMemo(() => {
    if (!form) {
      return { taxable: 0, tax: 0, total: 0, items: 0 };
    }

    return form.items.reduce(
      (acc, item) => {
        const line = calculateLine(item);

        acc.taxable += line.taxable;
        acc.tax += line.tax;
        acc.total += line.total;

        if (item.itemName.trim() && Number(item.qty) > 0) {
          acc.items += 1;
        }

        return acc;
      },
      { taxable: 0, tax: 0, total: 0, items: 0 }
    );
  }, [form]);

  const roundOffValue = form
    ? form.autoRoundOff
      ? Math.round(totals.total) - totals.total
      : Number(form.roundOff || 0)
    : 0;

  const returnAmount = totals.total + roundOffValue;

  const sourcePurchase =
    page === "entry" && form
      ? purchases.find((p) => p.inwardNo === form.originalInvoiceNo)
      : null;

  const limits = sourcePurchase
    ? quantityLimits(sourcePurchase, purchaseReturns, editingId)
    : null;

  const usedQty = new Map();

  const qtyErrors = (form?.items || []).map((item) => {
    const qty = Number(item.qty || 0);
    const key = itemKey(item.itemName);

    if (!limits || !key || qty <= 0) return "";

    const limit = limits.get(key);
    if (!limit) return "Item is not in this invoice";

    const used = round3((usedQty.get(key) || 0) + qty);
    usedQty.set(key, used);

    return used > limit.left
      ? `Only ${limit.left} can be returned`
      : "";
  });

  // ---------- OPEN INVOICE SELECTION ----------

  function openInvoiceSelection() {
    setShowDeleted(false);
    setFromDate("");
    setToDate("");
    setInvoiceSearch("");

    fetchPurchases();
    fetchLedgers();
    setPage("select");
  }

  // ---------- START NEW RETURN ----------

  function startReturn(purchase) {
    setFieldErrors({});
    const invoiceFields = purchase
      ? fromInvoice(purchase, purchaseReturns)
      : {
          partyLedger: "",
          purchaseLedger: "Local Purchase",
          address: "",
          stateOfSupply: "Gujarat",
          originalInvoiceNo: "",
          supplierInvoiceNo: "",
          hsnCode: "",
          items: [blankItem()],
        };

    setFormError(
      purchase && invoiceFields.items.every((item) => item.qty <= 0)
        ? "All items of this invoice are already returned."
        : ""
    );

    setEditingId(null);

    setForm({
      ...invoiceFields,
      returnDate: today(),
      debitNoteNo: nextDebitNoteNumber(
        returnSettings,
        [...purchaseReturns, ...deletedReturns]
      ),
      cash: false,
      remark: "",
      autoRoundOff: true,
      roundOff: 0,
    });

    setPage("entry");
  }

  // ---------- CHOOSE ORIGINAL INVOICE ----------

  function clearError(name) {
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  function chooseInvoice(inwardNo) {
    const purchase = purchases.find((p) => p.inwardNo === inwardNo);

    setFormError("");

    if (purchase && !editingId) {
      setFieldErrors({});
      setForm((current) => ({
        ...current,
        ...fromInvoice(purchase, purchaseReturns),
      }));
    } else {
      updateForm("originalInvoiceNo", inwardNo);
    }
  }

  // ---------- UPDATE FORM ----------

  function updateForm(field, value) {
    clearError(field);
    setFormError("");

    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function updateItem(index, field, value) {
    clearError(`${field}-${form.items[index]?.id}`);
    setFormError("");

    setForm((current) => ({
      ...current,
      items: current.items.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      ),
    }));
  }

  function addItemRow() {
    setFormError("");

    setForm((current) => ({
      ...current,
      items: [...current.items, blankItem()],
    }));
  }

  function removeItemRow(index) {
    setFormError("");

    setForm((current) => ({
      ...current,
      items: current.items.filter((_, i) => i !== index),
    }));
  }

  // ---------- SAVE PURCHASE RETURN ----------

  async function handleSaveReturn() {
    if (saving) return;

    const invalid = {};
    let firstError = "";
    const fail = (field, message) => {
        if (field) invalid[field] = true;
        firstError ||= message;
    };

    if (!form.partyLedger.trim()) {
      fail("partyLedger", "Please select or enter Party Ledger.");
    }
    if (!form.stateOfSupply) {
      fail("stateOfSupply", "Please select State of Supply.");
    }
    if (!form.returnDate) {
      fail("returnDate", "Please enter Return Date as dd/mm/yy.");
    }
    if (!form.debitNoteNo.trim()) {
      fail("debitNoteNo", "Please enter Debit Note Number.");
    }

    if (
      !form.items.some((item) => item.itemName.trim() && Number(item.qty) > 0)
    ) {
      const row = form.items.find((item) => item.itemName.trim()) || form.items[0];

      fail(
        row && `${row.itemName.trim() ? "qty" : "itemName"}-${row.id}`,
        "Add at least one item with return quantity greater than zero."
      );
    }

    form.items.forEach((item, index) => {
      if (!item.itemName.trim()) return;

      if (item.hsnCode && !/^(\d{4}|\d{6}|\d{8})$/.test(item.hsnCode)) {
        fail(
          `hsnCode-${item.id}`,
          `HSN Code of ${item.itemName} must be 4, 6 or 8 digits.`
        );
      }
      if (Number(item.qty) < 0) {
        fail(`qty-${item.id}`, `Quantity of ${item.itemName} cannot be negative.`);
      }
      if (Number(item.price) < 0) {
        fail(`price-${item.id}`, `Price of ${item.itemName} cannot be negative.`);
      }
      if (qtyErrors[index]) {
        fail(
          `qty-${item.id}`,
          `Row ${index + 1} (${item.itemName}): ${qtyErrors[index]}.`
        );
      }
    });

    setFieldErrors(invalid);
    if (firstError) {
      showFormError(firstError);
      return;
    }

    const payload = returnToApi(
      form,
      totals,
      roundOffValue,
      returnAmount
    );

    setSaving(true);
    setFormError("");

    try {
      if (editingId) {
        await api.put(
          `purchase-returns/${editingId}/`,
          payload
        );
      } else {
        await api.post("purchase-returns/", payload);
      }

      await fetchReturns();

      toast.success(
        editingId
          ? "Purchase return updated successfully."
          : "Purchase return saved successfully."
      );

      backToList();
    } catch (error) {
      console.error(
        "Save purchase return error:",
        error.response?.data || error
      );

      const message = errorText(
        error,
        "Unable to save purchase return. Please check the server and try again."
      );

      setFieldErrors(serverFieldErrors(message));
      setFormError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  // ---------- EDIT RETURN ----------

  function editReturn(row) {
    setFieldErrors({});
    setEditingId(row.id);
    setFormError("");

    setForm({
      ...row.form,
      items: row.form.items.map((item) => ({ ...item })),
    });

    setPage("entry");
  }

  // ---------- VIEW RETURN ----------

  function viewReturn(row) {
    setFieldErrors({});
    setEditingId(null);
    setFormError("");

    setForm({
      ...row.form,
      items: row.form.items.map((item) => ({ ...item })),
    });

    setPage("view");
  }

  // ---------- DELETE RETURN ----------

  async function deleteReturn(row) {
    if (
      !window.confirm(
        `Move debit note ${row.debitNoteNo} to Deleted Returns?`
      )
    ) {
      return;
    }

    try {
      await api.delete(`purchase-returns/${row.id}/`);
      await fetchReturns();

      toast.success("Purchase return moved to Deleted Returns.");
    } catch (error) {
      console.error(
        "Delete purchase return error:",
        error.response?.data || error
      );

      const message = errorText(
        error,
        "Unable to delete this purchase return."
      );

      setListError(message);
      toast.error(message);
    }
  }

  // ---------- RESTORE RETURN ----------

  async function restoreReturn(row) {
    try {
      await api.post(`purchase-returns/${row.id}/restore/`);

      await fetchReturns();

      toast.success("Purchase return restored successfully.");
    } catch (error) {
      console.error(
        "Restore purchase return error:",
        error.response?.data || error
      );

      const message = errorText(
        error,
        "Unable to restore this purchase return."
      );

      setListError(message);
      toast.error(message);
    }
  }

  // ---------- PERMANENT DELETE ----------

  async function permanentlyDeleteReturn(row) {
    if (
      !window.confirm(
        `Permanently delete debit note ${row.debitNoteNo}? This cannot be undone.`
      )
    ) {
      return;
    }

    try {
      await api.delete(
        `purchase-returns/${row.id}/permanent-delete/`
      );

      await fetchReturns();

      toast.success("Purchase return permanently deleted.");
    } catch (error) {
      console.error(
        "Permanent delete error:",
        error.response?.data || error
      );

      const message = errorText(
        error,
        "Unable to permanently delete this purchase return."
      );

      setListError(message);
      toast.error(message);
    }
  }

  // ---------- BACK TO LIST ----------

  function backToList() {
    setPage("list");
    setForm(null);
    setEditingId(null);
    setFormError("");
  }

  function goBack() {
    if (page === "entry" && !editingId) {
      setForm(null);
      setFormError("");
      setPage("select");
    } else {
      backToList();
    }
  }

  // ---------- F2 = SAVE ----------

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "F2" && page === "entry") {
        event.preventDefault();
        handleSaveReturn();
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // ---------- ENTER = NEXT FIELD ----------

  function handleEnterKey(e) {
    const current = e.target;

    // buttons keep their normal Enter, Shift+Enter makes a new line
    if (e.key !== "Enter" || e.shiftKey) return;
    if (!current.matches("input, select, textarea")) return;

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

    // Enter on an empty item box = items are finished, go to Remark
    if (current.matches(".pr-item-name") && !current.value) {
      next = fields.find((field) => field.closest(".pr-remark"));
    }

    if (next) {
      next.focus();
      next.select?.();
    } else {
      e.currentTarget.querySelector(".pr-save")?.focus();
    }
  }

  // ---------- SELECT PURCHASE INVOICE SCREEN ----------

  if (page === "select") {
    return (
      <div className="pr-app">
        <div className="pr-page-heading">
          <button
            className="pr-btn pr-btn-light"
            onClick={backToList}
          >
            ← Back
          </button>

          <h2>Select Purchase Invoice to Return</h2>

          <button
            className="pr-btn pr-btn-outline"
            onClick={() => startReturn(null)}
          >
            + Skip / Manual Return
          </button>
        </div>

        <div className="pr-filter-row">
          <label>
            From Date
            <DateInput value={fromDate} onChange={setFromDate} />
          </label>

          <label>
            To Date
            <DateInput value={toDate} onChange={setToDate} />
          </label>

          <label className="pr-search-wide">
            Search Ledger / Invoice No.
            <input
              value={invoiceSearch}
              onChange={(e) => setInvoiceSearch(e.target.value)}
              placeholder="Search..."
            />
          </label>
        </div>

        <div className="pr-table-wrap">
          <table className="pr-table">
            <thead>
              <tr>
                <th>Inward No.</th>
                <th>Inv Date</th>
                <th>Invoice No.</th>
                <th>Ledger (Cr. Side)</th>
                <th>Taxable Amt</th>
                <th>Tax Amt</th>
                <th>Final Amount</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredPurchases.map((purchase) => {
                const subtotal = purchase.items.reduce(
                  (sum, item) => sum + calculateLine(item).taxable,
                  0
                );

                const tax = purchase.items.reduce(
                  (sum, item) => sum + calculateLine(item).tax,
                  0
                );

                return (
                  <tr key={purchase.id}>
                    <td>{purchase.inwardNo}</td>
                    <td>{showDate(purchase.invoiceDate)}</td>
                    <td>
                      <strong>{purchase.invoiceNo}</strong>
                    </td>
                    <td className="pr-link">{purchase.ledger}</td>
                    <td>₹ {money(subtotal)}</td>
                    <td>₹ {money(tax)}</td>
                    <td>
                      <strong>₹ {money(subtotal + tax)}</strong>
                    </td>
                    <td>
                      <button
                        className="pr-btn pr-btn-primary"
                        onClick={() => startReturn(purchase)}
                      >
                        Create Return →
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredPurchases.length === 0 && (
                <tr>
                  <td colSpan="8" className="pr-empty">
                    No purchase invoices found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ---------- ENTRY / VIEW SCREEN ----------

  if (page === "entry" || page === "view") {
    const readOnly = page === "view";

    return (
      <div className="pr-app" onKeyDown={handleEnterKey}>
        <div className="pr-entry-heading">
          <button
            type="button"
            className="pr-btn pr-btn-light"
            onClick={goBack}
          >
            ← Back
          </button>

          <h2>Purchase Return Entry</h2>

          <label className="pr-cash-toggle">
            <input
              type="checkbox"
              checked={form.cash}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("cash", e.target.checked)
              }
            />
            Cash
          </label>

          <div className="pr-debit-note">
            <span>DEBIT NOTE NO</span>
            <input
              value={form.debitNoteNo}
              style={errorBorder(fieldErrors.debitNoteNo)}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("debitNoteNo", e.target.value)
              }
            />
          </div>
        </div>

        <div className="pr-form-grid">
          <label>
            Party Ledger *
            <select
              value={form.partyLedger}
              disabled={readOnly}
              style={errorBorder(fieldErrors.partyLedger)}
              onChange={(e) =>
                updateForm("partyLedger", e.target.value)
              }
            >
              <option value="">Select party ledger</option>

              {partyOptions.map((l) => (
                <option key={l.id} value={l.name}>
                  {l.name}
                </option>
              ))}

              {form.partyLedger &&
                !partyOptions.some((l) => l.name === form.partyLedger) && (
                  <option value={form.partyLedger}>
                    {form.partyLedger}
                  </option>
                )}
            </select>

            {!readOnly && partyOptions.length === 0 && (
              <small style={{ color: "#dc2626" }}>
                No ledger found under Sundry Creditors or Sundry Debtors.
              </small>
            )}
          </label>

          <label>
            Purchase Ledger *
            <select
              value={form.purchaseLedger}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("purchaseLedger", e.target.value)
              }
            >
              <option value="">Select Purchase Ledger</option>

              {purchaseLedgerOptions.map((ledger) => (
                <option key={ledger.id} value={ledger.name}>
                  {ledger.name}
                </option>
              ))}

              {form.purchaseLedger &&
                !purchaseLedgerOptions.some(
                  (ledger) => ledger.name === form.purchaseLedger
                ) && (
                  <option value={form.purchaseLedger}>
                    {form.purchaseLedger}
                  </option>
                )}
            </select>

            {!readOnly && purchaseLedgerOptions.length === 0 && (
              <small style={{ color: "#dc2626" }}>
                No ledger found under Purchase group.
              </small>
            )}
          </label>

          <label className="pr-span-1">
            Address / Contact Info
            <input
              value={form.address}
              disabled={readOnly}
              onChange={(e) =>
                updateForm("address", e.target.value)
              }
              placeholder="Address / Contact Info"
            />
          </label>

          <label>
            State of Supply *
            <select
              value={form.stateOfSupply}
              disabled={readOnly}
              style={errorBorder(fieldErrors.stateOfSupply)}
              onChange={(e) =>
                updateForm("stateOfSupply", e.target.value)
              }
            >
              <option value="">Select State...</option>

              {STATES.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </label>

          <label>
            Return Date *
            <DateInput
              value={form.returnDate}
              hasError={fieldErrors.returnDate}
              disabled={readOnly}
              onChange={(value) => updateForm("returnDate", value)}
            />
          </label>

          <label>
            Original Invoice No. *
            <select
              value={form.originalInvoiceNo}
              disabled={readOnly}
              style={errorBorder(fieldErrors.originalInvoiceNo)}
              onChange={(e) => chooseInvoice(e.target.value)}
            >
              <option value="">Select Original Invoice</option>

              {purchases.map((p) => (
                <option key={p.id} value={p.inwardNo}>
                  {p.inwardNo} - {p.invoiceNo}
                </option>
              ))}

              {form.originalInvoiceNo &&
                !purchases.some(
                  (p) => p.inwardNo === form.originalInvoiceNo
                ) && (
                  <option value={form.originalInvoiceNo}>
                    {form.originalInvoiceNo}
                  </option>
                )}
            </select>
          </label>
        </div>

        {/* ITEM GRID */}

        <div className="pr-table-wrap pr-items-wrap">
          <table className="pr-table pr-items-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Item Name</th>

                {returnSettings.show_sku && <th>SKU</th>}
                {returnSettings.show_batch && <th>Batch</th>}
                {returnSettings.show_expiry && <th>Expiry</th>}
                {returnSettings.show_remark && <th>Item Remark</th>}

                <th>HSN Code</th>
                {limits && <th>Purchased Qty</th>}
                {limits && <th>Can Return</th>}
                <th>Return Qty</th>
                <th>Unit</th>
                <th>Price/Unit</th>
                <th>Tax %</th>
                <th>Tax Amt</th>
                <th>Amount</th>

                {!readOnly && <th>Remove</th>}
              </tr>
            </thead>

            <tbody>
              {form.items.map((item, index) => {
                const line = calculateLine(item);
                const limit = limits?.get(itemKey(item.itemName));

                const rowRates = TAX_RATES.includes(Number(item.taxRate))
                  ? TAX_RATES
                  : [...TAX_RATES, Number(item.taxRate)];

                return (
                  <tr key={item.id}>
                    <td>{index + 1}</td>

                    <td>
                      <input
                        className="pr-cell-input pr-item-name"
                        value={item.itemName}
                        style={errorBorder(fieldErrors[`itemName-${item.id}`])}
                        disabled={readOnly}
                        onChange={(e) =>
                          updateItem(index, "itemName", e.target.value)
                        }
                        placeholder="Search Item..."
                      />
                    </td>

                    {returnSettings.show_sku && (
                      <td>
                        <input
                          className="pr-cell-input"
                          value={item.sku || ""}
                          disabled={readOnly}
                          onChange={(e) =>
                            updateItem(index, "sku", e.target.value)
                          }
                        />
                      </td>
                    )}

                    {returnSettings.show_batch && (
                      <td>
                        <input
                          className="pr-cell-input"
                          value={item.batch || ""}
                          disabled={readOnly}
                          onChange={(e) =>
                            updateItem(index, "batch", e.target.value)
                          }
                        />
                      </td>
                    )}

                    {returnSettings.show_expiry && (
                      <td>
                        <DateInput
                          className="pr-cell-input"
                          value={item.expiry || ""}
                          disabled={readOnly}
                          onChange={(value) =>
                            updateItem(index, "expiry", value)
                          }
                        />
                      </td>
                    )}

                    {returnSettings.show_remark && (
                      <td>
                        <input
                          className="pr-cell-input"
                          value={item.itemRemark || ""}
                          disabled={readOnly}
                          onChange={(e) =>
                            updateItem(index, "itemRemark", e.target.value)
                          }
                        />
                      </td>
                    )}

                    <td>
                      <input
                        className="pr-cell-input"
                        inputMode="numeric"
                        maxLength="8"
                        placeholder="HSN"
                        style={{
                          width: 100,
                          ...errorBorder(fieldErrors[`hsnCode-${item.id}`]),
                        }}
                        value={item.hsnCode || ""}
                        disabled={readOnly}
                        onChange={(e) =>
                          updateItem(
                            index,
                            "hsnCode",
                            e.target.value.replace(/\D/g, "")
                          )
                        }
                      />
                    </td>

                    {limits && <td>{limit ? limit.bought : "—"}</td>}
                    {limits && <td>{limit ? limit.left : "—"}</td>}

                    <td>
                      <input
                        className="pr-cell-input pr-number"
                        type="number"
                        min="0"
                        step="0.001"
                        max={limit?.left}
                        value={item.qty}
                        disabled={readOnly}
                        style={errorBorder(
                          qtyErrors[index] || fieldErrors[`qty-${item.id}`]
                        )}
                        onChange={(e) =>
                          updateItem(index, "qty", e.target.value)
                        }
                      />

                      {qtyErrors[index] && (
                        <small
                          style={{
                            display: "block",
                            color: "#dc2626",
                          }}
                        >
                          {qtyErrors[index]}
                        </small>
                      )}
                    </td>

                    <td>
                      <input
                        className="pr-cell-input pr-unit"
                        value={item.unit}
                        disabled={readOnly}
                        onChange={(e) =>
                          updateItem(index, "unit", e.target.value)
                        }
                      />
                    </td>

                    <td>
                      <input
                        className="pr-cell-input pr-number"
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.price}
                        style={errorBorder(fieldErrors[`price-${item.id}`])}
                        disabled={readOnly}
                        onChange={(e) =>
                          updateItem(index, "price", e.target.value)
                        }
                      />
                    </td>

                    <td>
                      <select
                        className="pr-cell-input"
                        value={Number(item.taxRate)}
                        disabled={readOnly}
                        onChange={(e) =>
                          updateItem(
                            index,
                            "taxRate",
                            Number(e.target.value)
                          )
                        }
                      >
                        {rowRates.map((rate) => (
                          <option key={rate} value={rate}>
                            {rate}%
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="pr-muted-number">
                      {money(line.tax)}
                    </td>

                    <td className="pr-red-number">
                      {money(line.total)}
                    </td>

                    {!readOnly && (
                      <td>
                        <button
                          className="pr-icon-btn"
                          title="Remove item"
                          onClick={() => removeItemRow(index)}
                        >
                          ×
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!readOnly && (
          <button className="pr-add-line" onClick={addItemRow}>
            + Add Item
          </button>
        )}

        <div className="pr-bottom-panel">
          <label className="pr-remark">
            Overall Return Remark
            <textarea
              value={form.remark}
              disabled={readOnly}
              onChange={(e) => updateForm("remark", e.target.value)}
              placeholder="Add generic transaction details..."
            />
          </label>

          <div className="pr-totals">
            <div>
              <span>Total Items:</span>
              <strong>{totals.items}</strong>
            </div>

            <div>
              <span>Total Taxable:</span>
              <strong>{money(totals.taxable)}</strong>
            </div>

            <div>
              <span>Total Tax:</span>
              <strong>{money(totals.tax)}</strong>
            </div>

            <div className="pr-round-row">
              <label>
                <input
                  type="checkbox"
                  checked={form.autoRoundOff}
                  disabled={readOnly}
                  onChange={(e) =>
                    updateForm("autoRoundOff", e.target.checked)
                  }
                />
                Auto Round-Off:
              </label>

              <input
                type="number"
                step="0.01"
                style={errorBorder(fieldErrors.roundOff)}
                value={
                  form.autoRoundOff
                    ? roundOffValue.toFixed(2)
                    : form.roundOff
                }
                disabled={readOnly || form.autoRoundOff}
                onChange={(e) =>
                  updateForm("roundOff", e.target.value)
                }
              />
            </div>

            <div className="pr-grand-total">
              <span>Return Amount:</span>
              <strong>− ₹ {money(returnAmount)}</strong>
            </div>

            <small>Includes ₹{money(totals.tax)} tax</small>
          </div>
        </div>

        {formError && (
          <p
            className="pr-error"
            style={{ color: "#dc2626", margin: "8px 0" }}
          >
            {formError}
          </p>
        )}

        <div className="pr-footer-actions">
          <button
            className="pr-btn pr-btn-light"
            onClick={backToList}
          >
            Cancel
          </button>

          {!readOnly && (
            <button
              className="pr-btn pr-btn-primary pr-save"
              onClick={handleSaveReturn}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save (F2)"}
            </button>
          )}

          {readOnly && (
            <button
              className="pr-btn pr-btn-primary"
              onClick={backToList}
            >
              Close
            </button>
          )}
        </div>
      </div>
    );
  }

  // ---------- PURCHASE RETURN LIST ----------

  return (
    <div className="pr-app">
      <div className="pr-list-heading">
        <h2>
          {showDeleted
            ? "Deleted Purchase Returns"
            : "Purchase Return Master"}
        </h2>

        <button
          className="pr-btn pr-btn-primary"
          onClick={openInvoiceSelection}
        >
          ＋ Add Return
        </button>

        <button
          className="pr-btn pr-btn-light"
          onClick={() => setShowDeleted((v) => !v)}
        >
          ▣ {showDeleted ? "Active Returns" : "Deleted Returns"}
        </button>

        <input
          className="pr-list-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search Debit Note, Ledger..."
        />
      </div>

      {listError && (
        <p
          className="pr-error"
          style={{ color: "#dc2626", margin: "8px 0" }}
        >
          {listError}
        </p>
      )}

      <div className="pr-table-wrap">
        {loading ? (
          <p className="pr-empty">
            Loading purchase returns...
          </p>
        ) : (
          <table className="pr-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Orig. Inv No.</th>
                <th>Ledger</th>
                <th>Return Amount</th>
                <th>Debit Note No.</th>
                <th>Status</th>
                <th>View</th>
                <th>Edit</th>
                <th>{showDeleted ? "Restore" : "Delete"}</th>
              </tr>
            </thead>

            <tbody>
              {filteredReturns.map((row) => (
                <tr key={row.id}>
                  <td>{showDate(row.date)}</td>
                  <td>{row.originalInvoiceNo}</td>
                  <td>{row.ledger}</td>

                  <td className="pr-red-number">
                    − ₹ {money(row.returnAmount)}
                  </td>

                  <td>{row.debitNoteNo}</td>

                  <td>
                    <span className="pr-status">
                      {row.status}
                    </span>
                  </td>

                  <td>
                    <button
                      className="pr-text-btn"
                      title="View"
                      aria-label="View"
                      onClick={() => viewReturn(row)}
                    >
                      <IconEye />
                    </button>
                  </td>

                  <td>
                    {!showDeleted && (
                      <button
                        className="pr-text-btn"
                        title="Edit"
                        aria-label="Edit"
                        onClick={() => editReturn(row)}
                      >
                        <IconPencil />
                      </button>
                    )}
                  </td>

                  <td>
                    {showDeleted ? (
                      <>
                        <button
                          className="pr-text-btn"
                          title="Restore"
                          aria-label="Restore"
                          onClick={() => restoreReturn(row)}
                        >
                          <IconRestore />
                        </button>

                        <button
                          className="pr-text-btn pr-danger"
                          title="Delete Forever"
                          aria-label="Delete Forever"
                          onClick={() =>
                            permanentlyDeleteReturn(row)
                          }
                        >
                          <IconDeleteForever />
                        </button>
                      </>
                    ) : (
                      <button
                        className="pr-text-btn pr-danger"
                        title="Delete"
                        aria-label="Delete"
                        onClick={() => deleteReturn(row)}
                      >
                        <IconTrash />
                      </button>
                    )}
                  </td>
                </tr>
              ))}

              {filteredReturns.length === 0 && (
                <tr>
                  <td colSpan="9" className="pr-empty">
                    {showDeleted
                      ? "No deleted purchase returns found."
                      : "No purchase returns found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}