import { useState } from "react";

import TitleBar from "./components/TitleBar";
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import Tabs from "./components/Tabs";
import CompanyMaster from "./pages/CompanyMaster";
import ItemGroup from "./pages/ItemGroup";
import ItemMaster from "./pages/ItemMaster";
import LedgerGroups from "./pages/LedgerGroup";
import LedgerMaster from "./pages/LedgerMaster";
import PurchaseMaster from "./pages/PurchaseMaster";
import PurchaseReturn from "./pages/PurchaseReturn";
import SaleMaster from "./pages/SaleMaster";
<<<<<<< Updated upstream
=======
import SaleReturn from "./pages/SaleReturn";
import Payment from "./pages/Payment";
import Receipt from "./pages/Receipt";
import ExpenseMaster from "./pages/ExpenseMaster";
>>>>>>> Stashed changes
import Dashboard from "./pages/Dashboard";

import "./App.css";

function App() {

    const [tabs, setTabs] = useState([
        "Dashboard"
    ]);

    const [activeTab, setActiveTab] = useState(
        "Dashboard"
    );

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

        const updatedTabs = tabs.filter(
            (tab) => tab !== page
        );

        setTabs(updatedTabs);

        if (activeTab === page) {

            setActiveTab(
                updatedTabs[updatedTabs.length - 1] || "Dashboard"
            );

        }

    };

    // Add New Tab
    const addTab = () => {

        openPage("New Module");

    };

    return (

        <div className="app-container">

            {/* Application Title Bar */}
            <TitleBar />

            {/* Header */}
            <Header />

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
                        ) : activeTab === "Ledger Groups" ? (
                            <LedgerGroups />
                        ) : activeTab === "Ledger Master" ? (
<<<<<<< Updated upstream
                                <LedgerMaster />
                        ) : activeTab === "Purchase Master" ? (
                                <PurchaseMaster />
                        ) : activeTab === "Purchase Return" ? (
                                <PurchaseReturn />
                        ) : activeTab === "Sales Master" ? (
                                <SaleMaster />
=======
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
                        ) : activeTab === "Receipt" ? (
                            <Receipt />
                        ) : activeTab === "Expense Master" ? (
                            <ExpenseMaster />
>>>>>>> Stashed changes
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