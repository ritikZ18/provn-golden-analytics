import { CSSProperties } from "react";

// Design tokens matching Microsoft Fluent
export const theme = {
  pageBg: "#F3F2F1",
  cardBg: "#FFFFFF",
  primary: "#0078D4",
  success: "#107C10",
  warning: "#C55A11",
  danger: "#D13438",
  purple: "#8764B8",
  teal: "#038387",
  primaryBg: "#DEECF9",
  successBg: "#DFF6DD",
  warningBg: "#FDE7D5",
  dangerBg: "#FDEDED",
  purpleBg: "#F4EFF9",
  tealBg: "#E6F7F7",
  text: "#323130",
  muted: "#605E5C",
  light: "#A19F9D",
  border: "#E1DFDD",
  borderMd: "#C8C6C4",
  shadow: "0 1.6px 3.6px rgba(0,0,0,0.13), 0 0.3px 0.9px rgba(0,0,0,0.1)",
};

// Severity color map for ML insights
export const severityColors = {
  info: { bg: theme.primaryBg, color: theme.primary, bar: theme.primary },
  success: { bg: theme.successBg, color: theme.success, bar: theme.success },
  warning: { bg: theme.warningBg, color: theme.warning, bar: theme.warning },
  danger: { bg: theme.dangerBg, color: theme.danger, bar: theme.danger },
} as const;

// Reusable style objects
export const styles = {
  card: {
    background: theme.cardBg,
    borderRadius: 2,
    boxShadow: theme.shadow,
    border: `1px solid ${theme.border}`,
  } as CSSProperties,

  chartTick: (muted = false) =>
    ({
      fill: muted ? theme.muted : theme.text,
      fontSize: muted ? 10 : 11,
      fontFamily: "Poppins",
    }) as const,

  chartTooltip: {
    background: theme.cardBg,
    borderRadius: 2,
    boxShadow: theme.shadow,
    border: `1px solid ${theme.border}`,
    fontSize: 12,
    fontFamily: "Poppins",
  } as CSSProperties,

  chartTooltipPanel: {
    background: theme.cardBg,
    borderRadius: 2,
    boxShadow: theme.shadow,
    border: `1px solid ${theme.border}`,
    padding: "8px 12px",
    fontSize: 12,
    fontFamily: "Poppins, sans-serif",
  } as CSSProperties,
};

// Format large numbers
export const formatCurrency = (n: number): string => {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${n.toLocaleString()}`;
};

// Create card container styles with optional padding
export const cardStyle = (padding = "16px"): CSSProperties => ({
  ...styles.card,
  padding,
});

// Create flex layouts
export const flex = {
  row: {
    display: "flex",
    flexDirection: "row" as const,
    gap: "12px",
    alignItems: "center",
  } as CSSProperties,

  column: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "8px",
  } as CSSProperties,

  spaceBetween: {
    display: "flex",
    justifyContent: "space-between" as const,
    alignItems: "center",
  } as CSSProperties,

  center: {
    display: "flex",
    justifyContent: "center" as const,
    alignItems: "center" as const,
  } as CSSProperties,
};
