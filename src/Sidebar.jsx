import { colors } from "./theme";

const TABS = [
  { id: "wadsworth", label: "AI Assistant (Wadsworth)" },
  { id: "home", label: "Home" },
  { id: "basics", label: "Basics" },
  { id: "equations", label: "Equations" },
  { id: "speedfeed", label: "Speed & Feed Calculator" },
  { id: "toolcharts", label: "Tool Charts" },
  { id: "gcodes", label: "G-Codes" },
  { id: "mcodes", label: "M-Codes" },
  { id: "tapping", label: "Tapping" },
  { id: "mastercam", label: "Mastercam" },
  { id: "shopnotes", label: "Shop Notes" },
  { id: "tricks", label: "Tricks of the Trade" },
];

export default function Sidebar({ active, onSelect }) {
  return (
    <div
      style={{
        width: 220,
        height: "100%",
        background: colors.surface,
        padding: "60px 8px 16px",
        boxSizing: "border-box",
        overflowY: "auto",
        borderRight: `1px solid ${colors.border}`,
      }}
    >
      <div style={{ fontWeight: "bold", fontSize: 14, padding: "0 8px 12px", color: colors.gold, letterSpacing: 0.5 }}>
        CNC ARCHIVE
      </div>
      {TABS.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onSelect(tab.id)}
          style={{
            display: "block",
            width: "100%",
            textAlign: "left",
            padding: "10px 12px",
            marginBottom: 4,
            borderRadius: 6,
            border: "none",
            cursor: "pointer",
            fontSize: 14,
            background: active === tab.id ? colors.gold : "transparent",
            color: active === tab.id ? colors.bg : colors.textPrimary,
            fontWeight: active === tab.id ? "bold" : "normal",
          }}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
