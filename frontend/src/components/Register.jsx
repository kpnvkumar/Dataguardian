
import { useState } from "react";
import api from "../services/api";

function Register({ onSwitch }) {
    const [form, setForm] = useState({
        name: "",
        email: "",
        password: ""
    });

    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        setForm({
            ...form,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage("");
        setLoading(true);

        try {
            await api.post("/api/auth/register", form);

            setMessage("Registration successful! Please login.");

            setForm({
                name: "",
                email: "",
                password: ""
            });

            setTimeout(() => onSwitch(), 1000);

        } catch (error) {
            setMessage(
                error.response?.data?.detail ||
                "Registration failed. Try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-card">
            <h2>Create Account</h2>
            <p>Join DataGuardian</p>

            <form onSubmit={handleSubmit}>
                <input
                    name="name"
                    placeholder="Full Name"
                    value={form.name}
                    onChange={handleChange}
                    required
                    minLength={2}
                    maxLength={100}
                />

                <input
                    name="email"
                    type="email"
                    placeholder="Email Address"
                    value={form.email}
                    onChange={handleChange}
                    required
                />

                <input
                    name="password"
                    type="password"
                    placeholder="Password (minimum 8 characters)"
                    value={form.password}
                    onChange={handleChange}
                    minLength={8}
                    maxLength={128}
                    required
                />

                <button disabled={loading}>
                    {loading ? "Creating..." : "Register"}
                </button>
            </form>

            {message && <p>{message}</p>}

            <p>
                Already registered?
                <button className="link-button" onClick={onSwitch}>
                    Login
                </button>
            </p>
        </div>
    );
}

export default Register;
