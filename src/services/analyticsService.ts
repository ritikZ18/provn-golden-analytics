// ═══════════════════════════════════════════════════════════════
// mlAnalytics.ts — ML / Statistical Analysis Engine
// Washington State Spending Tracker
//
// Source: Vendor-Payments_2021-23.xlsx — FY2022 only (451k rows)
// Fiscal calendar: Month 1 = July 2021 … Month 12 = June 2022
//
// Models implemented:
//   1. Linear Regression    — monthly trend + R² goodness of fit
//   2. Z-Score Anomaly      — outlier payment detection (σ threshold)
//   3. Moving Avg Forecast  — 3-period ahead projection
//   4. HHI Concentration    — vendor market concentration index
//   5. H1/H2 Comparison     — first vs second half of fiscal year
// ═══════════════════════════════════════════════════════════════

import type {
  PaymentRecord,
  RegressionResult,
  AnomalyResult,
  ForecastResult,
  MLInsight,
  HalfYearResult,
} from "../types";
import { logAiEvent } from "./aiAudit";

// ── 1. Linear Regression ─────────────────────────────────────────
/**
 * Ordinary Least Squares regression.
 * Points: {x: month_index, y: total_spend}
 * Returns slope, intercept, R², trend direction, and % change/month.
 */
export function linearRegression(
  points: { x: number; y: number }[],
): RegressionResult {
  const n = points.length;

  if (n < 2) {
    return {
      slope: 0,
      intercept: points[0]?.y ?? 0,
      r2: 0,
      trend: "stable",
      percentChangePerMonth: 0,
    };
  }

  const sumX = points.reduce((s, p) => s + p.x, 0);
  const sumY = points.reduce((s, p) => s + p.y, 0);
  const sumXY = points.reduce((s, p) => s + p.x * p.y, 0);
  const sumXX = points.reduce((s, p) => s + p.x * p.x, 0);

  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) {
    return {
      slope: 0,
      intercept: sumY / n,
      r2: 0,
      trend: "stable",
      percentChangePerMonth: 0,
    };
  }

  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;

  // R² — coefficient of determination
  const yMean = sumY / n;
  const ssTot = points.reduce((s, p) => s + (p.y - yMean) ** 2, 0);
  const ssRes = points.reduce(
    (s, p) => s + (p.y - (slope * p.x + intercept)) ** 2,
    0,
  );
  const r2 = ssTot === 0 ? 1 : Math.max(0, Math.min(1, 1 - ssRes / ssTot));

  // % change per month relative to the starting fitted value
  const baseY = intercept + slope * points[0].x;
  const percentChangePerMonth =
    baseY !== 0 ? (slope / Math.abs(baseY)) * 100 : 0;

  const trend: RegressionResult["trend"] =
    Math.abs(percentChangePerMonth) < 0.5
      ? "stable"
      : percentChangePerMonth > 0
        ? "increasing"
        : "decreasing";

  return { slope, intercept, r2, trend, percentChangePerMonth };
}

// ── 2. Z-Score Anomaly Detection ─────────────────────────────────
/**
 * Flags payments whose z-score exceeds `threshold` standard deviations.
 * Returns top-5 anomalies sorted by |z-score| descending.
 */
export function detectAnomalies(
  records: PaymentRecord[],
  threshold = 2.0,
): AnomalyResult[] {
  if (records.length < 3) return [];

  const amounts = records.map((r) => r.amount);
  const mean = amounts.reduce((s, a) => s + a, 0) / amounts.length;
  const variance =
    amounts.reduce((s, a) => s + (a - mean) ** 2, 0) / amounts.length;
  const std = Math.sqrt(variance);

  if (std === 0) return [];

  return records
    .map((r) => ({
      vendor: r.vendor,
      agency: r.agency,
      amount: r.amount,
      zscore: (r.amount - mean) / std,
    }))
    .filter((r) => Math.abs(r.zscore) > threshold)
    .sort((a, b) => Math.abs(b.zscore) - Math.abs(a.zscore))
    .slice(0, 5);
}

// ── 3. Moving Average Forecast ────────────────────────────────────
/**
 * Projects `periodsAhead` future values using a rolling window average.
 * Each forecast point feeds back into the window (iterative).
 *
 * @param values       Historical monthly totals
 * @param periodsAhead How many future periods to project
 * @param windowSize   Rolling window size (default 3)
 */
export function movingAverageForecast(
  values: number[],
  periodsAhead = 3,
  windowSize = 3,
): ForecastResult {
  if (values.length < windowSize) return { values: [], labels: [] };

  const buffer = [...values];
  const results: number[] = [];

  for (let i = 0; i < periodsAhead; i++) {
    const window = buffer.slice(-windowSize);
    const avg = window.reduce((s, v) => s + v, 0) / window.length;
    results.push(avg);
    buffer.push(avg); // iterative: each forecast feeds the next
  }

  const labels = results.map((_, i) => `+${i + 1}mo (proj)`);
  return { values: results, labels };
}

// ── 4. Herfindahl-Hirschman Index ────────────────────────────────
/**
 * Measures vendor market concentration.
 * HHI = Σ (market_share_i²) where market_share is in percentage [0,100]
 *
 * Interpretation:
 *   < 1,500  → Competitive (healthy spread)
 *   1,500–2,500 → Moderate concentration
 *   > 2,500  → Highly concentrated (few vendors dominate)
 */
export function hhiIndex(amounts: number[]): number {
  const total = amounts.reduce((s, a) => s + a, 0);
  if (total === 0 || amounts.length === 0) return 0;
  return amounts.reduce((s, a) => s + ((a / total) * 100) ** 2, 0);
}

export function hhiInterpretation(hhi: number): {
  label: string;
  description: string;
} {
  if (hhi < 1_500)
    return {
      label: "Competitive",
      description: "Healthy vendor diversity — no single vendor dominates",
    };
  if (hhi < 2_500)
    return {
      label: "Moderately Concentrated",
      description: "Some vendor concentration — worth monitoring",
    };
  return {
    label: "Highly Concentrated",
    description: "Few vendors control most spend — limited competition",
  };
}

// ── 5. Half-Year Comparison (H1 vs H2) ───────────────────────────
/**
 * Compares first half of fiscal year (months 1–6, Jul–Dec 2021)
 * against second half (months 7–12, Jan–Jun 2022).
 * Replaces YoY since the dataset covers a single fiscal year.
 */
export function halfYearComparison(records: PaymentRecord[]): {
  h1Total: number;
  h2Total: number;
  growthPct: number;
} {
  const h1Total = records
    .filter((r) => r.month <= 6)
    .reduce((s, r) => s + r.amount, 0);
  const h2Total = records
    .filter((r) => r.month > 6)
    .reduce((s, r) => s + r.amount, 0);
  const growthPct = h1Total === 0 ? 0 : ((h2Total - h1Total) / h1Total) * 100;
  return { h1Total, h2Total, growthPct };
}

// ── 6. Generate All ML Insights ───────────────────────────────────
/**
 * Runs all models against `records` and returns a ranked list of insights
 * for the ML panel in the dashboard.
 */
export function generateInsights(records: PaymentRecord[]): MLInsight[] {
  const insights: MLInsight[] = [];
  logAiEvent({
    source: "generateInsights",
    kind: "input",
    input: {
      recordCount: records.length,
      agencies: new Set(records.map((r) => r.agency)).size,
      categories: new Set(records.map((r) => r.cat)).size,
      months: new Set(records.map((r) => `${r.year}-${r.month}`)).size,
    },
  });

  // Build monthly time-series {x: monthIndex, y: totalSpend}
  const monthMap: Record<number, number> = {};
  records.forEach((r) => {
    const idx = (r.year - 2021) * 12 + (r.month - 1);
    monthMap[idx] = (monthMap[idx] ?? 0) + r.amount;
  });
  const monthPoints = Object.entries(monthMap)
    .sort(([a], [b]) => +a - +b)
    .map(([x, y]) => ({ x: +x, y }));

  // ─ 1. Trend ──────────────────────────────────────────────────
  if (monthPoints.length >= 3) {
    const reg = linearRegression(monthPoints);
    const arrow =
      reg.trend === "increasing" ? "↑" : reg.trend === "decreasing" ? "↓" : "→";
    insights.push({
      id: "trend",
      type: "trend",
      title: "Spending Trend",
      value: `${arrow} ${Math.abs(reg.percentChangePerMonth).toFixed(1)}% / mo`,
      description:
        `${reg.trend === "stable" ? "Spending is stable" : `Spending is ${reg.trend}`} ` +
        `at ${Math.abs(reg.percentChangePerMonth).toFixed(1)}% per month. ` +
        `Model fit R² = ${reg.r2.toFixed(2)}`,
      severity:
        reg.trend === "increasing"
          ? "warning"
          : reg.trend === "decreasing"
            ? "success"
            : "info",
      sparkData: monthPoints.map((p) => p.y / 1e6),
    });
  }

  // ─ 2. Anomaly ────────────────────────────────────────────────
  const anomalies = detectAnomalies(records, 2.0);
  if (anomalies.length > 0) {
    const top = anomalies[0];
    insights.push({
      id: "anomaly",
      type: "anomaly",
      title: "Payment Anomaly",
      value: `${anomalies.length} flagged`,
      description:
        `${top.vendor.split(" ").slice(0, 3).join(" ")} (${top.agency}) — ` +
        `$${(top.amount / 1e6).toFixed(1)}M is ${top.zscore.toFixed(1)}σ above mean`,
      severity: "danger",
    });
  }

  // ─ 3. Forecast ───────────────────────────────────────────────
  const monthlyValues = monthPoints.map((p) => p.y);
  const { values: forecastVals } = movingAverageForecast(monthlyValues, 3);
  if (forecastVals.length > 0) {
    const quarterTotal = forecastVals.reduce((s, v) => s + v, 0);
    insights.push({
      id: "forecast",
      type: "forecast",
      title: "3-Month Forecast",
      value: `$${(quarterTotal / 1e6).toFixed(1)}M`,
      description:
        `Moving average projects $${(forecastVals[0] / 1e6).toFixed(1)}M next month. ` +
        `Quarterly projection: $${(quarterTotal / 1e6).toFixed(1)}M`,
      severity: "info",
      sparkData: [
        ...monthlyValues.slice(-6).map((v) => v / 1e6),
        ...forecastVals.map((v) => v / 1e6),
      ],
    });
  }

  // ─ 4. Vendor Concentration (HHI) ─────────────────────────────
  const vendorMap: Record<string, number> = {};
  records.forEach((r) => {
    vendorMap[r.vendor] = (vendorMap[r.vendor] ?? 0) + r.amount;
  });
  const vendorAmounts = Object.values(vendorMap);

  if (vendorAmounts.length > 0) {
    const hhi = hhiIndex(vendorAmounts);
    const total = vendorAmounts.reduce((s, a) => s + a, 0);
    const topPct = total === 0 ? 0 : (Math.max(...vendorAmounts) / total) * 100;
    const { label, description } = hhiInterpretation(hhi);

    insights.push({
      id: "concentration",
      type: "concentration",
      title: "Vendor Concentration",
      value: `HHI ${Math.round(hhi).toLocaleString()}`,
      description: `${label}: ${description}. Top vendor holds ${topPct.toFixed(0)}% of spend`,
      severity: hhi > 2_500 ? "danger" : hhi > 1_500 ? "warning" : "success",
    });
  }

  // ─ 5. H1 vs H2 Fiscal Comparison ────────────────────────────
  const { h1Total, h2Total, growthPct } = halfYearComparison(records);
  if (h1Total > 0 && h2Total > 0) {
    insights.push({
      id: "growth",
      type: "growth",
      title: "H1 vs H2 (FY2022)",
      value: `${growthPct > 0 ? "+" : ""}${growthPct.toFixed(1)}%`,
      description: `H2 (Jan–Jun): $${(h2Total / 1e6).toFixed(0)}M vs H1 (Jul–Dec): $${(h1Total / 1e6).toFixed(0)}M`,
      severity:
        growthPct > 15 ? "warning" : growthPct < -15 ? "success" : "info",
    });
  }

  logAiEvent({
    source: "generateInsights",
    kind: "output",
    input: { recordCount: records.length },
    output: {
      insightCount: insights.length,
      types: insights.map((insight) => insight.type),
    },
  });

  return insights;
}
