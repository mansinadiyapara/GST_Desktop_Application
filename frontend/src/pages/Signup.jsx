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

const emptyForm = {
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: ""
};

/*
  Props (all optional):
    onSignup(form)   -> called when the form is valid
    onSwitchToLogin  -> called when the "Sign In" tab is clicked
*/
export default function Signup({ onSignup, onSwitchToLogin }) {

    const [form, setForm] = useState(emptyForm);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const updateField = (field, value) => {
        setForm((current) => ({ ...current, [field]: value }));
        setError("");
    };

    const handleSubmit = async (event) => {

        event.preventDefault();

        const firstName = form.firstName.trim();
        const lastName = form.lastName.trim();
        const username = form.username.trim();
        const email = form.email.trim();
        const phone = form.phone.trim();

        if (!firstName || !lastName) {
            setError("Please enter your first and last name.");
            return;
        }

        if (!username) {
            setError("Please enter a username.");
            return;
        }

        if (!/^\S+@\S+\.\S+$/.test(email)) {
            setError("Please enter a valid email address.");
            return;
        }

        if (phone && !/^[+\d][\d\s-]{7,15}$/.test(phone)) {
            setError("Please enter a valid phone number.");
            return;
        }

        if (form.password.length < 8) {
            setError("Password must be at least 8 characters.");
            return;
        }

        if (form.password !== form.confirmPassword) {
            setError("Password and Confirm Password do not match.");
            return;
        }

        setLoading(true);

        try {
            if (onSignup) {
                await onSignup({
                    firstName,
                    lastName,
                    username,
                    email,
                    phone,
                    password: form.password
                });
            }
        } catch (err) {
            setError(err?.message || "Could not create account. Please try again.");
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
                        className="auth-tab"
                        onClick={onSwitchToLogin}
                    >
                        Sign In
                    </button>

                    <button
                        type="button"
                        className="auth-tab active"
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

                    <div className="auth-row">

                        <div className="auth-field">

                            <label htmlFor="firstName">
                                First Name <b>*</b>
                            </label>

                            <input
                                id="firstName"
                                type="text"
                                placeholder="John"
                                autoComplete="given-name"
                                autoFocus
                                value={form.firstName}
                                onChange={(e) => updateField("firstName", e.target.value)}
                            />

                        </div>


                        <div className="auth-field">

                            <label htmlFor="lastName">
                                Last Name <b>*</b>
                            </label>

                            <input
                                id="lastName"
                                type="text"
                                placeholder="Doe"
                                autoComplete="family-name"
                                value={form.lastName}
                                onChange={(e) => updateField("lastName", e.target.value)}
                            />

                        </div>

                    </div>


                    <div className="auth-field">

                        <label htmlFor="username">
                            Username <b>*</b>
                        </label>

                        <input
                            id="username"
                            type="text"
                            placeholder="johndoe"
                            autoComplete="username"
                            value={form.username}
                            onChange={(e) => updateField("username", e.target.value)}
                        />

                    </div>


                    <div className="auth-field">

                        <label htmlFor="signupEmail">
                            Email <b>*</b>
                        </label>

                        <input
                            id="signupEmail"
                            type="email"
                            placeholder="you@example.com"
                            autoComplete="email"
                            value={form.email}
                            onChange={(e) => updateField("email", e.target.value)}
                        />

                    </div>


                    <div className="auth-field">

                        <label htmlFor="phone">Phone Number</label>

                        <input
                            id="phone"
                            type="tel"
                            placeholder="+91 9876543210"
                            autoComplete="tel"
                            value={form.phone}
                            onChange={(e) => updateField("phone", e.target.value)}
                        />

                    </div>


                    <div className="auth-field">

                        <label htmlFor="signupPassword">
                            Password <b>*</b>
                        </label>

                        <input
                            id="signupPassword"
                            type="password"
                            placeholder="••••••••"
                            autoComplete="new-password"
                            value={form.password}
                            onChange={(e) => updateField("password", e.target.value)}
                        />

                    </div>


                    <div className="auth-field">

                        <label htmlFor="confirmPassword">
                            Confirm Password <b>*</b>
                        </label>

                        <input
                            id="confirmPassword"
                            type="password"
                            placeholder="••••••••"
                            autoComplete="new-password"
                            value={form.confirmPassword}
                            onChange={(e) => updateField("confirmPassword", e.target.value)}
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
                        {loading ? "Creating account..." : "Create Account"}
                    </button>

                </form>

            </section>


            <p className="auth-footer">
                © {new Date().getFullYear()} GST Desktop. All rights reserved.
            </p>

        </main>

    );

}