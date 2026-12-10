import { TrendingUp } from "lucide-react";

function Dashboard({ activePage }) {

    if (activePage === "Dashboard") {

        return (

            <div className="welcome-screen">

                <TrendingUp
                    size={55}
                    strokeWidth={1.5}
                />

                <h2>
                    Welcome to GST Desktop App
                </h2>

                <p>
                    Search for a module or open a menu item
                    from the left to begin.
                </p>

            </div>

        );

    }

    return (

        <div className="module-content">

            <h2>{activePage}</h2>

            <p>
                Welcome to the {activePage} module.
            </p>

            <button className="primary-button">
                + Add New
            </button>

        </div>

    );

}

export default Dashboard;