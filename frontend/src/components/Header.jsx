import {
    Building2,
    ChevronDown,
    Phone,
    CircleHelp
} from "lucide-react";

function Header() {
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

                <div className="profile">

                    <span className="profile-icon">
                        AD
                    </span>

                    <span>Admin</span>

                    <ChevronDown size={14} />

                </div>

            </div>

        </header>
    );
}

export default Header;