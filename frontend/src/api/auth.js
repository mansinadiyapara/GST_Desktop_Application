const BASE = "http://127.0.0.1:8000/api/auth";

async function post(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || data.detail || "Something went wrong.");
  return data;
}

export const loginApi = (payload) => post("/login/", payload);
export const signupApi = (payload) => post("/signup/", payload);

export function saveSession({ access, refresh, user }) {
  localStorage.setItem("access", access);
  localStorage.setItem("refresh", refresh);
  localStorage.setItem("user", JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem("access");
  localStorage.removeItem("refresh");
  localStorage.removeItem("user");
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user"));
  } catch {
    return null;
  }
}

  export function authFetch(url, options = {}) {
    const company = JSON.parse(localStorage.getItem("openedCompany") || "null");
    return fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("access")}`,
        ...(company ? { "X-Company-ID": company.id } : {}),
        ...options.headers,
      },
    });
  }