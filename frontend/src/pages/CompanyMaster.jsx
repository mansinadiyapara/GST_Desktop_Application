import { useState, useEffect } from "react";
import { toast } from "react-toastify";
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

// GST state code (first 2 digits of GSTIN) -> state name
const GST_STATES = {
    "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab",
    "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana", "07": "Delhi",
    "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim",
    "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram",
    "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal",
    "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh",
    "24": "Gujarat", "26": "Dadra and Nagar Haveli and Daman and Diu",
    "27": "Maharashtra", "29": "Karnataka", "30": "Goa", "31": "Lakshadweep",
    "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry",
    "35": "Andaman and Nicobar Islands", "36": "Telangana",
    "37": "Andhra Pradesh", "38": "Ladakh"
};

const stateLabel = (code) => `${code} - ${GST_STATES[code]}`;

// accepts "24", "24 - Gujarat" or "gujarat" and returns the code "24"
const findStateCode = (value) => {
    const text = String(value || "").trim().toLowerCase();
    if (!text) return "";
    return Object.keys(GST_STATES).find((code) =>
        [code, GST_STATES[code].toLowerCase(), stateLabel(code).toLowerCase()].includes(text)
    ) || "";
};

// "2026-12-23" -> "23/12/26"
const showDate = (iso) => {
    if (!iso) return "";
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y.slice(2)}`;
};

// "23/12/26" -> "2026-12-23", or "" when the date is not valid
const toISODate = (text) => {
    const match = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(text || "");
    if (!match) return "";
    const [, d, m, y] = match;
    const date = new Date(Date.UTC(2000 + Number(y), m - 1, d));
    return date.getUTCDate() === Number(d) && date.getUTCMonth() === m - 1
        ? `20${y}-${m}-${d}`
        : "";
};

// adds the slashes while the user types
const maskDate = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
        .filter(Boolean)
        .join("/");
};

// error when the two state fields (or the GSTIN) do not match
const stateMismatch = (form) => {
    const companyCode = findStateCode(form.state);
    const taxCode = findStateCode(form.stateCode);
    const gstinCode = ["Regular", "Composition"].includes(form.registrationType)
        ? String(form.gstin || "").slice(0, 2)
        : "";

    if (GST_STATES[gstinCode] && taxCode && gstinCode !== taxCode) {
        return `GSTIN belongs to ${GST_STATES[gstinCode]}, but GST state is different.`;
    }
    if (companyCode && taxCode && companyCode !== taxCode) {
        return `State mismatch: Company Details has ${GST_STATES[companyCode]}, GST details have ${GST_STATES[taxCode]}.`;
    }
    return "";
};

// main cities of each state; add more here when needed
const STATE_CITIES = {
    "Gujarat": "ahmedabad,surat,vadodara,baroda,rajkot,bhavnagar,jamnagar,junagadh,gandhinagar,anand,nadiad,mehsana,morbi,bharuch,ankleshwar,vapi,valsad,navsari,porbandar,surendranagar,bhuj,gandhidham,palanpur,patan,amreli,botad,dahod,godhra,himatnagar,veraval",
    "Maharashtra": "mumbai,pune,nagpur,nashik,thane,navi mumbai,solapur,kolhapur,amravati,sangli,akola,latur,jalgaon,aurangabad,chhatrapati sambhajinagar",
    "Rajasthan": "jaipur,jodhpur,udaipur,kota,ajmer,bikaner,alwar,bhilwara,sikar",
    "Madhya Pradesh": "indore,bhopal,gwalior,jabalpur,ujjain,sagar,ratlam,rewa",
    "Uttar Pradesh": "lucknow,kanpur,agra,varanasi,noida,ghaziabad,prayagraj,meerut,bareilly,aligarh,moradabad,gorakhpur,mathura",
    "Karnataka": "bengaluru,bangalore,mysuru,mysore,mangaluru,mangalore,hubli,belagavi,belgaum",
    "Tamil Nadu": "chennai,coimbatore,madurai,salem,tiruchirappalli,tirunelveli,erode,vellore",
    "Telangana": "hyderabad,warangal,nizamabad,karimnagar",
    "Andhra Pradesh": "visakhapatnam,vijayawada,guntur,nellore,kurnool,tirupati",
    "West Bengal": "kolkata,howrah,durgapur,asansol,siliguri",
    "Bihar": "patna,gaya,bhagalpur,muzaffarpur,aurangabad",
    "Kerala": "kochi,thiruvananthapuram,kozhikode,thrissur,kollam,kannur",
    "Punjab": "ludhiana,amritsar,jalandhar,patiala,bathinda",
    "Haryana": "gurugram,gurgaon,faridabad,panipat,ambala,karnal,rohtak,hisar",
    "Delhi": "delhi,new delhi",
    "Jharkhand": "ranchi,jamshedpur,dhanbad,bokaro",
    "Odisha": "bhubaneswar,cuttack,rourkela",
    "Chhattisgarh": "raipur,bhilai,durg,korba",
    "Assam": "guwahati,dibrugarh,silchar",
    "Uttarakhand": "dehradun,haridwar,haldwani,roorkee",
    "Himachal Pradesh": "shimla,solan,dharamshala,mandi",
    "Goa": "panaji,margao,vasco da gama,mapusa",
    "Jammu and Kashmir": "srinagar,jammu",
    "Chandigarh": "chandigarh",
    "Arunachal Pradesh": "itanagar,naharlagun,pasighat,tawang,ziro",
    "Nagaland": "kohima,dimapur,mokokchung",
    "Manipur": "imphal,thoubal,churachandpur",
    "Mizoram": "aizawl,lunglei,champhai",
    "Tripura": "agartala,udaipur,dharmanagar",
    "Meghalaya": "shillong,tura,jowai",
    "Sikkim": "gangtok,namchi,gyalshing",
    "Dadra and Nagar Haveli and Daman and Diu": "daman,diu,silvassa",
    "Lakshadweep": "kavaratti,agatti,minicoy",
    "Puducherry": "puducherry,pondicherry,karaikal,mahe,yanam",
    "Andaman and Nicobar Islands": "port blair,sri vijaya puram",
    "Ladakh": "leh,kargil"
};

// error when the city is not in the selected state's list
const cityMismatch = (form) => {
    const city = String(form.city || "").trim().toLowerCase().replace(/\s+/g, " ");
    if (!city) return "";

    const stateName = GST_STATES[findStateCode(form.state)];
    if (!stateName) return "Select a state for this city.";

    return (STATE_CITIES[stateName] || "").split(",").includes(city)
        ? ""
        : `${form.city.trim()} is not in the city list of ${stateName}.`;
};

// turns a Django error response into a readable message
const djangoError = (data) => {
    if (data && typeof data === "object") {
        return Object.values(data).flat().join(" ");
    }
    return "Unable to save company.";
};

// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

function CompanyMaster() {

    const handleEnterKey = (e) => {
        if (e.key === "Enter") {
            e.preventDefault();

            const formElement = e.currentTarget.form;

            const fields = Array.from(
                formElement.querySelectorAll(
                    'input:not([type="checkbox"]):not([type="file"]):not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled])'
                )
            );

            const currentIndex = fields.indexOf(e.currentTarget);

            if (currentIndex >= 0 && currentIndex < fields.length - 1) {
                fields[currentIndex + 1].focus();
            } else {
                formElement.querySelector('button[type="submit"]')?.focus();
            }
        }
    };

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
            toast.error("Unable to load companies from the server.");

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

        const { name } = e.target;
        let { value } = e.target;

        if (["gstin", "pan"].includes(name)) value = value.toUpperCase();
        if (["validFrom", "validTo"].includes(name)) value = maskDate(value);
        // PIN code: digits only, at most 6
        if (name === "pincode") value = value.replace(/\D/g, "").slice(0, 6);

        setForm(prev => {
            const next = { ...prev, [name]: value };

            // Clear GSTIN when GSTIN is not applicable
            if (name === "registrationType" && value === "Unregistered") {
                next.gstin = "";
            }

            // GSTIN -> state and PAN
            if (name === "gstin") {
                const code = value.slice(0, 2);
                if (GST_STATES[code]) {
                    next.stateCode = stateLabel(code);
                    if (!prev.state) next.state = GST_STATES[code];
                }
                if (value.length >= 12) next.pan = value.slice(2, 12);
            }

            return next;
        });

        setErrors(prev => ({
            ...prev,
            [name]: "",
            ...(name === "state" ? { city: "" } : {}),
            ...(name === "stateCode" ? { state: "" } : {}),
            ...(name === "validFrom" ? { validTo: "" } : {}),
            ...(name === "gstin" ? { pan: "", state: "", city: "" } : {}),
            ...(name === "registrationType" ? { gstin: "", pan: "" } : {})
        }));
    };

    // Handle file uploads
    const handleFile = (e, field) => {

        const file = e.target.files?.[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            toast.error("Please select an image file.");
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
                validFrom: showDate(response.data.validFrom),
                validTo: showDate(response.data.validTo)
            };

            // SEZ type was removed
            if (companyData.registrationType === "SEZ") {
                companyData.registrationType = "Regular";
            }

            const stateCode = findStateCode(companyData.state);
            const taxCode = findStateCode(companyData.stateCode);
            if (stateCode) companyData.state = GST_STATES[stateCode];
            if (taxCode) companyData.stateCode = stateLabel(taxCode);

            setForm(companyData);
            setEditingId(company.id);
            setErrors({});
            setScreen("form");

        } catch (error) {
            console.error("Error loading company:", error);
            toast.error("Unable to load company details.");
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
            toast.error("Unable to load company details.");
        }
    };

    // Form validation
    const validateForm = () => {

        const newErrors = {};

        if (!form.companyName.trim()) {
            newErrors.companyName = "Company name is required";
        }

        // GSTIN validation for Regular and Composition
        if (["Regular", "Composition"].includes(form.registrationType)) {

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

        // PIN code must be exactly 6 digits
        if (form.pincode && !/^[1-9][0-9]{5}$/.test(form.pincode)) {
            newErrors.pincode = "PIN code must be exactly 6 digits";
        }

        // PAN format, GSTIN match and duplicate checks
        const gstin = form.registrationType === "Unregistered"
            ? ""
            : String(form.gstin || "").trim().toUpperCase();
        const pan = String(form.pan || "").trim().toUpperCase();
        const others = companies.filter(c => c.id !== editingId);

        if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
            newErrors.pan = "Enter a valid PAN (e.g. ABCDE1234F)";
        } else if (pan && gstin && gstin.slice(2, 12) !== pan) {
            newErrors.pan = "PAN does not match the GSTIN";
        } else if (pan && others.some(c => (c.pan || "").toUpperCase() === pan)) {
            newErrors.pan = "This PAN is already used by another company";
        }

        if (gstin && others.some(c => (c.gstin || "").toUpperCase() === gstin)) {
            newErrors.gstin = "This GSTIN is already used by another company";
        }

        if (cityMismatch(form)) {
            newErrors.city = cityMismatch(form);
        }

        if (
            form.email &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)
        ) {
            newErrors.email = "Enter a valid email";
        }

        const from = toISODate(form.validFrom);
        const to = toISODate(form.validTo);

        if (form.validFrom && !from) {
            newErrors.validFrom = "Enter date as dd/mm/yy";
        }

        if (form.validTo && !to) {
            newErrors.validTo = "Enter date as dd/mm/yy";
        } else if (from && to && to < from) {
            newErrors.validTo = "Valid To must be after Valid From";
        }

        if (stateMismatch(form)) {
            newErrors.state = stateMismatch(form);
        }

        setErrors(newErrors);

        return Object.keys(newErrors).length === 0;
    };

    // Save company
    const handleSave = async (e) => {

        e.preventDefault();

        if (!validateForm()) {
            toast.error("Please correct the errors in the form.");
            return;
        }

        try {

            const formData = new FormData();

            const companyData = {
                ...form,
                companyName: form.companyName.trim(),
                gstin: form.registrationType === "Unregistered"
                    ? ""
                    : form.gstin.trim().toUpperCase(),
                pan: form.pan.trim().toUpperCase(),
                // Django needs yyyy-mm-dd
                validFrom: toISODate(form.validFrom),
                validTo: toISODate(form.validTo)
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

                toast.success("Company updated successfully!");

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

                toast.success("Company added successfully!");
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

                toast.error(djangoError(error.response.data));

                // mark the fields that Django rejected
                const data = error.response.data;
                if (data && typeof data === "object") {
                    const serverErrors = {};
                    Object.entries(data).forEach(([key, messages]) => {
                        if (key in emptyCompany) {
                            serverErrors[key] = [messages].flat().join(" ");
                        }
                    });
                    setErrors(serverErrors);
                }

            } else {

                console.log("CONNECTION ERROR:", error.message);

                toast.error("Unable to connect to Django server.");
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

            toast.success("Company moved to Deleted Companies.");

            await fetchCompanies();

        } catch (error) {
            console.error("Error deleting company:", error);
            toast.error("Unable to delete company.");
        }
    };

    // Restore company
    const restoreCompany = async (company) => {

        try {

            await api.post(`companies/${company.id}/restore/`);

            toast.success("Company restored successfully!");

            await fetchCompanies();

        } catch (error) {
            console.error("Error restoring company:", error);
            toast.error("Unable to restore company.");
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

            toast.success("Company permanently deleted.");

            await fetchCompanies();

        } catch (error) {
            console.error("Error permanently deleting company:", error);
            toast.error("Unable to permanently delete company.");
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

    // state errors are checked live, while the user types
    const mismatch = stateMismatch(form);
    const gstinMismatch = mismatch.startsWith("GSTIN");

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
                            style={errorBorder(errors.companyName)}
                            value={form.companyName}
                            onChange={handleChange}
                            readOnly={readOnly}
                            onKeyDown={handleEnterKey}
                        />

                        {errors.companyName && (
                            <small className="error">
                                {errors.companyName}
                            </small>
                        )}

                        <label>Address</label>

                        <textarea
                            name="address"
                            style={errorBorder(errors.address)}
                            value={form.address}
                            onChange={handleChange}
                            readOnly={readOnly}
                            onKeyDown={handleEnterKey}
                        />

                        {errors.address && (
                            <small className="error">{errors.address}</small>
                        )}

                        <div className="field-row three">

                            <div>
                                <label>Pincode</label>
                                <input
                                    name="pincode"
                                    style={errorBorder(errors.pincode)}
                                    value={form.pincode}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                    inputMode="numeric"
                                    maxLength={6}
                                    onKeyDown={handleEnterKey}
                                />

                                {errors.pincode && (
                                    <small className="error">{errors.pincode}</small>
                                )}
                            </div>

                            <div>
                                <label>City</label>
                                <input
                                    name="city"
                                    style={errorBorder(errors.city)}
                                    value={form.city}
                                    onChange={handleChange}
                                    onBlur={() => setErrors(prev => ({
                                        ...prev,
                                        city: cityMismatch(form)
                                    }))}
                                    readOnly={readOnly}
                                    onKeyDown={handleEnterKey}
                                />

                                {errors.city && (
                                    <small className="error">{errors.city}</small>
                                )}
                            </div>

                            <div>
                                <label>State</label>
                                <select
                                    name="state"
                                    style={errorBorder(errors.state || (mismatch && !gstinMismatch))}
                                    value={form.state}
                                    onChange={handleChange}
                                    disabled={readOnly}
                                    onKeyDown={handleEnterKey}
                                >
                                    <option value="">Select State...</option>
                                    {Object.values(GST_STATES).map(name => (
                                        <option key={name} value={name}>{name}</option>
                                    ))}
                                    {form.state && !Object.values(GST_STATES).includes(form.state) && (
                                        <option value={form.state}>{form.state}</option>
                                    )}
                                </select>

                                {stateMismatch(form) && (
                                    <small className="error">{stateMismatch(form)}</small>
                                )}
                            </div>

                        </div>

                        <div className="field-row">

                            <div>
                                <label>Contact / Mobile</label>
                                <input
                                    name="contact"
                                    style={errorBorder(errors.contact)}
                                    value={form.contact}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                    onKeyDown={handleEnterKey}
                                />

                                {errors.contact && (
                                    <small className="error">{errors.contact}</small>
                                )}
                            </div>

                            <div>
                                <label>Email</label>
                                <input
                                    name="email"
                                    style={errorBorder(errors.email)}
                                    value={form.email}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                    onKeyDown={handleEnterKey}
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
                                    style={errorBorder(errors.registrationType)}
                                    value={form.registrationType}
                                    onChange={handleChange}
                                    disabled={readOnly}
                                    onKeyDown={handleEnterKey}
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
                                </select>

                            </div>

                            {/* GSTIN box: disabled for Unregistered */}

                            <div>

                                <label>GSTIN{form.registrationType !== "Unregistered" && " *"}</label>

                                <input
                                    name="gstin"
                                    value={form.gstin || ""}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                    maxLength={15}
                                    placeholder="Enter GSTIN"
                                    disabled={form.registrationType === "Unregistered"}
                                    style={form.registrationType === "Unregistered"
                                        ? { background: "#f3f4f6", cursor: "not-allowed" }
                                        : errorBorder(errors.gstin || gstinMismatch)}
                                    onKeyDown={handleEnterKey}
                                />

                                {errors.gstin && (
                                    <small className="error">
                                        {errors.gstin}
                                    </small>
                                )}

                            </div>

                        </div>

                        <div className="field-row">

                            <div>
                                <label>State Code / State</label>

                                <select
                                    name="stateCode"
                                    style={errorBorder(errors.stateCode || mismatch)}
                                    value={form.stateCode}
                                    onChange={handleChange}
                                    disabled={readOnly}
                                    onKeyDown={handleEnterKey}
                                >
                                    <option value="">Select State...</option>
                                    {Object.keys(GST_STATES).map(code => (
                                        <option key={code} value={stateLabel(code)}>
                                            {stateLabel(code)}
                                        </option>
                                    ))}
                                    {form.stateCode && !findStateCode(form.stateCode) && (
                                        <option value={form.stateCode}>{form.stateCode}</option>
                                    )}
                                </select>

                                {stateMismatch(form) && (
                                    <small className="error">{stateMismatch(form)}</small>
                                )}
                            </div>

                            <div>
                                <label>PAN Number</label>

                                <input
                                    name="pan"
                                    style={errorBorder(errors.pan)}
                                    value={form.pan}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                    maxLength={10}
                                    onKeyDown={handleEnterKey}
                                />

                                {errors.pan && (
                                    <small className="error">{errors.pan}</small>
                                )}
                            </div>

                        </div>

                        <div className="field-row">

                            <div>
                                <label>Valid From</label>

                                <input
                                    type="text"
                                    inputMode="numeric"
                                    placeholder="dd/mm/yy"
                                    name="validFrom"
                                    style={errorBorder(errors.validFrom)}
                                    value={form.validFrom}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                    onKeyDown={handleEnterKey}
                                />

                                {errors.validFrom && (
                                    <small className="error">{errors.validFrom}</small>
                                )}
                            </div>

                            <div>
                                <label>Valid To</label>

                                <input
                                    type="text"
                                    inputMode="numeric"
                                    placeholder="dd/mm/yy"
                                    name="validTo"
                                    style={errorBorder(errors.validTo)}
                                    value={form.validTo}
                                    onChange={handleChange}
                                    readOnly={readOnly}
                                    onKeyDown={handleEnterKey}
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

                    <div className="toolbar-left">

                        <button
                            type="button"
                            onClick={backToList}
                            className="cancel-btn"
                            title="Back to List"
                        >
                            <ArrowLeft size={16} />
                        </button>

                        <h2>View Company</h2>

                    </div>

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
                            ["Valid From", showDate(company.validFrom)],
                            ["Valid To", showDate(company.validTo)]
                        ]
                            .filter(([label]) =>
                                label !== "GSTIN" ||
                                company.registrationType !== "Unregistered"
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

                    <div className="toolbar-left">

                        <button
                            type="button"
                            className="cancel-btn"
                            onClick={backToList}
                            title="Back to List"
                        >
                            <ArrowLeft size={16} />
                        </button>

                        <h2>
                            {editingId ? "Edit Company" : "Add Company"}
                        </h2>

                    </div>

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
                                    {showDate(company.validFrom)} - {showDate(company.validTo)}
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