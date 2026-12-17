import { useState, useEffect, useRef } from "react";
import {
    Building2,
    ChevronDown,
    ChevronUp,
    Phone,
    CircleHelp,
    LogOut
} from "lucide-react";

import { useCompany } from "../context/CompanyContext";
import "../css/Header.css";

function Header({ user, onLogout, onOpenCompanyMaster }) {

    const { openedCompany } = useCompany();

    const [menuOpen, setMenuOpen] = useState(false);
    const [companyOpen, setCompanyOpen] = useState(false);

    const profileRef = useRef(null);
    const companyRef = useRef(null);

    // Close the menus when clicking outside them
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (profileRef.current && !profileRef.current.contains(e.target)) {
                setMenuOpen(false);
            }
            if (companyRef.current && !companyRef.current.contains(e.target)) {
                setCompanyOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Display name + initials (falls back to username/email, then "Admin")
    const fullName =
        `${user?.first_name || ""} ${user?.last_name || ""}`.trim() ||
        user?.username ||
        user?.email ||
        "Admin";

    const initials =
        (user?.first_name?.[0] || "") + (user?.last_name?.[0] || "") ||
        fullName.slice(0, 2);

    return (
        <header className="header">

            {/* Company Selection */}
            <div className="company-wrap" ref={companyRef}>

                <button
                    type="button"
                    className="company-select"
                    onClick={() => setCompanyOpen((open) => !open)}
                >
                    <Building2 size={16} />

                    <span>{openedCompany?.companyName || "My Company"}</span>

                    {openedCompany && <span className="online-dot"></span>}

                    {companyOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>

                {companyOpen && (
                    <div className="company-menu">
                        <button
                            type="button"
                            className="company-menu-item"
                            onClick={() => {
                                setCompanyOpen(false);
                                onOpenCompanyMaster?.();
                            }}
                        >
                            <Building2 size={16} />
                            <span>Open Company Master</span>
                        </button>
                    </div>
                )}

            </div>

            {/* Customer Support */}
            <div className="support">

                <Phone size={16} />

                <span>
                    Customer Support: +91 9909552128
                </span>

            </div>

            {/* Right Header */}
            <div className="header-right">

                <div className="help">
                    <CircleHelp size={16} />
                    <span>Help</span>
                </div>

                <div className="profile-wrap" ref={profileRef}>

                    <div
                        className="profile"
                        onClick={() => setMenuOpen((open) => !open)}
                    >

                        <span className="profile-icon">
                            {initials.toUpperCase()}
                        </span>

                        <span>{fullName}</span>

                        <ChevronDown size={14} />

                    </div>

                    {menuOpen && (
                        <div className="profile-menu">

                            <div className="profile-menu-info">
                                <strong>{fullName}</strong>
                                <small>{user?.email}</small>
                            </div>

                            <button
                                type="button"
                                className="profile-menu-item"
                                onClick={() => {
                                    setMenuOpen(false);
                                    onLogout && onLogout();
                                }}
                            >
                                <LogOut size={14} />
                                <span>Logout</span>
                            </button>

                        </div>
                    )}

                </div>

            </div>

        </header>
    );
}

export default Header;