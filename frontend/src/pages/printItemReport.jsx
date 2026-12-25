import api from "../api/axios";

const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));

/*
  report = {
    item, period, filterText, companyId,
    rows: [{ date, type, number, party, inward, outward, price, tax, amount, balance }],
    summary: { start, inward, outward, end },   // start / end may be undefined
    totalAmount, showBalance
  }
*/
export default async function printItemReport(report) {
    // open first: a window opened after "await" gets blocked
    const win = window.open("", "_blank");

    if (!win) {
        alert("Please allow pop-ups to print.");
        return;
    }

    win.document.write("<p>Preparing report...</p>");

    let company = {};

    try {
        if (report.companyId) {
            company = (await api.get(`companies/${report.companyId}/`)).data;
        }
    } catch (error) {
        console.error("Company load error:", error);
    }

    const { item, rows, summary, showBalance } = report;

    const address = [company.address, company.city, company.state, company.pincode]
        .filter(Boolean)
        .join(", ");

    const box = (label, value) =>
        `<div class="box"><span>${label}</span><b>${esc(value ?? "-")}</b></div>`;

    const body = rows.map((row, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>${esc(row.date)}</td>
            <td>${esc(row.type)}</td>
            <td>${esc(row.number)}</td>
            <td class="wrap">${esc(row.party)}</td>
            <td class="num">${esc(row.inward)}</td>
            <td class="num">${esc(row.outward)}</td>
            <td class="num">${esc(row.price)}</td>
            <td class="num">${esc(row.tax)}</td>
            <td class="num">${esc(row.amount)}</td>
            ${showBalance ? `<td class="num"><b>${esc(row.balance)}</b></td>` : ""}
        </tr>`).join("");

    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>${esc(item.itemName)} - Item Transaction Report</title>
<style>
    @page {
        size: A4 landscape;
        margin: 10mm 10mm 14mm;
        @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size: 9px; }
    }
    * { box-sizing: border-box; margin: 0; padding: 0;
        -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: "Segoe UI", Arial, sans-serif; font-size: 11px; color: #111827; }

    .company { text-align: center; border-bottom: 2px solid #111827; padding-bottom: 8px; }
    .company h1 { font-size: 20px; text-transform: uppercase; letter-spacing: 1px; }
    .company p { color: #4b5563; margin-top: 2px; }
    h2 { text-align: center; font-size: 13px; letter-spacing: 3px; text-transform: uppercase; margin: 10px 0; }

    .info { display: flex; justify-content: space-between; gap: 20px; line-height: 1.7; }
    .info div:last-child { text-align: right; }

    .boxes { display: flex; gap: 8px; margin: 10px 0; }
    .box { flex: 1; border: 1px solid #9ca3af; border-radius: 4px; padding: 6px 10px; }
    .box span { display: block; font-size: 9px; text-transform: uppercase; color: #6b7280; }
    .box b { font-size: 16px; }

    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }   /* repeat on every page */
    tr { break-inside: avoid; }
    th, td { border: 1px solid #9ca3af; padding: 5px 7px; text-align: left; white-space: nowrap; }
    th { background: #e5e7eb; font-size: 10px; text-transform: uppercase; }
    tbody tr:nth-child(even) { background: #f9fafb; }
    .wrap { white-space: normal; }
    .num { text-align: right; }
    .total td { font-weight: 700; background: #e5e7eb; }

    .foot { display: flex; justify-content: space-between; align-items: flex-end;
            margin-top: 34px; break-inside: avoid; color: #4b5563; }
    .sign { border-top: 1px solid #111827; padding-top: 4px; min-width: 190px; text-align: center; color: #111827; }
</style>
</head>
<body>
    <div class="company">
        <h1>${esc(company.companyName)}</h1>
        ${address ? `<p>${esc(address)}</p>` : ""}
        ${company.gstin ? `<p>GSTIN: <b>${esc(company.gstin)}</b></p>` : ""}
    </div>

    <h2>Item Transaction Report</h2>

    <div class="info">
        <div>
            Item: <b>${esc(item.itemName)}</b><br>
            ${esc([item.sku && `SKU: ${item.sku}`, item.group && `Group: ${item.group}`,
                item.hsn && `HSN: ${item.hsn}`].filter(Boolean).join("  |  "))}
        </div>
        <div>
            Period: <b>${esc(report.period)}</b><br>
            Showing: ${esc(report.filterText)}<br>
            Unit: ${esc(item.unit)}
        </div>
    </div>

    <div class="boxes">
        ${box("Stock at start", summary.start)}
        ${box("Inward (listed)", summary.inward)}
        ${box("Outward (listed)", summary.outward)}
        ${box("Stock at end", summary.end)}
    </div>

    <table>
        <thead>
            <tr>
                <th>#</th><th>Date</th><th>Type</th><th>Voucher No.</th><th>Party</th>
                <th class="num">Inward</th><th class="num">Outward</th><th class="num">Price</th>
                <th class="num">GST %</th><th class="num">Amount</th>
                ${showBalance ? '<th class="num">Balance</th>' : ""}
            </tr>
        </thead>
        <tbody>
            ${body}
            <tr class="total">
                <td colspan="5">Total (${rows.length} entries)</td>
                <td class="num">${esc(summary.inward)}</td>
                <td class="num">${esc(summary.outward)}</td>
                <td colspan="2"></td>
                <td class="num">${esc(report.totalAmount)}</td>
                ${showBalance ? "<td></td>" : ""}
            </tr>
        </tbody>
    </table>

    <div class="foot">
        <div>Printed on ${esc(new Date().toLocaleString("en-GB"))}</div>
        <div class="sign">Authorised Signatory</div>
    </div>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
}