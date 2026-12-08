
import { useEffect, useState } from "react";
import api from "../services/api";
import "./Reports.css";
import { jsPDF } from "jspdf";
import ReactMarkdown from "react-markdown";
import {ResponsiveContainer,PieChart,Pie,Cell,Tooltip,Legend,BarChart,Bar,XAxis,YAxis,CartesianGrid} from "recharts";
function exportReport(report) {
    const pdf = new jsPDF();

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    let y = 20;

    const addText = (text, options = {}) => {
        const {
            size = 11,
            bold = false,
            color = [40, 40, 40],
            gap = 7
        } = options;

        pdf.setFont("helvetica", bold ? "bold" : "normal");
        pdf.setFontSize(size);
        pdf.setTextColor(...color);

        const lines = pdf.splitTextToSize(
            String(text ?? "N/A"),
            pageWidth - 40
        );
        const requiredHeight = lines.length * (size * 0.45) + gap;

        if (y + requiredHeight > pageHeight - 20) {
            pdf.addPage();
            y = 20;
        }

        pdf.text(lines, 20, y);
        y += requiredHeight;
    };

    const addSection = (heading) => {
        y += 3;
        addText(heading, {
            size: 14,
            bold: true,
            color: [37, 99, 235],
            gap: 10
        });
    };

    // Report title
    addText("DataGuardian - Privacy Scan Report", {
        size: 18,
        bold: true,
        color: [37, 99, 235],
        gap: 12
    });

    // Basic information
    addSection("Scan Information");

    addText(`Scan Type: ${report.scan_type}`);
    addText(`Target: ${report.filename || report.url || "N/A"}`);
    addText(`Scan Date: ${report.created_at ? new Date(report.created_at).toLocaleString() : "N/A"}`);
    addText(`Risk Score: ${report.risk_score}/100`);
    addText(`Risk Level: ${report.risk_level}`);
    addText(`Total Findings: ${report.total_findings}`);

    if (report.scan_type === "website") {
        addSection("Website Privacy Information");

        addText(`Website URL: ${report.url || "N/A"}`);
        addText(`Cookies Detected: ${report.total_cookies ?? 0}`);

        addSection("Detected Trackers");

        if (report.trackers?.length) {
            report.trackers.forEach((tracker, index) => {
                addText(`${index + 1}. ${tracker}`);
            });
        } else {
            addText("No known trackers detected.");
        }
    }

    addSection("Detected Information and Findings");

    if (report.findings?.length) {
        report.findings.forEach((finding, index) => {
            addText(`${index + 1}. ${finding.type || "Privacy Finding"}`, {
                bold: true
            });

            addText(
                finding.masked_value ||
                finding.description ||
                "Issue detected"
            );
        });
    } else {
        addText("No findings detected.");
    }

if (report.scan_type === "document") {
    addSection("AI Privacy Insights");

    if (report.ai_status === "completed" && report.ai_analysis) {
        // Remove Markdown formatting for a clean PDF.
        const cleanAnalysis = report.ai_analysis
            .replace(/\*\*(.*?)\*\*/g, "$1")
            .replace(/^#{1,6}\s*/gm, "")
            .replace(/^\s*[-*]\s+/gm, "• ")
            .replace(/\n{3,}/g, "\n\n");

        addText(cleanAnalysis, {
            size: 10,
            gap: 8
        });
    } else {
        addText("AI analysis unavailable for this scan.");
    }
}
    addSection("Disclaimer");

    addText(
        "This report contains automated privacy scan results. " +
        "Risk scores and detections are based on the application's " +
        "current detection rules and should not be treated as a " +
        "complete security or privacy audit."
    );

    const filename = report.scan_type === "document"
        ? `DataGuardian_Document_${report.scan_id}.pdf`
        : `DataGuardian_Website_${report.scan_id}.pdf`;

    pdf.save(filename);
}
function Reports({ onBack }) {
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selectedReport, setSelectedReport] = useState(null);
    const [typeFilter, setTypeFilter] = useState("all");
    const [riskFilter, setRiskFilter] = useState("all");
    const [sortOrder, setSortOrder] = useState("newest");
    const [searchTerm, setSearchTerm] = useState("");
    useEffect(() => {
        const fetchReports = async () => {
            try {
                const response = await api.get("/api/reports/history");
                setReports(response.data.history || []);
            } catch (err) {
                const detail = err.response?.data?.detail;

                setError(
                    typeof detail === "string"
                        ? detail
                        : "Unable to load privacy reports."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchReports();
    }, []);

    const handleDelete = async (scanId) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this scan report?"
        );

        if (!confirmed) return;

        try {
            await api.delete(`/api/reports/history/${scanId}`);

            setReports(prev =>
                prev.filter(report => report.scan_id !== scanId)
            );

            if (selectedReport === scanId) {
                setSelectedReport(null);
            }

            alert("Scan report deleted successfully!");
        } catch (err) {
            alert(
                err.response?.data?.detail ||
                "Unable to delete scan report."
            );
        }
    };

    const documentCount = reports.filter(
        report => report.scan_type === "document"
    ).length;

    const websiteCount = reports.filter(
        report => report.scan_type === "website"
    ).length;

    const highRiskCount = reports.filter(
        report => report.risk_level === "High"
    ).length;

    const riskData = [
        {
            name: "High",
            value: reports.filter(report => report.risk_level === "High").length
        },
        {
            name: "Medium",
            value: reports.filter(report => report.risk_level === "Medium").length
        },
        {
            name: "Low",
            value: reports.filter(report => report.risk_level === "Low").length
        }
    ].filter(item => item.value > 0);

    const COLORS = ["#ef4444", "#f59e0b", "#22c55e"];

    const getDateKey = (date) => {
        const d = new Date(date);
        return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    };

    const activityData = Array.from({ length: 7 }, (_, index) => {
        const date = new Date();
        date.setHours(0, 0, 0, 0);
        date.setDate(date.getDate() - (6 - index));

        const dayKey = getDateKey(date);

        return {
            day: date.toLocaleDateString("en-IN", { weekday: "short" }),
            documents: reports.filter(
                report => report.scan_type === "document" &&
                    getDateKey(report.created_at) === dayKey
            ).length,
            websites: reports.filter(
                report => report.scan_type === "website" &&
                    getDateKey(report.created_at) === dayKey
            ).length
        };
    });

    const formatDate = (date) => {
        if (!date) return "Date unavailable";

        return new Date(date).toLocaleString();
    };

    if (loading) {
        return <div className="reports-page">Loading reports...</div>;
    }
    const filteredReports = reports
    .filter(report => {
        const matchesType =
            typeFilter === "all" ||
            report.scan_type === typeFilter;

        const matchesRisk =
            riskFilter === "all" ||
            report.risk_level?.toLowerCase() === riskFilter;

        const searchableText =
            `${report.filename || ""} ${report.url || ""}`.toLowerCase();

        const matchesSearch =
            searchableText.includes(searchTerm.toLowerCase());

        return matchesType && matchesRisk && matchesSearch;
    })
    .sort((a, b) => {
        if (sortOrder === "newest") {
            return new Date(b.created_at) - new Date(a.created_at);
        }

        if (sortOrder === "oldest") {
            return new Date(a.created_at) - new Date(b.created_at);
        }

        return (b.risk_score || 0) - (a.risk_score || 0);
    });

    return (
        <div className="reports-page">

            <div className="reports-header">
                <div>
                    <h1>Privacy Reports</h1>
                    <p>Review your previous privacy scans.</p>
                </div>

                <button onClick={onBack}>
    ← Dashboard
</button>
            </div>

            {error && <div className="reports-error">{error}</div>}

            {!error && (
                <>
                    <div className="report-summary">

                        <div className="report-card">
                            <h3>{reports.length}</h3>
                            <p>Total Scans</p>
                        </div>

                        <div className="report-card">
                            <h3>{documentCount}</h3>
                            <p>Document Scans</p>
                        </div>

                        <div className="report-card">
                            <h3>{websiteCount}</h3>
                            <p>Website Scans</p>
                        </div>

                        <div className="report-card">
                            <h3>{highRiskCount}</h3>
                            <p>High Risk Scans</p>
                        </div>

                    </div>
                    <div className="analytics-section">
    <h2>Privacy Analytics</h2>

    <div className="analytics-grid">

        {/* Risk Distribution */}
        <div className="analytics-card">
            <h3>Risk Distribution</h3>

            {riskData.length > 0 ? (
                <ResponsiveContainer width="100%" height={280}>
                    <PieChart>
                        <Pie
                            data={riskData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={90}
                            label
                        >
                            {riskData.map((entry, index) => (
                                <Cell
                                    key={entry.name}
                                    fill={
                                        COLORS[
                                            ["High", "Medium", "Low"]
                                                .indexOf(entry.name)
                                        ]
                                    }
                                />
                            ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                    </PieChart>
                </ResponsiveContainer>
            ) : (
                <p>No risk data available.</p>
            )}
        </div>

        {/* Scan Activity */}
        <div className="analytics-card">
            <h3>Scan Activity - Last 7 Days</h3>

            <ResponsiveContainer width="100%" height={280}>
                <BarChart data={activityData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="day" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />

                    <Bar
                        dataKey="documents"
                        name="Documents"
                        fill="#2563eb"
                        radius={[5, 5, 0, 0]}
                    />

                    <Bar
                        dataKey="websites"
                        name="Websites"
                        fill="#14b8a6"
                        radius={[5, 5, 0, 0]}
                    />
                </BarChart>
            </ResponsiveContainer>
        </div>

    </div>
</div>

                    <section className="history-section">
                        <h2>Scan History</h2>
                        <div className="report-filters">
    <input
        type="text"
        placeholder="Search filename or website..."
        value={searchTerm}
        onChange={e => setSearchTerm(e.target.value)}
    />

    <select
        value={typeFilter}
        onChange={e => setTypeFilter(e.target.value)}
    >
        <option value="all">All Scan Types</option>
        <option value="document">Documents</option>
        <option value="website">Websites</option>
    </select>

    <select
        value={riskFilter}
        onChange={e => setRiskFilter(e.target.value)}
    >
        <option value="all">All Risk Levels</option>
        <option value="high">High Risk</option>
        <option value="medium">Medium Risk</option>
        <option value="low">Low Risk</option>
    </select>

    <select
        value={sortOrder}
        onChange={e => setSortOrder(e.target.value)}
    >
        <option value="newest">Newest First</option>
        <option value="oldest">Oldest First</option>
        <option value="risk">Highest Risk First</option>
    </select>
</div>

                        {filteredReports.length === 0 ? (
                            <p>No matching scan records found.</p>
                        ) : (
                           filteredReports.map(report => (
                                <div
                                    className="history-card"
                                    key={report.scan_id}
                                >
                                    <div className="history-info">
                                        <h3>
                                            {report.scan_type === "document"
                                                ? "📄 Document Scan"
                                                : "🌐 Website Scan"}
                                        </h3>

                                        <p>
                                            {report.filename || report.url}
                                        </p>

                                        <small>
                                            {formatDate(report.created_at)}
                                        </small>
                                    </div>

                                    <div className="history-risk">
                                        <strong>{report.risk_score}/100</strong>

                                        <span
                                            className={`risk-badge ${report.risk_level?.toLowerCase()}`}
                                        >
                                            {report.risk_level}
                                        </span>

                                        <button
                                            onClick={() =>
                                                setSelectedReport(
                                                    selectedReport === report.scan_id
                                                        ? null
                                                        : report.scan_id
                                                )
                                            }
                                        >
                                            {selectedReport === report.scan_id
                                                ? "Hide Details"
                                                : "View Details"}
                                        </button>
                                        <button
    className="pdf-export-button"
    onClick={() => exportReport(report)}
>
    <icon name="download" />
    Export PDF
</button>
<button
    className="delete-report-button"
    onClick={() => handleDelete(report.scan_id)}
>
    🗑 Delete
</button>
                                    </div>

                                    {selectedReport === report.scan_id && (
    <div className="report-details">
        <p>
            <strong>Risk Score:</strong> {report.risk_score}/100
        </p>

        <p>
            <strong>Total Findings:</strong> {report.total_findings}
        </p>

        {report.scan_type === "website" ? (
            <>
                <h4>Website Information</h4>

                <p>
                    <strong>URL:</strong> {report.url}
                </p>

                <p>
                    <strong>Cookies Detected:</strong>{" "}
                    {report.total_cookies ?? 0}
                </p>

                <h4>Detected Trackers</h4>

                {report.trackers?.length > 0 ? (
                    <div className="tracker-list">
                        {report.trackers.map((tracker, index) => (
                            <span className="tracker-tag" key={index}>
                                {tracker}
                            </span>
                        ))}
                    </div>
                ) : (
                    <p>No known trackers detected.</p>
                )}

                <h4>Privacy Findings</h4>

                {report.findings?.length > 0 ? (
                    report.findings.map((finding, index) => (
                        <div className="report-finding" key={index}>
                            <strong>
                                {finding.type || "Privacy Finding"}
                            </strong>
                            <span>
                                {finding.description ||
                                    finding.masked_value ||
                                    "Issue detected"}
                            </span>
                        </div>
                    ))
                ) : (
                    <p>No privacy findings detected.</p>
                )}

                {report.ai_status === "completed" && report.ai_analysis ? (
                    <section className="report-ai-section">
                        <div className="report-ai-header">
                            <h4>✨ AI Privacy Insights</h4>
                            <span className="ai-completed-badge">
                                Analysis Completed
                            </span>
                        </div>

                        <div className="report-ai-content">
                            <ReactMarkdown>
                                {report.ai_analysis}
                            </ReactMarkdown>
                        </div>
                    </section>
                ) : (
                    <section className="report-ai-section">
                        <h4>✨ AI Privacy Insights</h4>
                        <p>AI analysis is unavailable for this scan.</p>
                    </section>
                )}
            </>
        ) : (
            <>
                <h4>Detected Information</h4>

                {report.findings?.length > 0 ? (
                    report.findings.map((finding, index) => (
                        <div className="report-finding" key={index}>
                            <strong>{finding.type}</strong>
                            <span>
                                {finding.masked_value || "Detected"}
                            </span>
                        </div>
                    ))
                ) : (
                    <p>No findings detected.</p>
                )}

                {report.ai_status === "completed" && report.ai_analysis ? (
                    <section className="report-ai-section">
                        <div className="report-ai-header">
                            <h4>✨ AI Privacy Insights</h4>
                            <span className="ai-completed-badge">
                                Analysis Completed
                            </span>
                        </div>

                        <div className="report-ai-content">
                            <ReactMarkdown>
                                {report.ai_analysis}
                            </ReactMarkdown>
                        </div>
                    </section>
                ) : (
                    <section className="report-ai-section">
                        <h4>✨ AI Privacy Insights</h4>
                        <p>AI analysis is unavailable for this scan.</p>
                    </section>
                )}
            </>
            
        )}
    </div>
)}
                                </div>
                            ))
                        )}
                    </section>
                </>
            )}
        </div>
    );
}

export default Reports;
