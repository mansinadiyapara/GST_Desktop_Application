
import axios from "axios";

const api = axios.create({
    baseURL: "http://127.0.0.1:8000/api/",
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem("access");
    if (token) config.headers.Authorization = `Bearer ${token}`;

    const company = JSON.parse(localStorage.getItem("openedCompany") || "null");
    if (company) config.headers["X-Company-ID"] = company.id;
    return config;
});

<<<<<<< Updated upstream
export default api;
=======
api.interceptors.response.use(
    (res) => res,
    (err) => {
        const url = err.config?.url || "";
        const isAuthCall = url.includes("auth/login") || url.includes("auth/signup");
        if (err.response?.status === 401 && !isAuthCall) {
            localStorage.removeItem("access");
            localStorage.removeItem("refresh");
            localStorage.removeItem("user");
            window.location.reload();          // App shows the Login page again
        }
        return Promise.reject(err);
    }
);

export default api;
>>>>>>> Stashed changes
