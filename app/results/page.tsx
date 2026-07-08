"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AnalysisResult, Priority, OverallStatus, ParameterDetail, MlAnalysis, CopperGapItem } from "@/lib/api";

// ── Helpers ───────────────────────────────────────────────────────────────────
function statusClass(status: OverallStatus) {
  return status === "GOOD" ? "status-good" : status === "WARNING" ? "status-warning" : "status-critical";
}

function statusEmoji(status: OverallStatus) {
  return status === "GOOD" ? "✅" : status === "WARNING" ? "⚠️" : "🚨";
}

function priorityClass(priority: Priority) {
  return priority === "HIGH" ? "priority-high" : priority === "MEDIUM" ? "priority-medium" : "priority-info";
}

function priorityLabel(priority: Priority) {
  return priority === "HIGH" ? "⬆ HIGH" : priority === "MEDIUM" ? "— MEDIUM" : "✓ OK";
}

function paramLabel(key: string) {
  const labels: Record<string, string> = {
    bubble_count:      "Bubble Count",
    bubble_size:       "Bubble Size",
    darkness_score:    "Darkness Score",
    texture_variance:  "Texture Variance",
    color_saturation:  "Color Saturation",
    hue_spread:        "Hue Spread",
  };
  return labels[key] ?? key;
}

function paramBarColor(status: string) {
  if (status === "low") return "var(--red)";
  if (status === "high") return "var(--orange)";
  return "var(--green)";
}

function clamp(val: number, min: number, max: number) {
  return Math.min(Math.max(val, min), max);
}

// Fill percentage for the progress bar (clamped to 0-100)
function barFill(detail: ParameterDetail): number {
  const range = detail.max - detail.min;
  if (range <= 0) return 50;
  return clamp(((detail.value - detail.min) / range) * 100, 5, 100);
}

// ── Copper Target Card ────────────────────────────────────────────────────────
function CopperTargetCard({ gaps }: { gaps: CopperGapItem[] }) {
  if (!gaps || gaps.length === 0) return null;

  // Summary line: only items that need action
  const actionItems = gaps.filter((g) => g.needs_action);
  const summaryParts = actionItems
    .filter((g) => g.estimated_dosage !== "0 g/t" && g.estimated_dosage !== "0%")
    .map((g) => `${g.estimated_dosage} ${g.material}`);

  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 style={{ fontSize: "1.15rem", margin: 0 }}>🎯 To Achieve Copper-Filled Froth</h2>
        <span
          style={{
            fontSize: "0.65rem",
            background: "rgba(184,115,51,0.18)",
            color: "var(--copper-light)",
            padding: "0.2rem 0.55rem",
            borderRadius: 99,
            fontWeight: 600,
            letterSpacing: "0.04em",
          }}
        >
          TARGET ANALYSIS
        </span>
      </div>

      {/* Summary banner */}
      {summaryParts.length > 0 && (
        <div
          style={{
            background: "rgba(184,115,51,0.1)",
            border: "1px solid rgba(184,115,51,0.25)",
            borderRadius: 10,
            padding: "0.75rem 1rem",
            fontSize: "0.82rem",
            color: "var(--copper-light)",
            lineHeight: 1.55,
          }}
        >
          <span style={{ fontWeight: 700 }}>Estimated additions needed: </span>
          {summaryParts.join(" · ")}
        </div>
      )}

      {/* Per-parameter rows */}
      <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
        {gaps.map((g, i) => {
          const statusColor =
            g.status === "low" ? "var(--red)" :
            g.status === "high" ? "var(--orange)" :
            "var(--green)";
          const gapAbs = Math.abs(g.gap_pct);

          return (
            <div
              key={i}
              style={{
                background: g.needs_action
                  ? `rgba(${g.status === "low" ? "239,68,68" : "249,115,22"},0.07)`
                  : "rgba(255,255,255,0.03)",
                border: g.needs_action
                  ? `1px solid rgba(${g.status === "low" ? "239,68,68" : "249,115,22"},0.2)`
                  : "1px solid rgba(255,255,255,0.06)",
                borderRadius: 10,
                padding: "0.65rem 0.9rem",
              }}
            >
              {/* Row header */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.35rem" }}>
                <span style={{ fontWeight: 600, fontSize: "0.88rem", color: "var(--text-primary)" }}>
                  {g.parameter}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                  {g.needs_action && (
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: "0.92rem",
                        color: "var(--copper-light)",
                        background: "rgba(184,115,51,0.15)",
                        padding: "0.1rem 0.55rem",
                        borderRadius: 99,
                        letterSpacing: "0.02em",
                      }}
                    >
                      {g.estimated_dosage}
                    </span>
                  )}
                  <span
                    style={{
                      fontSize: "0.65rem",
                      fontWeight: 600,
                      color: statusColor,
                      background: `${statusColor}18`,
                      padding: "0.12rem 0.45rem",
                      borderRadius: 99,
                    }}
                  >
                    {g.status.toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Current vs ideal */}
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "0.3rem" }}>
                <span>Current: <strong style={{ color: statusColor }}>{g.current}</strong></span>
                <span style={{ opacity: 0.4 }}>→</span>
                <span>Ideal: <strong style={{ color: "var(--green)" }}>{g.ideal}</strong></span>
                {gapAbs > 0 && (
                  <span style={{ marginLeft: "auto", opacity: 0.7 }}>
                    {g.gap_pct > 0 ? "+" : ""}{g.gap_pct.toFixed(1)}% from ideal
                  </span>
                )}
              </div>

              {/* Material + rationale */}
              <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
                {g.needs_action ? (
                  <>
                    <span style={{ color: "var(--copper-light)", fontWeight: 600 }}>{g.action} {g.material}</span>
                    {" — "}{g.dosage_rationale}
                  </>
                ) : (
                  <span style={{ opacity: 0.65 }}>✓ {g.dosage_rationale}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── ML Bubble Card ────────────────────────────────────────────────────────────
function MlBubbleCard({ ml }: { ml: MlAnalysis }) {
  const { bubbles } = ml;
  const dist = bubbles.size_distribution;
  const total = dist.tiny + dist.small + dist.medium + dist.large || 1;
  const bins = [
    { label: "Tiny",   value: dist.tiny,   color: "var(--copper-light)" },
    { label: "Small",  value: dist.small,  color: "var(--green)" },
    { label: "Medium", value: dist.medium, color: "var(--orange)" },
    { label: "Large",  value: dist.large,  color: "var(--red)" },
  ];

  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 style={{ fontSize: "1.15rem", margin: 0 }}>ML Bubble Analysis</h2>
        <span
          style={{
            fontSize: "0.65rem",
            background: "rgba(255,255,255,0.07)",
            padding: "0.2rem 0.55rem",
            borderRadius: 99,
            color: "var(--text-muted)",
            letterSpacing: "0.04em",
          }}
        >
          {ml.model}
        </span>
      </div>

      {/* Stats row */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.75rem", textAlign: "center" }}>
        {[
          { label: "Bubbles",  value: bubbles.count,                  unit: "" },
          { label: "Coverage", value: bubbles.coverage_pct.toFixed(1), unit: "%" },
          { label: "Avg Area", value: bubbles.mean_area_px2.toFixed(0), unit: "px²" },
        ].map(({ label, value, unit }) => (
          <div key={label} style={{ background: "rgba(255,255,255,0.04)", borderRadius: 10, padding: "0.6rem 0.25rem" }}>
            <div style={{ fontSize: "1.35rem", fontWeight: 700, color: "var(--copper-light)" }}>
              {value}<span style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginLeft: 2 }}>{unit}</span>
            </div>
            <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: 2 }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Size distribution chart */}
      <div>
        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "0.5rem" }}>Size Distribution</div>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
          {bins.map(({ label, value, color }) => (
            <div key={label} style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
              <span style={{ fontSize: "0.72rem", width: 44, color: "var(--text-muted)", flexShrink: 0 }}>{label}</span>
              <div style={{ flex: 1, height: 10, background: "rgba(255,255,255,0.06)", borderRadius: 99, overflow: "hidden" }}>
                <div
                  style={{
                    height: "100%",
                    width: `${(value / total) * 100}%`,
                    background: color,
                    borderRadius: 99,
                    transition: "width 0.6s ease",
                    minWidth: value > 0 ? 4 : 0,
                  }}
                />
              </div>
              <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", width: 20, textAlign: "right", flexShrink: 0 }}>{value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Preprocessing Comparison Card ─────────────────────────────────────────────
function PreprocessingCard({ originalUrl, processedB64 }: { originalUrl: string; processedB64: string }) {
  const [showProcessed, setShowProcessed] = useState(false);

  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 style={{ fontSize: "1.15rem", margin: 0 }}>🔬 OpenCV Processing</h2>
        <span
          style={{
            fontSize: "0.65rem",
            background: "rgba(34,197,94,0.12)",
            color: "var(--green)",
            padding: "0.2rem 0.55rem",
            borderRadius: 99,
            fontWeight: 600,
            letterSpacing: "0.04em",
          }}
        >
          ENHANCED
        </span>
      </div>

      {/* Toggle bar */}
      <div style={{
        display: "flex",
        background: "rgba(255,255,255,0.06)",
        borderRadius: 8,
        overflow: "hidden",
        border: "1px solid rgba(255,255,255,0.08)",
      }}>
        <button
          onClick={() => setShowProcessed(false)}
          style={{
            flex: 1,
            padding: "0.5rem",
            border: "none",
            cursor: "pointer",
            fontFamily: "inherit",
            fontSize: "0.8rem",
            fontWeight: 600,
            background: !showProcessed ? "rgba(184,115,51,0.2)" : "transparent",
            color: !showProcessed ? "var(--copper-light)" : "var(--text-muted)",
            transition: "all 0.2s",
          }}
        >
          📸 Original
        </button>
        <button
          onClick={() => setShowProcessed(true)}
          style={{
            flex: 1,
            padding: "0.5rem",
            border: "none",
            cursor: "pointer",
            fontFamily: "inherit",
            fontSize: "0.8rem",
            fontWeight: 600,
            background: showProcessed ? "rgba(34,197,94,0.15)" : "transparent",
            color: showProcessed ? "var(--green)" : "var(--text-muted)",
            transition: "all 0.2s",
          }}
        >
          ✨ Processed
        </button>
      </div>

      {/* Image */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={showProcessed ? `data:image/jpeg;base64,${processedB64}` : originalUrl}
        alt={showProcessed ? "Preprocessed froth image" : "Original froth image"}
        className="img-preview"
        style={{ aspectRatio: "16/9", transition: "opacity 0.3s" }}
      />

      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", textAlign: "center" }}>
        {showProcessed
          ? "After white balance, denoising, auto-crop, and sharpening"
          : "Raw camera capture before processing"}
      </div>
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function ResultsPage() {
  const router = useRouter();
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const raw = sessionStorage.getItem("froth_result");
    if (!raw) {
      setNotFound(true);
      return;
    }
    try {
      setResult(JSON.parse(raw));
    } catch {
      setNotFound(true);
    }
  }, []);

  if (notFound) {
    return (
      <div
        style={{
          minHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "1.5rem",
          padding: "2rem",
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: "3rem" }}>🫧</div>
        <h2>No Analysis Found</h2>
        <p>Please capture a froth image first.</p>
        <button className="btn btn-primary" style={{ maxWidth: 320 }} onClick={() => router.push("/")}>
          ← Back to Capture
        </button>
      </div>
    );
  }

  if (!result) {
    return (
      <div
        style={{
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div className="spinner" style={{ width: 40, height: 40 }} />
      </div>
    );
  }

  const ts = new Date(result.timestamp);
  const timeStr = ts.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateStr = ts.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });

  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      {/* ── Header ── */}
      <header className="header">
        <button
          className="btn btn-ghost"
          id="back-to-capture-btn"
          onClick={() => router.push("/")}
          style={{ width: "auto", minHeight: 40, padding: "0 1rem", fontSize: "0.9rem" }}
        >
          ← New Analysis
        </button>
        <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", textAlign: "right" }}>
          <div>{timeStr}</div>
          <div>{dateStr}</div>
        </div>
      </header>

      <main
        className="container"
        style={{ flex: 1, paddingTop: "1.5rem", paddingBottom: "2rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}
      >
        {/* ── Hero status card ── */}
        <div
          className="card"
          style={{
            background:
              result.status === "GOOD"
                ? "linear-gradient(135deg, rgba(34,197,94,0.12), rgba(44,44,44,0.95))"
                : result.status === "WARNING"
                ? "linear-gradient(135deg, rgba(249,115,22,0.12), rgba(44,44,44,0.95))"
                : "linear-gradient(135deg, rgba(239,68,68,0.12), rgba(44,44,44,0.95))",
            textAlign: "center",
            padding: "1.75rem 1.25rem",
          }}
        >
          <div style={{ fontSize: "3rem", marginBottom: "0.5rem" }}>
            {statusEmoji(result.status)}
          </div>
          <div
            className={`status-badge ${statusClass(result.status)}`}
            style={{ display: "inline-flex", marginBottom: "0.75rem", fontSize: "1rem" }}
          >
            {result.status}
          </div>
          <p style={{ margin: 0, fontSize: "0.9rem" }}>
            {result.status === "GOOD"
              ? "Froth parameters are within ideal operating range."
              : result.status === "WARNING"
              ? "Some froth parameters need attention — review recommendations."
              : "Critical froth deviation detected — immediate action required."}
          </p>
        </div>

        {/* ── Preprocessing Comparison (if camera-captured with /capture) ── */}
        {result.preprocessed_image_b64 && result.imageDataUrl && (
          <PreprocessingCard
            originalUrl={result.imageDataUrl}
            processedB64={result.preprocessed_image_b64}
          />
        )}

        {/* ── Thumbnail (only if no preprocessing card shown) ── */}
        {result.imageDataUrl && !result.preprocessed_image_b64 && (
          <div className="card" style={{ padding: "0.75rem" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={result.imageDataUrl}
              alt="Analysed froth image"
              className="img-preview"
              style={{ aspectRatio: "16/9" }}
            />
          </div>
        )}

        {/* ── ML Bubble Analysis ── */}
        {result.ml_analysis && (
          <MlBubbleCard ml={result.ml_analysis} />
        )}

        {/* ── Recommendations ── */}
        <div>
          <h2 style={{ marginBottom: "0.75rem", fontSize: "1.15rem" }}>
            Recommendations
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {result.recommendations.map((rec, i) => (
              <div
                key={i}
                className="card"
                id={`recommendation-${i}`}
                style={{
                  borderLeft: `4px solid ${rec.priority === "HIGH" ? "var(--red)" : rec.priority === "MEDIUM" ? "var(--orange)" : "var(--green)"}`,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "0.5rem",
                    marginBottom: "0.6rem",
                  }}
                >
                  <h3 style={{ color: "var(--text-primary)", fontSize: "1.05rem", flex: 1 }}>
                    {rec.action}
                  </h3>
                  <span
                    className={`status-badge ${priorityClass(rec.priority)}`}
                    style={{ fontSize: "0.72rem", padding: "0.25rem 0.6rem", flexShrink: 0 }}
                  >
                    {priorityLabel(rec.priority)}
                  </span>
                </div>
                <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", margin: 0, lineHeight: 1.55 }}>
                  {rec.reason}
                </p>
                {/* ── Dosage highlight ── */}
                {rec.dosage && rec.dosage !== "0 g/t" && (
                  <div
                    style={{
                      marginTop: "0.75rem",
                      borderTop: "1px solid rgba(255,255,255,0.07)",
                      paddingTop: "0.65rem",
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.3rem",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", fontWeight: 600, letterSpacing: "0.04em" }}>
                        ESTIMATED DOSAGE
                      </span>
                      <span
                        style={{
                          fontSize: "1.1rem",
                          fontWeight: 800,
                          color: "var(--copper-light)",
                          letterSpacing: "0.01em",
                        }}
                      >
                        {rec.dosage}
                      </span>
                    </div>
                    {rec.dosage_detail && (
                      <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: 0, lineHeight: 1.4, opacity: 0.8 }}>
                        {rec.dosage_detail}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* ── Copper Target Gap Card ── */}
        {result.copper_target_gaps && result.copper_target_gaps.length > 0 && (
          <CopperTargetCard gaps={result.copper_target_gaps} />
        )}

        {/* ── Parameter metrics ── */}
        <div>
          <h2 style={{ marginBottom: "0.75rem", fontSize: "1.15rem" }}>
            Parameter Details
          </h2>
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
            {Object.entries(result.parameter_summary).map(([key, detail]) => (
              <div key={key} id={`param-${key}`}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "0.4rem",
                  }}
                >
                  <span style={{ fontWeight: 600, fontSize: "0.9rem", color: "var(--text-primary)" }}>
                    {paramLabel(key)}
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ fontSize: "0.95rem", fontWeight: 700, color: paramBarColor(detail.status) }}>
                      {detail.value.toFixed(1)}
                    </span>
                    <span
                      className={`status-badge ${detail.status === "ok" ? "status-good" : "status-critical"}`}
                      style={{ fontSize: "0.65rem", padding: "0.15rem 0.45rem" }}
                    >
                      {detail.status.toUpperCase()}
                    </span>
                  </div>
                </div>
                <div className="param-bar-track">
                  <div
                    className="param-bar-fill"
                    style={{
                      width: `${barFill(detail)}%`,
                      background: paramBarColor(detail.status),
                    }}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "0.72rem",
                    color: "var(--text-muted)",
                    marginTop: "0.25rem",
                  }}
                >
                  <span>Min: {detail.min}</span>
                  <span>Ideal: {detail.ideal}</span>
                  <span>Max: {detail.max}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Raw features ── */}
        <details style={{ marginTop: "0.25rem" }}>
          <summary
            style={{
              cursor: "pointer",
              color: "var(--text-muted)",
              fontSize: "0.875rem",
              padding: "0.5rem",
              userSelect: "none",
            }}
          >
            Raw Vision Features ▸
          </summary>
          <div
            className="card"
            style={{
              marginTop: "0.5rem",
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "0.75rem",
              fontSize: "0.85rem",
            }}
          >
            {Object.entries(result.features).map(([k, v]) => (
              <div key={k}>
                <div style={{ color: "var(--text-muted)", marginBottom: 2, fontSize: "0.75rem" }}>
                  {k.replace(/_/g, " ")}
                </div>
                <div style={{ fontWeight: 600, color: "var(--copper-light)" }}>
                  {typeof v === "number" ? v.toFixed(2) : String(v)}
                </div>
              </div>
            ))}
          </div>
        </details>

        {/* ── Navigation ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginTop: "0.5rem" }}>
          <button id="new-analysis-btn" className="btn btn-primary" onClick={() => router.push("/")}>
            📷 New Analysis
          </button>
          <a href="/history" className="btn btn-secondary" id="view-history-link" style={{ textDecoration: "none" }}>
            📋 View History
          </a>
        </div>
      </main>
    </div>
  );
}
