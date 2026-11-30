// Reference data for the Speed & Feed Calculator.
// Workpiece ranges are general starting points, not gospel — always confirm
// against your tool manufacturer's chart and adjust for rigidity/coolant.

// unitPower = "unit horsepower" (Kp), the HP needed to remove 1 in³/min of
// that material at full spindle efficiency (Machinery's Handbook convention).
// Published tables vary nearly 2x by hardness/condition, so these are
// representative middle-of-range figures, not a guarantee — same honesty
// rule as everything else here: a sanity check, not gospel.
export const WORKPIECE_MATERIALS = {
  "Aluminum (6061 / wrought)": { sfm: [600, 1000], ipt: [0.003, 0.006], unitPower: 0.3 },
  "Aluminum (cast alloy)": { sfm: [400, 900], ipt: [0.0015, 0.005], unitPower: 0.3 },
  "Mild Steel (1018)": { sfm: [300, 450], ipt: [0.002, 0.004], unitPower: 1.1 },
  "Alloy Steel (4140)": { sfm: [250, 400], ipt: [0.0015, 0.0035], unitPower: 1.2 },
  "Stainless Steel (304/316)": { sfm: [120, 220], ipt: [0.001, 0.0025], unitPower: 1.3 },
  "Stainless Steel (303)": { sfm: [150, 250], ipt: [0.0012, 0.003], unitPower: 1.0 },
  "Cast Iron": { sfm: [250, 400], ipt: [0.003, 0.006], unitPower: 0.8 },
  "Brass": { sfm: [500, 800], ipt: [0.003, 0.006], unitPower: 0.6 },
  "Tool Steel (hardened 40-55 HRc)": { sfm: [80, 180], ipt: [0.0008, 0.002], unitPower: 1.8 },
  "Titanium": { sfm: [60, 120], ipt: [0.001, 0.002], unitPower: 1.0 },
  "Delrin / Acetal (plastic)": { sfm: [400, 700], ipt: [0.003, 0.006], unitPower: 0.1 },
};

// Spindle (mechanical) efficiency: not all motor HP reaches the cutter —
// belts, gears, bearings all take a cut. 80% is a commonly cited middle
// figure for a geared/belted knee mill head.
export const SPINDLE_EFFICIENCY = 0.8;

export const TOOL_MATERIALS = {
  Carbide: { sfmMultiplier: 1.0 },
  HSS: { sfmMultiplier: 0.35 },
  "Cobalt (HSSCo)": { sfmMultiplier: 0.5 },
};

// "bestFor" / multipliers are general machining-industry guidance, not a
// specific manufacturer's published numbers, unless noted otherwise.
export const COATINGS = {
  Uncoated: { sfmMultiplier: 1.0, bestFor: "General purpose, especially non-ferrous" },
  TiN: {
    sfmMultiplier: 1.3,
    bestFor: "General purpose, low heat resistance, good lubricity",
    note: "Kennametal's own published ceiling (\"20-30% higher speeds than uncoated\") — their best-case figure, not a conservative average. If your setup isn't fully rigid or well-coolant-fed, dial back toward Conservative.",
  },
  TiCN: {
    sfmMultiplier: 1.5,
    bestFor: "Aluminum, brass, bronze — good abrasion resistance",
    note: "Kennametal's own published ceiling (\"up to 50% higher speeds than uncoated\") — their best-case figure, not a conservative average. If your setup isn't fully rigid or well-coolant-fed, dial back toward Conservative.",
  },
  TiAlN: {
    sfmMultiplier: 2.0,
    bestFor: "Steels, stainless, cast iron, up to ~40 HRc",
    note: "Kennametal's own published ceiling (\"up to 100% higher speeds than uncoated\") — their best-case figure, not a conservative average. If your setup isn't fully rigid or well-coolant-fed, dial back toward Conservative.",
  },
  AlTiN: {
    sfmMultiplier: 2.05,
    bestFor: "Hard materials >38 HRc, titanium, Inconel",
    note: "No published ceiling found for AlTiN specifically — kept proportionally above TiAlN's published ceiling, same gap as before. Treat as an estimate.",
  },
  "TISINOS-PRO (Garr)": {
    sfmMultiplier: 1.35,
    bestFor: "Garr's general-purpose high-performance coating",
    estimated: true,
    note: "This multiplier is still a generic coated-carbide estimate for use outside the dedicated preset below. For 1018 steel, use the 'Garr — TISINOS-PRO' preset instead — its numbers come straight from Garr's own Technical Advisor calculator (garrtool.com/calc), not an estimate.",
  },
  "ALUMASTAR / TiB2 (Garr)": { sfmMultiplier: 1.1, bestFor: "Aluminum alloys — low aluminum affinity, resists built-up edge" },
  AlCrN: { sfmMultiplier: 1.3, bestFor: "Titanium, Inconel, carbon fiber — hot hardness" },
  "Diamond (CVD)": { sfmMultiplier: 1.5, bestFor: "Composites, graphite, fiberglass" },
};

// sfmMultiplier is generic machining-industry guidance (not manufacturer
// data), relative to Slotting = full radial engagement = the baseline
// every chart preset's published numbers assume. Lighter engagement sheds
// heat faster, so it's conventional to run those passes faster.
export const OPERATIONS = {
  Slotting: { apOfD: 1.0, aeOfD: 1.0, sfmMultiplier: 1.0 },
  "Side Cutting": { apOfD: 1.5, aeOfD: 0.5, sfmMultiplier: 1.1 },
  "Side Cutting (HSM, light radial)": { apOfD: 2.0, aeOfD: 0.05, sfmMultiplier: 1.4 },
  "Profiling / Finishing": { apOfD: 0.1, aeOfD: 0.2, sfmMultiplier: 1.25 },
};

// Diameter-indexed charts are real published manufacturer data (not estimates).
// Each chart is keyed by diameter in inches -> { sfm, ipt }.
export const TOOL_PRESETS = [
  { id: "custom", label: "— Custom (no preset) —" },
  {
    id: "garr_tisinos_steel",
    label: "Garr — TISINOS-PRO coated carbide (Steel)",
    brand: "Garr",
    materialLabel: "Steel (1018)",
    toolMaterial: "Carbide",
    coating: "TISINOS-PRO (Garr)",
    workpieceMaterial: "Mild Steel (1018)",
    operation: "Slotting",
    source:
      "Pulled directly from Garr's own Technical Advisor calculator (garrtool.com/calc) on 2026-11-26 — not an estimate. Material: 1018 Cold Drawn (120 HBW / 70 KSI). Toolpath: Full Slot (Power-Milling), i.e. Ap=0.5xD axial, Ae=1.0xD radial (full slot). Machine: CAT40V spindle, ER collet, 5/10 rigidity, 18000 RPM / 800 IPM machine limits (Garr's own defaults). Flute count is Garr's own per-diameter recommendation (3FL under 5/16\", 5FL at 5/16\" and up) — the calculator auto-sets it when you pick this preset. Earlier attempts to reach this data hit a bot-gate on Garr's PDF downloads and assumed their calculator was JS-only and unreachable; it turns out a real headless browser gets through fine, since the gate only blocks non-JS requests like curl. Garr does not publish this as a static PDF chart (confirmed 2026-11-30) — the calculator is the only source, so there's no downloadable PDF to link, only the live calculator itself.",
    calculatorUrl: "https://www.garrtool.com/calc",
    chart: {
      0.125: { sfm: 378, ipt: 0.0004, flutes: 3 },
      0.1875: { sfm: 378, ipt: 0.0006, flutes: 3 },
      0.25: { sfm: 378, ipt: 0.0008, flutes: 3 },
      0.3125: { sfm: 420, ipt: 0.001, flutes: 5 },
      0.375: { sfm: 420, ipt: 0.0012, flutes: 5 },
      0.5: { sfm: 420, ipt: 0.0017, flutes: 5 },
      0.625: { sfm: 420, ipt: 0.0021, flutes: 5 },
      0.75: { sfm: 420, ipt: 0.0025, flutes: 5 },
      1.0: { sfm: 420, ipt: 0.0033, flutes: 5 },
    },
  },
  {
    id: "garr_tisinos_303",
    label: "Garr — TISINOS-PRO coated carbide (303 Stainless)",
    brand: "Garr",
    materialLabel: "Stainless Steel (303)",
    toolMaterial: "Carbide",
    coating: "TISINOS-PRO (Garr)",
    workpieceMaterial: "Stainless Steel (303)",
    operation: "Slotting",
    source:
      "Pulled directly from Garr's own Technical Advisor calculator (garrtool.com/calc) on 2026-11-26 — not an estimate. Material: 303 Cold Drawn (19 HRC / 78 KSI), the standard free-machining stainless bar condition. Toolpath: Full Slot (Power-Milling). Machine: CAT40V spindle, ER collet, 5/10 rigidity, 18000 RPM / 800 IPM machine limits (Garr's own defaults). Flute count is Garr's own per-diameter recommendation (3FL under 5/16\", 5FL at 5/16\" and up) — auto-set when you pick this preset. Garr does not publish this as a static PDF chart — the calculator is the only source.",
    calculatorUrl: "https://www.garrtool.com/calc",
    chart: {
      0.125: { sfm: 217, ipt: 0.0003, flutes: 3 },
      0.1875: { sfm: 217, ipt: 0.0005, flutes: 3 },
      0.25: { sfm: 217, ipt: 0.0007, flutes: 3 },
      0.3125: { sfm: 241, ipt: 0.0009, flutes: 5 },
      0.375: { sfm: 241, ipt: 0.001, flutes: 5 },
      0.5: { sfm: 241, ipt: 0.0014, flutes: 5 },
      0.625: { sfm: 241, ipt: 0.0017, flutes: 5 },
      0.75: { sfm: 241, ipt: 0.002, flutes: 5 },
      1.0: { sfm: 241, ipt: 0.0027, flutes: 5 },
    },
  },
  {
    id: "garr_tisinos_304",
    label: "Garr — TISINOS-PRO coated carbide (304 Stainless)",
    brand: "Garr",
    materialLabel: "Stainless Steel (304)",
    toolMaterial: "Carbide",
    coating: "TISINOS-PRO (Garr)",
    workpieceMaterial: "Stainless Steel (304/316)",
    operation: "Slotting",
    source:
      "Pulled directly from Garr's own Technical Advisor calculator (garrtool.com/calc) on 2026-11-26 — not an estimate. Material: 304 Solution Annealed (20 HRC / 78 KSI), the standard bar-stock condition (plain 304 has no 'Cold Drawn' option in Garr's database — that's specific to the 304H/304LN sub-grades). Toolpath: Full Slot (Power-Milling). Machine: CAT40V spindle, ER collet, 5/10 rigidity, 18000 RPM / 800 IPM machine limits (Garr's own defaults). Flute count is Garr's own per-diameter recommendation (3FL under 5/16\", 5FL at 5/16\" and up) — auto-set when you pick this preset. Garr does not publish this as a static PDF chart — the calculator is the only source.",
    calculatorUrl: "https://www.garrtool.com/calc",
    chart: {
      0.125: { sfm: 217, ipt: 0.0003, flutes: 3 },
      0.1875: { sfm: 217, ipt: 0.0005, flutes: 3 },
      0.25: { sfm: 217, ipt: 0.0007, flutes: 3 },
      0.3125: { sfm: 241, ipt: 0.0009, flutes: 5 },
      0.375: { sfm: 241, ipt: 0.001, flutes: 5 },
      0.5: { sfm: 241, ipt: 0.0014, flutes: 5 },
      0.625: { sfm: 241, ipt: 0.0017, flutes: 5 },
      0.75: { sfm: 241, ipt: 0.002, flutes: 5 },
      1.0: { sfm: 241, ipt: 0.0027, flutes: 5 },
    },
  },
  {
    id: "yg1_alupower_wrought",
    label: "YG-1 ALU-POWER HPC, 3-flute — Aluminum (wrought)",
    brand: "YG-1",
    materialLabel: "Aluminum (wrought — 6061/7075 etc.)",
    toolMaterial: "Carbide",
    coating: "Uncoated",
    flutes: 3,
    workpieceMaterial: "Aluminum (6061 / wrought)",
    operation: "Slotting",
    source: "YG-1's own published ALU-POWER HPC speed & feed chart (yg1usa.com), slotting condition (Ap=1.0D, Ae=1.0D), material N21-22. Verified 2026-11-30 against the actual PDF (pdftotext extraction) — SFM/IPT values match exactly.",
    pdfUrl: "https://yg1usa.com/downloads/ALU-POWER%20HPC%20-%20Speed%20and%20Feed.pdf",
    chart: {
      0.125: { sfm: 2000, ipt: 0.001 },
      0.1875: { sfm: 2000, ipt: 0.0015 },
      0.25: { sfm: 2000, ipt: 0.003 },
      0.3125: { sfm: 2000, ipt: 0.0038 },
      0.375: { sfm: 2000, ipt: 0.0045 },
      0.5: { sfm: 2000, ipt: 0.006 },
      0.625: { sfm: 2000, ipt: 0.0066 },
      0.75: { sfm: 2000, ipt: 0.0075 },
      1.0: { sfm: 2000, ipt: 0.01 },
    },
  },
  {
    id: "yg1_alupower_cast",
    label: "YG-1 ALU-POWER HPC, 3-flute — Aluminum (cast alloy)",
    brand: "YG-1",
    materialLabel: "Aluminum (cast alloy)",
    toolMaterial: "Carbide",
    coating: "Uncoated",
    flutes: 3,
    workpieceMaterial: "Aluminum (cast alloy)",
    operation: "Slotting",
    source: "YG-1's own published ALU-POWER HPC speed & feed chart (yg1usa.com), slotting condition (Ap=1.0D, Ae=1.0D), material N23-25. Verified 2026-11-30 against the actual PDF (pdftotext extraction) — SFM/IPT values match exactly.",
    pdfUrl: "https://yg1usa.com/downloads/ALU-POWER%20HPC%20-%20Speed%20and%20Feed.pdf",
    chart: {
      0.125: { sfm: 880, ipt: 0.0008 },
      0.1875: { sfm: 880, ipt: 0.0012 },
      0.25: { sfm: 880, ipt: 0.002 },
      0.3125: { sfm: 880, ipt: 0.0025 },
      0.375: { sfm: 880, ipt: 0.004 },
      0.5: { sfm: 880, ipt: 0.005 },
      0.625: { sfm: 880, ipt: 0.0055 },
      0.75: { sfm: 880, ipt: 0.006 },
      1.0: { sfm: 880, ipt: 0.007 },
    },
  },
];

// Isaac's own machines — spindle HP (and optionally a default rigidity
// rating/max RPM) looked up once per machine so the calculator can fill
// the Depth of Cut card's "Spindle Horsepower" field and rigidity dial
// automatically, the same way picking a tool preset fills in SFM/IPT.
// HP gets looked up from the manufacturer's spec sheet, not guessed.
export const MACHINES = {
  "Kitamura MyCenter HX300iF (S/N 40909)": {
    spindleHp: 20,
    maxRpm: 20000,
    source:
      "Kitamura's own HMC brochure (covers the HX300iG/400iG, the current-gen version of this older iF model, same 300-class #40-taper frame — the exact iF-era spec sheet for this serial wasn't found online). This model's spindle comes in two options: 20-15,000 RPM standard (13kW/18HP 15-min peak, 7.5kW/10HP continuous) or the 20-20,000 RPM 'Supercell' option (22kW/30HP 15-min peak, 15kW/20HP continuous). Isaac confirmed his machine's max spindle speed is 20,000 RPM, so this uses that option's 20HP CONTINUOUS rating (not the 30HP 15-min peak rating) -- continuous is the right number for a sustained roughing cut, not a brief spike.",
  },
};

export function nearestChartDiameter(chart, diameter) {
  const sizes = Object.keys(chart).map(Number);
  if (!diameter || !sizes.length) return sizes[0];
  return sizes.reduce((best, d) => (Math.abs(d - diameter) < Math.abs(best - diameter) ? d : best), sizes[0]);
}
