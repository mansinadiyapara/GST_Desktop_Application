
import React, { useMemo, useState } from "react";
import "../css/ExpenseMaster.css";

const INITIAL_EXPENSES = [
  {
    id: 1,
    date: "2026-12-10",
    voucherNo: "EXP-001",
    expenseLedger: "Office Rent",
    party: "ABC Properties",
    paymentMode: "Bank",
    refNo: "BANK001",
    amount: 15000,
    status: "Paid",
    remarks: "December office rent",
    deleted: false,
  },
  {
    id: 2,
    date: "2026-12-09",
    voucherNo: "EXP-002",
    expenseLedger: "Electricity Expense",
    party: "Electricity Department",
    paymentMode: "Cash",
    refNo: "CASH002",
    amount: 2500,
    status: "Paid",
    remarks: "Electricity bill",
    deleted: false,
  },
  {
    id: 3,
    date: "2026-12-08",
    voucherNo: "EXP-003",
    expenseLedger: "Internet Expense",
    party: "Internet Provider",
    paymentMode: "UPI",
    refNo: "UPI003",
    amount: 1200,
    status: "Pending",
    remarks: "Monthly internet bill",
    deleted: false,
  },
];

const EMPTY_FORM = {
  date: new Date().toISOString().slice(0, 10),
  voucherNo: "",
  expenseLedger: "",
  party: "",
  paymentMode: "Cash",
  refNo: "",
  amount: "",
  status: "Paid",
  remarks: "",
};

const EXPENSE_LEDGERS = [
  "Office Rent",
  "Electricity Expense",
  "Internet Expense",
  "Telephone Expense",
  "Travel Expense",
  "Salary Expense",
  "Office Maintenance",
  "Printing & Stationery",
  "Advertisement Expense",
  "Transportation Expense",
  "Other Expenses",
];

function ExpenseEntry({
  form,
  setForm,
  onSave,
  onCancel,
  viewOnly,
  error,
  editMode,
}) {
  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="ex-entry-page">
      <div className="ex-entry-header">
        <div>
          <h2>
            {viewOnly
              ? "View Expense"
              : editMode
              ? "Edit Expense"
              : "New Expense"}
          </h2>
          <p>Manage your business expense details</p>
        </div>

        <button className="ex-btn ex-btn-light" onClick={onCancel}>
          Back to Expenses
        </button>
      </div>

      <div className="ex-form-card">
        <div className="ex-section-title">Expense Information</div>

        <div className="ex-form-grid">
          <label>
            Expense Date *
            <input
              type="date"
              value={form.date}
              disabled={viewOnly}
              onChange={(e) => updateField("date", e.target.value)}
            />
          </label>

          <label>
            Voucher Number
            <input
              type="text"
              value={form.voucherNo}
              placeholder="Auto generated"
              disabled
            />
          </label>

          <label>
            Expense Ledger *
            <select
              value={form.expenseLedger}
              disabled={viewOnly}
              onChange={(e) => updateField("expenseLedger", e.target.value)}
            >
              <option value="">Select Expense Ledger</option>
              {EXPENSE_LEDGERS.map((ledger) => (
                <option key={ledger} value={ledger}>
                  {ledger}
                </option>
              ))}
            </select>
          </label>

          <label>
            Party / Vendor Name
            <input
              type="text"
              value={form.party}
              placeholder="Enter party or vendor name"
              disabled={viewOnly}
              onChange={(e) => updateField("party", e.target.value)}
            />
          </label>

          <label>
            Payment Mode *
            <select
              value={form.paymentMode}
              disabled={viewOnly}
              onChange={(e) => updateField("paymentMode", e.target.value)}
            >
              <option value="Cash">Cash</option>
              <option value="Bank">Bank</option>
              <option value="UPI">UPI</option>
              <option value="Cheque">Cheque</option>
              <option value="Credit">Credit</option>
            </select>
          </label>

          <label>
            Reference Number
            <input
              type="text"
              value={form.refNo}
              placeholder="Enter transaction reference"
              disabled={viewOnly}
              onChange={(e) => updateField("refNo", e.target.value)}
            />
          </label>

          <label>
            Amount (₹) *
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.amount}
              placeholder="Enter amount"
              disabled={viewOnly}
              onChange={(e) => updateField("amount", e.target.value)}
            />
          </label>

          <label>
            Payment Status
            <select
              value={form.status}
              disabled={viewOnly}
              onChange={(e) => updateField("status", e.target.value)}
            >
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
            </select>
          </label>
        </div>

        <label className="ex-remarks">
          Remarks
          <textarea
            rows="4"
            value={form.remarks}
            placeholder="Enter expense description or remarks"
            disabled={viewOnly}
            onChange={(e) => updateField("remarks", e.target.value)}
          />
        </label>

        {error && <div className="ex-error">{error}</div>}

        <div className="ex-form-footer">
          <div className="ex-amount-preview">
            Total Amount:{" "}
            <strong>
              ₹
              {Number(form.amount || 0).toLocaleString("en-IN", {
                minimumFractionDigits: 2,
              })}
            </strong>
          </div>

          <div className="ex-form-actions">
            <button className="ex-btn ex-btn-light" onClick={onCancel}>
              Cancel
            </button>

            {!viewOnly && (
              <button className="ex-btn ex-btn-primary" onClick={onSave}>
                {editMode ? "Update Expense" : "Save Expense"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ExpenseMaster() {
  const [expenses, setExpenses] = useState(INITIAL_EXPENSES);
  const [activeView, setActiveView] = useState("list");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [viewOnly, setViewOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [showDeleted, setShowDeleted] = useState(false);

  const activeExpenses = useMemo(() => {
    return expenses.filter((item) => {
      const matchesDeleted = showDeleted ? item.deleted : !item.deleted;

      const searchText = [
        item.voucherNo,
        item.expenseLedger,
        item.party,
        item.paymentMode,
        item.refNo,
        item.status,
      ]
        .join(" ")
        .toLowerCase();

      return matchesDeleted && searchText.includes(search.toLowerCase());
    });
  }, [expenses, search, showDeleted]);

  const totalAmount = activeExpenses.reduce(
    (total, item) => total + Number(item.amount || 0),
    0
  );

  const createNew = () => {
    const nextNumber =
      Math.max(0, ...expenses.map((item) => item.id)) + 1;

    setForm({
      ...EMPTY_FORM,
      date: new Date().toISOString().slice(0, 10),
      voucherNo: `EXP-${String(nextNumber).padStart(3, "0")}`,
    });

    setEditingId(null);
    setViewOnly(false);
    setError("");
    setActiveView("form");
  };

  const editExpense = (expense) => {
    setForm({ ...expense, amount: String(expense.amount) });
    setEditingId(expense.id);
    setViewOnly(false);
    setError("");
    setActiveView("form");
  };

  const viewExpense = (expense) => {
    setForm({ ...expense, amount: String(expense.amount) });
    setEditingId(expense.id);
    setViewOnly(true);
    setError("");
    setActiveView("form");
  };

  const saveExpense = () => {
    if (!form.date || !form.expenseLedger || !form.amount) {
      setError("Please fill in Expense Date, Expense Ledger and Amount.");
      return;
    }

    if (Number(form.amount) <= 0) {
      setError("Amount must be greater than zero.");
      return;
    }

    if (editingId) {
      setExpenses((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? { ...item, ...form, amount: Number(form.amount) }
            : item
        )
      );
    } else {
      const nextId =
        Math.max(0, ...expenses.map((item) => item.id)) + 1;

      setExpenses((prev) => [
        {
          ...form,
          id: nextId,
          voucherNo: form.voucherNo || `EXP-${String(nextId).padStart(3, "0")}`,
          amount: Number(form.amount),
          deleted: false,
        },
        ...prev,
      ]);
    }

    setActiveView("list");
    setError("");
  };

  const deleteExpense = (id) => {
    if (!window.confirm("Are you sure you want to delete this expense?")) {
      return;
    }

    setExpenses((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, deleted: true } : item
      )
    );
  };

  const restoreExpense = (id) => {
    setExpenses((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, deleted: false } : item
      )
    );
  };

  const permanentDelete = (id) => {
    if (!window.confirm("Permanently delete this expense? This cannot be undone.")) {
      return;
    }

    setExpenses((prev) => prev.filter((item) => item.id !== id));
  };

  const closeForm = () => {
    setActiveView("list");
    setError("");
  };

  if (activeView === "form") {
    return (
      <div className="ex-app">
        <ExpenseEntry
          form={form}
          setForm={setForm}
          onSave={saveExpense}
          onCancel={closeForm}
          viewOnly={viewOnly}
          error={error}
          editMode={Boolean(editingId)}
        />
      </div>
    );
  }

  return (
    <div className="ex-app">
      <div className="ex-toolbar">
        <h2>Expense Master</h2>

        {!showDeleted && (
          <button className="ex-btn ex-btn-primary" onClick={createNew}>
            <span>＋</span> New Expense
          </button>
        )}

        <button
          className="ex-btn ex-btn-deleted"
          onClick={() => {
            setShowDeleted(!showDeleted);
            setSearch("");
          }}
        >
          {showDeleted ? "← Active Expenses" : "▤ Deleted Expenses"}
        </button>

        <input
          className="ex-search"
          type="search"
          placeholder="Search Voucher No, Ledger, Party..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="ex-summary">
        <span>
          {showDeleted ? "Deleted Expenses" : "Total Expenses"}:{" "}
          <strong>{activeExpenses.length}</strong>
        </span>

        <span>
          Total Amount:{" "}
          <strong>
            ₹
            {totalAmount.toLocaleString("en-IN", {
              minimumFractionDigits: 2,
            })}
          </strong>
        </span>
      </div>

      <div className="ex-table-wrap">
        <table className="ex-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Voucher No.</th>
              <th>Expense Ledger</th>
              <th>Party / Vendor</th>
              <th>Payment Mode</th>
              <th>Ref No.</th>
              <th>Amount</th>
              <th>Status</th>
              <th>View</th>
              {!showDeleted && <th>Edit</th>}
              {showDeleted ? (
                <>
                  <th>Restore</th>
                  <th>Delete</th>
                </>
              ) : (
                <th>Delete</th>
              )}
            </tr>
          </thead>

          <tbody>
            {activeExpenses.length > 0 ? (
              activeExpenses.map((expense) => (
                <tr key={expense.id}>
                  <td>{expense.date}</td>
                  <td>{expense.voucherNo}</td>
                  <td>{expense.expenseLedger}</td>
                  <td>{expense.party || "-"}</td>
                  <td>{expense.paymentMode}</td>
                  <td>{expense.refNo || "-"}</td>
                  <td className="ex-amount">
                    ₹
                    {Number(expense.amount).toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                  <td>
                    <span
                      className={`ex-status ${
                        expense.status === "Paid" ? "paid" : "pending"
                      }`}
                    >
                      {expense.status}
                    </span>
                  </td>

                  <td>
                    <button
                      className="ex-action"
                      onClick={() => viewExpense(expense)}
                    >
                      View
                    </button>
                  </td>

                  {!showDeleted && (
                    <td>
                      <button
                        className="ex-action"
                        onClick={() => editExpense(expense)}
                      >
                        Edit
                      </button>
                    </td>
                  )}

                  {showDeleted ? (
                    <>
                      <td>
                        <button
                          className="ex-action ex-restore"
                          onClick={() => restoreExpense(expense.id)}
                        >
                          Restore
                        </button>
                      </td>
                      <td>
                        <button
                          className="ex-action ex-delete"
                          onClick={() => permanentDelete(expense.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </>
                  ) : (
                    <td>
                      <button
                        className="ex-action ex-delete"
                        onClick={() => deleteExpense(expense.id)}
                      >
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="12" className="ex-empty">
                  {showDeleted
                    ? "No deleted expenses found"
                    : "No expenses found"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
