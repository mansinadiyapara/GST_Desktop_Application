
import axios from "axios";

const api = axios.create({
    baseURL: "http://127.0.0.1:8000/api/",
});

api.interceptors.request.use((config) => {
    const company = JSON.parse(localStorage.getItem("openedCompany") || "null");
    if (company) config.headers["X-Company-ID"] = company.id;
    return config;
});

export default api;
