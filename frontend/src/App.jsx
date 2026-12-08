
import { useEffect, useState } from "react";
import {
    BrowserRouter,
    Navigate,
    Route,
    Routes,
    useNavigate
} from "react-router-dom";

import Login from "./components/Login";
import Register from "./components/Register";
import Dashboard from "./components/Dashboard";
import api from "./services/api";
import "./App.css";

function AuthPage({ children }) {
    return (
        <div className="auth-container">
            <div className="brand">
                <h1>DataGuardian</h1>
                <p>Personal Data Privacy Manager</p>
            </div>
            {children}
        </div>
    );
}

function AppContent() {
    const [user, setUser] = useState(null);
    const [checking, setChecking] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        const verifySession = async () => {
            const token = sessionStorage.getItem("access_token");

            if (!token) {
                setChecking(false);
                return;
            }

            try {
                const response = await api.get("/api/auth/me");
                setUser(response.data);
            } catch {
                sessionStorage.removeItem("access_token");
                setUser(null);
            } finally {
                setChecking(false);
            }
        };

        verifySession();
    }, []);

    const logout = () => {
        sessionStorage.removeItem("access_token");
        setUser(null);
        navigate("/login", { replace: true });
    };

    if (checking) {
        return <h2>Checking authentication...</h2>;
    }

    if (user) {
        return (
            <Routes>
                <Route
                    path="/"
                    element={<Navigate to="/dashboard" replace />}
                />
                <Route
                    path="/dashboard"
                    element={<Dashboard user={user} onLogout={logout} />}
                />
                <Route
                    path="/login"
                    element={<Navigate to="/dashboard" replace />}
                />
                <Route
                    path="/register"
                    element={<Navigate to="/dashboard" replace />}
                />
                <Route
                    path="/document-scanner"
                    element={<Dashboard user={user} onLogout={logout} />}
                />
                <Route
                    path="/website-scanner"
                    element={<Dashboard user={user} onLogout={logout} />}
                />
                <Route
                    path="/reports"
                    element={<Dashboard user={user} onLogout={logout} />}
                />
                <Route
                    path="*"
                    element={<Navigate to="/dashboard" replace />}
                />
            </Routes>
        );
    }

    return (
        <Routes>
            <Route
                path="/"
                element={<Navigate to="/login" replace />}
            />
            <Route
                path="/login"
                element={
                    <AuthPage>
                        <Login
                            onLogin={setUser}
                            onSwitch={() => navigate("/register")}
                        />
                    </AuthPage>
                }
            />
            <Route
                path="/register"
                element={
                    <AuthPage>
                        <Register
                            onSwitch={() => navigate("/login")}
                        />
                    </AuthPage>
                }
            />
            <Route
                path="*"
                element={<Navigate to="/login" replace />}
            />
        </Routes>
    );
}

function App() {
    return (
        <BrowserRouter>
            <AppContent />
        </BrowserRouter>
    );
}

export default App;
