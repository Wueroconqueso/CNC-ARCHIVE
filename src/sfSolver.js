// Two real machining equations, solved for whichever variable is missing.
// Equation A: RPM = SFM * 12 / (pi * Diameter)
// Equation B: IPM = RPM * IPT * Flutes
// Given any subset of {diameter, flutes, sfm, rpm, ipt, ipm}, fill in the
// rest wherever exactly one unknown remains in an equation. Runs a few
// passes since solving one equation can unlock the other (they share RPM).
const K = 12 / Math.PI; // 3.8197

export function solveSpeedsAndFeeds(known) {
  const v = { ...known };

  for (let pass = 0; pass < 4; pass++) {
    // Equation A: rpm = sfm * K / diameter
    if (v.rpm == null && v.sfm != null && v.diameter) {
      v.rpm = (v.sfm * K) / v.diameter;
    } else if (v.sfm == null && v.rpm != null && v.diameter) {
      v.sfm = (v.rpm * v.diameter) / K;
    } else if (v.diameter == null && v.sfm != null && v.rpm) {
      v.diameter = (v.sfm * K) / v.rpm;
    }

    // Equation B: ipm = rpm * ipt * flutes
    if (v.ipm == null && v.rpm != null && v.ipt != null && v.flutes) {
      v.ipm = v.rpm * v.ipt * v.flutes;
    } else if (v.ipt == null && v.ipm != null && v.rpm && v.flutes) {
      v.ipt = v.ipm / (v.rpm * v.flutes);
    } else if (v.rpm == null && v.ipm != null && v.ipt && v.flutes) {
      v.rpm = v.ipm / (v.ipt * v.flutes);
    } else if (v.flutes == null && v.ipm != null && v.rpm && v.ipt) {
      v.flutes = v.ipm / (v.rpm * v.ipt);
    }
  }

  return v;
}

// Standard radial chip-thinning formula: at full-diameter (50% of D) radial
// engagement, programmed chip load == actual chip thickness. Below that,
// the real chip is thinner than programmed, so feed can be increased to
// still hit the target chip thickness.
export function chipThinningFactor(rdoc, diameter) {
  if (!rdoc || !diameter || rdoc <= 0 || rdoc > diameter) return null;
  const term = 1 - (1 - (2 * rdoc) / diameter) ** 2;
  if (term <= 0) return null;
  return 1 / Math.sqrt(term);
}

// Material Removal Rate: axial depth x radial depth x feed rate (in³/min).
export function materialRemovalRate(adoc, rdoc, ipm) {
  if (!adoc || !rdoc || !ipm || adoc <= 0 || rdoc <= 0 || ipm <= 0) return null;
  return adoc * rdoc * ipm;
}

// Required horsepower: Machinery's Handbook convention. unitPower (Kp) is
// the HP needed to remove 1 in³/min of a given material at full spindle
// efficiency; dividing by efficiency gives the HP the MOTOR actually needs
// to deliver (belts/gears/bearings all take a cut before power reaches the
// cutter).
export function requiredHorsepower(mrr, unitPower, efficiency) {
  if (!mrr || !unitPower || !efficiency || mrr <= 0 || unitPower <= 0 || efficiency <= 0) return null;
  const atCutter = mrr * unitPower;
  return { atCutter, atMotor: atCutter / efficiency };
}

// Exact scallop (cusp) height left between adjacent passes of a radiused
// (ball nose or corner-radius) tool: h = R - sqrt(R^2 - (stepover/2)^2).
// A commonly-copied approximation (stepover^2 / (2*diameter)) is off by 2x —
// this is the real geometry, not that shortcut.
export function scallopHeight(radius, stepover) {
  if (!radius || !stepover || radius <= 0 || stepover <= 0 || stepover > 2 * radius) return null;
  return radius - Math.sqrt(radius ** 2 - (stepover / 2) ** 2);
}

// Machine rigidity -> SFM multiplier. Garr's own Technical Advisor
// calculator has a 1-10 rigidity slider that measurably changes its SFM
// output; sampled directly against it (2026-11-29) on a 1/2" 5FL TISINOS
// tool, 303 stainless, Full Slot: r=1 gave 188 SFM, r=5 (the default every
// preset here was pulled at) gave 241 SFM, r=10 gave 272 SFM. Linearly
// interpolated between those three real anchor points, not invented.
export function rigidityMultiplier(rigidity) {
  const r = Math.max(1, Math.min(10, rigidity));
  if (r <= 5) return 0.78 + ((r - 1) / 4) * (1.0 - 0.78);
  return 1.0 + ((r - 5) / 5) * (1.129 - 1.0);
}
