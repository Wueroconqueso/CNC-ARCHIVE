import { useEffect, useMemo, useState } from "react";
import {
  WORKPIECE_MATERIALS,
  TOOL_MATERIALS,
  COATINGS,
  OPERATIONS,
  TOOL_PRESETS,
  MACHINES,
  SPINDLE_EFFICIENCY,
  nearestChartDiameter,
} from "../data/speedFeedData";
import {
  solveSpeedsAndFeeds,
  chipThinningFactor,
  materialRemovalRate,
  requiredHorsepower,
  scallopHeight,
  rigidityMultiplier,
} from "../sfSolver";
import { colors } from "../theme";

const BRANDS = [...new Set(TOOL_PRESETS.filter((p) => p.brand).map((p) => p.brand))];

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

function numOrNull(s) {
  if (s === undefined || s === null || s === "") return null;
  const n = parseFloat(s);
  return Number.isNaN(n) ? null : n;
}

function fmt(n, digits = 0) {
  return n == null ? "" : n.toFixed(digits);
}

const inputStyle = {
  width: "100%",
  padding: 8,
  borderRadius: 6,
  border: `1px solid ${colors.border}`,
  fontSize: 14,
  boxSizing: "border-box",
  background: colors.bg,
  color: colors.textPrimary,
};
const labelStyle = { display: "block", fontSize: 13, color: colors.textSecondary, marginBottom: 4, marginTop: 12 };
const cardStyle = { flex: "1 1 280px", background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: 8, padding: 16, color: colors.textPrimary };
const hintStyle = { fontSize: 12, color: colors.textSecondary, marginTop: 4 };

export default function SpeedFeedTab() {
  const [brand, setBrand] = useState("custom");
  const [presetId, setPresetId] = useState("custom");
  const [diameter, setDiameter] = useState("0.5");
  const [flutes, setFlutes] = useState("2");
  const [toolMaterial, setToolMaterial] = useState("Carbide");
  const [coating, setCoating] = useState("Uncoated");
  const [workpieceMaterial, setWorkpieceMaterial] = useState("Aluminum (6061 / wrought)");
  const [sfmInput, setSfmInput] = useState("");
  const [iptInput, setIptInput] = useState("");
  const [rpmInput, setRpmInput] = useState("");
  const [ipmInput, setIpmInput] = useState("");
  const [operation, setOperation] = useState("Slotting");
  const [rdoc, setRdoc] = useState("");
  const [adoc, setAdoc] = useState("");
  const [aggression, setAggression] = useState(0.5); // 0 = most conservative, 1 = most aggressive
  const [spindleHp, setSpindleHp] = useState("");
  const [toolTip, setToolTip] = useState("Square End");
  const [cornerRadius, setCornerRadius] = useState("");
  const [rigidity, setRigidity] = useState(5); // 1-10, matches Garr's own Technical Advisor slider
  const [machineName, setMachineName] = useState("");

  function handleMachineChange(name) {
    setMachineName(name);
    const m = MACHINES[name];
    if (!m) return;
    if (m.spindleHp != null) setSpindleHp(String(m.spindleHp));
    if (m.rigidity != null) setRigidity(m.rigidity);
  }

  const preset = TOOL_PRESETS.find((p) => p.id === presetId) || TOOL_PRESETS[0];
  const presetsForBrand = TOOL_PRESETS.filter((p) => p.brand === brand);

  function handlePresetChange(id) {
    setPresetId(id);
    const p = TOOL_PRESETS.find((x) => x.id === id);
    if (!p) return;
    if (p.toolMaterial) setToolMaterial(p.toolMaterial);
    if (p.coating) setCoating(p.coating);
    if (p.flutes) setFlutes(String(p.flutes));
    if (p.workpieceMaterial) setWorkpieceMaterial(p.workpieceMaterial);
    if (p.operation) setOperation(p.operation);
  }

  function handleBrandChange(newBrand) {
    setBrand(newBrand);
    if (newBrand === "custom") {
      handlePresetChange("custom");
      return;
    }
    const first = TOOL_PRESETS.find((p) => p.brand === newBrand);
    if (first) handlePresetChange(first.id);
  }

  // What SFM/IPT to suggest, given the current tool + material setup.
  const suggestion = useMemo(() => {
    const d = numOrNull(diameter);
    if (preset.chart) {
      const nearest = nearestChartDiameter(preset.chart, d || Object.keys(preset.chart).map(Number)[0]);
      const point = preset.chart[nearest];
      return {
        sfm: point.sfm,
        ipt: point.ipt,
        flutes: point.flutes,
        sfmRange: null,
        iptRange: null,
        note: `Exact published value for ${FRACTION_LABELS[nearest] || nearest}" dia — ${preset.source}`,
      };
    }
    const mat = WORKPIECE_MATERIALS[workpieceMaterial];
    const mult = TOOL_MATERIALS[toolMaterial].sfmMultiplier * COATINGS[coating].sfmMultiplier;
    const sfmRange = [mat.sfm[0] * mult, mat.sfm[1] * mult];
    const iptRange = mat.ipt;
    const note = preset.id !== "custom" && preset.source ? preset.source : null;
    return {
      sfm: (sfmRange[0] + sfmRange[1]) / 2,
      ipt: (iptRange[0] + iptRange[1]) / 2,
      sfmRange,
      iptRange,
      note,
    };
  }, [preset, diameter, workpieceMaterial, toolMaterial, coating]);

  // The dial moves the suggested SFM/IPT between conservative and aggressive.
  // A real published range (manual material pick) gets dialed across its own
  // low-high span. A manufacturer chart only gives one exact number, so it
  // gets a ±20% band around that number instead — the same convention Garr's
  // own calculator uses for its "Finetune Results" sliders.
  const AGGRESSION_BAND = 0.2;
  const opMultiplier = OPERATIONS[operation]?.sfmMultiplier ?? 1.0;
  const rigidityMult = rigidityMultiplier(rigidity);
  const dialed = useMemo(() => {
    const lerp = (lo, hi) => lo + (hi - lo) * aggression;
    if (suggestion.sfmRange) {
      return {
        sfm: lerp(suggestion.sfmRange[0], suggestion.sfmRange[1]) * opMultiplier * rigidityMult,
        ipt: lerp(suggestion.iptRange[0], suggestion.iptRange[1]),
        hasRealRange: true,
      };
    }
    const factor = 1 - AGGRESSION_BAND + 2 * AGGRESSION_BAND * aggression; // 0.8x .. 1.2x
    return {
      sfm: suggestion.sfm * factor * opMultiplier * rigidityMult,
      ipt: suggestion.ipt * factor,
      hasRealRange: false,
    };
  }, [suggestion, aggression, opMultiplier, rigidityMult]);

  // Garr's chart recommends a different flute count depending on diameter
  // (3FL under 5/16", 5FL at 5/16" and up) — keep it in sync as the user
  // changes diameter while this preset is active.
  useEffect(() => {
    if (suggestion.flutes != null) setFlutes(String(suggestion.flutes));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggestion.flutes]);

  const d = numOrNull(diameter);
  const rdocVal = numOrNull(rdoc);
  const adocVal = numOrNull(adoc);
  // Chip thinning only depends on RDOC + diameter, so it's safe to fold
  // straight into the IPT the solver uses — RDOC then drives the Results
  // feed rate automatically instead of sitting in its own separate note.
  const thinningFactor = chipThinningFactor(rdocVal, d);

  // Scallop height: RDOC doubles as "stepover" for a radiused tool here,
  // consistent with how it's already used as radial engagement elsewhere.
  const effectiveRadius = toolTip === "Ball Nose" ? (d ? d / 2 : null) : toolTip === "Corner Radius" ? numOrNull(cornerRadius) : null;
  const scallop = effectiveRadius != null ? scallopHeight(effectiveRadius, rdocVal) : null;

  const solved = useMemo(() => {
    const baseIpt = numOrNull(iptInput) ?? dialed.ipt;
    const effectiveIpt = thinningFactor && baseIpt != null ? baseIpt * thinningFactor : baseIpt;
    const knowns = {
      diameter: d,
      flutes: numOrNull(flutes),
      sfm: numOrNull(sfmInput) ?? dialed.sfm,
      rpm: numOrNull(rpmInput),
      ipt: effectiveIpt,
      ipm: numOrNull(ipmInput),
    };
    return solveSpeedsAndFeeds(knowns);
  }, [d, flutes, sfmInput, rpmInput, iptInput, ipmInput, dialed, thinningFactor]);

  const opSuggestion = OPERATIONS[operation];
  const baseIptForDisplay = numOrNull(iptInput) ?? dialed.ipt;

  const workpieceData = WORKPIECE_MATERIALS[workpieceMaterial];
  const mrr = materialRemovalRate(adocVal, rdocVal, solved.ipm);
  const hp = mrr != null && workpieceData?.unitPower ? requiredHorsepower(mrr, workpieceData.unitPower, SPINDLE_EFFICIENCY) : null;
  const spindleHpVal = numOrNull(spindleHp);
  const hpWarning = hp != null && spindleHpVal != null && hp.atMotor > spindleHpVal;

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: "bold", marginBottom: 4 }}>Speed & Feed Calculator</h1>
      <p style={{ color: colors.textSecondary, marginBottom: 24 }}>
        Fill in whatever you know — tool, material, or the numbers themselves — and it'll work out the rest.
        Everything here is a starting point; always sanity-check against the cut.
      </p>

      <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
        {/* TOOL CARD */}
        <div style={cardStyle}>
          <h3 style={{ marginTop: 0 }}>Tool</h3>

          <label style={labelStyle}>Common Tool Preset — Brand</label>
          <select value={brand} onChange={(e) => handleBrandChange(e.target.value)} style={inputStyle}>
            <option value="custom">— Custom (no preset) —</option>
            {BRANDS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          {brand !== "custom" && (
            <>
              <label style={labelStyle}>Material Being Cut</label>
              <select value={presetId} onChange={(e) => handlePresetChange(e.target.value)} style={inputStyle}>
                {presetsForBrand.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.materialLabel || p.label}
                  </option>
                ))}
              </select>
            </>
          )}

          <label style={labelStyle}>Tool Diameter (in)</label>
          <input type="number" step="0.001" value={diameter} onChange={(e) => setDiameter(e.target.value)} style={inputStyle} />
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 6 }}>
            {Object.entries(FRACTION_LABELS).map(([dec, label]) => (
              <button
                key={dec}
                onClick={() => setDiameter(dec)}
                style={{
                  fontSize: 12,
                  padding: "3px 7px",
                  borderRadius: 4,
                  border: `1px solid ${colors.border}`,
                  background: colors.bg,
                  color: colors.textPrimary,
                  cursor: "pointer",
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <label style={labelStyle}>Number of Flutes</label>
          <input type="number" step="1" value={flutes} onChange={(e) => setFlutes(e.target.value)} style={inputStyle} />

          <label style={labelStyle}>Tool Tip</label>
          <select value={toolTip} onChange={(e) => setToolTip(e.target.value)} style={inputStyle}>
            <option>Square End</option>
            <option>Corner Radius</option>
            <option>Ball Nose</option>
          </select>
          {toolTip === "Corner Radius" && (
            <>
              <label style={labelStyle}>Corner Radius (in)</label>
              <input
                type="number"
                step="0.001"
                value={cornerRadius}
                onChange={(e) => setCornerRadius(e.target.value)}
                style={inputStyle}
              />
            </>
          )}
          {toolTip === "Ball Nose" && d && <div style={hintStyle}>Ball radius = {fmt(d / 2, 4)} in (half the tool diameter)</div>}

          <label style={labelStyle}>Tool Material</label>
          <select value={toolMaterial} onChange={(e) => setToolMaterial(e.target.value)} style={inputStyle}>
            {Object.keys(TOOL_MATERIALS).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>

          <label style={labelStyle}>Tool Coating</label>
          <select value={coating} onChange={(e) => setCoating(e.target.value)} style={inputStyle}>
            {Object.keys(COATINGS).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <div style={hintStyle}>{COATINGS[coating].bestFor}</div>
          {COATINGS[coating].note && <div style={{ ...hintStyle, color: colors.warningText }}>{COATINGS[coating].note}</div>}
        </div>

        {/* CUT CARD */}
        <div style={cardStyle}>
          <h3 style={{ marginTop: 0 }}>Cut</h3>

          <label style={labelStyle}>Workpiece Material</label>
          <select value={workpieceMaterial} onChange={(e) => setWorkpieceMaterial(e.target.value)} style={inputStyle} disabled={!!preset.chart}>
            {Object.keys(WORKPIECE_MATERIALS).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>

          <label style={labelStyle}>Cutting Speed — SFM</label>
          <input
            type="number"
            step="1"
            value={sfmInput}
            onChange={(e) => setSfmInput(e.target.value)}
            placeholder={`e.g. ${fmt(dialed.sfm)} (dialed)`}
            style={inputStyle}
          />
          <div style={hintStyle}>
            {suggestion.sfmRange ? `Suggested range: ${fmt(suggestion.sfmRange[0])}–${fmt(suggestion.sfmRange[1])} SFM` : `Published: ${fmt(suggestion.sfm)} SFM`}
          </div>

          <label style={labelStyle}>Chip Load per Tooth — IPT (in)</label>
          <input
            type="number"
            step="0.0001"
            value={iptInput}
            onChange={(e) => setIptInput(e.target.value)}
            placeholder={`e.g. ${fmt(dialed.ipt, 4)} (dialed)`}
            style={inputStyle}
          />
          <div style={hintStyle}>
            {suggestion.iptRange
              ? `Suggested range: ${fmt(suggestion.iptRange[0], 4)}–${fmt(suggestion.iptRange[1], 4)} in`
              : `Published: ${fmt(suggestion.ipt, 4)} in`}
          </div>

          <label style={labelStyle}>Spindle Speed — RPM (optional, overrides SFM)</label>
          <input type="number" step="1" value={rpmInput} onChange={(e) => setRpmInput(e.target.value)} style={inputStyle} />

          <label style={labelStyle}>Feed Rate — IPM (optional, overrides IPT)</label>
          <input type="number" step="0.1" value={ipmInput} onChange={(e) => setIpmInput(e.target.value)} style={inputStyle} />

          {suggestion.note && <div style={{ ...hintStyle, marginTop: 12, borderTop: `1px solid ${colors.border}`, paddingTop: 8 }}>{suggestion.note}</div>}
        </div>

        {/* RESULTS CARD */}
        <div style={{ flex: "1 1 220px", background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: 8, padding: 16, color: colors.textPrimary }}>
          <h3 style={{ marginTop: 0 }}>Results</h3>

          <div style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: colors.textSecondary, marginBottom: 2 }}>
              <span>Conservative</span>
              <span>Aggressive</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={aggression}
              onChange={(e) => setAggression(parseFloat(e.target.value))}
              style={{ width: "100%" }}
            />
            <div style={hintStyle}>
              Dialed to {fmt(dialed.sfm)} SFM / {fmt(dialed.ipt, 4)} in/tooth —{" "}
              {dialed.hasRealRange
                ? `${Math.round(aggression * 100)}% of the way from ${fmt(suggestion.sfmRange[0])} to ${fmt(suggestion.sfmRange[1])} SFM`
                : `±20% nudge around the published ${fmt(suggestion.sfm)} SFM baseline`}
              {opMultiplier !== 1 && ` × ${opMultiplier.toFixed(2)} for ${operation} engagement`}
              {rigidityMult !== 1 && ` × ${rigidityMult.toFixed(2)} for ${rigidity}/10 rigidity`}. Used only where SFM/IPT below
              are left blank.
            </div>
          </div>

          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 13, color: colors.textSecondary }}>Spindle Speed</div>
            <div style={{ fontSize: 28, fontWeight: "bold", color: colors.gold }}>{solved.rpm ? fmt(solved.rpm) : "—"} RPM</div>
          </div>

          <div>
            <div style={{ fontSize: 13, color: colors.textSecondary }}>Feed Rate</div>
            <div style={{ fontSize: 28, fontWeight: "bold", color: colors.success }}>{solved.ipm ? fmt(solved.ipm, 2) : "—"} IPM</div>
          </div>
        </div>

        {/* DEPTH OF CUT CARD */}
        <div style={cardStyle}>
          <h3 style={{ marginTop: 0 }}>Depth of Cut (optional)</h3>

          <label style={labelStyle}>Operation</label>
          <select value={operation} onChange={(e) => setOperation(e.target.value)} style={inputStyle}>
            {Object.keys(OPERATIONS).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <div style={hintStyle}>
            Typical for this operation: Ap (axial) ~{opSuggestion.apOfD}×D, Ae (radial) ~{opSuggestion.aeOfD}×D
          </div>
          <div style={hintStyle}>
            SFM multiplier: {opSuggestion.sfmMultiplier.toFixed(2)}× vs. a full slot (lighter engagement sheds heat faster, so
            it's conventional to run it quicker — generic guidance, not manufacturer-specific).
          </div>

          <label style={labelStyle}>Machine Rigidity</label>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: colors.textSecondary, marginBottom: 2 }}>
            <span>Flexible / light-duty</span>
            <span>Rigid / production</span>
          </div>
          <input
            type="range"
            min={1}
            max={10}
            step={1}
            value={rigidity}
            onChange={(e) => setRigidity(parseInt(e.target.value, 10))}
            style={{ width: "100%" }}
          />
          <div style={hintStyle}>
            {rigidity}/10 → {rigidityMult.toFixed(2)}× SFM. Sampled directly against Garr's own Technical Advisor calculator
            (same rigidity slider, 1/2" 303 stainless test cut): 1/10 measured 0.78×, 5/10 (the default every preset here was
            pulled at) is the 1.0× baseline, 10/10 measured 1.13×. Linearly interpolated between those real points, not
            invented.
          </div>

          <label style={labelStyle}>Your Machine (optional)</label>
          <select value={machineName} onChange={(e) => handleMachineChange(e.target.value)} style={inputStyle}>
            <option value="">— Manual entry —</option>
            {Object.keys(MACHINES).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          {Object.keys(MACHINES).length === 0 && (
            <div style={hintStyle}>No machines saved yet — tell Isaac's assistant the make/model and it'll add one here.</div>
          )}
          {machineName && MACHINES[machineName]?.source && <div style={hintStyle}>{MACHINES[machineName].source}</div>}

          <label style={labelStyle}>Spindle Horsepower (optional)</label>
          <input type="number" step="0.1" value={spindleHp} onChange={(e) => setSpindleHp(e.target.value)} style={inputStyle} />
          <div style={hintStyle}>
            {machineName ? "Filled in from your saved machine — edit if needed." : "Enter your machine's rated motor HP to get a stall warning below, once ADOC/RDOC are filled in."}
          </div>

          <label style={labelStyle}>ADOC — Axial Depth of Cut (in)</label>
          <input
            type="number"
            step="0.001"
            value={adoc}
            onChange={(e) => setAdoc(e.target.value)}
            placeholder={d ? `e.g. ${fmt(opSuggestion.apOfD * d, 3)}` : ""}
            style={inputStyle}
          />
          {d && adocVal != null && <div style={hintStyle}>{fmt((adocVal / d) * 100, 0)}% of diameter</div>}

          <label style={labelStyle}>RDOC — Radial Depth of Cut (in)</label>
          <input
            type="number"
            step="0.001"
            value={rdoc}
            onChange={(e) => setRdoc(e.target.value)}
            placeholder={d ? `e.g. ${fmt(opSuggestion.aeOfD * d, 3)}` : ""}
            style={inputStyle}
          />
          {d && rdocVal != null && <div style={hintStyle}>{fmt((rdocVal / d) * 100, 0)}% of diameter</div>}

          {thinningFactor && baseIptForDisplay != null && (
            <div style={{ marginTop: 12, paddingTop: 8, borderTop: `1px solid ${colors.border}` }}>
              <div style={{ fontSize: 13, color: colors.textSecondary }}>Chip thinning — already applied to Results</div>
              <div style={{ fontSize: 13 }}>
                At that radial depth, the real chip is thinner than programmed, so the Feed Rate above has been bumped up
                ({thinningFactor.toFixed(2)}× factor: {fmt(baseIptForDisplay, 4)} → <b>{fmt(solved.ipt, 4)} in/tooth</b>) to still
                hit the target chip load.
              </div>
            </div>
          )}
          {mrr != null && (
            <div style={{ marginTop: 12, paddingTop: 8, borderTop: `1px solid ${colors.border}` }}>
              <div style={{ fontSize: 13, color: colors.textSecondary }}>Material Removal Rate</div>
              <div style={{ fontSize: 18, fontWeight: "bold" }}>{fmt(mrr, 3)} in³/min</div>
              {hp && (
                <div style={{ fontSize: 13, marginTop: 4, color: hpWarning ? colors.danger : colors.textPrimary }}>
                  Needs ~{fmt(hp.atMotor, 2)} HP at the motor ({fmt(hp.atCutter, 2)} HP at the cutter,{" "}
                  {Math.round(SPINDLE_EFFICIENCY * 100)}% spindle efficiency assumed)
                  {hpWarning && (
                    <>
                      {" "}
                      — <b>likely more than your {fmt(spindleHpVal, 1)} HP spindle can deliver. Back off depth or feed.</b>
                    </>
                  )}
                </div>
              )}
              <div style={hintStyle}>
                Unit power for {workpieceMaterial}: {workpieceData?.unitPower ?? "—"} HP/in³/min (Machinery's Handbook
                convention — representative, not exact; published figures vary roughly 2× by hardness/condition).
              </div>
            </div>
          )}

          {scallop != null && (
            <div style={{ marginTop: 12, paddingTop: 8, borderTop: `1px solid ${colors.border}` }}>
              <div style={{ fontSize: 13, color: colors.textSecondary }}>Scallop Height ({toolTip}, RDOC used as stepover)</div>
              <div style={{ fontSize: 18, fontWeight: "bold" }}>
                {fmt(scallop * 1000, 2)} thou ({fmt(scallop, 5)} in)
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
