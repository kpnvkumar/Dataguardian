
import { useState } from "react";
import api from "../services/api";

function Login({ onLogin, onSwitch }) {
    const [form, setForm] = useState({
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
            const response = await api.post(
                "/api/auth/login",
                form
            );

            sessionStorage.setItem(
                "access_token",
                response.data.access_token
            );

            onLogin(response.data.user);

        } catch (error) {
            setMessage(
                error.response?.data?.detail ||
                "Login failed. Check your credentials."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-card">
            <h2>Welcome Back</h2>
            <p>Login to DataGuardian</p>

            <form onSubmit={handleSubmit}>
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
                    placeholder="Password"
                    value={form.password}
                    onChange={handleChange}
                    required
                />

                <button disabled={loading}>
                    {loading ? "Logging in..." : "Login"}
                </button>
            </form>

            {message && <p className="error">{message}</p>}

            <p>
                Don't have an account?
                <button className="link-button" onClick={onSwitch}>
                    Register
                </button>
            </p>
        </div>
    );
}

export default Login;
