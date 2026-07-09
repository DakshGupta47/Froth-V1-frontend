"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AnalysisResult, Priority, OverallStatus, ParameterDetail, CopperGapItem } from "@/lib/api";

// ── Plain-English helpers ─────────────────────────────────────────────────────

function plainStatus(status: OverallStatus): { emoji: string; label: string; desc: string; bg: string } {
  if (status === "GOOD") return {
    emoji: "✅",
    label: "FROTH IS GOOD",
    desc: "No changes needed. Keep going as normal.",
    bg: "linear-gradient(135deg, rgba(34,197,94,0.15), rgba(44,44,44,0.95))",
  };
  if (status === "WARNING") return {
    emoji: "⚠️",
    label: "ACTION NEEDED",
    desc: "Some things need to be fixed. Follow the steps below.",
    bg: "linear-gradient(135deg, rgba(249,115,22,0.15), rgba(44,44,44,0.95))",
  };
  return {
    emoji: "🚨",
    label: "FIX IMMEDIATELY",
    desc: "Something is wrong with the froth. Add the items below right away.",
    bg: "linear-gradient(135deg, rgba(239,68,68,0.15), rgba(44,44,44,0.95))",
  };
}

function plainParamName(key: string): string {
  const map: Record<string, string> = {
    bubble_count:     "Number of Bubbles",
    bubble_size:      "Bubble Size",
    darkness_score:   "Froth Brightness",
    texture_variance: "Froth Texture",
    color_saturation: "Froth Colour",
    hue_spread:       "Colour Spread",
  };
  return map[key] ?? key.replace(/_/g, " ");
}

function priorityBorderColor(priority: Priority): string {
  return priority === "HIGH" ? "var(--red)" : priority === "MEDIUM" ? "var(--orange)" : "var(--green)";
}

function priorityBadgeLabel(priority: Priority): string {
  return priority === "HIGH" ? "⬆ HIGH" : priority === "MEDIUM" ? "— MEDIUM" : "✓ OK";
}

function priorityBadgeClass(priority: Priority): string {
  return priority === "HIGH" ? "priority-high" : priority === "MEDIUM" ? "priority-medium" : "priority-info";
}

function paramBarColor(status: string): string {
  if (status === "low")  return "var(--red)";
  if (status === "high") return "var(--orange)";
  return "var(--green)";
}

function barFill(detail: ParameterDetail): number {
  const range = detail.max - detail.min;
  if (range <= 0) return 50;
  const pct = ((detail.value - detail.min) / range) * 100;
  return Math.min(Math.max(pct, 5), 100);
}

// ── Preprocessing toggle card ─────────────────────────────────────────────────
function ImageCard({ originalUrl, processedB64 }: { originalUrl?: string; processedB64?: string }) {
  const [showProcessed, setShowProcessed] = useState(false);
  if (!originalUrl) return null;

  if (!processedB64) {
    return (
      <div className="card" style={{ padding: "0.75rem" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={originalUrl} alt="Froth photo" className="img-preview" style={{ aspectRatio: "16/9" }} />
      </div>
    );
  }

  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <div style={{ display: "flex", background: "rgba(255,255,255,0.06)", borderRadius: 8, overflow: "hidden", border: "1px solid rgba(255,255,255,0.08)" }}>
        <button onClick={() => setShowProcessed(false)} style={{ flex: 1, padding: "0.55rem", border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: "0.85rem", fontWeight: 600, background: !showProcessed ? "rgba(184,115,51,0.2)" : "transparent", color: !showProcessed ? "var(--copper-light)" : "var(--text-muted)", transition: "all 0.2s" }}>
          📸 Original Photo
        </button>
        <button onClick={() => setShowProcessed(true)} style={{ flex: 1, padding: "0.55rem", border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: "0.85rem", fontWeight: 600, background: showProcessed ? "rgba(34,197,94,0.15)" : "transparent", color: showProcessed ? "var(--green)" : "var(--text-muted)", transition: "all 0.2s" }}>
          ✨ Enhanced Photo
        </button>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={showProcessed ? `data:image/jpeg;base64,${processedB64}` : originalUrl} alt="Froth photo" className="img-preview" style={{ aspectRatio: "16/9", transition: "opacity 0.3s" }} />
      <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", textAlign: "center" }}>
        {showProcessed ? "Photo after automatic improvement" : "Original photo from camera"}
      </div>
    </div>
  );
}

// ── TAB 1: What To Do (for labourer) ─────────────────────────────────────────
function WhatToDoTab({ result }: { result: AnalysisResult }) {
  const s = plainStatus(result.status);
  const hasActions = result.recommendations.some(r => r.priority !== "INFO");
  const bubbleCount = result.ml_analysis?.bubbles?.count ?? result.features.bubble_count;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>

      {/* Status — big and clear */}
      <div className="card" style={{ background: s.bg, textAlign: "center", padding: "2rem 1.25rem" }}>
        <div style={{ fontSize: "4rem", marginBottom: "0.6rem" }}>{s.emoji}</div>
        <div style={{
          fontSize: "1.5rem", fontWeight: 900, letterSpacing: "0.04em",
          color: result.status === "GOOD" ? "var(--green)" : result.status === "WARNING" ? "var(--orange)" : "var(--red)",
          marginBottom: "0.6rem",
        }}>
          {s.label}
        </div>
        <p style={{ margin: 0, fontSize: "1.05rem", color: "var(--text-muted)", lineHeight: 1.6 }}>
          {s.desc}
        </p>
      </div>

      {/* Photo */}
      <ImageCard originalUrl={result.imageDataUrl} processedB64={result.preprocessed_image_b64} />

      {/* Bubble count — one clear number */}
      <div className="card" style={{ textAlign: "center", padding: "1.25rem" }}>
        <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "0.4rem", fontWeight: 600, letterSpacing: "0.04em" }}>
          BUBBLES COUNTED
        </div>
        <div style={{ fontSize: "3rem", fontWeight: 900, color: "var(--copper-light)", lineHeight: 1 }}>
          {bubbleCount}
        </div>
        <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "0.4rem" }}>
          {bubbleCount < 40 ? "Too few — froth needs attention" : bubbleCount > 200 ? "Too many — froth is overloaded" : "Good bubble count"}
        </div>
      </div>

      {/* What to add/change */}
      {hasActions ? (
        <div>
          <h2 style={{ marginBottom: "0.85rem", fontSize: "1.2rem" }}>🔧 What To Do Now</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            {result.recommendations
              .filter(r => r.priority !== "INFO")
              .map((rec, i) => (
                <div key={i} className="card" id={`recommendation-${i}`} style={{
                  borderLeft: `5px solid ${priorityBorderColor(rec.priority)}`,
                  padding: "1.1rem",
                }}>
                  {/* Step number + priority */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.6rem" }}>
                    <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 700 }}>STEP {i + 1}</span>
                    <span className={`status-badge ${priorityBadgeClass(rec.priority)}`} style={{ fontSize: "0.75rem", padding: "0.25rem 0.65rem" }}>
                      {priorityBadgeLabel(rec.priority)}
                    </span>
                  </div>

                  {/* Action — big and clear */}
                  <h3 style={{ color: "var(--text-primary)", fontSize: "1.15rem", margin: "0 0 0.65rem 0", lineHeight: 1.3 }}>
                    {rec.action}
                  </h3>

                  {/* Dosage — largest element on the card */}
                  {rec.dosage && rec.dosage !== "0 g/t" && (
                    <div style={{
                      background: "rgba(184,115,51,0.12)",
                      border: "1px solid rgba(184,115,51,0.3)",
                      borderRadius: 10,
                      padding: "0.85rem 1rem",
                      marginBottom: "0.65rem",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.75rem",
                    }}>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 700, letterSpacing: "0.04em", whiteSpace: "nowrap" }}>ADD</span>
                      <span style={{ fontSize: "1.6rem", fontWeight: 900, color: "var(--copper-light)", letterSpacing: "0.02em" }}>
                        {rec.dosage}
                      </span>
                    </div>
                  )}

                  {/* Simple one-line reason */}
                  <p style={{ fontSize: "0.9rem", color: "var(--text-muted)", margin: 0, lineHeight: 1.55 }}>
                    {rec.reason}
                  </p>
                </div>
              ))}
          </div>
        </div>
      ) : (
        <div className="card" style={{ textAlign: "center", padding: "1.5rem", background: "linear-gradient(135deg, rgba(34,197,94,0.1), rgba(44,44,44,0.9))", border: "1px solid rgba(34,197,94,0.2)" }}>
          <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>👍</div>
          <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--green)" }}>Nothing to add</div>
          <div style={{ fontSize: "0.95rem", color: "var(--text-muted)", marginTop: "0.4rem" }}>All froth levels are in the correct range.</div>
        </div>
      )}

      {/* Simple froth health bars — plain names only */}
      <div>
        <h2 style={{ marginBottom: "0.85rem", fontSize: "1.2rem" }}>📊 Froth Health Check</h2>
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
          {Object.entries(result.parameter_summary).map(([key, detail]) => {
            const color = paramBarColor(detail.status);
            return (
              <div key={key}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.4rem" }}>
                  <span style={{ fontWeight: 600, fontSize: "0.95rem", color: "var(--text-primary)" }}>
                    {plainParamName(key)}
                  </span>
                  <span style={{
                    fontSize: "0.7rem", fontWeight: 700, padding: "0.15rem 0.55rem", borderRadius: 99,
                    background: `${color}18`, color,
                  }}>
                    {detail.status === "ok" ? "✓ GOOD" : detail.status === "low" ? "⬇ TOO LOW" : "⬆ TOO HIGH"}
                  </span>
                </div>
                <div className="param-bar-track">
                  <div className="param-bar-fill" style={{ width: `${barFill(detail)}%`, background: color }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
}

// ── TAB 2: Supervisor View (technical detail) ─────────────────────────────────
function SupervisorTab({ result }: { result: AnalysisResult }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>

      {/* Full reasoning per recommendation */}
      <div>
        <h2 style={{ marginBottom: "0.75rem", fontSize: "1.1rem" }}>🧠 Analysis & Reasoning</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          {result.recommendations.map((rec, i) => (
            <div key={i} className="card" style={{ borderLeft: `4px solid ${priorityBorderColor(rec.priority)}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem", marginBottom: "0.75rem" }}>
                <h3 style={{ color: "var(--text-primary)", fontSize: "1rem", flex: 1, margin: 0 }}>{rec.action}</h3>
                <span className={`status-badge ${priorityBadgeClass(rec.priority)}`} style={{ fontSize: "0.72rem", padding: "0.25rem 0.6rem", flexShrink: 0 }}>
                  {priorityBadgeLabel(rec.priority)}
                </span>
              </div>

              <div style={{ marginBottom: "0.75rem" }}>
                <div style={{ fontSize: "0.68rem", color: "var(--text-muted)", fontWeight: 700, letterSpacing: "0.06em", marginBottom: "0.3rem" }}>WHY</div>
                <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", margin: 0, lineHeight: 1.6 }}>{rec.reason}</p>
              </div>

              {rec.dosage && rec.dosage !== "0 g/t" && rec.dosage_detail && (
                <div style={{ borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "0.65rem" }}>
                  <div style={{ fontSize: "0.68rem", color: "var(--text-muted)", fontWeight: 700, letterSpacing: "0.06em", marginBottom: "0.35rem" }}>DOSAGE CALCULATION</div>
                  <div style={{ fontSize: "1.15rem", fontWeight: 800, color: "var(--copper-light)", marginBottom: "0.35rem" }}>{rec.dosage}</div>
                  <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: 0, lineHeight: 1.5 }}>{rec.dosage_detail}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Gap-to-ideal table */}
      {result.copper_target_gaps && result.copper_target_gaps.length > 0 && (
        <div>
          <h2 style={{ marginBottom: "0.75rem", fontSize: "1.1rem" }}>🎯 Gap-to-Ideal Analysis</h2>
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
            {(() => {
              const parts = result.copper_target_gaps
                .filter(g => g.needs_action && g.estimated_dosage !== "0 g/t" && g.estimated_dosage !== "0%")
                .map(g => `${g.estimated_dosage} ${g.material}`);
              return parts.length > 0 ? (
                <div style={{ background: "rgba(184,115,51,0.1)", border: "1px solid rgba(184,115,51,0.25)", borderRadius: 10, padding: "0.75rem 1rem", fontSize: "0.82rem", color: "var(--copper-light)", lineHeight: 1.55 }}>
                  <span style={{ fontWeight: 700 }}>Estimated total additions: </span>{parts.join(" · ")}
                </div>
              ) : null;
            })()}

            {result.copper_target_gaps.map((g: CopperGapItem, i: number) => {
              const sc = g.status === "low" ? "var(--red)" : g.status === "high" ? "var(--orange)" : "var(--green)";
              return (
                <div key={i} style={{
                  background: g.needs_action ? `rgba(${g.status === "low" ? "239,68,68" : g.status === "high" ? "249,115,22" : "34,197,94"},0.06)` : "rgba(255,255,255,0.03)",
                  border: `1px solid rgba(${g.status === "low" ? "239,68,68" : g.status === "high" ? "249,115,22" : "34,197,94"},${g.needs_action ? "0.2" : "0.06"})`,
                  borderRadius: 10, padding: "0.65rem 0.9rem",
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.3rem" }}>
                    <span style={{ fontWeight: 600, fontSize: "0.88rem", color: "var(--text-primary)" }}>{g.parameter}</span>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                      {g.needs_action && (
                        <span style={{ fontWeight: 700, fontSize: "0.88rem", color: "var(--copper-light)", background: "rgba(184,115,51,0.15)", padding: "0.1rem 0.55rem", borderRadius: 99 }}>
                          {g.estimated_dosage}
                        </span>
                      )}
                      <span style={{ fontSize: "0.65rem", fontWeight: 600, color: sc, background: `${sc}18`, padding: "0.12rem 0.45rem", borderRadius: 99 }}>
                        {g.status.toUpperCase()}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "0.3rem" }}>
                    <span>Current: <strong style={{ color: sc }}>{g.current}</strong></span>
                    <span style={{ opacity: 0.4 }}>→</span>
                    <span>Ideal: <strong style={{ color: "var(--green)" }}>{g.ideal}</strong></span>
                    <span style={{ marginLeft: "auto", opacity: 0.7 }}>{g.gap_pct > 0 ? "+" : ""}{g.gap_pct.toFixed(1)}%</span>
                  </div>
                  <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
                    {g.needs_action
                      ? <><span style={{ color: "var(--copper-light)", fontWeight: 600 }}>{g.action} {g.material}</span>{" — "}{g.dosage_rationale}</>
                      : <span style={{ opacity: 0.65 }}>✓ {g.dosage_rationale}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Parameter detail with exact values */}
      <div>
        <h2 style={{ marginBottom: "0.75rem", fontSize: "1.1rem" }}>📐 Parameter Details</h2>
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
          {Object.entries(result.parameter_summary).map(([key, detail]) => (
            <div key={key} id={`param-${key}`}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.4rem" }}>
                <span style={{ fontWeight: 600, fontSize: "0.88rem", color: "var(--text-primary)" }}>{plainParamName(key)}</span>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <span style={{ fontSize: "0.95rem", fontWeight: 700, color: paramBarColor(detail.status) }}>{detail.value.toFixed(1)}</span>
                  <span className={`status-badge ${detail.status === "ok" ? "status-good" : "status-critical"}`} style={{ fontSize: "0.65rem", padding: "0.15rem 0.45rem" }}>
                    {detail.status.toUpperCase()}
                  </span>
                </div>
              </div>
              <div className="param-bar-track">
                <div className="param-bar-fill" style={{ width: `${barFill(detail)}%`, background: paramBarColor(detail.status) }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>
                <span>Min: {detail.min}</span><span>Ideal: {detail.ideal}</span><span>Max: {detail.max}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ML bubble detail */}
      {result.ml_analysis?.bubbles && (
        <div>
          <h2 style={{ marginBottom: "0.75rem", fontSize: "1.1rem" }}>🫧 Bubble Measurement Detail</h2>
          <div className="card" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.75rem", textAlign: "center" }}>
            {[
              { label: "Count",    value: String(result.ml_analysis.bubbles.count),                       unit: "" },
              { label: "Coverage", value: result.ml_analysis.bubbles.coverage_pct.toFixed(1),             unit: "%" },
              { label: "Avg Area", value: result.ml_analysis.bubbles.mean_area_px2.toFixed(0),            unit: "px²" },
            ].map(({ label, value, unit }) => (
              <div key={label} style={{ background: "rgba(255,255,255,0.04)", borderRadius: 10, padding: "0.6rem 0.25rem" }}>
                <div style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--copper-light)" }}>{value}<span style={{ fontSize: "0.65rem", marginLeft: 2, color: "var(--text-muted)" }}>{unit}</span></div>
                <div style={{ fontSize: "0.68rem", color: "var(--text-muted)", marginTop: 2 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Raw features collapsible */}
      <details>
        <summary style={{ cursor: "pointer", color: "var(--text-muted)", fontSize: "0.875rem", padding: "0.5rem", userSelect: "none" }}>
          Raw Vision Measurements ▸
        </summary>
        <div className="card" style={{ marginTop: "0.5rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", fontSize: "0.85rem" }}>
          {Object.entries(result.features).map(([k, v]) => (
            <div key={k}>
              <div style={{ color: "var(--text-muted)", marginBottom: 2, fontSize: "0.72rem" }}>{k.replace(/_/g, " ")}</div>
              <div style={{ fontWeight: 600, color: "var(--copper-light)" }}>{typeof v === "number" ? v.toFixed(2) : String(v)}</div>
            </div>
          ))}
        </div>
      </details>

    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function ResultsPage() {
  const router = useRouter();
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [activeTab, setActiveTab] = useState<"todo" | "supervisor">("todo");

  useEffect(() => {
    const raw = sessionStorage.getItem("froth_result");
    if (!raw) { setNotFound(true); return; }
    try { setResult(JSON.parse(raw)); } catch { setNotFound(true); }
  }, []);

  if (notFound) {
    return (
      <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "1.5rem", padding: "2rem", textAlign: "center" }}>
        <div style={{ fontSize: "3.5rem" }}>🫧</div>
        <h2 style={{ fontSize: "1.3rem" }}>No Result Found</h2>
        <p style={{ fontSize: "1rem", color: "var(--text-muted)" }}>Please take a photo first.</p>
        <button className="btn btn-primary" style={{ maxWidth: 320, fontSize: "1rem" }} onClick={() => router.push("/")}>← Take a Photo</button>
      </div>
    );
  }

  if (!result) {
    return (
      <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div className="spinner" style={{ width: 44, height: 44 }} />
      </div>
    );
  }

  const ts = new Date(result.timestamp);
  const timeStr = ts.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateStr = ts.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });

  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>

      {/* Header */}
      <header className="header">
        <button className="btn btn-ghost" id="back-to-capture-btn" onClick={() => router.push("/")} style={{ width: "auto", minHeight: 44, padding: "0 1rem", fontSize: "0.95rem" }}>
          ← New Photo
        </button>
        <div style={{ fontSize: "0.82rem", color: "var(--text-muted)", textAlign: "right" }}>
          <div style={{ fontWeight: 600 }}>{timeStr}</div>
          <div>{dateStr}</div>
        </div>
      </header>

      {/* Sticky tab bar */}
      <div style={{ position: "sticky", top: 0, zIndex: 50, background: "var(--surface)", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex" }}>
        <button id="tab-todo" onClick={() => setActiveTab("todo")} style={{
          flex: 1, padding: "0.8rem 0.5rem", border: "none", cursor: "pointer",
          fontFamily: "inherit", fontSize: "0.9rem", fontWeight: 700,
          background: activeTab === "todo" ? "rgba(184,115,51,0.15)" : "transparent",
          color: activeTab === "todo" ? "var(--copper-light)" : "var(--text-muted)",
          borderBottom: activeTab === "todo" ? "3px solid var(--copper)" : "3px solid transparent",
          transition: "all 0.2s",
        }}>
          ✅ What To Do
        </button>
        <button id="tab-supervisor" onClick={() => setActiveTab("supervisor")} style={{
          flex: 1, padding: "0.8rem 0.5rem", border: "none", cursor: "pointer",
          fontFamily: "inherit", fontSize: "0.9rem", fontWeight: 700,
          background: activeTab === "supervisor" ? "rgba(184,115,51,0.15)" : "transparent",
          color: activeTab === "supervisor" ? "var(--copper-light)" : "var(--text-muted)",
          borderBottom: activeTab === "supervisor" ? "3px solid var(--copper)" : "3px solid transparent",
          transition: "all 0.2s",
        }}>
          📋 Supervisor View
        </button>
      </div>

      {/* Content */}
      <main className="container" style={{ flex: 1, paddingTop: "1.5rem", paddingBottom: "2rem" }}>
        {activeTab === "todo"
          ? <WhatToDoTab result={result} />
          : <SupervisorTab result={result} />
        }

        {/* Navigation */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem", marginTop: "1.5rem" }}>
          <button id="new-analysis-btn" className="btn btn-primary" onClick={() => router.push("/")} style={{ fontSize: "1.05rem", minHeight: 54 }}>
            📷 Check New Photo
          </button>
          <a href="/history" className="btn btn-secondary" id="view-history-link" style={{ textDecoration: "none", fontSize: "1rem", minHeight: 50 }}>
            📋 View Past Results
          </a>
        </div>
      </main>
    </div>
  );
}
