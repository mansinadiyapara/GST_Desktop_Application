import { createContext, useContext, useEffect, useState } from "react";

const CompanyContext = createContext(null);

export function CompanyProvider({ children }) {
    // Remember the opened company after a restart
    const [openedCompany, setOpenedCompany] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("openedCompany"));
        } catch {
            return null;
        }
    });

    useEffect(() => {
        if (openedCompany) {
            localStorage.setItem("openedCompany", JSON.stringify(openedCompany));
        } else {
            localStorage.removeItem("openedCompany");
        }
    }, [openedCompany]);

    return (
        <CompanyContext.Provider value={{ openedCompany, setOpenedCompany }}>
            {children}
        </CompanyContext.Provider>
    );
}

export const useCompany = () => useContext(CompanyContext);