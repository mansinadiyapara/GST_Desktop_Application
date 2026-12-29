
import axios from "axios";

const api = axios.create({
    baseURL: "http://127.0.0.1:8000/api/",
    headers: {
        "Content-Type": "application/json",
    },
});

api.interceptors.request.use(
    (config) => {
        const access = localStorage.getItem("access");
        const companyData = localStorage.getItem("openedCompany");

        config.headers = config.headers || {};

        // Send JWT access token
        if (access) {
            config.headers.Authorization = `Bearer ${access}`;
        }

        // Send selected MongoDB company ObjectId
        if (companyData) {
            try {
                const company = JSON.parse(companyData);
                const companyId = company.id || company._id;

                if (companyId) {
                    config.headers["X-Company-ID"] = String(companyId);
                }
            } catch (error) {
                console.error("Invalid company data:", error);
            }
        }

        return config;
    },
    (error) => Promise.reject(error)
);

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const url = error.config?.url || "";

        const isAuthCall =
            url.includes("auth/login") ||
            url.includes("auth/signup");

        if (error.response?.status === 401 && !isAuthCall) {
            localStorage.removeItem("access");
            localStorage.removeItem("refresh");
            localStorage.removeItem("user");
            window.location.reload();
        }

        return Promise.reject(error);
    }
);

export default api;
