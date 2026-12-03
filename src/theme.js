// Central color palette for CNC Archive, built from the app logo/icon:
// navy background, gold trim, gray tool. Every component should import
// `colors` from here instead of hardcoding hex values, so the theme stays
// consistent and can be adjusted in one place.
//
// History (2026-12-03): this was briefly reverted to the app's original
// light-mode look right after this theme first went live (a build bug had
// delayed the deploy, so Isaac saw it for the first time days after it was
// actually committed and initially asked for the old background back). After
// seeing the light version live, he asked to bring the navy/gold theme back
// after all — this is that restore, values copied verbatim from the original
// rebrand commit (9cb08ef) rather than guessed.

export const colors = {
  // Backgrounds
  bg: "#0a1f44", // page background (deepest navy)
  surface: "#12325c", // card/panel background (matches the logo navy exactly)
  surfaceRaised: "#1d4278", // hover state, active sidebar item, raised panels
  surfaceInfo: "rgba(29, 66, 120, 0.45)", // info callout background (navy-light tint)

  // Borders
  border: "rgba(212, 175, 55, 0.25)", // subtle gold-tinted border (most dividers/cards)
  borderStrong: "#2a4a7c", // neutral navy border (inputs, table rules)

  // Text
  textPrimary: "#eef1f6", // headings, primary body text
  textSecondary: "#9fb0c9", // secondary/help text, labels
  textMuted: "#7686a0", // least prominent text (timestamps, footnotes)

  // Gold accent (primary brand color)
  gold: "#D4AF37",
  goldLight: "#f6e3ad",
  goldDark: "#7a5c15",

  // Gray (from the end mill)
  grayLight: "#a3a3a3",
  grayMid: "#7a7a7a",
  grayDark: "#3a3a3a",

  // Status
  success: "#4ade80",
  danger: "#f87171",
  warningBg: "rgba(212, 175, 55, 0.12)",
  warningBorder: "rgba(212, 175, 55, 0.4)",
  warningText: "#e8c766",
};
