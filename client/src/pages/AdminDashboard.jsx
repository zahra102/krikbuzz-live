
import { useCallback, useEffect, useState } from "react";
import api from "../services/api.js";

export default function AdminDashboard({ onBack }) {
  const [analytics, setAnalytics] = useState(null);
  const [insights, setInsights] = useState(null);
  const [ollamaHealth, setOllamaHealth] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [insightsError, setInsightsError] = useState("");
  const [healthError, setHealthError] = useState("");
  const [lastChecked, setLastChecked] = useState(null);

  const fetchDashboardData = useCallback(async () => {
    try {
      setError("");

      const response = await api.get("/api/admin/moderation");

      if (!response.data.success) {
        throw new Error("Unable to load moderation analytics.");
      }

      setAnalytics(response.data.analytics);
    } catch (err) {
      console.error("Admin analytics error:", err);

      setError(
        err.response?.data?.error ||
        "Unable to load analytics. Please try again."
      );
    } finally {
      setLoading(false);
    }

    // Historical moderation insights
    try {
      setInsightsError("");

      const response = await api.get(
        "/api/admin/moderation/insights"
      );

      if (!response.data.success) {
        throw new Error("Unable to load historical insights.");
      }

      setInsights(response.data.insights);
    } catch (err) {
      console.error("Moderation insights error:", err);

      setInsightsError(
        err.response?.data?.error ||
        "Unable to load historical moderation insights."
      );
    }

    // Ollama health
    try {
      setHealthError("");

      const response = await api.get("/api/admin/ollama-health");

      if (!response.data.success) {
        throw new Error("Unable to check Ollama status.");
      }

      setOllamaHealth(response.data.health);
      setLastChecked(response.data.checkedAt);
    } catch (err) {
      console.error("Ollama health error:", err);

      setHealthError(
        err.response?.data?.error ||
        "Unable to retrieve Ollama health status."
      );
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();

    const interval = setInterval(fetchDashboardData, 30000);

    return () => clearInterval(interval);
  }, [fetchDashboardData]);

  const total = analytics?.totalReviewed || 0;

  const approvedPercentage = total
    ? (analytics.approved / total) * 100
    : 0;

  const rejectedPercentage = total
    ? (analytics.rejected / total) * 100
    : 0;

  const cards = analytics
    ? [
        {
          label: "Total Reviewed",
          value: analytics.totalReviewed,
          color: "#60a5fa"
        },
        {
          label: "Approved Messages",
          value: analytics.approved,
          color: "#48d597"
        },
        {
          label: "Rejected Messages",
          value: analytics.rejected,
          color: "#fb7185"
        },
        {
          label: "Average Response",
          value: `${analytics.averageResponseTimeMs} ms`,
          color: "#fbbf24"
        }
      ]
    : [];

  const dailyTrend = insights?.dailyTrend || [];
  const categoryInsights = insights?.byCategory || [];

  const maxDailyCount = Math.max(
    1,
    ...dailyTrend.map((day) => day.reviewed)
  );

  const maxCategoryCount = Math.max(
    1,
    ...categoryInsights.map((item) => item.reviewed)
  );

  return (
    <main className="admin-dashboard">
      {/* HEADER */}

      <header className="admin-heading">
        <div>
          <span className="admin-eyebrow">
            KRIKBUZZ LIVE · ADMINISTRATION
          </span>

          <h1>Moderation Dashboard</h1>

          <p>
            Monitor AI-powered fan chat moderation and performance.
          </p>
        </div>

        <div className="admin-actions">
          <button onClick={fetchDashboardData}>
            Refresh
          </button>

          <button onClick={onBack}>
            Back to Match Centre
          </button>
        </div>
      </header>

      {/* OLLAMA SYSTEM STATUS */}

      <section className="admin-section ollama-status-section">
        <div className="admin-section-heading">
          <div>
            <h2>AI Moderation System Status</h2>

            <p>
              Monitor the local Ollama service powering chat moderation.
            </p>
          </div>

          <span
            className={`ollama-status-badge ${
              ollamaHealth?.available
                ? "ollama-online"
                : "ollama-offline"
            }`}
          >
            <i />

            {healthError
              ? "STATUS UNKNOWN"
              : ollamaHealth === null
                ? "CHECKING..."
                : ollamaHealth.available
                  ? "AVAILABLE"
                  : "UNAVAILABLE"}
          </span>
        </div>

        <div className="ollama-status-details">
          <div className="ollama-status-item">
            <span>Service</span>

            <strong>
              {healthError
                ? "Unable to check"
                : ollamaHealth
                  ? ollamaHealth.available
                    ? "Running"
                    : "Not fully available"
                  : "Checking..."}
            </strong>
          </div>

          <div className="ollama-status-item">
            <span>Moderation Model</span>

            <strong>
              {ollamaHealth?.model || "llama3.2:3b"}
            </strong>
          </div>

          <div className="ollama-status-item">
            <span>Last Checked</span>

            <strong>
              {lastChecked
                ? new Date(lastChecked).toLocaleTimeString()
                : "Not checked"}
            </strong>
          </div>
        </div>

        <p className="ollama-status-message">
          {healthError ||
            ollamaHealth?.message ||
            "Checking the Ollama service..."}
        </p>
      </section>

      {/* LOADING AND ERRORS */}

      {loading && (
        <div className="admin-state">
          Loading moderation analytics...
        </div>
      )}

      {!loading && error && (
        <div className="admin-error">
          <p>{error}</p>

          <button onClick={fetchDashboardData}>
            Try Again
          </button>
        </div>
      )}

      {!loading && !error && analytics && (
        <>
          {/* OVERVIEW CARDS */}

          <section className="admin-stats-grid">
            {cards.map((card) => (
              <article
                className="admin-stat-card"
                key={card.label}
              >
                <span>{card.label}</span>

                <strong style={{ color: card.color }}>
                  {card.value}
                </strong>
              </article>
            ))}
          </section>

          {/* MODERATION PERFORMANCE */}

          <section className="admin-section">
            <h2>Moderation Performance</h2>

            <p className="admin-description">
              Percentage of messages approved and rejected.
            </p>

            <div className="admin-percentage-grid">
              <div className="admin-percentage-card">
                <span>Approval Rate</span>

                <strong className="admin-approved">
                  {approvedPercentage.toFixed(1)}%
                </strong>
              </div>

              <div className="admin-percentage-card">
                <span>Rejection Rate</span>

                <strong className="admin-rejected">
                  {rejectedPercentage.toFixed(1)}%
                </strong>
              </div>
            </div>
          </section>

          {/* EXISTING CATEGORY TABLE */}

          <section className="admin-section">
            <div className="admin-section-heading">
              <div>
                <h2>Moderation Categories</h2>

                <p>
                  Breakdown of messages reviewed by Ollama AI.
                </p>
              </div>

              <span className="admin-live-label">
                LIVE DATA
              </span>
            </div>

            {analytics.byCategory.length === 0 ? (
              <p className="admin-empty">
                No moderation activity recorded yet.
              </p>
            ) : (
              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Reviewed</th>
                      <th>Approved</th>
                      <th>Rejected</th>
                      <th>Avg. Response</th>
                    </tr>
                  </thead>

                  <tbody>
                    {analytics.byCategory.map((item) => (
                      <tr key={item.category}>
                        <td>
                          {item.category.replaceAll("_", " ")}
                        </td>

                        <td>{item.reviewed}</td>

                        <td className="admin-approved">
                          {item.approved}
                        </td>

                        <td className="admin-rejected">
                          {item.rejected}
                        </td>

                        <td>
                          {item.averageResponseTimeMs} ms
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* NEW: HISTORICAL INSIGHTS */}

          <section className="admin-section">
            <div className="admin-section-heading">
              <div>
                <h2>Historical Moderation Insights</h2>

                <p>
                  AI moderation activity over the last seven days.
                </p>
              </div>

              <span className="admin-live-label">
                LAST 7 DAYS
              </span>
            </div>

            {insightsError ? (
              <p className="admin-error">
                {insightsError}
              </p>
            ) : !insights ? (
              <p className="admin-empty">
                Loading historical insights...
              </p>
            ) : (
              <>
                <div className="admin-insight-summary">
                  <div>
                    <span>Messages Reviewed</span>
                    <strong>{insights.totalReviewed}</strong>
                  </div>

                  <div>
                    <span>Approval Rate</span>
                    <strong className="admin-approved">
                      {insights.approvalRate}%
                    </strong>
                  </div>

                  <div>
                    <span>Rejection Rate</span>
                    <strong className="admin-rejected">
                      {insights.rejectionRate}%
                    </strong>
                  </div>

                  <div>
                    <span>Average AI Response</span>
                    <strong>
                      {insights.averageResponseTimeMs} ms
                    </strong>
                  </div>
                </div>

                {/* 7 DAY CHART */}

                <div className="admin-insight-chart">
                  <h3>7-Day Moderation Activity</h3>

                  <p className="admin-description">
                    Daily approved and rejected messages.
                  </p>

                  <div className="admin-chart-legend">
                    <span>
                      <i className="admin-dot-approved" />
                      Approved
                    </span>

                    <span>
                      <i className="admin-dot-rejected" />
                      Rejected
                    </span>
                  </div>

                  <div className="admin-daily-chart">
                    {dailyTrend.map((day) => {
                      const approvedHeight =
                        (day.approved / maxDailyCount) * 100;

                      const rejectedHeight =
                        (day.rejected / maxDailyCount) * 100;

                      const date = new Date(
                        `${day.date}T12:00:00Z`
                      );

                      const dayLabel = date.toLocaleDateString(
                        "en",
                        {
                          weekday: "short",
                          timeZone: "UTC"
                        }
                      );

                      return (
                        <div
                          className="admin-daily-column"
                          key={day.date}
                          title={`${day.date}: ${day.approved} approved, ${day.rejected} rejected`}
                        >
                          <strong className="admin-daily-total">
                            {day.reviewed}
                          </strong>

                          <div className="admin-daily-bar-area">
                            <div
                              className="admin-daily-bar"
                              style={{
                                height: `${Math.max(
                                  day.approved > 0 ? 4 : 0,
                                  approvedHeight
                                )}%`
                              }}
                            >
                              <div
                                className="admin-daily-approved"
                              />
                            </div>

                            <div
                              className="admin-daily-bar"
                              style={{
                                height: `${Math.max(
                                  day.rejected > 0 ? 4 : 0,
                                  rejectedHeight
                                )}%`
                              }}
                            >
                              <div
                                className="admin-daily-rejected"
                              />
                            </div>
                          </div>

                          <span className="admin-daily-label">
                            {dayLabel}
                          </span>

                          <small>
                            {day.date.slice(5)}
                          </small>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* HISTORICAL CATEGORY BREAKDOWN */}

                <div className="admin-insight-chart">
                  <h3>Historical Category Breakdown</h3>

                  <p className="admin-description">
                    Categories detected during the last seven days.
                  </p>

                  {categoryInsights.length === 0 ? (
                    <p className="admin-empty">
                      No historical moderation events recorded yet.
                    </p>
                  ) : (
                    <div className="admin-category-chart">
                      {categoryInsights.map((item) => {
                        const percentage =
                          insights.totalReviewed > 0
                            ? (item.reviewed /
                                insights.totalReviewed) * 100
                            : 0;

                        const width =
                          (item.reviewed / maxCategoryCount) * 100;

                        return (
                          <div
                            className="admin-category-row"
                            key={item.category}
                          >
                            <div className="admin-category-label">
                              <span>
                                {item.category.replaceAll("_", " ")}
                              </span>

                              <strong>
                                {item.reviewed} (
                                {percentage.toFixed(1)}%)
                              </strong>
                            </div>

                            <div className="admin-category-track">
                              <div
                                className="admin-category-fill"
                                style={{
                                  width: `${width}%`
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>

          {/* EXISTING CATEGORY DISTRIBUTION */}

          <section className="admin-section">
            <h2>Category Distribution</h2>

            <p className="admin-description">
              Percentage of all cumulative reviewed messages in each category.
            </p>

            {analytics.byCategory.length === 0 ? (
              <p className="admin-empty">
                No category data available yet.
              </p>
            ) : (
              <div className="admin-category-chart">
                {analytics.byCategory.map((item) => {
                  const percentage = total
                    ? (item.reviewed / total) * 100
                    : 0;

                  return (
                    <div
                      className="admin-category-row"
                      key={item.category}
                    >
                      <div className="admin-category-label">
                        <span>
                          {item.category.replaceAll("_", " ")}
                        </span>

                        <strong>
                          {item.reviewed} ({percentage.toFixed(1)}%)
                        </strong>
                      </div>

                      <div className="admin-category-track">
                        <div
                          className="admin-category-fill"
                          style={{
                            width: `${percentage}%`
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* APPROVAL OVERVIEW */}

          <section className="admin-section">
            <h2>Approval Overview</h2>

            <div className="admin-progress-track">
              <div
                className="admin-progress-approved"
                style={{
                  width: `${approvedPercentage}%`
                }}
              />

              <div
                className="admin-progress-rejected"
                style={{
                  width: `${rejectedPercentage}%`
                }}
              />
            </div>

            <div className="admin-progress-legend">
              <span>
                <i className="admin-dot-approved" />
                Approved ({approvedPercentage.toFixed(1)}%)
              </span>

              <span>
                <i className="admin-dot-rejected" />
                Rejected ({rejectedPercentage.toFixed(1)}%)
              </span>
            </div>
          </section>

          <footer className="admin-footer">
            Analytics and Ollama status refresh automatically every 30 seconds.
          </footer>
        </>
      )}
    </main>
  );
}
