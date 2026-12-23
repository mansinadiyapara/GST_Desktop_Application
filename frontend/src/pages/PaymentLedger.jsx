import React, { useEffect, useMemo, useState } from "react";
import "../css/PaymentLedger.css";

const PAYMENT_API = "http://127.0.0.1:8000/payment";
const RECEIPT_API = "http://127.0.0.1:8000/receipt";

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// Login token and opened company
const authHeaders = () => {
  const token = localStorage.getItem("access");
  const company = JSON.parse(localStorage.getItem("openedCompany") || "null");

  return {
    ...(token && { Authorization: `Bearer ${token}` }),
    ...(company && { "X-Company-ID": String(company.id) }),
  };
};

async function apiRequest(url) {
  const response = await fetch(url, { headers: authHeaders() });
  const contentType = response.headers.get("content-type");

  if (!contentType || !contentType.includes("application/json")) {
    throw new Error(`Invalid API response: ${url}`);
  }

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "API request failed.");
  }

  return data;
}

export default function PaymentLedger() {
  const [ledgers, setLedgers] = useState([]);
  const [ledgerId, setLedgerId] = useState("");
  const [paymentStatement, setPaymentStatement] = useState(null);
  const [receiptStatement, setReceiptStatement] = useState(null);

  const [loadingLedgers, setLoadingLedgers] = useState(false);
  const [loadingStatement, setLoadingStatement] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    loadLedgers();
  }, []);

  useEffect(() => {
    if (ledgerId) {
      loadCombinedStatement(ledgerId);
    } else {
      setPaymentStatement(null);
      setReceiptStatement(null);
    }
  }, [ledgerId]);

  async function loadLedgers() {
    setLoadingLedgers(true);
    setError("");

    try {
      const [paymentData, receiptData] = await Promise.all([
        apiRequest(`${PAYMENT_API}/masters/`),
        apiRequest(`${RECEIPT_API}/masters/`),
      ]);

      const paymentLedgers =
        paymentData.allLedgers || paymentData.ledgers || [];

      const receiptLedgers =
        receiptData.allLedgers || receiptData.ledgers || [];

      // Combine and remove duplicate ledger IDs
      const combined = [
        ...paymentLedgers,
        ...receiptLedgers,
      ];

      const uniqueLedgers = Array.from(
        new Map(
          combined.map((ledger) => [
            String(ledger.id),
            ledger,
          ])
        ).values()
      );

      setLedgers(uniqueLedgers);

      if (uniqueLedgers.length > 0) {
        setLedgerId(String(uniqueLedgers[0].id));
      } else {
        setLedgerId("");
        setError("No active ledgers found.");
      }
    } catch (err) {
      setLedgers([]);
      setError(err.message || "Unable to load ledgers.");
    } finally {
      setLoadingLedgers(false);
    }
  }

  async function loadCombinedStatement(id) {
    setLoadingStatement(true);
    setError("");

    try {
      const [paymentData, receiptData] = await Promise.all([
        apiRequest(`${PAYMENT_API}/ledger/${id}/`),
        apiRequest(`${RECEIPT_API}/ledger/${id}/`),
      ]);

      setPaymentStatement(paymentData);
      setReceiptStatement(receiptData);
    } catch (err) {
      setPaymentStatement(null);
      setReceiptStatement(null);
      setError(err.message || "Unable to load ledger statement.");
    } finally {
      setLoadingStatement(false);
    }
  }

  function handleRefresh() {
    if (ledgerId) {
      loadCombinedStatement(ledgerId);
    } else {
      loadLedgers();
    }
  }

  const statement = useMemo(() => {
    if (!paymentStatement || !receiptStatement) {
      return null;
    }

    const paymentEntries = (paymentStatement.entries || []).map(
      (entry) => ({
        ...entry,
        source: "Payment",
        id: `payment-${entry.id}`,
      })
    );

    const receiptEntries = (receiptStatement.entries || []).map(
      (entry) => ({
        ...entry,
        source: "Receipt",
        id: `receipt-${entry.id}`,
      })
    );

    const entries = [
      ...paymentEntries,
      ...receiptEntries,
    ].sort((a, b) => {
      return (
        new Date(a.date) - new Date(b.date)
      );
    });

    const totalDebit = entries.reduce(
      (sum, entry) => sum + Number(entry.debit || 0),
      0
    );

    const totalCredit = entries.reduce(
      (sum, entry) => sum + Number(entry.credit || 0),
      0
    );

    const openingBalance = Number(
      paymentStatement.openingBalance ?? receiptStatement.openingBalance ?? 0
    );

    return {
      ledgerName:
        paymentStatement.ledgerName ||
        receiptStatement.ledgerName ||
        "Ledger",

      openingBalance,
      totalDebit,
      totalCredit,
      closingBalance: openingBalance + totalDebit - totalCredit,
      entries,
    };
  }, [paymentStatement, receiptStatement]);

  return (
    <div className="payment-ledger-page">

      <div className="payment-ledger-heading">
        <div>
          <h2>Ledger Statement</h2>
          <p>Combined Payment and Receipt ledger transactions.</p>
        </div>

        <button
          className="pl-refresh"
          onClick={handleRefresh}
          disabled={loadingLedgers || loadingStatement}
        >
          Refresh
        </button>
      </div>

      <div className="pl-filter-card">
        <label htmlFor="pl-ledger">Select Ledger</label>

        <select
          id="pl-ledger"
          value={ledgerId}
          onChange={(e) => setLedgerId(e.target.value)}
          disabled={loadingLedgers || !ledgers.length}
        >
          {!ledgers.length && (
            <option value="">
              {loadingLedgers
                ? "Loading ledgers..."
                : "No ledgers available"}
            </option>
          )}

          {ledgers.map((ledger) => (
            <option key={ledger.id} value={ledger.id}>
              {ledger.name}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="pl-error">{error}</div>}

      {(loadingLedgers || loadingStatement) && (
        <div className="pl-loading">Loading...</div>
      )}

      {statement && !loadingStatement && (
        <>
          <div className="pl-summary-grid">

            <div className="pl-summary-card">
              <span>Opening Balance</span>
              <strong>₹ {money(statement.openingBalance)}</strong>
            </div>

            <div className="pl-summary-card">
              <span>Total Debit</span>
              <strong>₹ {money(statement.totalDebit)}</strong>
            </div>

            <div className="pl-summary-card">
              <span>Total Credit</span>
              <strong>₹ {money(statement.totalCredit)}</strong>
            </div>

            <div className="pl-summary-card pl-closing">
              <span>Closing Balance</span>
              <strong>₹ {money(statement.closingBalance)}</strong>
            </div>

          </div>

          <div className="pl-table-card">

            <div className="pl-table-title">
              <h3>{statement.ledgerName} Statement</h3>
              <span>{statement.entries.length} entries</span>
            </div>

            <div className="pl-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Voucher Type</th>
                    <th>Voucher No.</th>
                    <th>Narration</th>
                    <th className="pl-number">Debit (₹)</th>
                    <th className="pl-number">Credit (₹)</th>
                  </tr>
                </thead>

                <tbody>
                  {statement.entries.length > 0 ? (
                    statement.entries.map((entry) => (
                      <tr key={entry.id}>
                        <td>{entry.date || "-"}</td>
                        <td>{entry.source}</td>
                        <td>{entry.voucherNo || "-"}</td>
                        <td>{entry.narration || "-"}</td>

                        <td className="pl-number">
                          {money(entry.debit)}
                        </td>

                        <td className="pl-number">
                          {money(entry.credit)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6" className="pl-empty">
                        No transactions found.
                      </td>
                    </tr>
                  )}
                </tbody>

                <tfoot>
                  <tr>
                    <th colSpan="4">Total</th>
                    <th className="pl-number">
                      {money(statement.totalDebit)}
                    </th>
                    <th className="pl-number">
                      {money(statement.totalCredit)}
                    </th>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}