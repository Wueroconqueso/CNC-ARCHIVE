import { useState } from "react";
import { TOOL_PRESETS } from "../data/speedFeedData";
import { colors } from "../theme";

const FRACTION_LABELS = {
  0.125: "1/8",
  0.1875: "3/16",
  0.25: "1/4",
  0.3125: "5/16",
  0.375: "3/8",
  0.5: "1/2",
  0.625: "5/8",
  0.75: "3/4",
  1: "1",
};

const PRESETS = TOOL_PRESETS.filter((p) => p.id !== "custom");
const BRANDS = [...new Set(PRESETS.map((p) => p.brand))];

function PresetCard({ preset }) {
  const [open, setOpen] = useState(false);
  const diameters = Object.keys(preset.chart)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div style={{ border: `1px solid ${colors.border}`, borderRadius: 8, marginBottom: 12, overflow: "hidden" }}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          width: "100%",
          textAlign: "left",
          padding: "14px 16px",
          background: colors.surface,
          border: "none",
          cursor: "pointer",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          color: colors.textPrimary,
        }}
      >
        <div>
          <div style={{ fontWeight: "bold" }}>{preset.materialLabel || preset.label}</div>
          <div style={{ fontSize: 12, color: colors.textSecondary }}>{preset.label}</div>
        </div>
        <span style={{ fontSize: 18, color: colors.gold }}>{open ? "−" : "+"}</span>
      </button>

      {open && (
        <div style={{ padding: 16, borderTop: `1px solid ${colors.border}`, background: colors.bg }}>
          {preset.estimated && (
            <div
              style={{
                fontSize: 13,
                color: colors.warningText,
                background: colors.warningBg,
                border: `1px solid ${colors.warningBorder}`,
                borderRadius: 6,
                padding: "8px 10px",
                marginBottom: 12,
              }}
            >
              Estimate, not manufacturer-published data.
            </div>
          )}

          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, color: colors.textPrimary }}>
            <thead>
              <tr style={{ borderBottom: `2px solid ${colors.border}`, textAlign: "left" }}>
                <th style={{ padding: "6px 8px", color: colors.gold }}>Diameter</th>
                <th style={{ padding: "6px 8px", color: colors.gold }}>SFM</th>
                <th style={{ padding: "6px 8px", color: colors.gold }}>IPT (in/tooth)</th>
                <th style={{ padding: "6px 8px", color: colors.gold }}>Flutes</th>
              </tr>
            </thead>
            <tbody>
              {diameters.map((d) => {
                const row = preset.chart[d];
                return (
                  <tr key={d} style={{ borderBottom: `1px solid ${colors.border}` }}>
                    <td style={{ padding: "6px 8px" }}>
                      {FRACTION_LABELS[d] || d}" <span style={{ color: colors.textSecondary }}>({d}")</span>
                    </td>
                    <td style={{ padding: "6px 8px" }}>{row.sfm}</td>
                    <td style={{ padding: "6px 8px" }}>{row.ipt}</td>
                    <td style={{ padding: "6px 8px" }}>{row.flutes ?? preset.flutes ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div style={{ fontSize: 12, color: colors.textSecondary, marginTop: 12, paddingTop: 10, borderTop: `1px solid ${colors.border}` }}>
            <strong style={{ color: colors.textPrimary }}>Source:</strong> {preset.source}
          </div>

          {preset.pdfUrl && (
            <a
              href={preset.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: "inline-block", marginTop: 10, fontSize: 13, color: colors.gold, fontWeight: "bold" }}
            >
              View official PDF chart ↗
            </a>
          )}
          {!preset.pdfUrl && preset.calculatorUrl && (
            <a
              href={preset.calculatorUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: "inline-block", marginTop: 10, fontSize: 13, color: colors.gold, fontWeight: "bold" }}
            >
              View live calculator (no static PDF published) ↗
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export default function ToolChartsTab() {
  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: "bold", marginBottom: 4 }}>Tool Charts</h1>
      <p style={{ color: colors.textSecondary, marginBottom: 24 }}>
        The same manufacturer speed & feed charts the Speed & Feed Calculator's brand presets use — browse them
        directly here instead of pulling up the calculator. These are also the exact charts Wadsworth can look up
        when you ask it a tool-specific speeds/feeds question.
      </p>

      {BRANDS.map((brand) => (
        <div key={brand} style={{ marginBottom: 28 }}>
          <h2 style={{ fontSize: 18, color: colors.gold, marginBottom: 10 }}>{brand}</h2>
          {PRESETS.filter((p) => p.brand === brand).map((preset) => (
            <PresetCard key={preset.id} preset={preset} />
          ))}
        </div>
      ))}
    </div>
  );
}
