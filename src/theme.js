// Central color palette for CNC Archive. Reverted 2026-12-03 back to the
// app's original light-mode look, per Isaac — the navy/gold in-app theme
// from 2026-11-30 (meant to match the new icon) never actually went live
// until a few days later (an unrelated build bug blocked every deploy in
// between), and once he finally saw it live he asked for the old background
// back. Token NAMES are kept as-is on purpose (gold/goldLight/goldDark etc.)
// even though they now hold blue values, so every component that already
// imports `colors` keeps working unchanged — only the values moved back to
// the original palette (see index.css's pre-rebrand values and the old
// hardcoded Sidebar.jsx/NameBadge.jsx colors this was restored from). The
// new navy/gold app icon itself is untouched — Isaac picked that separately
// and wants to keep it; this file only controls in-app colors.
export const colors = {
  // Backgrounds
  bg: "#ffffff", // page background
  surface: "#f4f3ec", // card/panel background (matches the old --code-bg tone)
  surfaceRaised: "#ece9df", // hover state, active sidebar item, raised panels
  surfaceInfo: "rgba(244, 243, 236, 0.5)", // info callout background (matches the old --social-bg)

  // Borders
  border: "#e5e4e7",
  borderStrong: "#c7c5cc",

  // Text
  textPrimary: "#08060d", // headings, primary body text
  textSecondary: "#6b6375", // secondary/help text, labels
  textMuted: "#9b94a3", // least prominent text (timestamps, footnotes)

  // Primary accent (named "gold" for compatibility with every component
  // that already imports it, but this is the original app's navy-blue
  // accent — the color actually used for the active sidebar tab and
  // buttons before the rebrand, #1e3a8a)
  gold: "#1e3a8a",
  goldLight: "#3f5fb5",
  goldDark: "#142a63",

  // Gray (neutral utility tones, unaffected by the light/dark question)
  grayLight: "#a3a3a3",
  grayMid: "#7a7a7a",
  grayDark: "#3a3a3a",

  // Status
  success: "#16a34a",
  danger: "#dc2626",
  warningBg: "rgba(212, 175, 55, 0.12)",
  warningBorder: "rgba(212, 175, 55, 0.4)",
  warningText: "#8a6d1b", // dark amber -- the old warningText (#e8c766) was tuned for a dark background and would be illegible on light
};
