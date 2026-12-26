import { useState, useEffect } from "react";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import api from "./api/axios";
import SubAdmins from "./pages/SubAdmins";
import TitleBar from "./components/TitleBar";
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import Tabs from "./components/Tabs";
import CompanyMaster from "./pages/CompanyMaster";
import ItemGroup from "./pages/ItemGroup";
import ItemMaster from "./pages/ItemMaster";
import UnitMaster from "./pages/UnitMaster";
import StockSummary from "./pages/StockSummary";
import LedgerGroups from "./pages/LedgerGroup";
import LedgerMaster from "./pages/LedgerMaster";
import PurchaseMaster from "./pages/PurchaseMaster";
import PurchaseReturn from "./pages/PurchaseReturn";
import SaleMaster from "./pages/SaleMaster";
import SaleReturn from "./pages/SaleReturn";
import Payment from "./pages/Payment";
import PaymentLedger from "./pages/PaymentLedger";
import Receipt from "./pages/Receipt";
import ExpenseMaster from "./pages/ExpenseMaster";
import Setting from "./pages/Setting";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/login";
import Signup from "./pages/Signup";

import {
    signupApi,
    saveSession,
    clearSession,
    getStoredUser,
} from "./api/auth";

import "./App.css";

function App() {

    // ---------- TABS ----------
    const [tabs, setTabs] = useState(["Dashboard"]);
    const [activeTab, setActiveTab] = useState("Dashboard");

    // ---------- AUTH ----------
    // User is restored from localStorage so a page refresh keeps you logged in
    const [user, setUser] = useState(() =>
        localStorage.getItem("access") ? getStoredUser() : null
    );
    const [authPage, setAuthPage] = useState("login");   // "login" | "signup"

    const isLoggedIn = !!user;

    useEffect(() => {
        if (!localStorage.getItem("access")) return;
        api.get("auth/me/")
            .then(({ data }) => {
                localStorage.setItem("user", JSON.stringify(data));
                setUser(data);
            })
            .catch(() => {});   // 401 is handled in axios.js
    }, []);

    const handleLogin = async (form) => {
        try {
            const { data } = await api.post("auth/login/", form);   // { access, refresh, user }
            saveSession(data);
            localStorage.removeItem("openedCompany");
            setUser(data.user);   // this opens the dashboard
        } catch (err) {
            throw new Error(
                err.response?.data?.message || err.message || "Cannot sign in."
            );
        }
    };

    const handleSignup = async (form) => {
        // signupApi throws an Error on failure; the Signup form shows err.message
        await signupApi(form);

        // after a successful signup, send the user to the Sign In tab
        setAuthPage("login");
    };

    const handleLogout = () => {
        clearSession();
        localStorage.removeItem("openedCompany");
        window.location.reload();
    };

    // Open Module
    const openPage = (page) => {
        if (!tabs.includes(page)) {
            setTabs([...tabs, page]);
        }
        setActiveTab(page);
    };

    // Select Tab
    const selectTab = (page) => {
        setActiveTab(page);
    };

    // Close Tab
    const closeTab = (page) => {
        const updatedTabs = tabs.filter((tab) => tab !== page);

        setTabs(updatedTabs);

        if (activeTab === page) {
            setActiveTab(updatedTabs[updatedTabs.length - 1] || "Dashboard");
        }
    };

    // Add New Tab
    const addTab = () => {
        openPage("New Module");
    };

    // ---------- NOT LOGGED IN: show Login / Signup ----------
    if (!isLoggedIn) {

        return (

            <div className="app-container">

                <TitleBar />

                {authPage === "login" ? (
                    <Login
                        onLogin={handleLogin}
                        onSwitchToSignup={() => setAuthPage("signup")}
                    />
                ) : (
                    <Signup
                        onSignup={handleSignup}
                        onSwitchToLogin={() => setAuthPage("login")}
                    />
                )}

            </div>

        );

    }

    // ---------- LOGGED IN: main application ----------
    return (

        <div className="app-container">

<<<<<<< Updated upstream
=======
            {/* Toast popup messages for the whole app */}
            <ToastContainer position="top-right" autoClose={3000} />

            {/* Keyboard shortcuts for the whole app */}
            <GlobalShortcuts onOpenPage={openPage} />

>>>>>>> Stashed changes
            {/* Application Title Bar */}
            <TitleBar />

            {/* Header (user is available if you want to show the name) */}
            <Header
                user={user}
                onLogout={handleLogout}
                onOpenCompanyMaster={() => openPage("Company Master")}
            />

            <div className="main-layout">

                {/* Sidebar */}
                <Sidebar
                    onOpenPage={openPage}
                    activePage={activeTab}
                />

                <main className="content-area">

                    {/* Tabs */}
                    <Tabs
                        tabs={tabs}
                        activeTab={activeTab}
                        onSelectTab={selectTab}
                        onCloseTab={closeTab}
                        onAddTab={addTab}
                    />

                    {/* Main Workspace */}
                    <div className="workspace">

                        {activeTab === "Dashboard" ? (
                            <Dashboard activePage={activeTab} />
                        ) : activeTab === "Company Master" ? (
                            <CompanyMaster />
                        ) : activeTab === "Item Groups" ? (
                            <ItemGroup />
                        ) : activeTab === "Item Master" ? (
                            <ItemMaster />
                        ) : activeTab === "Unit Master" ? (
                            <UnitMaster />
                        ) : activeTab === "Stock Summary" ? (
                            <StockSummary />
                        ) : activeTab === "Ledger Groups" ? (
                            <LedgerGroups />
                        ) : activeTab === "Ledger Master" ? (
                            <LedgerMaster />
                        ) : activeTab === "Purchase Master" ? (
                            <PurchaseMaster />
                        ) : activeTab === "Purchase Return" ? (
                            <PurchaseReturn />
                        ) : activeTab === "Sales Master" ? (
                            <SaleMaster />
                        ) : activeTab === "Sales Return" ? (
                            <SaleReturn />
                        ) : activeTab === "Payment" ? (
                            <Payment />
                        ) : activeTab === "Payment Ledger" ? (
                            <PaymentLedger />
                        ) : activeTab === "Receipt" ? (
                            <Receipt />
                        ) : activeTab === "Expense Master" ? (
                            <ExpenseMaster />
                        ) : activeTab === "Setting" || activeTab === "Settings" ? (
                            <Setting />
                        ) : activeTab === "Sub Admins" ? (
                            <SubAdmins />
                        ) : (
                            <div className="module-content">
                                <h2>{activeTab}</h2>
                                <p>This module is under development.</p>
                            </div>
                        )}

                    </div>

                </main>

            </div>

        </div>

    );

}

export default App;