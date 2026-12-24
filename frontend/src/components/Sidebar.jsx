import { useState } from "react";
import { can } from "../api/permissions";
import {
    Package,
    BookOpen,
    Receipt,
    Settings,
    Building2,
    ChevronDown,
    ChevronRight,
    Menu,
    Search
} from "lucide-react";

function Sidebar({ onOpenPage, activePage }) {

    const [collapsed, setCollapsed] = useState(false);

    const PAGE_MODULE = {
        "Item Groups": "item_group",
        "Item Master": "item",
        "Unit Master": "unit",
        "Stock Summary": "item",
        "Ledger Groups": "ledger_group",
        "Ledger Master": "ledger",
        "Purchase Master": "purchase",
        "Purchase Return": "purchase_return",
        "Sales Master": "sales",
        "Sales Return": "sales_return",
        "Payment": "payment",
        "Payment Ledger": "payment",
        "Receipt": "receipt",
        "Expense Master": "expense",
        "Settings": "settings",
        "Sub Admins": "users",
    };

    const [search, setSearch] = useState("");

    const [expanded, setExpanded] = useState({
        Company: true,
        Inventory: true,
        Accounts: true,
        Transactions: true,
        Settings: true
    });

    const menuItems = [
        {
            name: "Inventory",
            icon: Package,
            children: [
                "Item Groups",
                "Item Master",
                "Unit Master",
                "Stock Summary"
            ]
        },
        {
            name: "Accounts",
            icon: BookOpen,
            children: [
                "Ledger Groups",
                "Ledger Master"
            ]
        },

        {
            name: "Transactions",
            icon: Receipt,
            children: [
                "Purchase Master",
                "Purchase Return",
                "Sales Master",
                "Sales Return",
                "Payment",
                "Payment Ledger",
                "Receipt",
                "Expense Master"
            ]
        },
        {
            name: "Settings",
            icon: Settings,
            children: [
                "Settings",
                "Sub Admins"
            ]
        }
    ];

    const toggleMenu = (name) => {
        setExpanded({
            ...expanded,
            [name]: !expanded[name]
        });
    };

    const visibleMenus = menuItems
        .map((item) => ({
            ...item,
            children: item.children.filter(
                (child) => !PAGE_MODULE[child] || can(PAGE_MODULE[child], "view")
            )
        }))
        .filter((item) => item.children.length > 0);

    const filteredMenus = visibleMenus
        .map((item) => ({
            ...item,
            children: item.children.filter((child) =>
                child.toLowerCase().includes(search.toLowerCase())
            )
        }))
        .filter((item) =>
            item.name.toLowerCase().includes(search.toLowerCase()) ||
            item.children.length > 0
        );

    return (

        <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>

            {/* Sidebar Heading */}
            <div className="sidebar-heading">

                {!collapsed && <strong>MENU</strong>}

                <button
                    className="icon-button"
                    onClick={() => setCollapsed(!collapsed)}
                >
                    <Menu size={20} />
                </button>

            </div>

            {!collapsed && (

                <>

                    {/* Search */}
                    <div className="search-box">

                        <Search size={16} />

                        <input
                            type="text"
                            placeholder="Search modules..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />

                    </div>

                    {/* Menu List */}
                    <div className="menu-list">

                        {filteredMenus.map((item) => {

                            const Icon = item.icon;

                            return (

                                <div key={item.name}>

                                    <div
                                        className="menu-heading"
                                        onClick={() => toggleMenu(item.name)}
                                    >

                                        <Icon size={19} />

                                        <span>{item.name}</span>

                                        {expanded[item.name]
                                            ? <ChevronDown size={16} />
                                            : <ChevronRight size={16} />
                                        }

                                    </div>

                                    {expanded[item.name] && (

                                        <div className="submenu">

                                            {item.children.map((child) => (

                                                <div
                                                    key={child}
                                                    className={`submenu-item ${
                                                        activePage === child
                                                            ? "selected"
                                                            : ""
                                                    }`}
                                                    onClick={() => onOpenPage(child)}
                                                >

                                                    {child}

                                                </div>

                                            ))}

                                        </div>

                                    )}

                                </div>

                            );

                        })}

                    </div>

                </>

            )}

        </aside>

    );
}

export default Sidebar;