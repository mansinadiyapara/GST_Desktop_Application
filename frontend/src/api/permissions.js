import { getStoredUser } from "./auth";

export function can(module, action) {
    const user = getStoredUser();
    if (!user) return false;
    if (user.is_main_admin) return true;
    return (user.module_permissions?.[module] || []).includes(action);
}

export function canSeeField(module, field) {
    const user = getStoredUser();
    if (!user) return false;
    if (user.is_main_admin) return true;
    const allowed = user.field_permissions?.[module];
    return allowed === undefined || allowed.includes(field);
}