/**
 * lib/api.ts
 * Typed API client for the HCL Froth Advisor backend.
 */

export type Priority = "HIGH" | "MEDIUM" | "INFO";
export type OverallStatus = "GOOD" | "WARNING" | "CRITICAL";

export interface Recommendation {
  action: string;
  priority: Priority;
  reason: string;
  dosage: string;        // e.g. "+320 g/t" or "+8%"
  dosage_detail: string; // one-line calculation explanation
}

export interface ParameterDetail {
  value: number;
  ideal: number;
  min: number;
  max: number;
  deviation_pct: number;
  status: "low" | "high" | "ok";
}

export interface FrothFeatures {
  bubble_count: number;
  mean_bubble_size: number;
  bubble_size_std: number;
  darkness_score: number;
  brightness_score: number;
  texture_variance: number;
  color_saturation: number;
  hue_spread: number;
}

// ── ML Analysis types ─────────────────────────────────────────────────────────

export interface BubbleSizeDistribution {
  tiny:   number;   // area < 500 px²   (~radius < 12 px)
  small:  number;   // area 500–2000 px² (~radius 12–25 px)
  medium: number;   // area 2000–6000 px² (~radius 25–44 px)
  large:  number;   // area > 6000 px²   (~radius > 44 px)
}

export interface BubbleSegmentation {
  count:             number;
  mean_area_px2:     number;
  coverage_pct:      number;
  size_distribution: BubbleSizeDistribution;
}

export interface MlAnalysis {
  bubbles:          BubbleSegmentation;
  model:            string;
  pipeline_version: string;
}

// ── Copper Target Gap types ───────────────────────────────────────────────────

export interface CopperGapItem {
  parameter:        string;
  current:          number;
  ideal:            number;
  gap_pct:          number;
  status:           "low" | "high" | "ok";
  material:         string;
  action:           string;
  estimated_dosage: string;
  dosage_unit:      string;
  dosage_rationale: string;
  needs_action:     boolean;
}

export interface AnalysisResult {
  status:                  OverallStatus;
  recommendations:         Recommendation[];
  features:                FrothFeatures;
  parameter_summary:       Record<string, ParameterDetail>;
  ml_analysis?:            MlAnalysis | null;   // null when ML pipeline not ready
  copper_target_gaps?:     CopperGapItem[];     // gap-to-ideal per parameter
  timestamp:               string;              // injected client-side before saving to history
  imageDataUrl?:           string;              // injected client-side for history thumbnails
  preprocessed_image_b64?: string;              // returned by /capture endpoint (base64 JPEG)
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "http://localhost:8000";

/**
 * Standard analysis — sends an image to POST /analyze.
 * Used for manually uploaded images.
 */
export async function analyzeImage(file: File): Promise<AnalysisResult> {
  const formData = new FormData();
  formData.append("image", file);

  const res = await fetch(`${API_BASE}/analyze`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const detail = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(detail?.detail ?? `Server error ${res.status}`);
  }

  const data = await res.json();
  return {
    ...data,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Camera capture analysis — sends a raw camera frame to POST /capture.
 * The backend applies OpenCV preprocessing (white balance, denoise, auto-crop,
 * sharpen) and returns the preprocessed image as base64 along with analysis results.
 */
export async function captureAndAnalyze(file: File): Promise<AnalysisResult> {
  const formData = new FormData();
  formData.append("image", file);

  const res = await fetch(`${API_BASE}/capture`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const detail = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(detail?.detail ?? `Server error ${res.status}`);
  }

  const data = await res.json();
  return {
    ...data,
    timestamp: new Date().toISOString(),
  };
}
