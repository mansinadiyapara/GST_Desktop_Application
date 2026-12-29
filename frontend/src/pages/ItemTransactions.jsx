import { useEffect, useState } from "react";
import { ArrowLeft, Download, Printer, Search } from "lucide-react";
import api from "../api/axios";
import { canSeeField } from "../api/permissions";
import { useCompany } from "../context/CompanyContext";
import printItemReport from "./printItemReport";
import "../css/ItemTransactions.css";

// direction: +1 = stock comes in, -1 = stock goes out
const TYPES = {
    purchase: { label: "Purchase", direction: 1, price: "purchase_price" },
    sale: { label: "Sale", direction: -1, price: "sales_price" },
    purchase_return: { label: "Purchase Return", direction: -1, price: "purchase_price" },
    sales_return: { label: "Sales Return", direction: 1, price: "sales_price" }
};

const round3 = (value) => Number(Number(value || 0).toFixed(3));

// "2026-12-23" -> "23/12/26"
const showDate = (iso) => {
    const [y, m, d] = String(iso).slice(0, 10).split("-");
    return `${d}/${m}/${y.slice(2)}`;
};

// "23/12/26" -> "2026-12-23", or "" when incomplete
const toISODate = (text) => {
    const match = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(text);
    return match ? `20${match[3]}-${match[2]}-${match[1]}` : "";
};

const maskDate = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
        .filter(Boolean)
        .join("/");
};

const money = (value) =>
    Number(value || 0).toLocaleString("en-IN", { style: "currency", currency: "INR" });

const sameName = (a, b) =>
    String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

const lineAmount = (row) =>
    Number(row.qty) * Number(row.price) * (1 + Number(row.tax) / 100);

const canSeePrice = (type) => canSeeField("item", TYPES[type].price);

function ItemTransactions({ item, onBack }) {
    const [rows, setRows] = useState([]);
    const [type, setType] = useState("all");
    const [search, setSearch] = useState("");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const { openedCompany } = useCompany();

    // balance needs the opening stock, which some users cannot see
    const showBalance = item.opening !== undefined && item.opening !== null;

    useEffect(() => {
        const load = async () => {
            try {
                const { data } = await api.get("transactions/");

                // one row for every bill line of this item
                const lines = data.flatMap((entry) =>
                    entry.items
                        .filter((line) => sameName(line.name, item.itemName))
                        .map((line, index) => ({
                            ...line,
                            key: `${entry.type}-${entry.id}-${index}`,
                            id: entry.id,
                            type: entry.type,
                            date: entry.date,
                            number: entry.number,
                            party: entry.party
                        }))
                );

                // oldest first, so the balance adds up
                lines.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);

                let balance = Number(item.opening || 0);

                setRows(lines.map((line) => {
                    balance = round3(balance + TYPES[line.type].direction * Number(line.qty));
                    return { ...line, balance };
                }));
            } catch (err) {
                console.error("Item transactions error:", err.response?.data || err);
                setError(err.response?.data?.detail || "Unable to load transactions.");
            } finally {
                setLoading(false);
            }
        };

        load();
    }, [item]);

    const fromDate = toISODate(from);
    const toDate = toISODate(to);
    const text = search.trim().toLowerCase();

    const visible = rows.filter((row) =>
        (type === "all" || row.type === type) &&
        (!fromDate || row.date >= fromDate) &&
        (!toDate || row.date <= toDate) &&
        `${row.number} ${row.party}`.toLowerCase().includes(text)
    );

    const quantity = (list, direction) =>
        round3(
            list
                .filter((row) => TYPES[row.type].direction === direction)
                .reduce((sum, row) => sum + Number(row.qty), 0)
        );

    const value = (key) =>
        rows.filter((row) => row.type === key).reduce((sum, row) => sum + lineAmount(row), 0);

    const lastBalance = rows.length ? rows[rows.length - 1].balance : Number(item.opening || 0);
    const mismatch =
        !loading && !error && showBalance && item.closing !== undefined &&
        round3(item.closing) !== round3(lastBalance);

    const filtered = type !== "all" || search || from || to;

    const clearFilters = () => {
        setType("all");
        setSearch("");
        setFrom("");
        setTo("");
    };

    const exportCsv = () => {
        const head = ["Date", "Type", "Voucher No", "Party", "Inward", "Outward", "Price", "GST %", "Amount"];
        if (showBalance) head.push("Balance");

        const body = visible.map((row) => {
            const info = TYPES[row.type];
            const see = canSeePrice(row.type);
            const line = [
                showDate(row.date), info.label, row.number, row.party,
                info.direction === 1 ? row.qty : "",
                info.direction === -1 ? row.qty : "",
                see ? row.price : "", row.tax,
                see ? lineAmount(row).toFixed(2) : ""
            ];
            if (showBalance) line.push(row.balance);
            return line;
        });

        // quote every cell; stop Excel from running text as a formula
        const cell = (v) => {
            let s = String(v ?? "");
            if (typeof v === "string" && /^[=+\-@]/.test(s)) s = `'${s}`;
            return `"${s.replace(/"/g, '""')}"`;
        };
        const csv = [head, ...body].map((line) => line.map(cell).join(",")).join("\r\n");

        const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `${item.itemName.replace(/[\\/:*?"<>|]/g, "-")} transactions.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const printReport = () => {
        // stock before the "From" date and up to the "To" date
        const balanceAt = (list) =>
            list.length ? list[list.length - 1].balance : Number(item.opening || 0);
        const start = balanceAt(rows.filter((row) => fromDate && row.date < fromDate));
        const end = balanceAt(rows.filter((row) => !toDate || row.date <= toDate));

        const allPrices = visible.every((row) => canSeePrice(row.type));

        printItemReport({
            item,
            companyId: openedCompany?.id,
            showBalance,
            period: fromDate || toDate
                ? `${fromDate ? showDate(fromDate) : "Beginning"} to ${toDate ? showDate(toDate) : "Today"}`
                : "All dates",
            filterText: (type === "all" ? "All transactions" : TYPES[type].label) +
                (text ? `, search "${search.trim()}"` : ""),
            summary: {
                start: showBalance ? start : undefined,
                inward: quantity(visible, 1),
                outward: quantity(visible, -1),
                end: showBalance ? end : undefined
            },
            // purchase and sale values are different things, so add only one type
            totalAmount: type !== "all" && allPrices
                ? money(visible.reduce((sum, row) => sum + lineAmount(row), 0))
                : "",
            rows: visible.map((row) => {
                const info = TYPES[row.type];
                const see = canSeePrice(row.type);

                return {
                    date: showDate(row.date),
                    type: info.label,
                    number: row.number,
                    party: row.party,
                    inward: info.direction === 1 ? round3(row.qty) : "",
                    outward: info.direction === -1 ? round3(row.qty) : "",
                    price: see ? money(row.price) : "-",
                    tax: `${Number(row.tax)}%`,
                    amount: see ? money(lineAmount(row)) : "-",
                    balance: row.balance
                };
            })
        });
    };

    const columns = showBalance ? 11 : 10;

    return (
        <div className="itx">

            {/* HEADER */}
            <header className="itx-header">
                <button type="button" className="itx-back" title="Back to List" onClick={onBack}>
                    <ArrowLeft size={18} />
                </button>

                <div className="itx-title">
                    <h2>{item.itemName}</h2>
                    <p>
                        {[
                            item.sku && `SKU ${item.sku}`,
                            item.group,
                            item.hsn && `HSN ${item.hsn}`,
                            item.unit
                        ].filter(Boolean).join("  •  ")}
                    </p>
                </div>

                <button type="button" className="itx-btn" onClick={exportCsv} disabled={!visible.length}>
                    <Download size={15} /> Export CSV
                </button>
                <button type="button" className="itx-btn" onClick={printReport} disabled={!visible.length}>
                    <Printer size={15} /> Print
                </button>
            </header>

            {/* SUMMARY CARDS */}
            <section className="itx-cards">
                <div className="itx-card">
                    <span>Opening Stock</span>
                    <strong>{item.opening ?? "-"}</strong>
                    <small>{item.unit}</small>
                </div>
                <div className="itx-card in">
                    <span>Total Inward</span>
                    <strong>+{quantity(rows, 1)}</strong>
                    <small>{canSeePrice("purchase") ? `Purchases ${money(value("purchase"))}` : item.unit}</small>
                </div>
                <div className="itx-card out">
                    <span>Total Outward</span>
                    <strong>-{quantity(rows, -1)}</strong>
                    <small>{canSeePrice("sale") ? `Sales ${money(value("sale"))}` : item.unit}</small>
                </div>
                <div className="itx-card closing">
                    <span>Closing Stock</span>
                    <strong>{item.closing ?? "-"}</strong>
                    <small>{item.unit}</small>
                </div>
            </section>

            {mismatch && (
                <p className="itx-note">
                    These bills give a balance of {lastBalance}, but Closing Stock is {round3(item.closing)}.
                    Check for renamed items or other stock changes.
                </p>
            )}

            {/* FILTERS */}
            <section className="itx-filters">
                <div className="itx-tabs">
                    {[["all", "All"], ...Object.entries(TYPES).map(([k, t]) => [k, t.label])].map(([key, label]) => (
                        <button
                            type="button"
                            key={key}
                            className={type === key ? "active" : ""}
                            onClick={() => setType(key)}
                        >
                            {label}
                            <em>{key === "all" ? rows.length : rows.filter((r) => r.type === key).length}</em>
                        </button>
                    ))}
                </div>

                <input
                    className="itx-date"
                    aria-label="From date"
                    placeholder="From dd/mm/yy"
                    value={from}
                    onChange={(e) => setFrom(maskDate(e.target.value))}
                />
                <input
                    className="itx-date"
                    aria-label="To date"
                    placeholder="To dd/mm/yy"
                    value={to}
                    onChange={(e) => setTo(maskDate(e.target.value))}
                />

                <label className="itx-search">
                    <Search size={15} />
                    <input
                        placeholder="Search voucher or party..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </label>

                {filtered && (
                    <button type="button" className="itx-clear" onClick={clearFilters}>Clear</button>
                )}
            </section>

            {error && <p className="itx-note error">{error}</p>}

            {/* TABLE */}
            <div className="itx-table-wrap">
                <table className="itx-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Type</th>
                            <th>Voucher No.</th>
                            <th>Party</th>
                            <th className="num">Inward</th>
                            <th className="num">Outward</th>
                            <th className="num">Price</th>
                            <th className="num">GST %</th>
                            <th className="num">Amount</th>
                            {showBalance && <th className="num">Balance</th>}
                        </tr>
                    </thead>

                    <tbody>
                        {visible.map((row) => {
                            const info = TYPES[row.type];
                            const see = canSeePrice(row.type);

                            return (
                                <tr key={row.key}>
                                    <td>{showDate(row.date)}</td>
                                    <td><span className={`itx-badge ${row.type}`}>{info.label}</span></td>
                                    <td><b>{row.number}</b></td>
                                    <td>{row.party}</td>
                                    <td className="num plus">{info.direction === 1 ? `+${round3(row.qty)}` : ""}</td>
                                    <td className="num minus">{info.direction === -1 ? `-${round3(row.qty)}` : ""}</td>
                                    <td className="num">{see ? money(row.price) : "-"}</td>
                                    <td className="num">{Number(row.tax)}%</td>
                                    <td className="num">{see ? money(lineAmount(row)) : "-"}</td>
                                    {showBalance && <td className="num"><b>{row.balance}</b></td>}
                                </tr>
                            );
                        })}

                        {visible.length === 0 && (
                            <tr>
                                <td colSpan={columns - 1} className="itx-empty">
                                    {loading
                                        ? "Loading transactions..."
                                        : filtered
                                            ? "No transactions match these filters."
                                            : "No transactions yet for this item."}
                                </td>
                            </tr>
                        )}
                    </tbody>

                    {visible.length > 0 && (
                        <tfoot>
                            <tr>
                                <td colSpan={4}>Total ({visible.length} entries)</td>
                                <td className="num plus">+{quantity(visible, 1)}</td>
                                <td className="num minus">-{quantity(visible, -1)}</td>
                                <td colSpan={columns - 7} />
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>
        </div>
    );
}

export default ItemTransactions;