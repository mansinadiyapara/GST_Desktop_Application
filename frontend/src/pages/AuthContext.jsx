import { createContext, useContext, useEffect, useState } from "react";
import api from "./api/axios";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!localStorage.getItem("access")) {
            setLoading(false);
            return;
        }
        api.get("auth/me/")
            .then((r) => setUser(r.data))
            .catch(() => localStorage.removeItem("access"))
            .finally(() => setLoading(false));
    }, []);

    // call after login/signup succeeds; data = the API response
    const login = (data) => {
        localStorage.setItem("access", data.access);
        localStorage.setItem("refresh", data.refresh);
        setUser(data.user);
    };

    const logout = () => {
        localStorage.removeItem("access");
        localStorage.removeItem("refresh");
        localStorage.removeItem("openedCompany");
        setUser(null);
    };

    // UI only: the backend enforces the real rules
    const can = (module, action) =>
        !!user &&
        (user.is_main_admin ||
            (user.module_permissions?.[module] || []).includes(action));

    return (
        <AuthCtx.Provider value={{ user, loading, login, logout, can }}>
            {children}
        </AuthCtx.Provider>
    );
}