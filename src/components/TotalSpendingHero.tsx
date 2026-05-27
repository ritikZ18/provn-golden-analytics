import { CSSProperties } from "react";
import { theme, formatCurrency } from "../utils/styles";

interface TotalSpendingHeroProps {
  total: number;
  topAgency?: string;
  topAgencyAmount?: number;
  largestVendor?: string;
  largestVendorAmount?: number;
  periodLabel?: string;
}

export function TotalSpendingHero({
  total,
  topAgency,
  topAgencyAmount,
  largestVendor,
  largestVendorAmount,
  periodLabel = "FY 2022",
}: TotalSpendingHeroProps) {
  const heroStyle: CSSProperties = {
    background: `linear-gradient(135deg, ${theme.primary} 0%, ${theme.teal} 100%)`,
    borderRadius: 8,
    padding: "32px",
    color: "#FFFFFF",
    boxShadow: `0 8px 24px rgba(0, 120, 212, 0.2)`,
    marginBottom: "24px",
  };

  const totalAmountStyle: CSSProperties = {
    fontSize: "56px",
    fontWeight: 700,
    letterSpacing: "-1px",
    marginBottom: "8px",
    fontFamily: "Poppins",
  };

  const labelStyle: CSSProperties = {
    fontSize: "16px",
    fontWeight: 500,
    opacity: 0.95,
    marginBottom: "24px",
    fontFamily: "Poppins",
  };

  const metricsGridStyle: CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: "24px",
    marginTop: "24px",
  };

  const metricCardStyle: CSSProperties = {
    background: "rgba(255, 255, 255, 0.15)",
    backdropFilter: "blur(10px)",
    borderRadius: 6,
    padding: "16px",
    border: "1px solid rgba(255, 255, 255, 0.2)",
  };

  const metricLabelStyle: CSSProperties = {
    fontSize: "12px",
    fontWeight: 600,
    opacity: 0.85,
    textTransform: "uppercase" as const,
    letterSpacing: "0.5px",
    marginBottom: "6px",
    fontFamily: "Poppins",
  };

  const metricValueStyle: CSSProperties = {
    fontSize: "20px",
    fontWeight: 600,
    marginBottom: "4px",
    fontFamily: "Poppins",
  };

  const metricNameStyle: CSSProperties = {
    fontSize: "13px",
    opacity: 0.8,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap" as const,
    fontFamily: "Poppins",
  };

  return (
    <div style={heroStyle}>
      <div style={labelStyle}>{periodLabel} Total Spending</div>
      <div style={totalAmountStyle}>{formatCurrency(total)}</div>

      <div style={metricsGridStyle}>
        {topAgency && topAgencyAmount ? (
          <div style={metricCardStyle}>
            <div style={metricLabelStyle}>Top Agency</div>
            <div style={metricValueStyle}>
              {formatCurrency(topAgencyAmount)}
            </div>
            <div style={metricNameStyle}>{topAgency}</div>
          </div>
        ) : null}

        {largestVendor && largestVendorAmount ? (
          <div style={metricCardStyle}>
            <div style={metricLabelStyle}>Largest Vendor</div>
            <div style={metricValueStyle}>
              {formatCurrency(largestVendorAmount)}
            </div>
            <div style={metricNameStyle}>{largestVendor}</div>
          </div>
        ) : null}

        <div style={metricCardStyle}>
          <div style={metricLabelStyle}>Record Count</div>
          <div style={metricValueStyle}>1,631</div>
          <div style={metricNameStyle}>Aggregated transactions</div>
        </div>
      </div>
    </div>
  );
}
