import { useState, useEffect } from "react";
import api from "../api/axios";

import {
    Plus,
    Trash2,
    Search,
    Eye,
    Pencil,
    Trash,
    ArrowLeft,
    Check
} from "lucide-react";

import { useCompany } from "../context/CompanyContext";
import "../css/CompanyMaster.css";

const emptyCompany = {
    companyName: "",
    address: "",
    pincode: "",
    city: "",
    state: "",
    contact: "",
    email: "",
    registrationType: "Regular",
    gstin: "",
    stateCode: "",
    pan: "",
    validFrom: "",
    validTo: "",
    logo: null,
    stamp: null,
    signature: null
};

function CompanyMaster() {

    const { openedCompany, setOpenedCompany } = useCompany();

    const [companies, setCompanies] = useState([]);
    const [loading, setLoading] = useState(false);

    const [screen, setScreen] = useState("list");
    const [selectedCompany, setSelectedCompany] = useState(null);
    const [form, setForm] = useState({ ...emptyCompany });
    const [search, setSearch] = useState("");
    const [editingId, setEditingId] = useState(null);
    const [errors, setErrors] = useState({});

    // Fetch companies from Django backend
    const fetchCompanies = async () => {
        try {
            setLoading(true);

            const response = await api.get("companies/?deleted=all");

            setCompanies(response.data);

        } catch (error) {
            console.error("Error fetching companies:", error);
            alert("Unable to load companies from the server.");

        } finally {
            setLoading(false);
        }
    };

    // Fetch companies when page loads
    useEffect(() => {
        fetchCompanies();
    }, []);

    // Active and deleted company lists
    const activeCompanies = companies.filter(
        company => !company.deleted
    );

    const deletedCompanies = companies.filter(
        company => company.deleted
    );

    const currentCompanies =
        screen === "deleted" ? deletedCompanies : activeCompanies;

    const filteredCompanies = currentCompanies.filter(company =>
        [
            company.companyName,
            company.gstin,
            company.pan,
            company.registrationType
        ]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase())
    );

    // Update form values
    const handleChange = (e) => {

        const { name, value } = e.target;

        setForm(prev => ({
            ...prev,
            [name]: value,

            // Clear GSTIN when GSTIN is not applicable
            ...(name === "registrationType" &&
                ["Composition", "Unregistered"].includes(value)
                ? { gstin: "" }
                : {})
        }));

        setErrors(prev => ({
            ...prev,
            [name]: "",
            ...(name === "registrationType" ? { gstin: "" } : {})
        }));
    };

    // Handle file uploads
    const handleFile = (e, field) => {

        const file = e.target.files?.[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            alert("Please select an image file.");
            e.target.value = "";
            return;
        }

        setForm(prev => ({
            ...prev,
            [field]: file
        }));
    };

    // Open add company form
    const openAdd = () => {

        setForm({ ...emptyCompany });
        setEditingId(null);
        setErrors({});
        setScreen("form");
    };

    // Open edit company form
    const openEdit = async (company) => {

        try {
            const response = await api.get(`companies/${company.id}/`);

            const companyData = {
                ...emptyCompany,
                ...response.data,
                validFrom: response.data.validFrom || "",
                validTo: response.data.validTo || ""
            };

            setForm(companyData);
            setEditingId(company.id);
            setErrors({});
            setScreen("form");

        } catch (error) {
            console.error("Error loading company:", error);
            alert("Unable to load company details.");
        }
    };

    // Open view company
    const openView = async (company) => {

        try {
            const response = await api.get(`companies/${company.id}/`);

            setSelectedCompany(response.data);
            setScreen("view");

        } catch (error) {
            console.error("Error viewing company:", error);
            alert("Unable to load company details.");
        }
    };

    // Form validation
    const validateForm = () => {

        const newErrors = {};

        if (!form.companyName.trim()) {
            newErrors.companyName = "Company name is required";
        }

        // GSTIN validation only for Regular and SEZ
        if (["Regular", "SEZ"].includes(form.registrationType)) {

            if (!form.gstin.trim()) {
                newErrors.gstin = "GSTIN is required";

            } else if (
                !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(
                    form.gstin.trim().toUpperCase()
                )
            ) {
                newErrors.gstin = "Enter a valid GSTIN format";
            }
        }

        if (
            form.email &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)
        ) {
            newErrors.email = "Enter a valid email";
        }

        if (
            form.validFrom &&
            form.validTo &&
            form.validTo < form.validFrom
        ) {
            newErrors.validTo = "Valid To must be after Valid From";
        }

        setErrors(newErrors);

        return Object.keys(newErrors).length === 0;
    };

    // Save company
    const handleSave = async (e) => {

        e.preventDefault();

        if (!validateForm()) return;

        try {

            const formData = new FormData();

            const companyData = {
                ...form,
                companyName: form.companyName.trim(),
                gstin: ["Composition", "Unregistered"].includes(
                    form.registrationType
                )
                    ? ""
                    : form.gstin.trim().toUpperCase(),
                pan: form.pan.trim().toUpperCase()
            };

            // Add fields to FormData
            Object.entries(companyData).forEach(([key, value]) => {

                if (value === undefined || value === null) {
                    return;
                }

                // Only upload new files
                if (["logo", "stamp", "signature"].includes(key)) {

                    if (value instanceof File) {
                        formData.append(key, value);
                    }

                    return;
                }

                // Skip empty date values
                if (
                    ["validFrom", "validTo"].includes(key) &&
                    value === ""
                ) {
                    return;
                }

                formData.append(key, value);
            });

            if (editingId !== null) {
                const response = await api.put(
                    `companies/${editingId}/`,
                    formData,
                    {
                        headers: {
                            "Content-Type": "multipart/form-data"
                        }
                    }
                );

                if (openedCompany?.id === editingId) {
                    setOpenedCompany({
                        id: editingId,
                        companyName:
                            response.data.companyName || companyData.companyName,
                        registrationType:
                            response.data.registrationType || companyData.registrationType
                    });
                }

                alert("Company updated successfully!");

                } else {
                    await api.post(
                        "companies/",
                        formData,
                        {
                            headers: {
                                "Content-Type": "multipart/form-data"
                            }
                        }
                    );

                    alert("Company added successfully!");
                }

            // Refresh company list
            await fetchCompanies();

            setScreen("list");
            setForm({ ...emptyCompany });
            setEditingId(null);
            setErrors({});

        } catch (error) {

            console.error("SAVE ERROR:", error);

            if (error.response) {

                console.log("STATUS:", error.response.status);
                console.log(
                    "DJANGO VALIDATION ERRORS:",
                    error.response.data
                );

                alert(
                    "Django Error:\n" +
                    JSON.stringify(error.response.data, null, 2)
                );

            } else {

                console.log("CONNECTION ERROR:", error.message);

                alert("Unable to connect to Django server.");
            }
        }
    };

    // Soft delete company
    const deleteCompany = async (company) => {

        const confirmDelete = window.confirm(
            `Are you sure you want to delete ${company.companyName}?`
        );

        if (!confirmDelete) return;

        try {

            await api.delete(`companies/${company.id}/`);

            if (openedCompany?.id === company.id) {
                setOpenedCompany(null);
            }

            alert("Company moved to Deleted Companies.");

            await fetchCompanies();

        } catch (error) {
            console.error("Error deleting company:", error);
            alert("Unable to delete company.");
        }
    };

    // Restore company
    const restoreCompany = async (company) => {

        try {

            await api.post(`companies/${company.id}/restore/`);

            alert("Company restored successfully!");

            await fetchCompanies();

        } catch (error) {
            console.error("Error restoring company:", error);
            alert("Unable to restore company.");
        }
    };

    // Permanently delete company
    const permanentlyDelete = async (company) => {

        const confirmDelete = window.confirm(
            `Permanently delete ${company.companyName}? This cannot be undone.`
        );

        if (!confirmDelete) return;

        try {

            await api.delete(
                `companies/${company.id}/permanent_delete/`
            );

            alert("Company permanently deleted.");

            await fetchCompanies();

        } catch (error) {
            console.error("Error permanently deleting company:", error);
            alert("Unable to permanently delete company.");
        }
    };

    // Open company
    const openCompany = (company) => {

        setOpenedCompany({
            id: company.id,
            companyName: company.companyName,
            registrationType: company.registrationType || "Regular"
        });
    };

    const backToList = () => {

        setScreen("list");
        setSelectedCompany(null);
        setEditingId(null);
        setErrors({});
    };

    // File upload component
    const UploadBox = ({ label, field }) => (

        <label className="upload-box">

            <strong>{label}</strong>

            {form[field] instanceof File
                ? form[field].name
                : form[field]
                    ? "Image already uploaded"
                    : "Click to Browse"
            }

            <input
                type="file"
                accept="image/*"
                hidden
                onChange={e => handleFile(e, field)}
            />

        </label>
    );

    // Company form
    const CompanyForm = ({ readOnly = false } = {}) => (

        <form onSubmit={handleSave} className="company-form">

            <div className="form-columns">

                <div className="form-left">

                    <div className="form-card">

                        <h3>COMPANY DETAILS</h3>

                        <label>Company Name *</label>

                        <input
                            name="companyName"
                            value={form.companyName}
                            onChange={handleChange}
                            readOnly={readOnly}
                        />

                        {errors.companyName && (
                            <small className="error">
                                {errors.companyName}
                            </small>
                        )}

                        <label>Address</label>

                        <textarea
                            name="address"
                            value={form.address}
                            onChange={handleChange}
                            readOnly={readOnly}
                        />

                        <div className="field-row three">

                            <div>
                                <label>Pincode</label>
                                <input
                                    name="pincode"
                                    value={form.pincode}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                />
                            </div>

                            <div>
                                <label>City</label>
                                <input
                                    name="city"
                                    value={form.city}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                />
                            </div>

                            <div>
                                <label>State</label>
                                <input
                                    name="state"
                                    value={form.state}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                />
                            </div>

                        </div>

                        <div className="field-row">

                            <div>
                                <label>Contact / Mobile</label>
                                <input
                                    name="contact"
                                    value={form.contact}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                />
                            </div>

                            <div>
                                <label>Email</label>
                                <input
                                    name="email"
                                    value={form.email}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                />

                                {errors.email && (
                                    <small className="error">
                                        {errors.email}
                                    </small>
                                )}
                            </div>

                        </div>

                    </div>

                    <div className="form-card">

                        <h3>GST & TAX DETAILS</h3>

                        <div className="field-row">

                            <div>

                                <label>Reg. Type</label>

                                <select
                                    name="registrationType"
                                    value={form.registrationType}
                                    onChange={handleChange}
                                    disabled={readOnly}
                                >
                                    <option value="Regular">
                                        Regular
                                    </option>

                                    <option value="Composition">
                                        Composition
                                    </option>

                                    <option value="Unregistered">
                                        Unregistered
                                    </option>

                                    <option value="SEZ">
                                        SEZ
                                    </option>

                                </select>

                            </div>

                            {/* GSTIN field only for Regular and SEZ */}

                            {["Regular", "SEZ"].includes(
                                form.registrationType
                            ) && (

                                <div>

                                    <label>GSTIN *</label>

                                    <input
                                        name="gstin"
                                        value={form.gstin}
                                        onChange={handleChange}
                                        readOnly={readOnly}
                                        maxLength={15}
                                        placeholder="Enter GSTIN"
                                    />

                                    {errors.gstin && (
                                        <small className="error">
                                            {errors.gstin}
                                        </small>
                                    )}

                                </div>

                            )}

                        </div>

                        <div className="field-row">

                            <div>
                                <label>State Code / State</label>

                                <input
                                    name="stateCode"
                                    value={form.stateCode}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                />
                            </div>

                            <div>
                                <label>PAN Number</label>

                                <input
                                    name="pan"
                                    value={form.pan}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                />
                            </div>

                        </div>

                        <div className="field-row">

                            <div>
                                <label>Valid From</label>

                                <input
                                    type="date"
                                    name="validFrom"
                                    value={form.validFrom}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                />
                            </div>

                            <div>
                                <label>Valid To</label>

                                <input
                                    type="date"
                                    name="validTo"
                                    value={form.validTo}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                />

                                {errors.validTo && (
                                    <small className="error">
                                        {errors.validTo}
                                    </small>
                                )}
                            </div>

                        </div>

                    </div>

                </div>

                <div className="form-card media-card">

                    <h3>MEDIA UPLOADS</h3>

                    <h4>▌ Style 1</h4>

                    {UploadBox({
                        label: "Company Logo (As a Logo or Header)",
                        field: "logo"
                    })}

                    <div className="field-row">

                        {UploadBox({
                            label: "Company Stamp",
                            field: "stamp"
                        })}

                        {UploadBox({
                            label: "Authorized Signature",
                            field: "signature"
                        })}

                    </div>

                    <h4>▌ Style 2</h4>

                    {UploadBox({
                        label: "Company Logo (As a Logo or Header)",
                        field: "logo"
                    })}

                    <div className="field-row">

                        {UploadBox({
                            label: "Company Stamp",
                            field: "stamp"
                        })}

                        {UploadBox({
                            label: "Authorized Signature",
                            field: "signature"
                        })}

                    </div>

                </div>

            </div>

            {!readOnly && (

                <div className="form-footer">

                    <button type="submit" className="save-btn">
                        <Check size={16} /> Save (F2)
                    </button>

                    <button
                        type="button"
                        className="cancel-btn"
                        onClick={backToList}
                    >
                        Cancel
                    </button>

                </div>

            )}

        </form>
    );

    // View company
    if (screen === "view" && selectedCompany) {

        return (

            <div className="company-page">

                <div className="company-topbar">

                    <h2>View Company</h2>

                    <button
                        onClick={backToList}
                        className="cancel-btn"
                    >
                        <ArrowLeft size={16} /> Back to List
                    </button>

                </div>

                {CompanyView({ company: selectedCompany })}

            </div>
        );
    }

    // Company view component
    function CompanyView({ company }) {

        return (

            <div className="view-layout">

                <div className="form-left">

                    <div className="form-card">

                        <h3>COMPANY DETAILS</h3>

                        {[
                            ["Company Name", company.companyName],
                            ["Address", company.address],
                            ["Pincode", company.pincode],
                            ["City", company.city],
                            ["State", company.state],
                            ["Contact / Mobile", company.contact],
                            ["Email", company.email]
                        ].map(([label, value]) => (

                            <div className="view-field" key={label}>
                                <label>{label}</label>
                                <p>{value || "—"}</p>
                            </div>

                        ))}

                    </div>

                    <div className="form-card">

                        <h3>GST & TAX DETAILS</h3>

                        {[
                            ["Registration Type", company.registrationType],
                            ["GSTIN", company.gstin],
                            ["State Code", company.stateCode],
                            ["PAN Number", company.pan],
                            ["Valid From", company.validFrom],
                            ["Valid To", company.validTo]
                        ]
                            .filter(([label]) =>
                                label !== "GSTIN" ||
                                !["Composition", "Unregistered"].includes(
                                    company.registrationType
                                )
                            )
                            .map(([label, value]) => (

                                <div className="view-field" key={label}>
                                    <label>{label}</label>
                                    <p>{value || "—"}</p>
                                </div>

                            ))}

                    </div>

                </div>

                <div className="form-card media-card">

                    <h3>MEDIA UPLOADS</h3>

                    <div className="view-field">
                        <label>Company Logo</label>

                        {company.logo ? (
                            <img
                                src={company.logo}
                                alt="Company Logo"
                                style={{
                                    width: "120px",
                                    maxHeight: "100px",
                                    objectFit: "contain"
                                }}
                            />
                        ) : (
                            <p>Not uploaded</p>
                        )}
                    </div>

                    <div className="view-field">
                        <label>Company Stamp</label>

                        {company.stamp ? (
                            <img
                                src={company.stamp}
                                alt="Company Stamp"
                                style={{
                                    width: "120px",
                                    maxHeight: "100px",
                                    objectFit: "contain"
                                }}
                            />
                        ) : (
                            <p>Not uploaded</p>
                        )}
                    </div>

                    <div className="view-field">
                        <label>Authorized Signature</label>

                        {company.signature ? (
                            <img
                                src={company.signature}
                                alt="Authorized Signature"
                                style={{
                                    width: "120px",
                                    maxHeight: "100px",
                                    objectFit: "contain"
                                }}
                            />
                        ) : (
                            <p>Not uploaded</p>
                        )}
                    </div>

                </div>

            </div>
        );
    }

    // Add / Edit form
    if (screen === "form") {

        return (

            <div className="company-page">

                <div className="company-topbar">

                    <h2>
                        {editingId ? "Edit Company" : "Add Company"}
                    </h2>

                    <button
                        className="cancel-btn"
                        onClick={backToList}
                    >
                        <ArrowLeft size={16} /> Back to List
                    </button>

                </div>

                {CompanyForm()}

            </div>
        );
    }

    // Deleted companies screen
    if (screen === "deleted") {

        return (

            <div className="company-page">

                <div className="company-topbar">

                    <div className="toolbar-left">

                        <h2>Deleted Companies</h2>

                        <button
                            className="cancel-btn"
                            onClick={() => {
                                setScreen("list");
                                setSearch("");
                            }}
                        >
                            <ArrowLeft size={16} /> Active Companies
                        </button>

                    </div>

                    {SearchInput({ search, setSearch })}

                </div>

                {loading ? (
                    <p>Loading deleted companies...</p>
                ) : (
                    CompanyTable({
                        companies: filteredCompanies,
                        deleted: true,
                        onView: openView,
                        onRestore: restoreCompany,
                        onPermanentDelete: permanentlyDelete
                    })
                )}

                <div className="record-footer">
                    Showing {filteredCompanies.length} records
                </div>

            </div>
        );
    }

    // Search input
    function SearchInput({ search, setSearch }) {

        return (

            <div className="company-search">

                <Search size={16} />

                <input
                    placeholder="Search companies..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />

            </div>
        );
    }

    // Company table
    function CompanyTable({
        companies,
        deleted,
        onRestore,
        onView,
        onEdit,
        onDelete,
        onPermanentDelete
    }) {

        return (

            <div className="table-wrapper">

                <table className="company-table">

                    <thead>

                        <tr>
                            <th>Company Name</th>
                            <th>Registration Type</th>
                            <th>GSTIN</th>
                            <th>PAN</th>
                            <th>Valid Date</th>
                            <th>Status</th>
                            <th>Action</th>
                            <th>View</th>

                            {!deleted && <th>Edit</th>}

                            <th>Delete</th>
                        </tr>

                    </thead>

                    <tbody>

                        {companies.length === 0 ? (

                            <tr>
                                <td
                                    colSpan={deleted ? 9 : 10}
                                    className="empty-row"
                                >
                                    No companies found.
                                </td>
                            </tr>

                        ) : companies.map(company => (

                            <tr key={company.id}>

                                <td className="company-name">
                                    {company.companyName}
                                </td>

                                <td>{company.registrationType}</td>

                                <td>{company.gstin || "—"}</td>

                                <td>{company.pan}</td>

                                <td>
                                    {company.validFrom} - {company.validTo}
                                </td>

                                <td>
                                    <span className="status-active">
                                        {deleted ? "Deleted" : "ACTIVE"}
                                    </span>
                                </td>

                                <td>

                                    {deleted ? (

                                        <button
                                            className="restore-btn"
                                            onClick={() => onRestore(company)}
                                        >
                                            <Check size={14} /> Restore
                                        </button>

                                    ) : openedCompany?.id === company.id ? (

                                        <span className="opened-label">
                                            <Check size={14} /> Opened
                                        </span>

                                    ) : (

                                        <button
                                            type="button"
                                            className="open-btn"
                                            onClick={() => openCompany(company)}
                                        >
                                            Open
                                        </button>

                                    )}

                                </td>

                                <td>
                                    <button
                                        className="table-action"
                                        onClick={() => onView(company)}
                                    >
                                        <Eye size={17} />
                                    </button>
                                </td>

                                {!deleted && (

                                    <td>
                                        <button
                                            className="table-action"
                                            onClick={() => onEdit(company)}
                                        >
                                            <Pencil size={17} />
                                        </button>
                                    </td>

                                )}

                                <td>

                                    <button
                                        className="table-action danger"
                                        onClick={() =>
                                            deleted
                                                ? onPermanentDelete(company)
                                                : onDelete(company)
                                        }
                                    >
                                        <Trash size={17} />
                                    </button>

                                </td>

                            </tr>

                        ))}

                    </tbody>

                </table>

            </div>
        );
    }

    return (

        <div className="company-page">

            <div className="company-topbar">

                <div className="toolbar-left">

                    <h2>Company Master</h2>

                    <button
                        className="add-company-btn"
                        onClick={openAdd}
                    >
                        <Plus size={17} /> Add Company
                    </button>

                    <button
                        className="deleted-btn"
                        onClick={() => {
                            setSearch("");
                            setScreen("deleted");
                        }}
                    >
                        <Trash2 size={16} /> Deleted Companies
                    </button>

                </div>

                {SearchInput({ search, setSearch })}

            </div>

            {loading ? (
                <p>Loading companies...</p>
            ) : (
                CompanyTable({
                    companies: filteredCompanies,
                    deleted: false,
                    onView: openView,
                    onEdit: openEdit,
                    onDelete: deleteCompany
                })
            )}

            <div className="record-footer">
                Showing {filteredCompanies.length} records
            </div>

        </div>
    );
}

export default CompanyMaster;