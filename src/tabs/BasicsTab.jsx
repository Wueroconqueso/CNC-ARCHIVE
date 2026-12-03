import { SUPABASE_URL } from "../supabase";
import { colors } from "../theme";
import TruePositionCalculator from "../TruePositionCalculator";

const BUCKET = "mastercam-pdfs";
const fullSheetUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${encodeURIComponent("reference/true-position-chart.pdf")}`;
const tableOnlyUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${encodeURIComponent("reference/true-position-chart-table-only.pdf")}`;

function PdfLinkCard({ title, subtitle, url }) {
  return (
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
        <div style={{ fontSize: 14, color: colors.textPrimary }}>{title}</div>
        <div style={{ fontSize: 12, color: colors.textSecondary }}>{subtitle}</div>
      </div>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        style={{ fontSize: 13, color: colors.gold, textDecoration: "none", fontWeight: "bold", whiteSpace: "nowrap" }}
      >
        Open PDF
      </a>
    </div>
  );
}

export default function BasicsTab() {
  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: "bold", marginBottom: 4 }}>Basics</h1>
      <p style={{ color: colors.textSecondary, marginBottom: 24 }}>
        Fundamental reference charts and calculators.
      </p>

      <PdfLinkCard
        title="True Position Chart — Full Reference Sheet"
        subtitle="Chart, formula, and how-to-read instructions with a worked example"
        url={fullSheetUrl}
      />
      <PdfLinkCard
        title="True Position Chart — Table Only"
        subtitle="Just the lookup table, no instructions"
        url={tableOnlyUrl}
      />

      <TruePositionCalculator />
    </div>
  );
}
