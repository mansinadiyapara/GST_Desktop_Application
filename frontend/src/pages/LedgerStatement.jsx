
import { useEffect, useState } from "react";
import "../css/LedgerStatement.css";

const API = "http://127.0.0.1:8000/api/";

const money = (value) =>
    Number(value || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

export default function LedgerStatement({ ledger, onBack }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function loadStatement() {
            try {
                setLoading(true);
                setError("");

                const response = await fetch(
                    `${API}ledger-statement/${ledger.id}/`
                );

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || "Unable to load ledger statement"
                    );
                }

                if (!cancelled) {
                    setData(result);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.message || "Server error");
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadStatement();

        return () => {
            cancelled = true;
        };
    }, [ledger.id]);

    if (loading) {
        return (
            <div className="ls-page">
                <button className="ls-back" onClick={onBack}>
                    ← Back to Ledger Master
                </button>
                <p>Loading Ledger Statement...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="ls-page">
                <button className="ls-back" onClick={onBack}>
                    ← Back to Ledger Master
                </button>
                <p className="ls-error">{error}</p>
            </div>
        );
    }

    if (!data) return null;

    const { ledger: info, transactions, summary } = data;

    return (
        <div className="ls-page">

            <div className="ls-header">
                <div>
                    <button className="ls-back" onClick={onBack}>
                        ← Back to Ledger Master
                    </button>

                    <h2>{info.name}</h2>
                    <p>{info.group} / Ledger Statement</p>
                </div>
            </div>

            <div className="ls-summary">

                <div className="ls-card">
                    <span>Opening Balance</span>
                    <strong>
                        ₹{money(info.openingBalance)} {info.openingBalanceType}
                    </strong>
                </div>

                <div className="ls-card">
                    <span>Total Debit</span>
                    <strong className="ls-debit">
                        ₹{money(summary.totalDebit)}
                    </strong>
                </div>

                <div className="ls-card">
                    <span>Total Credit</span>
                    <strong className="ls-credit">
                        ₹{money(summary.totalCredit)}
                    </strong>
                </div>

                <div className="ls-card">
                    <span>Closing Balance</span>
                    <strong>
                        ₹{money(summary.closingBalance)} {summary.closingBalanceType}
                    </strong>
                </div>

            </div>

            <div className="ls-table-wrap">
                <h3>Ledger Transactions</h3>

                <table className="ls-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Voucher No.</th>
                            <th>Particulars</th>
                            <th>Narration</th>
                            <th>Debit (₹)</th>
                            <th>Credit (₹)</th>
                            <th>Balance</th>
                        </tr>
                    </thead>

                    <tbody>
                        <tr className="ls-opening-row">
                            <td colSpan="4">Opening Balance</td>
                            <td>
                                {info.openingBalanceType === "Dr"
                                    ? money(info.openingBalance)
                                    : "-"}
                            </td>
                            <td>
                                {info.openingBalanceType === "Cr"
                                    ? money(info.openingBalance)
                                    : "-"}
                            </td>
                            <td>
                                ₹{money(info.openingBalance)} {info.openingBalanceType}
                            </td>
                        </tr>

                        {transactions.length === 0 ? (
                            <tr>
                                <td colSpan="7" className="ls-empty">
                                    No transactions found.
                                </td>
                            </tr>
                        ) : (
                            transactions.map((item, index) => (
                                <tr key={`${item.type}-${item.voucherNo}-${index}`}>
                                    <td>{item.date}</td>
                                    <td>{item.voucherNo}</td>
                                    <td>{item.type}</td>
                                    <td>{item.narration || "-"}</td>

                                    <td className="ls-debit">
                                        {item.debit > 0
                                            ? money(item.debit)
                                            : "-"}
                                    </td>

                                    <td className="ls-credit">
                                        {item.credit > 0
                                            ? money(item.credit)
                                            : "-"}
                                    </td>

                                    <td>
                                        ₹{money(item.runningBalance)}{" "}
                                        {item.runningBalanceType}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>

                    <tfoot>
                        <tr>
                            <th colSpan="4">Transaction Total</th>
                            <th>{money(summary.totalDebit)}</th>
                            <th>{money(summary.totalCredit)}</th>
                            <th>
                                ₹{money(summary.closingBalance)}{" "}
                                {summary.closingBalanceType}
                            </th>
                        </tr>
                    </tfoot>
                </table>
            </div>

        </div>
    );
}
