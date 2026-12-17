const originalFetch = window.fetch.bind(window);

window.fetch = (input, init = {}) => {
    const url = input instanceof Request ? input.url : String(input);
    const company = JSON.parse(localStorage.getItem("openedCompany") || "null");

    if (!company || !url.includes("/api/")) return originalFetch(input, init);

    const headers = new Headers(
        init.headers || (input instanceof Request ? input.headers : undefined)
    );
    headers.set("X-Company-ID", company.id);
    const token = localStorage.getItem("access");   // use your login's key name
    if (token) headers.set("Authorization", `Bearer ${token}`);

    return originalFetch(input, { ...init, headers });
};