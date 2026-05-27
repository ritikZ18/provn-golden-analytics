// ═══════════════════════════════════════════════════════════════
// types.ts — Washington State Spending Tracker
// Data source: Vendor-Payments_2021-23.xlsx
// Coverage: FY 2022 (Jul 2021 – Jun 2022) · 451,029 raw transactions
// Aggregated: top 12 agencies · top 3 vendors per agency/category
// ═══════════════════════════════════════════════════════════════

export interface PaymentRecord {
  year:    number;
  month:   number;   // Fiscal month: 1=July 2021 … 12=June 2022
  agency:  string;
  cat:     string;
  vendor:  string;
  amount:  number;
}

/** Real spending categories from source data */
export type SpendingCategory =
  | 'Capital Outlays'
  | 'Cost Of Goods Sold'
  | 'Debt Service'
  | 'Goods and Services'
  | 'Grants, Benefits & Client Services'
  | 'Interagency Reimbursements'
  | 'Intra-Agency Reimbursements'
  | 'Personal Service Contracts'
  | 'Travel';

/** Fiscal quarter within FY2022 */
export type FiscalQuarter = 'All' | 'Q1 (Jul–Sep)' | 'Q2 (Oct–Dec)' | 'Q3 (Jan–Mar)' | 'Q4 (Apr–Jun)';
export const QUARTER_MONTHS: Record<FiscalQuarter, number[]> = {
  'All':           [1,2,3,4,5,6,7,8,9,10,11,12],
  'Q1 (Jul–Sep)':  [1,2,3],
  'Q2 (Oct–Dec)':  [4,5,6],
  'Q3 (Jan–Mar)':  [7,8,9],
  'Q4 (Apr–Jun)':  [10,11,12],
};

export type ChartMode =
  | 'bar-vertical'
  | 'bar-horizontal'
  | 'line'
  | 'area'
  | 'treemap'
  | 'scatter'
  | 'table';

export interface ChartModeOption {
  id:    ChartMode;
  label: string;
  icon:  string; // SVG path or emoji
}

/** Breadcrumb drill-down state */
export interface Drilldown {
  agency?: string;
  cat?:    string;
}

export interface BreadcrumbItem {
  label:   string;
  onClick: (() => void) | null; // null = current (non-clickable)
}

// ── ML Types ────────────────────────────────────────────────────

export interface RegressionResult {
  slope:                number;
  intercept:            number;
  r2:                   number;
  trend:                'increasing' | 'decreasing' | 'stable';
  percentChangePerMonth: number;
}

export interface AnomalyResult {
  vendor: string;
  agency: string;
  amount: number;
  zscore: number;
}

export interface ForecastResult {
  values: number[];
  labels: string[];
}

export type InsightSeverity = 'info' | 'success' | 'warning' | 'danger';

/** Half-year comparison result (replaces YoY — single fiscal year in dataset) */
export interface HalfYearResult {
  h1Total: number;   // Months 1–6 (Jul–Dec 2021)
  h2Total: number;   // Months 7–12 (Jan–Jun 2022)
  growthPct: number;
}

export interface MLInsight {
  id:          string;
  type:        'trend' | 'anomaly' | 'forecast' | 'concentration' | 'growth';
  title:       string;
  value:       string;
  description: string;
  severity:    InsightSeverity;
  sparkData?:  number[];
}

// ── Aggregation Types ────────────────────────────────────────────

export interface AgencyRow {
  name:     string;
  fullName: string;
  amount:   number;
}

export interface CategoryRow {
  name:  string;
  value: number;
}

export interface MonthRow {
  month:  string;
  amount: number;
}

export interface VendorRow {
  vendor: string;
  agency: string;
  total:  number;
}

export interface TreemapRow {
  name:  string;
  size:  number;
  fill?: string;
}

export interface ScatterPoint {
  x:    number; // month index (0-based)
  y:    number; // amount in $M
  name: string;
}