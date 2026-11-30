import { SUPABASE_URL } from "../supabase";
import { colors } from "../theme";

const BUCKET = "mastercam-pdfs";
const GUHRING_PATH = "reference/guhring-tap-drill-and-decimal-equivalents-chart.pdf";
const guhringUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${encodeURIComponent(GUHRING_PATH)}`;

export default function TappingTab() {
  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: "bold", marginBottom: 4 }}>Tapping</h1>
      <p style={{ color: colors.textSecondary, marginBottom: 24 }}>
        Reference charts for tap drill sizes, decimal equivalents, and speed/feed equations.
      </p>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          borderRadius: 8,
          padding: "10px 14px",
          marginBottom: 16,
        }}
      >
        <div>
          <div style={{ fontSize: 14, color: colors.textPrimary }}>Guhring Tap Drill Sizes &amp; Decimal Equivalents Chart</div>
          <div style={{ fontSize: 12, color: colors.textSecondary }}>
            Decimal equivalents, UNC/UNF &amp; metric tap drill sizes, speed/feed equations
          </div>
        </div>
        <a
          href={guhringUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            fontSize: 13,
            color: colors.gold,
            textDecoration: "none",
            fontWeight: "bold",
            whiteSpace: "nowrap",
          }}
        >
          Open PDF
        </a>
      </div>
    </div>
  );
}
