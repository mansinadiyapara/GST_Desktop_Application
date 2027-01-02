import { useState } from "react";
import "../css/Auth.css";

/* Building icon (no extra library needed) */
const BuildingIcon = () => (
    <svg
        width="40"
        height="40"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <rect x="4" y="2" width="16" height="20" rx="2" />
        <path d="M9 22v-4h6v4" />
        <path d="M8 6h.01M12 6h.01M16 6h.01" />
        <path d="M8 10h.01M12 10h.01M16 10h.01" />
        <path d="M8 14h.01M12 14h.01M16 14h.01" />
    </svg>
);

/*
  Props (all optional):
    onLogin(form)     -> called when the form is valid
    onSwitchToSignup  -> called when the "Sign Up" tab is clicked
*/
// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

export default function Login({ onLogin, onSwitchToSignup }) {

    const [form, setForm] = useState({
        email: "",
        password: ""
    });

    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [loading, setLoading] = useState(false);

    const updateField = (field, value) => {
        setForm((current) => ({ ...current, [field]: value }));
        setError("");
        setFieldErrors((current) => ({ ...current, [field]: false }));
    };

    const handleSubmit = async (event) => {

        event.preventDefault();

        const email = form.email.trim();

        // check both fields, so all wrong inputs turn red together
        const invalid = {};

        if (!email) {
            invalid.email = "Please enter your email.";
        } else if (!/^\S+@\S+\.\S+$/.test(email)) {
            invalid.email = "Please enter a valid email address.";
        }

        if (!form.password) {
            invalid.password = "Please enter your password.";
        }

        setFieldErrors(invalid);

        if (Object.keys(invalid).length) {
            setError(Object.values(invalid)[0]);
            return;
        }

        setLoading(true);

        try {
            if (onLogin) {
                await onLogin({ email, password: form.password });
            }
        } catch (err) {
            const message = err?.message || "Sign in failed. Please try again.";
            setError(message);

            // wrong login details: mark both inputs
            const wrongDetails = /credential|no active account|invalid/i.test(message);
            setFieldErrors({
                email: wrongDetails || /email/i.test(message),
                password: wrongDetails || /password/i.test(message)
            });
        } finally {
            setLoading(false);
        }

    };

    // Enter moves to the next input field instead of submitting
    const handleEnterKey = (e) => {
        if (e.key !== "Enter" || e.shiftKey || e.target.tagName !== "INPUT") return;

        e.preventDefault();

        const fields = Array.from(e.currentTarget.querySelectorAll("input"));
        const next = fields[fields.indexOf(e.target) + 1];

        if (next) {
            next.focus();
            next.select();
        } else {
            e.currentTarget.querySelector(".auth-submit")?.focus();
        }
    };

    return (

        <main className="auth-page">

            {/* BRAND */}

            <div className="auth-brand">

                <div className="auth-logo">
                    <BuildingIcon />
                </div>

                <h1>GST Desktop</h1>
                <p>Manage your business with ease</p>

            </div>


            {/* CARD */}

            <section className="auth-card">

                <div className="auth-tabs">

                    <button
                        type="button"
                        className="auth-tab active"
                    >
                        Sign In
                    </button>

                    <button
                        type="button"
                        className="auth-tab"
                        onClick={onSwitchToSignup}
                    >
                        Sign Up
                    </button>

                </div>


                <form
                    className="auth-form"
                    onSubmit={handleSubmit}
                    onKeyDown={handleEnterKey}
                    noValidate
                >

                    <div className="auth-field">

                        <label htmlFor="loginEmail">Email</label>

                        <input
                            id="loginEmail"
                            style={errorBorder(fieldErrors.email)}
                            type="email"
                            placeholder="you@example.com"
                            autoComplete="email"
                            autoFocus
                            value={form.email}
                            onChange={(e) => updateField("email", e.target.value)}
                        />

                    </div>


                    <div className="auth-field">

                        <label htmlFor="loginPassword">Password</label>

                        <input
                            id="loginPassword"
                            style={errorBorder(fieldErrors.password)}
                            type="password"
                            placeholder="••••••••"
                            autoComplete="current-password"
                            value={form.password}
                            onChange={(e) => updateField("password", e.target.value)}
                        />

                    </div>


                    {error && (
                        <p className="auth-error">{error}</p>
                    )}


                    <button
                        type="submit"
                        className="auth-submit"
                        disabled={loading}
                    >
                        {loading ? "Signing in..." : "Sign In"}
                    </button>

                </form>

            </section>


            <p className="auth-footer">
                © {new Date().getFullYear()} GST Desktop. All rights reserved.
            </p>

        </main>

    );

}