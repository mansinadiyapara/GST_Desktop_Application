import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { CompanyProvider } from "./context/CompanyContext";
import "./index.css";
import "./api/companyFetch";

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <CompanyProvider>
            <App />
        </CompanyProvider>
    </StrictMode>
);