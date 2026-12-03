import { useState } from "react";
import { colors } from "./theme";

const tpInputStyle = {
  width: "100%",
  padding: 8,
  borderRadius: 6,
  border: `1px solid ${colors.border}`,
  fontSize: 14,
  boxSizing: "border-box",
  background: colors.bg,
  color: colors.textPrimary,
};

export default function TruePositionCalculator() {
  const [x, setX] = useState("");
  const [y, setY] = useState("");
  const xVal = parseFloat(x);
  const yVal = parseFloat(y);
  const hasBoth = x !== "" && y !== "" && !Number.isNaN(xVal) && !Number.isNaN(yVal);
  const truePosition = hasBoth ? 2 * Math.sqrt(xVal ** 2 + yVal ** 2) : null;

  return (
    <div style={{ background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: 8, padding: 16, marginBottom: 24 }}>
      <h3 style={{ margin: "0 0 8px", fontSize: 16, color: colors.gold }}>True Position Calculator</h3>
      <div
        style={{
          fontFamily: "ui-monospace, Consolas, monospace",
          background: colors.bg,
          color: colors.textPrimary,
          padding: "8px 12px",
          borderRadius: 6,
          marginBottom: 8,
          fontSize: 14,
        }}
      >
        True Position = 2 × √(X² + Y²)
      </div>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: colors.textSecondary }}>
        X and Y are the measured difference from the true (nominal) coordinate in each direction — not the raw
        coordinate itself. Sign doesn't matter.
      </p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
        <div style={{ flex: "1 1 140px" }}>
          <label style={{ display: "block", fontSize: 13, color: colors.textSecondary, marginBottom: 4 }}>X difference (in)</label>
          <input type="number" step="0.0001" value={x} onChange={(e) => setX(e.target.value)} style={tpInputStyle} />
        </div>
        <div style={{ flex: "1 1 140px" }}>
          <label style={{ display: "block", fontSize: 13, color: colors.textSecondary, marginBottom: 4 }}>Y difference (in)</label>
          <input type="number" step="0.0001" value={y} onChange={(e) => setY(e.target.value)} style={tpInputStyle} />
        </div>
      </div>
      <div>
        <div style={{ fontSize: 13, color: colors.textSecondary }}>True Position</div>
        <div style={{ fontSize: 28, fontWeight: "bold", color: colors.success }}>{truePosition != null ? truePosition.toFixed(4) : "—"}</div>
      </div>
    </div>
  );
}
