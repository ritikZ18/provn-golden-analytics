// ═══════════════════════════════════════════════════════════════
// SpendingDashboard.tsx — Washington State Spending Tracker
// Power BI / Excel aesthetic · Breadcrumb drill-down
// Multi-chart modes · ML analytics panel
//
// Data: Vendor-Payments_2021-23.xlsx (real source)
// Coverage: FY2022 · 12 agencies · 451k raw rows aggregated to
//           top-3 vendors per agency/category (1,631 records)
// Fiscal months: 1=Jul 2021 … 12=Jun 2022
// ═══════════════════════════════════════════════════════════════

import {
  useEffect,
  useState,
  useMemo,
  CSSProperties,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area,
  ScatterChart,
  Scatter,
  PieChart,
  Pie,
  Treemap,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { generateInsights } from "../services/analyticsService";
import { getAiAuditLog, logAiEvent } from "../services/aiAudit";
import { loadPayments } from "../services/dataLoader";
import type {
  PaymentRecord,
  ChartMode,
  Drilldown,
  MLInsight,
  FiscalQuarter,
  AgencyRow,
  CategoryRow,
  MonthRow,
  VendorRow,
  ScatterPoint,
  TreemapRow,
} from "../types";
import { QUARTER_MONTHS } from "../types";
import {
  theme,
  severityColors,
  styles,
  formatCurrency,
  cardStyle,
  flex,
} from "../utils/styles";
import { TotalSpendingHero } from "./TotalSpendingHero";

const ANTHROPIC_API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY as
  | string
  | undefined;
const ANTHROPIC_MODEL =
  import.meta.env.VITE_ANTHROPIC_MODEL || "claude-sonnet-4-20250514";

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY as
  | string
  | undefined;
const GEMINI_MODEL = import.meta.env.VITE_GEMINI_MODEL || "gemini-pro";

const CHART_COLORS = [
  "#0078D4",
  "#107C10",
  "#C55A11",
  "#8764B8",
  "#038387",
  "#D13438",
  "#E3008C",
  "#00B294",
  "#FFB900",
];

function useDrilldownActions(
  setDrilldown: Dispatch<SetStateAction<Drilldown>>,
) {
  return {
    selectAgency: (agency: string) => setDrilldown({ agency }),
    selectCategory: (cat: string) => setDrilldown((prev) => ({ ...prev, cat })),
    clear: () => setDrilldown({}),
  };
}

// ── Sparkline ────────────────────────────────────────────────────
function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (!data || data.length < 2) return null;
  const max = Math.max(...data),
    min = Math.min(...data);
  const range = max - min || 1;
  const W = 80,
    H = 28;
  const pts = data
    .map(
      (v, i) =>
        `${(i / (data.length - 1)) * W},${H - 4 - ((v - min) / range) * (H - 8)}`,
    )
    .join(" ");
  return (
    <svg width={W} height={H} style={{ overflow: "hidden", display: "block" }}>
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </svg>
  );
}

// ── Custom Tooltip ────────────────────────────────────────────────
function ChartTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={styles.chartTooltipPanel}>
      <div style={{ color: theme.muted, marginBottom: 3 }}>{label}</div>
      <div style={{ color: theme.primary, fontWeight: 500 }}>
        {formatCurrency(payload[0]?.value)}
      </div>
    </div>
  );
}

function TreemapCell({ x, y, width, height, name, fill }: any) {
  return width > 30 && height > 20 ? (
    <g>
      <rect x={x} y={y} width={width} height={height} fill={fill} rx={2} />
      {width > 60 && (
        <text
          x={x + 8}
          y={y + 18}
          fill="#fff"
          fontSize={11}
          fontFamily="Roboto"
        >
          {String(name).slice(0, Math.floor(width / 7))}
        </text>
      )}
    </g>
  ) : (
    <rect x={x} y={y} width={width} height={height} fill={fill} rx={2} />
  );
}

// ── Main Component ────────────────────────────────────────────────
export default function SpendingDashboard() {
  const [data, setData] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [year, setYear] = useState<number | "All">("All");
  const [agency, setAgency] = useState("All");
  const [cat, setCat] = useState("All");
  const [quarter, setQuarter] = useState<FiscalQuarter>("All");
  const [drilldown, setDrilldown] = useState<Drilldown>({});
  const [chartMode, setChartMode] = useState<ChartMode>("bar-vertical");
  const [showLog, setShowLog] = useState(false);
  const [aiAngles, setAiAngles] = useState<any[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const drilldownActions = useDrilldownActions(setDrilldown);

  useEffect(() => {
    let active = true;

    loadPayments()
      .then((rows) => {
        if (!active) return;
        setData(rows);
        setLoading(false);
      })
      .catch((error) => {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : String(error));
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // ── Filtered data ──────────────────────────────────────────────
  const filtered = useMemo(
    () =>
      data.filter(
        (d: PaymentRecord) =>
          (year === "All" || d.year === year) &&
          (agency === "All" ||
            d.agency === agency ||
            drilldown.agency === d.agency) &&
          (cat === "All" || d.cat === cat || drilldown.cat === d.cat) &&
          (quarter === "All" ||
            QUARTER_MONTHS[quarter as FiscalQuarter]?.includes(d.month)) &&
          (!drilldown.agency || d.agency === drilldown.agency) &&
          (!drilldown.cat || d.cat === drilldown.cat),
      ),
    [data, year, agency, cat, quarter, drilldown],
  );

  const total = useMemo(
    () => filtered.reduce((s, d) => s + d.amount, 0),
    [filtered],
  );

  const byAgency = useMemo((): AgencyRow[] => {
    const m: Record<string, number> = {};
    filtered.forEach((d) => {
      m[d.agency] = (m[d.agency] ?? 0) + d.amount;
    });
    return Object.entries(m)
      .map(([name, amount]) => ({
        name: name.length > 18 ? name.slice(0, 16) + "…" : name,
        fullName: name,
        amount,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 8);
  }, [filtered]);

  const byCat = useMemo((): CategoryRow[] => {
    const m: Record<string, number> = {};
    filtered.forEach((d) => {
      m[d.cat] = (m[d.cat] ?? 0) + d.amount;
    });
    return Object.entries(m)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [filtered]);

  const byMonth = useMemo((): MonthRow[] => {
    const m: Record<string, number> = {};
    filtered.forEach((d) => {
      const k = `${d.year}-${String(d.month).padStart(2, "0")}`;
      m[k] = (m[k] ?? 0) + d.amount;
    });
    return Object.entries(m)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([month, amount]) => ({ month, amount }));
  }, [filtered]);

  const byVendor = useMemo((): VendorRow[] => {
    const m: Record<string, number> = {};
    filtered.forEach((d) => {
      m[d.vendor] = (m[d.vendor] ?? 0) + d.amount;
    });
    return Object.entries(m)
      .map(([vendor, total]) => ({
        vendor,
        total,
        agency: filtered.find((d) => d.vendor === vendor)?.agency ?? "",
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
  }, [filtered]);

  const treemapData = useMemo(
    (): TreemapRow[] =>
      byAgency.map((a, i) => ({
        name: a.name,
        size: a.amount,
        fill: CHART_COLORS[i % CHART_COLORS.length],
      })),
    [byAgency],
  );

  const scatterData = useMemo(
    (): ScatterPoint[] =>
      filtered.map((d) => ({
        x: (d.year - 2021) * 12 + (d.month - 1),
        y: d.amount / 1e6,
        name: d.vendor,
      })),
    [filtered],
  );

  const insights = useMemo(() => generateInsights(filtered), [filtered]);

  // ── Breadcrumb ──────────────────────────────────────────────────
  const breadcrumbs = [
    {
      label: "All Agencies",
      active: !drilldown.agency,
      onClick: drilldownActions.clear,
    },
    ...(drilldown.agency
      ? [
          {
            label: drilldown.agency,
            active: !drilldown.cat,
            onClick: () =>
              drilldownActions.selectAgency(drilldown.agency as string),
          },
        ]
      : []),
    ...(drilldown.cat
      ? [{ label: drilldown.cat, active: true, onClick: null }]
      : []),
  ];

  const agencies = useMemo(
    () => ["All", ...[...new Set(data.map((d) => d.agency))].sort()],
    [data],
  );
  const cats = useMemo(
    () => ["All", ...[...new Set(data.map((d) => d.cat))].sort()],
    [data],
  );
  const years = useMemo(
    () => [
      "All",
      ...[...new Set(data.map((d) => d.year))].sort((a, b) => a - b),
    ],
    [data],
  );

  const CHART_MODES: { id: ChartMode; label: string }[] = [
    { id: "bar-vertical", label: "Column" },
    { id: "bar-horizontal", label: "Bar" },
    { id: "line", label: "Line" },
    { id: "area", label: "Area" },
    { id: "treemap", label: "Treemap" },
    { id: "scatter", label: "Scatter" },
    { id: "table", label: "Table" },
  ];

  const statusView = loading ? (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100vh",
        background: theme.pageBg,
        gap: "20px",
        fontFamily: "Poppins",
      }}
    >
      <div style={{ fontSize: "64px", animation: "bounce 2s infinite" }}>
        📊
      </div>
      <div style={{ fontSize: "20px", fontWeight: 600, color: theme.text }}>
        Loading spending data...
      </div>
      <div style={{ fontSize: "14px", color: theme.muted }}>
        Parsing CSV from /public
      </div>
      <div
        style={{
          width: "240px",
          height: "3px",
          background: theme.border,
          borderRadius: "2px",
          overflow: "hidden",
          marginTop: "12px",
        }}
      >
        <div
          style={{
            height: "100%",
            background: `linear-gradient(90deg, ${theme.primary}, ${theme.success})`,
            animation: "pulse 1.5s ease-in-out infinite",
            width: "30%",
          }}
        />
      </div>
    </div>
  ) : loadError ? (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100vh",
        background: theme.pageBg,
        gap: "16px",
        fontFamily: "Poppins",
        padding: "40px 24px",
      }}
    >
      <div style={{ fontSize: "64px" }}>⚠️</div>
      <div style={{ fontSize: "20px", fontWeight: 600, color: theme.danger }}>
        Failed to load data
      </div>
      <div
        style={{
          fontSize: "14px",
          color: theme.muted,
          textAlign: "center",
          maxWidth: "400px",
          lineHeight: 1.6,
        }}
      >
        {loadError}
      </div>
      <button
        onClick={() => window.location.reload()}
        style={{
          marginTop: "12px",
          padding: "10px 20px",
          background: theme.primary,
          color: "#fff",
          border: "none",
          borderRadius: 4,
          fontFamily: "Poppins",
          fontSize: "14px",
          fontWeight: 500,
          cursor: "pointer",
        }}
      >
        Retry
      </button>
    </div>
  ) : null;

  if (statusView) {
    return (
      <div style={{ background: theme.pageBg, minHeight: "100vh" }}>
        <style>{`
          @keyframes bounce {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-10px); }
          }
        `}</style>
        {statusView}
      </div>
    );
  }

  // ── AI Story Angles ─────────────────────────────────────────────
  const getAngles = async () => {
    setAiLoading(true);
    const summary = {
      totalSpend: formatCurrency(total),
      topAgency: byAgency[0]?.fullName,
      topVendor: byVendor[0]?.vendor,
      filters: { agency, cat, quarter },
    };

    const prompt = `Return ONLY JSON array of 3 investigative story angles for WA State spending data: total ${summary.totalSpend}, top agency ${summary.topAgency}, top vendor ${summary.topVendor}. Format: [{"headline":"...","angle":"...","dataPoint":"..."}]`;

    const requestBody = {
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        maxOutputTokens: 800,
        temperature: 0.7,
      },
    };

    logAiEvent({
      source: "story_angles",
      kind: "input",
      input: requestBody,
      meta: summary,
    });

    try {
      if (!GEMINI_API_KEY) {
        throw new Error("Missing VITE_GEMINI_API_KEY");
      }

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestBody),
        },
      );

      console.log("📨 Gemini response status:", res.status);
      const data = await res.json();
      console.log("📦 Gemini response:", data);

      if (!res.ok) {
        throw new Error(
          `Gemini API error: ${data.error?.message || JSON.stringify(data)}`,
        );
      }

      let text = "";
      if (data.candidates && data.candidates[0]) {
        const candidate = data.candidates[0];
        if (
          candidate.content &&
          candidate.content.parts &&
          candidate.content.parts[0]
        ) {
          text = candidate.content.parts[0].text || "";
        }
      }

      console.log("📄 Extracted text:", text);

      text = text
        .replace(/```json\n?/g, "")
        .replace(/```\n?/g, "")
        .trim();

      console.log("🧹 Cleaned text:", text);

      logAiEvent({
        source: "story_angles",
        kind: "output",
        input: summary,
        output: text,
      });

      if (text) {
        try {
          const parsed = JSON.parse(text);
          console.log("✅ Parsed JSON:", parsed);
          setAiAngles(parsed);
        } catch (parseError) {
          console.error("❌ JSON parse error:", parseError, "Text:", text);
          throw parseError;
        }
      }
    } catch (e) {
      console.error("❌ Story angles error:", e);
      logAiEvent({
        source: "story_angles",
        kind: "error",
        input: summary,
        output: String(e),
      });
      console.error("Error fetching story angles:", e);
    }
    setAiLoading(false);
  };

  // ── Shared style helpers ─────────────────────────────────────────
  const selStyle: CSSProperties = {
    border: `1px solid ${theme.borderMd}`,
    borderRadius: 2,
    padding: "5px 10px",
    fontSize: 13,
    fontFamily: "Roboto, sans-serif",
    color: theme.text,
    background: theme.cardBg,
    cursor: "pointer",
    outline: "none",
  };

  // ── Primary chart renderer ────────────────────────────────────────
  const renderPrimaryChart = () => {
    if (byAgency.length === 0)
      return (
        <div style={{ textAlign: "center", color: theme.muted, padding: 40 }}>
          No data
        </div>
      );

    switch (chartMode) {
      case "bar-vertical":
        return (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart
              data={byAgency}
              margin={{ left: 8, right: 16, top: 8, bottom: 40 }}
            >
              <CartesianGrid vertical={false} stroke={theme.border} />
              <XAxis
                dataKey="name"
                tick={styles.chartTick(true)}
                angle={-35}
                textAnchor="end"
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatCurrency}
                tick={styles.chartTick(true)}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<ChartTip />}
                cursor={{ fill: theme.primaryBg }}
              />
              <Bar
                dataKey="amount"
                radius={[2, 2, 0, 0]}
                onClick={(d: any) =>
                  drilldownActions.selectAgency(d.fullName || d.name)
                }
              >
                {byAgency.map((_, i) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        );

      case "bar-horizontal":
        return (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart
              data={byAgency}
              layout="vertical"
              margin={{ left: 8, right: 32, top: 4, bottom: 4 }}
            >
              <CartesianGrid horizontal={false} stroke={theme.border} />
              <XAxis
                type="number"
                tickFormatter={formatCurrency}
                tick={styles.chartTick(true)}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={130}
                tick={styles.chartTick()}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<ChartTip />}
                cursor={{ fill: theme.primaryBg }}
              />
              <Bar
                dataKey="amount"
                radius={[0, 2, 2, 0]}
                onClick={(d: any) =>
                  drilldownActions.selectAgency(d.fullName || d.name)
                }
              >
                {byAgency.map((_, i) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        );

      case "line":
        return (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart
              data={byMonth}
              margin={{ left: 8, right: 16, top: 8, bottom: 4 }}
            >
              <CartesianGrid stroke={theme.border} vertical={false} />
              <XAxis
                dataKey="month"
                tick={styles.chartTick(true)}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatCurrency}
                tick={styles.chartTick(true)}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<ChartTip />} />
              <Line
                type="monotone"
                dataKey="amount"
                stroke={theme.primary}
                strokeWidth={2.5}
                dot={{ fill: theme.primary, r: 3 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        );

      case "area":
        return (
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart
              data={byMonth}
              margin={{ left: 8, right: 16, top: 8, bottom: 4 }}
            >
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={theme.primary}
                    stopOpacity={0.15}
                  />
                  <stop
                    offset="95%"
                    stopColor={theme.primary}
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={theme.border} vertical={false} />
              <XAxis
                dataKey="month"
                tick={styles.chartTick(true)}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatCurrency}
                tick={styles.chartTick(true)}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<ChartTip />} />
              <Area
                type="monotone"
                dataKey="amount"
                stroke={theme.primary}
                strokeWidth={2}
                fill="url(#areaGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        );

      case "treemap":
        return (
          <ResponsiveContainer width="100%" height={280}>
            <Treemap
              data={treemapData}
              dataKey="size"
              stroke={theme.cardBg}
              content={<TreemapCell />}
            />
          </ResponsiveContainer>
        );

      case "scatter":
        return (
          <ResponsiveContainer width="100%" height={280}>
            <ScatterChart margin={{ left: 8, right: 16, top: 8, bottom: 4 }}>
              <CartesianGrid stroke={theme.border} />
              <XAxis
                dataKey="x"
                type="number"
                name="Month Index"
                tick={styles.chartTick(true)}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                dataKey="y"
                type="number"
                name="Amount ($M)"
                tickFormatter={(v) => `$${v}M`}
                tick={styles.chartTick(true)}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ strokeDasharray: "3 3" }}
                formatter={(v: any, name: string) => [
                  name === "y" ? `$${(+v).toFixed(1)}M` : v,
                  name === "y" ? "Amount" : "Month",
                ]}
                contentStyle={styles.chartTooltip}
              />
              <Scatter
                data={scatterData}
                fill={theme.primary}
                fillOpacity={0.6}
              />
            </ScatterChart>
          </ResponsiveContainer>
        );

      case "table":
        return (
          <div style={{ overflowX: "auto", maxHeight: 280 }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 12,
                fontFamily: "Roboto",
              }}
            >
              <thead>
                <tr style={{ background: theme.pageBg }}>
                  {["Agency", "Total Spend", "% of Total"].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "8px 12px",
                        textAlign: h === "Agency" ? "left" : "right",
                        fontSize: 11,
                        fontWeight: 500,
                        color: theme.muted,
                        borderBottom: `2px solid ${theme.borderMd}`,
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {byAgency.map((a, i) => (
                  <tr
                    key={i}
                    style={{
                      borderBottom: `1px solid ${theme.border}`,
                      cursor: "pointer",
                    }}
                    onClick={() =>
                      drilldownActions.selectAgency(
                        (a as any).fullName || a.name,
                      )
                    }
                  >
                    <td style={{ padding: "8px 12px", color: theme.primary }}>
                      {(a as any).fullName || a.name}
                    </td>
                    <td
                      style={{
                        padding: "8px 12px",
                        textAlign: "right",
                        fontWeight: 500,
                      }}
                    >
                      {formatCurrency(a.amount)}
                    </td>
                    <td
                      style={{
                        padding: "8px 12px",
                        textAlign: "right",
                        color: theme.muted,
                      }}
                    >
                      {total > 0
                        ? ((a.amount / total) * 100).toFixed(1) + "%"
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  };

  // ── Render ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
          background: theme.pageBg,
          gap: "24px",
          fontFamily: "Poppins",
        }}
      >
        <div style={{ fontSize: "48px" }}>📊</div>
        <div style={{ fontSize: "18px", fontWeight: 600, color: theme.text }}>
          Loading spending data...
        </div>
        <div style={{ fontSize: "14px", color: theme.muted }}>
          Parsing CSV from /public
        </div>
        <div
          style={{
            width: "200px",
            height: "4px",
            background: theme.border,
            borderRadius: "2px",
            overflow: "hidden",
            marginTop: "12px",
          }}
        >
          <div
            style={{
              height: "100%",
              background: `linear-gradient(90deg, ${theme.primary}, ${theme.success})`,
              animation: "pulse 1.5s ease-in-out infinite",
              width: "30%",
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        background: theme.pageBg,
        minHeight: "100vh",
        fontFamily: "Roboto, sans-serif",
        color: theme.text,
      }}
    >
      {/* HEADER */}
      <header
        style={{
          background: theme.primary,
          padding: "0 24px",
          height: 48,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 28,
              height: 28,
              background: "rgba(255,255,255,0.2)",
              borderRadius: 4,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span style={{ color: "#fff", fontWeight: 700, fontSize: 14 }}>
              📊
            </span>
          </div>
          <span
            style={{
              color: "#fff",
              fontFamily: "Poppins, sans-serif",
              fontWeight: 600,
              fontSize: 16,
            }}
          >
            Washington State · Spending Tracker
          </span>
          <span
            style={{
              color: "rgba(255,255,255,0.6)",
              fontSize: 12,
              marginLeft: 4,
            }}
          >
            {year === "All" ? "All fiscal years" : `FY ${year}`}
          </span>
        </div>
        <button
          onClick={() => setShowLog((v) => !v)}
          style={{
            background: "rgba(255,255,255,0.15)",
            border: "none",
            color: "#fff",
            padding: "4px 10px",
            borderRadius: 2,
            cursor: "pointer",
            fontSize: 11,
            fontFamily: "Roboto",
          }}
        >
          AI Log ({getAiAuditLog().length})
        </button>
      </header>

      {/* BREADCRUMB */}
      <div
        style={{
          background: theme.cardBg,
          borderBottom: `1px solid ${theme.border}`,
          padding: "8px 24px",
          display: "flex",
          alignItems: "center",
          gap: 0,
        }}
      >
        {breadcrumbs.map((b, i) => (
          <span
            key={i}
            style={{ display: "flex", alignItems: "center", gap: 0 }}
          >
            {i > 0 && (
              <span
                style={{ color: theme.light, margin: "0 8px", fontSize: 12 }}
              >
                ›
              </span>
            )}
            {b.onClick ? (
              <button
                onClick={b.onClick}
                style={{
                  background: "none",
                  border: "none",
                  color: theme.primary,
                  cursor: "pointer",
                  fontSize: 13,
                  padding: 0,
                  fontFamily: "Roboto",
                }}
              >
                {b.label}
              </button>
            ) : (
              <span
                style={{
                  color: b.active ? theme.text : theme.muted,
                  fontSize: 13,
                  fontWeight: b.active ? 500 : 400,
                }}
              >
                {b.label}
              </span>
            )}
          </span>
        ))}
      </div>

      <div
        style={{
          padding: "16px 24px",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {/* TOTAL SPENDING HERO */}
        <TotalSpendingHero
          total={total}
          topAgency={byAgency[0]?.fullName}
          topAgencyAmount={byAgency[0]?.amount}
          largestVendor={byVendor[0]?.vendor}
          largestVendorAmount={byVendor[0]?.total}
          periodLabel={year === "All" ? "Total" : `FY ${year}`}
        />

        {/* FILTERS + CHART MODE */}
        <div
          style={{
            ...styles.card,
            padding: "12px 16px",
            display: "flex",
            gap: 12,
            alignItems: "center",
            flexWrap: "wrap",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              gap: 10,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <span style={{ fontSize: 12, color: theme.muted, fontWeight: 500 }}>
              Filter:
            </span>
            <select
              style={selStyle}
              value={year}
              onChange={(e) =>
                setYear(
                  e.target.value === "All" ? "All" : Number(e.target.value),
                )
              }
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y === "All" ? "All Years" : `FY ${y}`}
                </option>
              ))}
            </select>
            <select
              style={selStyle}
              value={agency}
              onChange={(e) => setAgency(e.target.value)}
            >
              {agencies.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
            <select
              style={selStyle}
              value={cat}
              onChange={(e) => setCat(e.target.value)}
            >
              {cats.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              style={selStyle}
              value={quarter}
              onChange={(e) => setQuarter(e.target.value as FiscalQuarter)}
            >
              <option value="All">All Quarters</option>
              <option>Q1 (Jul–Sep)</option>
              <option>Q2 (Oct–Dec)</option>
              <option>Q3 (Jan–Mar)</option>
              <option>Q4 (Apr–Jun)</option>
            </select>
            {(year !== "All" ||
              agency !== "All" ||
              cat !== "All" ||
              quarter !== "All") && (
              <button
                onClick={() => {
                  setYear("All");
                  setAgency("All");
                  setCat("All");
                  setQuarter("All");
                  drilldownActions.clear();
                }}
                style={{
                  ...selStyle,
                  color: theme.danger,
                  borderColor: theme.danger,
                }}
              >
                ✕ Clear
              </button>
            )}
          </div>
          {/* Chart Mode Toggle */}
          <div
            style={{
              display: "flex",
              gap: 2,
              background: theme.pageBg,
              borderRadius: 3,
              padding: 2,
            }}
          >
            {CHART_MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => setChartMode(m.id)}
                style={{
                  padding: "4px 10px",
                  borderRadius: 2,
                  border: "none",
                  cursor: "pointer",
                  fontSize: 11,
                  fontFamily: "Roboto",
                  background: chartMode === m.id ? theme.cardBg : "transparent",
                  color: chartMode === m.id ? theme.primary : theme.muted,
                  fontWeight: chartMode === m.id ? 500 : 400,
                  boxShadow: chartMode === m.id ? theme.shadow : "none",
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* KPI CARDS */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4,1fr)",
            gap: 12,
          }}
        >
          {[
            {
              label: "Total Spend",
              val: formatCurrency(total),
              icon: "💰",
              color: theme.primary,
            },
            {
              label: "Transactions",
              val: filtered.length.toLocaleString(),
              icon: "📋",
              color: theme.success,
            },
            {
              label: "Top Agency",
              val: (byAgency[0] as any)?.fullName || byAgency[0]?.name || "—",
              icon: "🏛️",
              color: theme.warning,
            },
            {
              label: "Largest Vendor",
              val: byVendor[0]
                ? `${byVendor[0].vendor.split(" ").slice(0, 2).join(" ")} — ${formatCurrency(byVendor[0].total)}`
                : "—",
              icon: "🏢",
              color: theme.purple,
            },
          ].map((k, i) => (
            <div
              key={i}
              style={{
                ...styles.card,
                padding: "14px 16px",
                borderTop: `3px solid ${k.color}`,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  color: theme.muted,
                  fontWeight: 500,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  marginBottom: 6,
                }}
              >
                {k.label}
              </div>
              <div
                style={{
                  fontSize: i < 2 ? 22 : 13,
                  fontFamily: i < 2 ? "Poppins, sans-serif" : "Roboto",
                  fontWeight: 600,
                  color: k.color,
                  lineHeight: 1.3,
                }}
              >
                {k.val}
              </div>
            </div>
          ))}
        </div>

        {/* MAIN CHART + CATEGORY PIE */}
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 280px", gap: 14 }}
        >
          <div style={{ ...styles.card, padding: "14px 4px 8px" }}>
            <div
              style={{
                paddingLeft: 14,
                marginBottom: 10,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  fontSize: 13,
                  fontFamily: "Poppins, sans-serif",
                  fontWeight: 600,
                  color: theme.text,
                }}
              >
                {drilldown.agency ? drilldown.agency : "Spending by Agency"}
              </span>
              {!["treemap", "scatter", "table", "line", "area"].includes(
                chartMode,
              ) && (
                <span style={{ fontSize: 11, color: theme.muted }}>
                  Click bar to drill down
                </span>
              )}
            </div>
            {renderPrimaryChart()}
          </div>

          <div style={{ ...styles.card, padding: "14px 14px 10px" }}>
            <div
              style={{
                fontSize: 13,
                fontFamily: "Poppins, sans-serif",
                fontWeight: 600,
                color: theme.text,
                marginBottom: 10,
              }}
            >
              By Category
            </div>
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie
                  data={byCat}
                  cx="50%"
                  cy="50%"
                  innerRadius={42}
                  outerRadius={68}
                  dataKey="value"
                  paddingAngle={2}
                  onClick={(d: any) =>
                    setDrilldown((prev) => ({ ...prev, cat: d.name }))
                  }
                >
                  {byCat.map((_, i) => (
                    <Cell
                      key={i}
                      fill={CHART_COLORS[i % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: any) => [formatCurrency(+v), ""]}
                  contentStyle={{
                    ...styles.card,
                    fontSize: 12,
                    fontFamily: "Roboto",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            {byCat.map((c, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "5px 0",
                  borderBottom: `1px solid ${theme.border}`,
                  cursor: "pointer",
                }}
                onClick={() =>
                  setDrilldown((prev) => ({ ...prev, cat: c.name }))
                }
              >
                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <div
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 1,
                      background: CHART_COLORS[i % CHART_COLORS.length],
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontSize: 11, color: theme.text }}>
                    {c.name}
                  </span>
                </div>
                <span
                  style={{ fontSize: 11, color: theme.muted, fontWeight: 500 }}
                >
                  {formatCurrency(c.value)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* TREND */}
        {byMonth.length >= 2 && (
          <div style={{ ...styles.card, padding: "14px 4px 8px" }}>
            <div
              style={{
                paddingLeft: 14,
                marginBottom: 10,
                fontSize: 13,
                fontFamily: "Poppins, sans-serif",
                fontWeight: 600,
                color: theme.text,
              }}
            >
              Monthly Spending Trend
            </div>
            <ResponsiveContainer width="100%" height={130}>
              <AreaChart
                data={byMonth}
                margin={{ left: 8, right: 16, top: 4, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={theme.primary}
                      stopOpacity={0.12}
                    />
                    <stop
                      offset="95%"
                      stopColor={theme.primary}
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={theme.border} vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: theme.muted, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCurrency}
                  tick={{ fill: theme.muted, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTip />} />
                <Area
                  type="monotone"
                  dataKey="amount"
                  stroke={theme.primary}
                  strokeWidth={2}
                  fill="url(#trendGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* ML INSIGHTS */}
        <div>
          <div
            style={{
              fontSize: 13,
              fontFamily: "Poppins, sans-serif",
              fontWeight: 600,
              color: theme.text,
              marginBottom: 10,
            }}
          >
            ML Analytics Insights
            <span
              style={{
                fontSize: 11,
                color: theme.muted,
                fontWeight: 400,
                marginLeft: 8,
              }}
            >
              Linear regression · Z-score anomaly · Moving avg forecast · HHI
              concentration · YoY growth
            </span>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(5,1fr)",
              gap: 10,
            }}
          >
            {insights.map((ins) => {
              const sev = severityColors[ins.severity];
              return (
                <div
                  key={ins.id}
                  style={{
                    ...styles.card,
                    padding: 14,
                    borderLeft: `3px solid ${sev.bar}`,
                  }}
                >
                  <div
                    style={{
                      fontSize: 10,
                      fontWeight: 500,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: theme.muted,
                      marginBottom: 6,
                    }}
                  >
                    {ins.title}
                  </div>
                  <div
                    style={{
                      fontSize: 18,
                      fontFamily: "Poppins, sans-serif",
                      fontWeight: 700,
                      color: sev.color,
                      marginBottom: 4,
                    }}
                  >
                    {ins.value}
                  </div>
                  {ins.sparkData && (
                    <div style={{ marginBottom: 6 }}>
                      <Sparkline data={ins.sparkData} color={sev.bar} />
                    </div>
                  )}
                  <div
                    style={{
                      fontSize: 10,
                      color: theme.muted,
                      lineHeight: 1.5,
                    }}
                  >
                    {ins.description}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* VENDOR TABLE */}
        <div style={{ ...styles.card, overflow: "hidden" }}>
          <div
            style={{
              padding: "12px 16px",
              borderBottom: `1px solid ${theme.border}`,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span
              style={{
                fontSize: 13,
                fontFamily: "Poppins, sans-serif",
                fontWeight: 600,
                color: theme.text,
              }}
            >
              Top Vendors
            </span>
            <button
              onClick={getAngles}
              disabled={aiLoading}
              style={{
                background: theme.primary,
                border: "none",
                color: "#fff",
                padding: "5px 14px",
                borderRadius: 2,
                cursor: "pointer",
                fontSize: 12,
                fontFamily: "Roboto",
                opacity: aiLoading ? 0.7 : 1,
              }}
            >
              {aiLoading ? "Analyzing…" : "✦ Story Angles"}
            </button>
          </div>
          <table
            style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}
          >
            <thead>
              <tr style={{ background: theme.pageBg }}>
                {["#", "Vendor", "Agency", "Total Paid", "% Share"].map(
                  (h, i) => (
                    <th
                      key={h}
                      style={{
                        padding: "7px 14px",
                        textAlign: i > 2 ? "right" : "left",
                        fontSize: 11,
                        fontWeight: 500,
                        color: theme.muted,
                        borderBottom: `2px solid ${theme.borderMd}`,
                      }}
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {byVendor.map((v, i) => (
                <tr
                  key={v.vendor}
                  style={{ borderBottom: `1px solid ${theme.border}` }}
                >
                  <td
                    style={{
                      padding: "8px 14px",
                      color: theme.light,
                      fontSize: 11,
                    }}
                  >
                    {i + 1}
                  </td>
                  <td
                    style={{
                      padding: "8px 14px",
                      color: theme.primary,
                      fontWeight: i === 0 ? 500 : 400,
                    }}
                  >
                    {v.vendor}
                  </td>
                  <td style={{ padding: "8px 14px", color: theme.muted }}>
                    {v.agency.split(" ").slice(0, 3).join(" ")}
                  </td>
                  <td
                    style={{
                      padding: "8px 14px",
                      textAlign: "right",
                      fontWeight: 500,
                    }}
                  >
                    {formatCurrency(v.total)}
                  </td>
                  <td
                    style={{
                      padding: "8px 14px",
                      textAlign: "right",
                      color: theme.muted,
                    }}
                  >
                    {total > 0
                      ? ((v.total / total) * 100).toFixed(1) + "%"
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* AI Story Angles */}
        {aiAngles.length > 0 && (
          <div>
            <div
              style={{
                fontSize: 13,
                fontFamily: "Poppins, sans-serif",
                fontWeight: 600,
                marginBottom: 10,
                color: theme.text,
              }}
            >
              Story Angles{" "}
              <span
                style={{ color: theme.muted, fontWeight: 400, fontSize: 11 }}
              >
                · AI generated · logged
              </span>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3,1fr)",
                gap: 12,
              }}
            >
              {aiAngles.map((a: any, i: number) => (
                <div
                  key={i}
                  style={{
                    ...styles.card,
                    padding: 16,
                    borderTop: `3px solid ${CHART_COLORS[i]}`,
                  }}
                >
                  <div
                    style={{
                      fontSize: 14,
                      fontFamily: "Poppins, sans-serif",
                      fontWeight: 600,
                      marginBottom: 8,
                      color: theme.text,
                      lineHeight: 1.35,
                    }}
                  >
                    {a.headline}
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: theme.muted,
                      lineHeight: 1.65,
                      marginBottom: 8,
                    }}
                  >
                    {a.angle}
                  </div>
                  {a.dataPoint && (
                    <div
                      style={{
                        fontSize: 10,
                        color: theme.primary,
                        borderTop: `1px solid ${theme.border}`,
                        paddingTop: 8,
                      }}
                    >
                      DATA: {a.dataPoint}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AI Audit Log */}
        {showLog && (
          <div style={{ ...styles.card, padding: 16 }}>
            <div
              style={{
                fontSize: 12,
                fontWeight: 500,
                color: theme.muted,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginBottom: 10,
              }}
            >
              AI Audit Log ({getAiAuditLog().length})
            </div>
            <div style={{ maxHeight: 260, overflowY: "auto", paddingRight: 8 }}>
              {getAiAuditLog().length === 0 ? (
                <div style={{ color: theme.light, fontSize: 12 }}>
                  No AI interactions yet.
                </div>
              ) : (
                getAiAuditLog().map((e, i) => (
                  <div
                    key={i}
                    style={{
                      borderTop: `1px solid ${theme.border}`,
                      padding: "7px 0",
                      fontSize: 11,
                    }}
                  >
                    <span style={{ color: theme.primary }}>[{e.id}]</span>{" "}
                    <span style={{ color: theme.muted }}>{e.ts}</span>{" "}
                    <span>
                      {e.source}:{e.kind}
                    </span>
                    <div
                      style={{ color: theme.light, fontSize: 10, marginTop: 2 }}
                    >
                      {String(e.input).slice(0, 150)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
