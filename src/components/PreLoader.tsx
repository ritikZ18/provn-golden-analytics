import { useEffect, useState, CSSProperties } from "react";
import { theme, formatCurrency } from "../utils/styles";

interface PreLoaderProps {
  onComplete: () => void;
  totalSpend?: number;
}

const LOADING_STEPS = [
  "Loading vendor-payments 2021-23.csv",
  "Parsing 451,000 transaction rows",
  "Aggregating by agency & category",
  "Running linear regression (trends)",
  "Z-score anomaly detection",
  "Generating moving-avg forecasts",
  "Indexing vendor concentration (HHI)",
  "AI insights ready",
];

export function PreLoader({ onComplete, totalSpend = 4.27e9 }: PreLoaderProps) {
  const [step, setStep] = useState(0);
  const [displayedSpend, setDisplayedSpend] = useState(0);
  const [progress, setProgress] = useState(0);
  const [typedText, setTypedText] = useState("");
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  // Typewriter effect for current step
  useEffect(() => {
    if (step >= LOADING_STEPS.length) {
      setTypedText(LOADING_STEPS[step - 1] || "");
      return;
    }

    const currentText = LOADING_STEPS[step];
    let charIndex = 0;

    const timer = setInterval(() => {
      if (charIndex <= currentText.length) {
        setTypedText(currentText.substring(0, charIndex));
        charIndex++;
      } else {
        clearInterval(timer);
        setTimeout(() => {
          setCompletedSteps((prev) => [...prev, step]);
          setStep((prev) => prev + 1);
        }, 400);
      }
    }, 30);

    return () => clearInterval(timer);
  }, [step]);

  // Tick up spending counter
  useEffect(() => {
    const targetSpend = totalSpend * ((step + 1) / LOADING_STEPS.length);
    const interval = setInterval(() => {
      setDisplayedSpend((prev) => {
        const diff = targetSpend - prev;
        if (Math.abs(diff) < 10000000) return targetSpend;
        return prev + diff * 0.15;
      });
    }, 50);

    return () => clearInterval(interval);
  }, [step, totalSpend]);

  // Update progress bar
  useEffect(() => {
    setProgress(Math.min((step / LOADING_STEPS.length) * 100, 100));
  }, [step]);

  // Auto-complete after all steps
  useEffect(() => {
    if (step >= LOADING_STEPS.length) {
      const timer = setTimeout(() => {
        onComplete();
      }, 1200);
      return () => clearTimeout(timer);
    }
  }, [step, onComplete]);

  // Container
  const containerStyle: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "100vh",
    background: "#f3f2f1",
    padding: "40px",
    fontFamily: "Poppins",
  };

  // Main content grid
  const contentStyle: CSSProperties = {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "48px",
    maxWidth: "1000px",
    width: "100%",
    marginBottom: "60px",
    alignItems: "center",
  };

  // Title
  const titleStyle: CSSProperties = {
    textAlign: "center",
    marginBottom: "24px",
    fontSize: "13px",
    fontWeight: 600,
    color: theme.muted,
    textTransform: "uppercase",
    letterSpacing: "1px",
    gridColumn: "1 / -1",
  };

  // Spending display
  const spendingStyle: CSSProperties = {
    fontSize: "48px",
    fontWeight: 700,
    color: theme.success,
    textAlign: "center",
    gridColumn: "1 / -1",
    letterSpacing: "-1px",
    marginBottom: "12px",
  };

  // Map container
  const mapContainerStyle: CSSProperties = {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: "24px",
  };

  // Terminal container
  const terminalStyle: CSSProperties = {
    background: "#1e1e2e",
    borderRadius: 8,
    overflow: "hidden",
    boxShadow: "0 20px 60px rgba(0, 0, 0, 0.15)",
    border: "1px solid rgba(255, 255, 255, 0.05)",
  };

  // Terminal header
  const terminalHeaderStyle: CSSProperties = {
    background: "#2d2d3d",
    padding: "12px 16px",
    display: "flex",
    gap: "8px",
    alignItems: "center",
    borderBottom: "1px solid rgba(255, 255, 255, 0.05)",
  };

  // Traffic lights
  const lightStyle = (color: string): CSSProperties => ({
    width: "12px",
    height: "12px",
    borderRadius: "50%",
    background: color,
  });

  const terminalLabelStyle: CSSProperties = {
    marginLeft: "12px",
    fontSize: "11px",
    color: theme.muted,
    fontFamily: "JetBrains Mono, monospace",
    fontWeight: 500,
  };

  // Terminal content
  const terminalContentStyle: CSSProperties = {
    padding: "20px",
    minHeight: "280px",
    fontFamily: "JetBrains Mono, monospace",
    fontSize: "13px",
    lineHeight: "1.8",
    color: "#10b981",
  };

  // Terminal line
  const lineStyle: CSSProperties = {
    marginBottom: "8px",
    opacity: completedSteps.includes(LOADING_STEPS.indexOf(LOADING_STEPS[step]))
      ? 1
      : 0.6,
  };

  // Checkmark
  const checkmarkStyle: CSSProperties = {
    color: "#10b981",
    marginLeft: "12px",
    fontWeight: "bold",
  };

  // Progress bar container
  const progressContainerStyle: CSSProperties = {
    width: "100%",
    maxWidth: "1000px",
    marginBottom: "24px",
  };

  const progressBarStyle: CSSProperties = {
    height: "3px",
    background: "#e5e7eb",
    borderRadius: "2px",
    overflow: "hidden",
    marginBottom: "12px",
  };

  const progressFillStyle: CSSProperties = {
    height: "100%",
    background: `linear-gradient(90deg, ${theme.teal}, ${theme.success})`,
    width: `${progress}%`,
    transition: "width 0.3s ease",
  };

  const progressLabelStyle: CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    fontSize: "11px",
    color: theme.muted,
    fontWeight: 500,
  };

  // Completion message
  const completionStyle: CSSProperties = {
    textAlign: "center",
    opacity: step >= LOADING_STEPS.length ? 1 : 0,
    transition: "opacity 0.6s ease",
    display: "flex",
    alignItems: "center",
    gap: "8px",
    justifyContent: "center",
    color: theme.success,
    fontSize: "14px",
    fontWeight: 600,
  };

  return (
    <div style={containerStyle}>
      <div style={titleStyle}>Washington State · Vendor Payments 2021–23</div>

      <div style={spendingStyle}>{formatCurrency(displayedSpend)}</div>

      <div style={contentStyle}>
        {/* Map side */}
        <div style={mapContainerStyle}>
          <WashingtonStateMap step={step} totalSteps={LOADING_STEPS.length} />
        </div>

        {/* Terminal side */}
        <div style={terminalStyle}>
          <div style={terminalHeaderStyle}>
            <div style={lightStyle("#ff5f57")} />
            <div style={lightStyle("#febc2e")} />
            <div style={lightStyle("#28c840")} />
            <div style={terminalLabelStyle}>analytics — bash</div>
          </div>

          <div style={terminalContentStyle}>
            {LOADING_STEPS.map((text, idx) => (
              <div key={idx} style={lineStyle}>
                <span style={{ color: "#888" }}>›</span>
                <span style={{ marginLeft: "8px" }}>
                  {idx < step ? text : idx === step ? typedText : ""}
                </span>
                {completedSteps.includes(idx) && (
                  <span style={checkmarkStyle}>✓</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div style={progressContainerStyle}>
        <div style={progressBarStyle}>
          <div style={progressFillStyle} />
        </div>
        <div style={progressLabelStyle}>
          <span>{Math.round(progress)}%</span>
          <span style={{ opacity: step >= LOADING_STEPS.length ? 1 : 0.5 }}>
            {step >= LOADING_STEPS.length ? "Complete" : "Loading..."}
          </span>
        </div>
      </div>

      {/* Completion message */}
      <div style={completionStyle}>
        <span>✓ Dashboard ready — launching</span>
      </div>
    </div>
  );
}

// Washington State map with pulsing counties
function WashingtonStateMap({
  step,
  totalSteps,
}: {
  step: number;
  totalSteps: number;
}) {
  const mapContainerStyle: CSSProperties = {
    position: "relative",
    width: "200px",
    height: "240px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  };

  // County dots positions (approximate Washington State county centers)
  const countyDots = [
    { x: 40, y: 30, delay: 0 },
    { x: 60, y: 25, delay: 1 },
    { x: 80, y: 20, delay: 2 },
    { x: 100, y: 35, delay: 3 },
    { x: 120, y: 40, delay: 4 },
    { x: 140, y: 50, delay: 5 },
    { x: 160, y: 60, delay: 6 },
    { x: 170, y: 85, delay: 7 },
    { x: 150, y: 110, delay: 8 },
    { x: 120, y: 130, delay: 9 },
    { x: 80, y: 140, delay: 10 },
    { x: 50, y: 125, delay: 11 },
    { x: 30, y: 100, delay: 12 },
    { x: 20, y: 70, delay: 13 },
    { x: 25, y: 50, delay: 14 },
  ];

  const activeDots = Math.ceil((step / totalSteps) * countyDots.length);

  return (
    <div style={mapContainerStyle}>
      <svg width="200" height="240" viewBox="0 0 200 240">
        {/* WA State outline (simplified) */}
        <path
          d="M 30 30 Q 50 20, 80 20 Q 120 15, 150 35 L 170 80 Q 180 100, 170 120 L 150 160 Q 120 180, 80 185 Q 50 180, 30 150 Q 20 100, 30 50 Z"
          fill="none"
          stroke={`${theme.border}`}
          strokeWidth="1.5"
        />

        {/* County pulse dots */}
        {countyDots.map((dot, idx) => (
          <g key={idx}>
            {/* Outer pulse ring */}
            {idx < activeDots && (
              <>
                <circle
                  cx={dot.x}
                  cy={dot.y}
                  r="12"
                  fill="none"
                  stroke={theme.success}
                  strokeWidth="1"
                  opacity="0.3"
                  style={{
                    animation: `pulse 1.5s ease-out ${dot.delay * 0.1}s`,
                  }}
                />
                <circle
                  cx={dot.x}
                  cy={dot.y}
                  r="4"
                  fill={theme.success}
                  opacity={idx < activeDots ? 1 : 0.3}
                />
              </>
            )}

            {/* Inactive dot */}
            {idx >= activeDots && (
              <circle
                cx={dot.x}
                cy={dot.y}
                r="2"
                fill={theme.light}
                opacity="0.4"
              />
            )}
          </g>
        ))}
      </svg>

      {/* CSS animations */}
      <style>{`
        @keyframes pulse {
          0% {
            r: 2px;
            opacity: 1;
          }
          100% {
            r: 16px;
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}
