import type { Sensitivity, Thresholds } from "./types";

const TABLE: Record<Sensitivity, Thresholds> = {
  low: { flag: 75, borderlineLow: 55 },
  medium: { flag: 60, borderlineLow: 40 },
  high: { flag: 45, borderlineLow: 30 },
};

export function thresholdsFor(sensitivity: Sensitivity): Thresholds {
  return TABLE[sensitivity];
}

export type Disposition = "flag" | "borderline" | "pass";

export function classify(score: number, t: Thresholds): Disposition {
  if (score >= t.flag) return "flag";
  if (score >= t.borderlineLow) return "borderline";
  return "pass";
}
