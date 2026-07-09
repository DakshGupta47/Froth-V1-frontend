"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { analyzeImage, captureAndAnalyze } from "@/lib/api";
import { saveAnalysis } from "@/lib/history";
import type { AnalysisResult } from "@/lib/api";

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function HomePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageSource, setImageSource] = useState<"camera" | "upload" | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!cameraOpen) return;
    let cancelled = false;
    setCameraReady(false);
    setCameraError(null);

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((stream) => {
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const name = err instanceof Error ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setCameraError("Camera permission denied. Please allow camera access in your browser settings.");
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setCameraError("No camera found on this device.");
        } else {
          setCameraError("Could not open camera. Try using 'Upload Photo' instead.");
        }
      });

    return () => { cancelled = true; };
  }, [cameraOpen]);

  const closeCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOpen(false);
    setCameraReady(false);
    setCameraError(null);
  }, []);

  const capturePhoto = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !cameraReady) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `froth_${Date.now()}.jpg`, { type: "image/jpeg" });
      closeCamera();
      setError(null);
      setSelectedFile(file);
      setImageSource("camera");
      setPreviewUrl(await fileToDataUrl(file));
    }, "image/jpeg", 0.92);
  }, [cameraReady, closeCamera]);

  const handleFileSelected = useCallback(async (file: File | null) => {
    if (!file) return;
    setError(null);
    setSelectedFile(file);
    setImageSource("upload");
    setPreviewUrl(await fileToDataUrl(file));
  }, []);

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setError(null);
    try {
      let result: AnalysisResult;
      result = imageSource === "camera"
        ? await captureAndAnalyze(selectedFile)
        : await analyzeImage(selectedFile);
      result.imageDataUrl = previewUrl ?? undefined;
      saveAnalysis(result);
      sessionStorage.setItem("froth_result", JSON.stringify(result));
      router.push("/results");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>

      {/* ── Camera Modal ── */}
      <div
        aria-modal="true" role="dialog" aria-label="Camera"
        style={{ display: cameraOpen ? "flex" : "none", position: "fixed", inset: 0, zIndex: 200, background: "#000", flexDirection: "column" }}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.9rem 1rem", borderBottom: "1px solid rgba(184,115,51,0.2)", flexShrink: 0 }}>
          <div style={{ fontWeight: 700, fontSize: "1.1rem", color: "#f0f0f0" }}>📷 Point at the froth</div>
          <button aria-label="Close camera" onClick={closeCamera} style={{ width: 40, height: 40, borderRadius: "50%", background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)", color: "#f0f0f0", cursor: "pointer", fontSize: "1.1rem" }}>
            ✕
          </button>
        </div>

        {/* Video */}
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
          {cameraError ? (
            <div style={{ textAlign: "center", padding: "2rem", maxWidth: 320 }}>
              <div style={{ fontSize: "3.5rem", marginBottom: "0.75rem" }}>🚫</div>
              <div style={{ fontWeight: 700, color: "#ef4444", marginBottom: "0.5rem", fontSize: "1.1rem" }}>Camera Not Available</div>
              <div style={{ fontSize: "0.95rem", color: "#a0a0a0", lineHeight: 1.6 }}>{cameraError}</div>
            </div>
          ) : (
            <video ref={videoRef} autoPlay playsInline muted onCanPlay={() => setCameraReady(true)}
              style={{ width: "100%", height: "100%", objectFit: "cover", background: "#111" }} />
          )}
        </div>

        {/* Controls */}
        <div style={{ flexShrink: 0, padding: "1.5rem 1rem 3rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
          {!cameraError ? (
            <>
              <div style={{ display: "flex", justifyContent: "center" }}>
                <button id="capture-btn" aria-label="Take photo" onClick={capturePhoto} disabled={!cameraReady}
                  style={{ width: 80, height: 80, borderRadius: "50%", background: cameraReady ? "linear-gradient(135deg, #b87333, #d4915c)" : "rgba(255,255,255,0.15)", border: "5px solid rgba(255,255,255,0.35)", cursor: cameraReady ? "pointer" : "not-allowed", display: "flex", alignItems: "center", justifyContent: "center", transition: "background 0.2s" }}>
                  {cameraReady
                    ? <span style={{ width: 32, height: 32, borderRadius: "50%", background: "#fff", display: "block" }} />
                    : <div style={{ width: 28, height: 28, borderRadius: "50%", border: "3px solid rgba(255,255,255,0.3)", borderTopColor: "#fff", animation: "spin 0.8s linear infinite" }} />
                  }
                </button>
              </div>
              <div style={{ textAlign: "center", fontSize: "0.9rem", color: "#707070" }}>
                {cameraReady ? "Tap the circle to take the photo" : "Starting camera…"}
              </div>
              <button className="btn btn-ghost" onClick={closeCamera} style={{ width: "auto", alignSelf: "center", minHeight: 44, padding: "0 2rem", fontSize: "1rem" }}>
                Cancel
              </button>
            </>
          ) : (
            <button className="btn btn-secondary" onClick={closeCamera} style={{ fontSize: "1rem" }}>← Go Back</button>
          )}
        </div>
      </div>

      {/* ── Header ── */}
      <header className="header">
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <span className="pulse" style={{ width: 38, height: 38, borderRadius: "50%", background: "linear-gradient(135deg, #b87333, #d4915c)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.2rem", flexShrink: 0 }}>
            🫧
          </span>
          <div>
            <div style={{ fontWeight: 800, fontSize: "1.1rem", lineHeight: 1.1, color: "var(--text-primary)" }}>HCL Froth Advisor</div>
            <div style={{ fontSize: "0.7rem", color: "var(--copper)", fontWeight: 600, letterSpacing: "0.06em" }}>FROTH CHECKER</div>
          </div>
        </div>
        <a href="/history" style={{ fontSize: "0.9rem", color: "var(--text-muted)", textDecoration: "none", padding: "0.4rem 0.8rem", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontWeight: 600 }}>
          History
        </a>
      </header>

      {/* ── Main ── */}
      <main className="container" style={{ flex: 1, paddingTop: "1.5rem", paddingBottom: "2.5rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>

        {/* Intro */}
        <div className="card" style={{ background: "linear-gradient(135deg, rgba(184,115,51,0.12), rgba(44,44,44,0.9))", textAlign: "center", padding: "1.5rem 1.25rem" }}>
          <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>🫧</div>
          <h1 style={{ color: "var(--text-primary)", marginBottom: "0.5rem", fontSize: "1.4rem" }}>Check the Froth</h1>
          <p style={{ fontSize: "1rem", color: "var(--text-muted)", margin: 0, lineHeight: 1.6 }}>
            Take a photo of the froth. We will tell you what to add or change.
          </p>
        </div>

        {/* Image preview / placeholder */}
        <div className="card" style={{ padding: "1rem" }}>
          {previewUrl ? (
            <div style={{ position: "relative" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt="Selected froth photo" className="img-preview" />
              <button
                aria-label="Remove photo"
                onClick={() => { setSelectedFile(null); setPreviewUrl(null); setError(null); setImageSource(null); }}
                style={{ position: "absolute", top: 8, right: 8, width: 36, height: 36, borderRadius: "50%", background: "rgba(0,0,0,0.75)", border: "none", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.1rem", backdropFilter: "blur(4px)" }}
              >
                ✕
              </button>
              <div style={{ marginTop: "0.6rem", fontSize: "0.9rem", color: "var(--green)", fontWeight: 600 }}>
                ✓ Photo ready — tap Check Froth below
              </div>
            </div>
          ) : (
            <button className="upload-zone" id="upload-zone-btn" aria-label="Select a photo" onClick={() => fileInputRef.current?.click()} style={{ border: "none" }}>
              <div style={{ width: 72, height: 72, borderRadius: "50%", background: "rgba(184,115,51,0.1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "2rem", border: "2px solid rgba(184,115,51,0.25)" }}>
                🖼️
              </div>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontWeight: 700, color: "var(--text-primary)", fontSize: "1.05rem" }}>No photo yet</div>
                <div style={{ fontSize: "0.9rem", color: "var(--text-muted)", marginTop: 4 }}>Use the buttons below to take or upload a photo</div>
              </div>
            </button>
          )}
        </div>

        {/* Hidden file input */}
        <input id="file-input" ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" style={{ display: "none" }} onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)} />

        {/* Buttons */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          <button id="take-photo-btn" className="btn btn-secondary" onClick={() => setCameraOpen(true)} disabled={loading} style={{ fontSize: "1.05rem", minHeight: 54 }}>
            📷 Take Photo
          </button>
          <button id="upload-image-btn" className="btn btn-secondary" onClick={() => fileInputRef.current?.click()} disabled={loading} style={{ fontSize: "1.05rem", minHeight: 54 }}>
            📁 Upload Photo
          </button>
          <button id="analyze-btn" className="btn btn-primary" onClick={handleAnalyze} disabled={!selectedFile || loading} style={{ marginTop: "0.25rem", fontSize: "1.1rem", minHeight: 58 }}>
            {loading ? <><div className="spinner" />Checking…</> : "⚡ Check Froth"}
          </button>
        </div>

        {/* Error */}
        {error && (
          <div role="alert" style={{ padding: "1rem", borderRadius: "var(--radius)", background: "var(--red-bg)", border: "1px solid rgba(239,68,68,0.3)", color: "var(--red)", fontSize: "1rem", fontWeight: 600 }}>
            ⚠️ {error}
          </div>
        )}

        {/* Photo tips — plain language */}
        <div className="card" style={{ padding: "1.1rem" }}>
          <h3 style={{ marginBottom: "0.75rem", fontSize: "1rem", color: "var(--copper)" }}>📋 How to Take a Good Photo</h3>
          <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
            {[
              "Hold the phone flat above the froth, pointing straight down",
              "Make sure the light is good — avoid dark shadows",
              "Cover a wide area of the froth surface",
              "Hold steady — do not shake the phone",
            ].map((tip, i) => (
              <li key={i} style={{ display: "flex", gap: "0.75rem", fontSize: "0.95rem", color: "var(--text-muted)", alignItems: "flex-start" }}>
                <span style={{ color: "var(--copper)", flexShrink: 0, fontWeight: 700 }}>{i + 1}.</span>
                {tip}
              </li>
            ))}
          </ul>
        </div>

      </main>
    </div>
  );
}
