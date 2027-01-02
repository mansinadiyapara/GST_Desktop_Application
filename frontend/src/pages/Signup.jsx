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
// red border for an input that has an error
const errorBorder = (hasError) =>
    hasError ? { border: "1px solid #dc2626" } : undefined;

export default function Signup({ onSignup, onSwitchToLogin }) {

    const [form, setForm] = useState(emptyForm);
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

        const firstName = form.firstName.trim();
        const lastName = form.lastName.trim();
        const username = form.username.trim();
        const email = form.email.trim();
        const phone = form.phone.trim();

        // check every field, so all wrong inputs turn red together
        const invalid = {};

        if (!firstName) invalid.firstName = "Please enter your first and last name.";
        if (!lastName) invalid.lastName = "Please enter your first and last name.";
        if (!username) invalid.username = "Please enter a username.";
        if (!/^\S+@\S+\.\S+$/.test(email)) {
            invalid.email = "Please enter a valid email address.";
        }
        if (phone && !/^[+\d][\d\s-]{7,15}$/.test(phone)) {
            invalid.phone = "Please enter a valid phone number.";
        }
        if (form.password.length < 8) {
            invalid.password = "Password must be at least 8 characters.";
        }
        if (!form.confirmPassword || form.password !== form.confirmPassword) {
            invalid.confirmPassword = "Password and Confirm Password do not match.";
        }

        setFieldErrors(invalid);

        if (Object.keys(invalid).length) {
            setError(Object.values(invalid)[0]);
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
            const message = err?.message || "Could not create account. Please try again.";
            setError(message);

            // mark the inputs named in the server message
            setFieldErrors({
                firstName: /first.?name/i.test(message),
                lastName: /last.?name/i.test(message),
                username: /user.?name/i.test(message),
                email: /email/i.test(message),
                phone: /phone/i.test(message),
                password: /password/i.test(message)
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
                                style={errorBorder(fieldErrors.firstName)}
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
                                style={errorBorder(fieldErrors.lastName)}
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
                            style={errorBorder(fieldErrors.username)}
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
                            style={errorBorder(fieldErrors.email)}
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
                            style={errorBorder(fieldErrors.phone)}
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
                            style={errorBorder(fieldErrors.password)}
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
                            style={errorBorder(fieldErrors.confirmPassword)}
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