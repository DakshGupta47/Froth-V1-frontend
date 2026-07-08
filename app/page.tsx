"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { analyzeImage, captureAndAnalyze } from "@/lib/api";
import { saveAnalysis } from "@/lib/history";
import type { AnalysisResult } from "@/lib/api";

// ── Helpers ───────────────────────────────────────────────────────────────────
function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function HomePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Main state ─────────────────────────────────────────────────────────────
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── Track how the image was obtained (camera vs upload) ────────────────────
  const [imageSource, setImageSource] = useState<"camera" | "upload" | null>(null);

  // ── Camera state ───────────────────────────────────────────────────────────
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Start the camera stream whenever the modal opens
  useEffect(() => {
    if (!cameraOpen) return;

    let cancelled = false;
    setCameraReady(false);
    setCameraError(null);

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const name = err instanceof Error ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setCameraError("Camera permission denied. Please allow access in your browser settings and try again.");
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setCameraError("No camera found on this device.");
        } else {
          setCameraError("Could not open camera. Try using 'Upload Image' instead.");
        }
      });

    return () => {
      cancelled = true;
    };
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
      const url = await fileToDataUrl(file);
      setPreviewUrl(url);
    }, "image/jpeg", 0.92);
  }, [cameraReady, closeCamera]);

  // ── File handler ────────────────────────────────────────────────────────────
  const handleFileSelected = useCallback(async (file: File | null) => {
    if (!file) return;
    setError(null);
    setSelectedFile(file);
    setImageSource("upload");
    const url = await fileToDataUrl(file);
    setPreviewUrl(url);
  }, []);

  // ── Analyse ─────────────────────────────────────────────────────────────────
  const handleAnalyze = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setError(null);
    try {
      let result: AnalysisResult;

      if (imageSource === "camera") {
        // Camera capture → use /capture endpoint with OpenCV preprocessing
        result = await captureAndAnalyze(selectedFile);
      } else {
        // Uploaded image → use standard /analyze endpoint
        result = await analyzeImage(selectedFile);
      }

      result.imageDataUrl = previewUrl ?? undefined;
      saveAnalysis(result);
      sessionStorage.setItem("froth_result", JSON.stringify(result));
      router.push("/results");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error occurred.");
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>

      {/* ── Camera Modal ────────────────────────────────────────────────────── */}
      {/*
        The <video> must always be in the DOM so videoRef is available when
        getUserMedia resolves. We hide the whole overlay with `display: none`
        when closed instead of conditionally rendering it.
      */}
      <div
        aria-modal="true"
        role="dialog"
        aria-label="Camera capture"
        style={{
          display: cameraOpen ? "flex" : "none",
          position: "fixed",
          inset: 0,
          zIndex: 200,
          background: "#000",
          flexDirection: "column",
        }}
      >
        {/* Modal header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0.9rem 1rem",
            borderBottom: "1px solid rgba(184,115,51,0.2)",
            flexShrink: 0,
          }}
        >
          <div style={{ fontWeight: 700, fontSize: "1rem", color: "#f0f0f0" }}>
            📷 Camera
          </div>
          <button
            aria-label="Close camera"
            onClick={closeCamera}
            style={{
              width: 36, height: 36, borderRadius: "50%",
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.15)",
              color: "#f0f0f0", cursor: "pointer",
              fontSize: "1rem", lineHeight: 1,
            }}
          >
            ✕
          </button>
        </div>

        {/* Video or error */}
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
          {cameraError ? (
            <div style={{ textAlign: "center", padding: "2rem", maxWidth: 320 }}>
              <div style={{ fontSize: "3rem", marginBottom: "0.75rem" }}>🚫</div>
              <div style={{ fontWeight: 600, color: "#ef4444", marginBottom: "0.5rem" }}>Camera Unavailable</div>
              <div style={{ fontSize: "0.875rem", color: "#a0a0a0", lineHeight: 1.55 }}>{cameraError}</div>
            </div>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              onCanPlay={() => setCameraReady(true)}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                background: "#111",
              }}
            />
          )}
        </div>

        {/* Shutter / cancel */}
        <div style={{ flexShrink: 0, padding: "1.25rem 1rem 2.5rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {!cameraError ? (
            <>
              {/* Shutter button */}
              <div style={{ display: "flex", justifyContent: "center" }}>
                <button
                  id="capture-btn"
                  aria-label="Capture photo"
                  onClick={capturePhoto}
                  disabled={!cameraReady}
                  style={{
                    width: 72, height: 72, borderRadius: "50%",
                    background: cameraReady
                      ? "linear-gradient(135deg, #b87333, #d4915c)"
                      : "rgba(255,255,255,0.12)",
                    border: "4px solid rgba(255,255,255,0.3)",
                    cursor: cameraReady ? "pointer" : "not-allowed",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    transition: "background 0.2s",
                  }}
                >
                  {cameraReady ? (
                    <span style={{ width: 28, height: 28, borderRadius: "50%", background: "#fff", display: "block" }} />
                  ) : (
                    <div style={{
                      width: 24, height: 24, borderRadius: "50%",
                      border: "3px solid rgba(255,255,255,0.25)",
                      borderTopColor: "#fff",
                      animation: "spin 0.8s linear infinite",
                    }} />
                  )}
                </button>
              </div>
              <div style={{ textAlign: "center", fontSize: "0.75rem", color: "#606060" }}>
                {cameraReady ? "Tap the button to capture" : "Starting camera…"}
              </div>
              <button
                className="btn btn-ghost"
                onClick={closeCamera}
                style={{ width: "auto", alignSelf: "center", minHeight: 40, padding: "0 1.5rem", fontSize: "0.9rem" }}
              >
                Cancel
              </button>
            </>
          ) : (
            <button className="btn btn-secondary" onClick={closeCamera}>
              ← Go Back
            </button>
          )}
        </div>
      </div>

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="header">
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <span
            className="pulse"
            style={{
              width: 36, height: 36, borderRadius: "50%",
              background: "linear-gradient(135deg, #b87333, #d4915c)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "1.1rem", flexShrink: 0,
            }}
          >
            🫧
          </span>
          <div>
            <div style={{ fontWeight: 800, fontSize: "1.1rem", lineHeight: 1.1, color: "var(--text-primary)" }}>
              HCL Froth Advisor
            </div>
            <div style={{ fontSize: "0.72rem", color: "var(--copper)", fontWeight: 600, letterSpacing: "0.06em" }}>
              FLOTATION ANALYSIS SYSTEM
            </div>
          </div>
        </div>
        <a
          href="/history"
          style={{
            fontSize: "0.85rem", color: "var(--text-muted)", textDecoration: "none",
            padding: "0.35rem 0.7rem", border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: 8, fontWeight: 500,
          }}
        >
          History
        </a>
      </header>

      {/* ── Main ───────────────────────────────────────────────────────────── */}
      <main
        className="container"
        style={{ flex: 1, paddingTop: "1.5rem", paddingBottom: "2rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}
      >
        {/* Intro card */}
        <div className="card" style={{ background: "linear-gradient(135deg, rgba(184,115,51,0.12), rgba(44,44,44,0.9))" }}>
          <h1 style={{ color: "var(--text-primary)", marginBottom: "0.4rem" }}>Capture Froth</h1>
          <p style={{ fontSize: "0.95rem", color: "var(--text-muted)" }}>
            Take or upload a froth photo from the flotation cell. The system will
            analyse bubble characteristics and generate reagent recommendations.
          </p>
        </div>

        {/* Image preview / upload zone */}
        <div className="card" style={{ padding: "1rem" }}>
          {previewUrl ? (
            <div style={{ position: "relative" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt="Selected froth image preview" className="img-preview" />
              <button
                aria-label="Remove selected image"
                onClick={() => { setSelectedFile(null); setPreviewUrl(null); setError(null); setImageSource(null); }}
                style={{
                  position: "absolute", top: 8, right: 8, width: 32, height: 32,
                  borderRadius: "50%", background: "rgba(0,0,0,0.7)",
                  border: "none", color: "#fff", cursor: "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "1rem", backdropFilter: "blur(4px)",
                }}
              >
                ✕
              </button>
              {selectedFile && (
                <div style={{ marginTop: "0.75rem", fontSize: "0.8rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <span style={{ color: "var(--green)" }}>✓</span>
                  {selectedFile.name} ({(selectedFile.size / 1024).toFixed(0)} KB)
                  {imageSource === "camera" && (
                    <span style={{
                      marginLeft: "0.5rem",
                      fontSize: "0.7rem",
                      background: "rgba(184,115,51,0.15)",
                      color: "var(--copper-light)",
                      padding: "0.15rem 0.5rem",
                      borderRadius: 99,
                      fontWeight: 600,
                      letterSpacing: "0.04em",
                    }}>
                      📷 CAMERA • OpenCV Enhanced
                    </span>
                  )}
                </div>
              )}
            </div>
          ) : (
            <button
              className="upload-zone"
              id="upload-zone-btn"
              aria-label="Click to select an image"
              onClick={() => fileInputRef.current?.click()}
              style={{ border: "none" }}
            >
              <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(184,115,51,0.1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.8rem", border: "2px solid rgba(184,115,51,0.25)" }}>
                🖼️
              </div>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: "1rem" }}>No image selected</div>
                <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: 4 }}>Tap a button below to capture or upload</div>
              </div>
            </button>
          )}
        </div>

        {/* Hidden file input */}
        <input
          id="file-input"
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          style={{ display: "none" }}
          onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
        />

        {/* Action buttons */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          <button
            id="take-photo-btn"
            className="btn btn-secondary"
            onClick={() => setCameraOpen(true)}
            disabled={loading}
          >
            📷 Take Photo
            <span style={{ fontSize: "0.7rem", color: "var(--copper-light)", fontWeight: 500, marginLeft: "0.25rem" }}>
              (OpenCV Enhanced)
            </span>
          </button>
          <button
            id="upload-image-btn"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
          >
            📁 Upload Image
          </button>
          <button
            id="analyze-btn"
            className="btn btn-primary"
            onClick={handleAnalyze}
            disabled={!selectedFile || loading}
            style={{ marginTop: "0.25rem" }}
          >
            {loading ? <><div className="spinner" />Analysing…</> : "⚡ Analyse Froth"}
          </button>
        </div>

        {/* Error */}
        {error && (
          <div role="alert" style={{ padding: "0.9rem 1rem", borderRadius: "var(--radius)", background: "var(--red-bg)", border: "1px solid rgba(239,68,68,0.3)", color: "var(--red)", fontSize: "0.9rem", fontWeight: 500 }}>
            ⚠️ {error}
          </div>
        )}

        {/* Info card about OpenCV camera */}
        <div className="card" style={{
          padding: "1rem",
          background: "linear-gradient(135deg, rgba(34,197,94,0.06), rgba(44,44,44,0.9))",
          border: "1px solid rgba(34,197,94,0.15)",
        }}>
          <h3 style={{ marginBottom: "0.5rem", fontSize: "0.95rem", color: "var(--green)" }}>🔬 OpenCV Camera Processing</h3>
          <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", margin: 0, lineHeight: 1.55 }}>
            When you use <strong style={{ color: "var(--text-primary)" }}>Take Photo</strong>, your camera frame is sent to the server for
            OpenCV preprocessing — automatic white balance, noise reduction, smart cropping, and edge sharpening —
            before analysis. This produces more accurate results from phone cameras.
          </p>
        </div>

        {/* Tips */}
        <div className="card" style={{ padding: "1rem" }}>
          <h3 style={{ marginBottom: "0.75rem", fontSize: "0.95rem", color: "var(--copper)" }}>📋 Photo Tips</h3>
          <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {[
              "Hold phone parallel to the froth surface",
              "Ensure adequate lighting — avoid glare",
              "Capture at least 50 cm² of froth area",
              "Avoid motion blur — keep phone still",
            ].map((tip, i) => (
              <li key={i} style={{ display: "flex", gap: "0.6rem", fontSize: "0.875rem", color: "var(--text-muted)", alignItems: "flex-start" }}>
                <span style={{ color: "var(--copper)", flexShrink: 0 }}>•</span>
                {tip}
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}
