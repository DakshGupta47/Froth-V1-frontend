"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getHistory, clearHistory } from "@/lib/history";
import type { AnalysisResult, OverallStatus } from "@/lib/api";

function statusClass(status: OverallStatus) {
  return status === "GOOD" ? "status-good" : status === "WARNING" ? "status-warning" : "status-critical";
}

function statusEmoji(status: OverallStatus) {
  return status === "GOOD" ? "✅" : status === "WARNING" ? "⚠️" : "🚨";
}

function primaryAction(result: AnalysisResult): string {
  return result.recommendations[0]?.action ?? "No recommendation";
}

export default function HistoryPage() {
  const router = useRouter();
  const [history, setHistory] = useState<AnalysisResult[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    setHistory(getHistory());
    setLoaded(true);
  }, []);

  const handleClear = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    clearHistory();
    setHistory([]);
    setConfirmClear(false);
  };

  const handleReview = (result: AnalysisResult) => {
    sessionStorage.setItem("froth_result", JSON.stringify(result));
    router.push("/results");
  };

  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      {/* ── Header ── */}
      <header className="header">
        <button
          className="btn btn-ghost"
          id="back-from-history-btn"
          onClick={() => router.push("/")}
          style={{ width: "auto", minHeight: 40, padding: "0 1rem", fontSize: "0.9rem" }}
        >
          ← Home
        </button>
        <div style={{ fontWeight: 700, fontSize: "1rem", color: "var(--text-primary)" }}>
          Analysis History
        </div>
        {history.length > 0 && (
          <button
            id="clear-history-btn"
            className={`btn ${confirmClear ? "btn-danger" : "btn-ghost"}`}
            onClick={handleClear}
            onBlur={() => setConfirmClear(false)}
            style={{ width: "auto", minHeight: 36, padding: "0 0.75rem", fontSize: "0.8rem" }}
          >
            {confirmClear ? "Confirm?" : "🗑 Clear"}
          </button>
        )}
      </header>

      <main
        className="container"
        style={{ flex: 1, paddingTop: "1.25rem", paddingBottom: "2rem" }}
      >
        {!loaded ? (
          <div style={{ display: "flex", justifyContent: "center", paddingTop: "3rem" }}>
            <div className="spinner" />
          </div>
        ) : history.length === 0 ? (
          /* ── Empty state ── */
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "1rem",
              minHeight: "60vh",
              textAlign: "center",
              padding: "2rem",
            }}
          >
            <div style={{ fontSize: "4rem", opacity: 0.4 }}>🫧</div>
            <h2 style={{ color: "var(--text-muted)", fontSize: "1.2rem", fontWeight: 600 }}>
              No analyses yet
            </h2>
            <p style={{ maxWidth: 260 }}>
              Capture your first froth image to get started.
            </p>
            <button
              className="btn btn-primary"
              id="start-first-analysis-btn"
              onClick={() => router.push("/")}
              style={{ maxWidth: 280, marginTop: "0.5rem" }}
            >
              📷 Capture Froth
            </button>
          </div>
        ) : (
          /* ── History list ── */
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "0.25rem" }}>
              {history.length} {history.length === 1 ? "record" : "records"} saved locally
            </div>
            {history.map((entry, i) => {
              const ts = new Date(entry.timestamp);
              const timeStr = ts.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
              const dateStr = ts.toLocaleDateString([], { day: "numeric", month: "short" });
              return (
                <button
                  key={i}
                  id={`history-entry-${i}`}
                  className="card"
                  onClick={() => handleReview(entry)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.875rem",
                    background: "var(--bg-card)",
                    border: "1px solid rgba(184,115,51,0.12)",
                    padding: "0.875rem 1rem",
                    transition: "border-color 0.2s, transform 0.15s",
                  }}
                >
                  {/* Thumbnail or emoji */}
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 10,
                      flexShrink: 0,
                      overflow: "hidden",
                      background: "var(--bg-secondary)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {entry.imageDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={entry.imageDataUrl}
                        alt=""
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      <span style={{ fontSize: "1.5rem" }}>{statusEmoji(entry.status)}</span>
                    )}
                  </div>

                  {/* Details */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.5rem",
                        marginBottom: "0.25rem",
                      }}
                    >
                      <span
                        className={`status-badge ${statusClass(entry.status)}`}
                        style={{ fontSize: "0.65rem", padding: "0.15rem 0.5rem" }}
                      >
                        {entry.status}
                      </span>
                      <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        {dateStr} · {timeStr}
                      </span>
                    </div>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: "0.88rem",
                        color: "var(--text-primary)",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {primaryAction(entry)}
                    </div>
                  </div>

                  <span style={{ color: "var(--copper)", fontSize: "1rem", flexShrink: 0 }}>›</span>
                </button>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
