import { useState, useEffect, useRef } from "react";
import {
    Building2,
    ChevronDown,
    Phone,
    CircleHelp,
    LogOut
} from "lucide-react";

function Header({ user, onLogout }) {

    const [menuOpen, setMenuOpen] = useState(false);
    const profileRef = useRef(null);

    // Close the menu when clicking outside it
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (profileRef.current && !profileRef.current.contains(e.target)) {
                setMenuOpen(false);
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
            <div className="company-select">
                <Building2 size={16} />

                <span>My Company</span>

                <span className="online-dot"></span>

                <ChevronDown size={14} />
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