import { X, Plus, Search } from "lucide-react";

function Tabs({
    tabs,
    activeTab,
    onSelectTab,
    onCloseTab,
    onAddTab
}) {

    return (

        <div className="tab-navigation">

            {/* Open Tabs */}
            {tabs.map((tab) => (

                <div
                    key={tab}
                    className={`tab ${
                        activeTab === tab ? "active" : ""
                    }`}
                    onClick={() => onSelectTab(tab)}
                >

                    <span>{tab}</span>

                    {tab !== "Dashboard" && (

                        <X
                            size={14}
                            onClick={(e) => {
                                e.stopPropagation();
                                onCloseTab(tab);
                            }}
                        />

                    )}

                </div>

            ))}

            {/* Add Tab */}
            <button
                className="add-tab"
                onClick={onAddTab}
                title="Open new tab"
            >
                <Plus size={19} />
            </button>

            {/* Universal Search */}
            <div className="universal-search">

                <Search size={15} />

                <input
                    placeholder="Universal Search..."
                />

            </div>

        </div>

    );

}

export default Tabs;