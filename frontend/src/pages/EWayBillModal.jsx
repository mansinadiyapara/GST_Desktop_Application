import { useState } from "react";
import api from "../api/axios";

const empty = {
    toPlace: "", toPincode: "", distance: "", transMode: "1",
    vehicleNo: "", transporterName: "", transporterId: ""
};

const fields = [
    ["toPlace", "Customer City"],
    ["toPincode", "Customer Pincode *"],
    ["distance", "Distance (km) *"],
    ["vehicleNo", "Vehicle No. (e.g. GJ03AB1234)"],
    ["transporterName", "Transporter Name"],
    ["transporterId", "Transporter ID / GSTIN"]
];

export default function EWayBillModal({ sale, onClose }) {
    const [form, setForm] = useState(empty);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));

    const download = async (event) => {
        event.preventDefault();
        setBusy(true);
        setError("");

        try {
            const { data } = await api.post(`sales/${sale.id}/eway-json/`, form);
            const url = URL.createObjectURL(
                new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
            );
            const link = document.createElement("a");
            link.href = url;
            link.download = `eway-${sale.invoiceNo.replace(/\//g, "-")}.json`;
            link.click();
            URL.revokeObjectURL(url);
            onClose();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to create the E-Way JSON.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.4)", display: "grid", placeItems: "center", zIndex: 1000 }}>
            <form onSubmit={download} style={{ background: "#fff", color: "#111", padding: 20, borderRadius: 8, width: 360, maxHeight: "90vh", overflow: "auto" }}>
                <h3>E-Way Bill: {sale.invoiceNo}</h3>

                {fields.map(([key, label]) => (
                    <label key={key} style={{ display: "block", marginBottom: 8 }}>
                        {label}
                        <input
                            style={{ display: "block", width: "100%", padding: 6, boxSizing: "border-box" }}
                            value={form[key]}
                            onChange={(e) => change(key, e.target.value)}
                        />
                    </label>
                ))}

                <label style={{ display: "block", marginBottom: 12 }}>
                    Transport Mode
                    <select
                        style={{ display: "block", width: "100%", padding: 6 }}
                        value={form.transMode}
                        onChange={(e) => change("transMode", e.target.value)}
                    >
                        <option value="1">Road</option>
                        <option value="2">Rail</option>
                        <option value="3">Air</option>
                        <option value="4">Ship</option>
                    </select>
                </label>

                {error && <p style={{ color: "#dc2626" }}>{error}</p>}

                <button type="button" onClick={onClose}>Cancel</button>{" "}
                <button type="submit" disabled={busy}>
                    {busy ? "Creating..." : "Download JSON"}
                </button>
            </form>
        </div>
    );
}