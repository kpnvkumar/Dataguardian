
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../services/api";
import "./Dashboard.css";
import Reports from "./Reports";
import ReactMarkdown from "react-markdown";
function Dashboard({ user, onLogout }) 
{
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const activeScanner = pathname === "/document-scanner"
        ? "document"
        : pathname === "/website-scanner"
            ? "website"
            : null;
    const showReports = pathname === "/reports";
    const [websiteUrl, setWebsiteUrl] = useState("");
    const [documentFile, setDocumentFile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState("");

    const resetResult = () => {
        setResult(null);
        setError("");
    };
    const openScanner = (scanner) => {
        resetResult();
        navigate(
            scanner === "document"
                ? "/document-scanner"
                : "/website-scanner"
        );
    };

    const scanWebsite = async (e) => {
        e.preventDefault();

        if (!websiteUrl.trim()) {
            setError("Please enter a website URL.");
            return;
        }

        setLoading(true);
        resetResult();

        try {
            const response = await api.post("/api/scans/website", {
                url: websiteUrl.trim()
            });

            setResult(response.data);
        } catch (err) {
            if (err.response?.status === 429) {
    setError(
        "Too many scan requests. Please wait one minute before trying again."
    );
} else {
    setError(
        err.response?.data?.detail ||
        "Website scanning failed. Please try again."
    );
}
        } finally {
            setLoading(false);
        }
    };

    const scanDocument = async (e) => {
    e.preventDefault();

    if (!documentFile) {
        setError("Please select a document.");
        return;
    }

    const formData = new FormData();
    formData.append("file", documentFile);

    setLoading(true);
    resetResult();

    try {
        const response = await api.post(
            "/api/scans/document",
            formData
        );

        setResult(response.data);

    } catch (err) {
        console.log("Status:", err.response?.status);
        console.log("Backend error:", err.response?.data);

        const detail = err.response?.data?.detail;

        setError(
            Array.isArray(detail)
                ? detail.map(item => item.msg).join(", ")
                : typeof detail === "string"
                    ? detail
                    : "Document scanning failed."
        );

    } finally {
        setLoading(false);
    }
};

    const closeScanner = () => {
        setDocumentFile(null);
        setWebsiteUrl("");
        resetResult();
        navigate("/dashboard");
    };

    return (
        <div className="dashboard">
            <header className="dashboard-header">
                <h2>DataGuardian</h2>

                <div className="user-section">
                    <span>{user?.name || user?.email}</span>
                    <button onClick={onLogout}>Logout</button>
                </div>
            </header>

            <main className="dashboard-main">
                {showReports ? (
                    <Reports onBack={() => navigate("/dashboard")} />
                ) : (
                    <>
                <section className="welcome-section">
                    <h1>Welcome, {user?.name || "User"}!</h1>
                    <p>Your Personal Data Privacy Manager</p>
                </section>

                {!activeScanner && (
                    <div className="dashboard-grid">
                        <div className="feature-card">
                            <h3>Document Scanner</h3>
                            <p>
                                Detect sensitive information in PDF,
                                DOCX and TXT documents.
                            </p>
                            <button onClick={() => openScanner("document")}>
                                Scan Document
                            </button>
                        </div>

                        <div className="feature-card">
                            <h3>Website Scanner</h3>
                            <p>
                                Analyze website trackers, cookies
                                and privacy risks.
                            </p>
                            <button onClick={() => openScanner("website")}>
                                Scan Website
                            </button>
                        </div>

                        <div className="feature-card">
                            <h3>Privacy Reports</h3>
                            <p>
                                View your previous privacy scan results.
                            </p>
                            <button onClick={() => navigate("/reports")}>
                                View Privacy Reports
                            </button>
                        </div>
                    </div>
                )}

                {activeScanner && (
                    <section className="scanner-section">
                        <button
                            className="back-button"
                            onClick={closeScanner}
                        >
                            ← Back to Dashboard
                        </button>

                        {activeScanner === "website" && (
                            <>
                                <h2>Website Privacy Scanner</h2>
                                <p>Enter a website URL to analyze its privacy risks.</p>

                                <form onSubmit={scanWebsite}>
                                    <input
                                        type="url"
                                        placeholder="https://example.com"
                                        value={websiteUrl}
                                        onChange={(e) => setWebsiteUrl(e.target.value)}
                                        required
                                    />

                                    <button type="submit" disabled={loading}>
                                        {loading ? "Scanning..." : "Scan Website"}
                                    </button>
                                </form>
                            </>
                        )}

                        {activeScanner === "document" && (
                            <>
                                <h2>Document Scanner</h2>
                                <p>
                                    Upload a PDF, DOCX or TXT file to detect
                                    sensitive information.
                                </p>

                                <form onSubmit={scanDocument}>
                                    <input
                                        type="file"
                                        accept=".pdf,.docx,.txt"
                                        onChange={(e) =>
                                            setDocumentFile(e.target.files?.[0] || null)
                                        }
                                        required
                                    />

                                    <button type="submit" disabled={loading}>
                                        {loading ? "Scanning..." : "Scan Document"}
                                    </button>
                                </form>
                            </>
                        )}

                        {error && (
                            <div className="error-message">
                                {error}
                            </div>
                        )}

                        {result && (
                            <div className="scan-result">
                                <h2>Scan Results</h2>

                                <div className="result-summary">
                                    <div>
                                        <span>Risk Score</span>
                                        <h2>{result.risk_score}/100</h2>
                                    </div>

                                    <div>
                                        <span>Risk Level</span>
                                        <h2>{result.risk_level}</h2>
                                    </div>

                                    <div>
                                        <span>Total Findings</span>
                                        <h2>
                                            {result.total_findings ??
                                                result.findings?.length ?? 0}
                                        </h2>
                                    </div>
                                </div>

                                {result.filename && (
                                    <p>
                                        <strong>File:</strong> {result.filename}
                                    </p>
                                 )}

                                 {result.url && (
                                    <p>
                                        <strong>Website:</strong> {result.url}
                                    </p>
                                )}

                                {result.trackers && (
                                    <p>
                                        <strong>Trackers:</strong>{" "}
                                        {result.trackers.length
                                            ? result.trackers.join(", ")
                                            : "None detected"}
                                    </p>
                                )}

                                {result.total_cookies !== undefined && (
                                    <p>
                                        <strong>Cookies received:</strong>{" "}
                                        {result.total_cookies}
                                    </p>
                                )}

                                <h3>Findings</h3>

                                {
                                result.findings?.length > 0 ? 
                                (
                                    <div className="findings-list">
                                        {result.findings.map((finding, index) => (
                                            <div className="finding-item" key={index}>
                                                <strong>
                                                    {finding.type ||
                                                        finding.data_type ||
                                                        "Finding"}
                                                </strong>

                                                <span>
                                                    Status: Detected
                                                </span>

                                                <p>
                                                    {finding.description ||
                                                        finding.masked_value ||
                                                        finding.masked ||
                                                        "Sensitive data pattern detected"}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                )
                                 : (
                                    <p>No findings detected.</p>
                                )}

                                {(result.filename || result.url) && (
                                    <section className="ai-insights">
                                        <div className="ai-insights-header">
                                            <h3>✨ AI Privacy Insights</h3>

                                            <span className={`ai-status ${result.ai_status}`}>
                                                {result.ai_status === "completed"
                                                    ? "AI Analysis Completed"
                                                    : "AI Analysis Unavailable"}
                                            </span>
                                        </div>

                                        {result.ai_status === "completed" && result.ai_analysis ? (
                                            <div className="ai-analysis-content">
                                                <ReactMarkdown>
                                                    {result.ai_analysis}
                                                </ReactMarkdown>
                                            </div>
                                        ) : (
                                            <p>
                                                AI analysis is currently unavailable.
                                                Your regular scan completed successfully.
                                            </p>
                                        )}
                                    </section>
                                )}
                            </div>
                        )}
                    </section>
                )}
                    </>
                )}
            </main>
        </div>
    );
}

export default Dashboard;
