import "./api/companyFetch";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { CompanyProvider } from "./context/CompanyContext";
import "./index.css";


createRoot(document.getElementById("root")).render(
    <StrictMode>
        <CompanyProvider>
            <App />
        </CompanyProvider>
    </StrictMode>
);