export interface BemtInputParams {
  rpm: number; // Rotor RPM (2500 - 9500)
  bladePitchDeg: number; // Geometric blade pitch β at 0.75R (8° - 28°)
  altitudeM: number; // Barometric altitude h (0 m Sea Level to 4000 m Ladakh/Himalayan)
  airspeedMs: number; // Forward / axial inflow velocity V (0 - 28 m/s)
  diameterM?: number; // Rotor diameter D (default 0.45 m / 18-inch tactical prop)
  batteryCapacityMah?: number; // Pack capacity for RUFT discharge curve
  currentSocPct?: number; // Current battery SoC %
}

export interface BemtCurvePoint {
  J: number; // Advance Ratio J = V / (n * D)
  Ct: number; // Thrust Coefficient C_T
  Cp: number; // Power Coefficient C_P
  etaP: number; // Propulsive Efficiency η_p = J * C_T / C_P (0 - 1)
  etaPct: number; // Percentage for plotting (0 - 100%)
}

export interface RuftDischargePoint {
  minute: number;
  socCurrentAltPct: number;
  socSeaLevelPct: number;
  voltageCurrentAltV: number;
}

export interface BemtPerformanceOutput {
  airDensityKgM3: number; // ρ(h) via ISA
  densityRatioPct: number; // ρ(h) / ρ0 * 100
  tipSpeedMs: number;
  tipMach: number;
  operatingJ: number;
  operatingCt: number;
  operatingCp: number;
  operatingEtaPct: number;
  singleRotorThrustN: number;
  quadTotalThrustN: number;
  quadMechanicalPowerW: number;
  quadElectricalPowerW: number;
  seaLevelElectricalPowerW: number;
  ruftMinutes: number;
  seaLevelRuftMinutes: number;
  highAltEndurancePenaltyPct: number;
  curve: BemtCurvePoint[];
  ruftCurve: RuftDischargePoint[];
}

const RHO_SEA_LEVEL = 1.225; // kg/m³

/**
 * International Standard Atmosphere (ISA) air density ρ(h)
 * Valid across 0 m (Bengaluru/Sea Level) to 4,000+ m (Ladakh / Himalayan Test Range).
 */
export function computeIsaAirDensity(altitudeM: number): number {
  const h = Math.max(0, Math.min(8000, altitudeM));
  const tempRatio = 1 - 2.25577e-5 * h;
  return RHO_SEA_LEVEL * Math.pow(tempRatio, 4.25588);
}

/**
 * Speed of sound a(h) in ISA for rotor tip Mach number check.
 */
function computeSpeedOfSound(altitudeM: number): number {
  const tempK = 288.15 - 0.0065 * Math.max(0, altitudeM);
  return Math.sqrt(1.4 * 287.05 * tempK);
}

/**
 * Blade-Element Momentum Theory (BEMT) analytical propeller aerodynamic kernel
 * aligned with IIT Ropar / MUSE Lab rotor characterization & ISL Sub-Project 2a.
 */
export function evaluateBemtPoint(J: number, bladePitchDeg: number): { Ct: number; Cp: number; etaP: number } {
  const betaRad = (bladePitchDeg * Math.PI) / 180;
  // Pitch-to-diameter ratio P/D = 0.75 * pi * tan(beta)
  const pitchRatio = 0.75 * Math.PI * Math.tan(betaRad);
  const jZeroThrust = Math.max(0.28, pitchRatio * 1.08);

  // Static thrust coefficient scales with solidity & blade pitch up to stall onset (~25 deg)
  const stallFactor = bladePitchDeg > 23 ? Math.max(0.72, 1 - (bladePitchDeg - 23) * 0.032) : 1.0;
  const ct0 = (0.042 + 0.0052 * bladePitchDeg) * stallFactor;

  const normJ = Math.max(0, J / jZeroThrust);
  const rawCt = ct0 * (1 - 0.88 * Math.pow(normJ, 1.55) - 0.12 * normJ);
  const Ct = Math.max(0, rawCt);

  // Power coefficient = induced power + profile drag (Cd0 increases past blade stall)
  const cd0Profile = 0.011 + Math.max(0, bladePitchDeg - 18) * 0.0014;
  const cp0 = ct0 * (0.28 + 0.014 * bladePitchDeg) + cd0Profile;
  const rawCp = cp0 * (1 - 0.58 * Math.pow(normJ, 2.05) + 0.14 * normJ * (1 - normJ));
  const Cp = Math.max(0.008, rawCp);

  const etaP = Ct > 0 && J > 0 ? Math.min(0.86, Math.max(0, (J * Ct) / Cp)) : 0;
  return {
    Ct: Number(Ct.toFixed(4)),
    Cp: Number(Cp.toFixed(4)),
    etaP: Number(etaP.toFixed(4)),
  };
}

export function computeBemtAeroPerformance(params: BemtInputParams): BemtPerformanceOutput {
  const D = params.diameterM ?? 0.45;
  const nRps = Math.max(20, params.rpm / 60);
  const rho = computeIsaAirDensity(params.altitudeM);
  const speedOfSound = computeSpeedOfSound(params.altitudeM);

  const operatingJ = Number((params.airspeedMs / (nRps * D)).toFixed(3));
  const op = evaluateBemtPoint(operatingJ, params.bladePitchDeg);

  // T = ρ n² D⁴ C_T , P = ρ n³ D⁵ C_P
  const singleRotorThrustN = rho * nRps * nRps * Math.pow(D, 4) * op.Ct;
  const quadTotalThrustN = singleRotorThrustN * 4;
  const singleMechPowerW = rho * Math.pow(nRps, 3) * Math.pow(D, 5) * op.Cp;
  const quadMechanicalPowerW = singleMechPowerW * 4;

  // At high altitude (lower ρ), maintaining constant hover lift requires higher induced power scaling ~ sqrt(ρ0 / ρ)
  const altitudePowerMultiplier = Math.sqrt(RHO_SEA_LEVEL / rho);
  const escMotorEfficiency = 0.84;
  const quadElectricalPowerW = (quadMechanicalPowerW * altitudePowerMultiplier) / escMotorEfficiency + 28;
  const seaLevelElectricalPowerW = quadMechanicalPowerW / escMotorEfficiency + 28;

  // Remaining Useful Flight Time (RUFT) via Peukert-corrected 6S LiPo discharge model (ISL Sub-Project 2a)
  const capMah = params.batteryCapacityMah ?? 8200;
  const startSoc = Math.max(10, Math.min(100, params.currentSocPct ?? 92));
  const nominalPackV = 22.2;
  const usableEnergyWh = (capMah / 1000) * nominalPackV * (Math.max(0, startSoc - 10) / 100);

  const peukertExp = 1.07;
  const curA = quadElectricalPowerW / nominalPackV;
  const slA = seaLevelElectricalPowerW / nominalPackV;
  const peukertLossCur = Math.pow(Math.max(1, curA / 15), peukertExp - 1);
  const peukertLossSl = Math.pow(Math.max(1, slA / 15), peukertExp - 1);

  const ruftMinutes = Math.max(2.5, Math.min(65, (usableEnergyWh / Math.max(40, quadElectricalPowerW * peukertLossCur)) * 60));
  const seaLevelRuftMinutes = Math.max(
    2.5,
    Math.min(65, (usableEnergyWh / Math.max(40, seaLevelElectricalPowerW * peukertLossSl)) * 60)
  );
  const highAltEndurancePenaltyPct = Number(
    Math.max(0, ((seaLevelRuftMinutes - ruftMinutes) / Math.max(1, seaLevelRuftMinutes)) * 100).toFixed(1)
  );

  // Sweep Advance Ratio J from 0.00 to 1.25 for performance map
  const curve: BemtCurvePoint[] = [];
  for (let i = 0; i <= 25; i++) {
    const jVal = Number((i * 0.05).toFixed(2));
    const pt = evaluateBemtPoint(jVal, params.bladePitchDeg);
    curve.push({
      J: jVal,
      Ct: pt.Ct,
      Cp: pt.Cp,
      etaP: pt.etaP,
      etaPct: Number((pt.etaP * 100).toFixed(1)),
    });
  }

  // Generate RUFT discharge curves over time
  const maxMin = Math.ceil(Math.max(ruftMinutes, seaLevelRuftMinutes, 20));
  const ruftCurve: RuftDischargePoint[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const minute = Number(((i / steps) * maxMin).toFixed(1));
    const drainCur = (minute / ruftMinutes) * (startSoc - 10);
    const drainSl = (minute / seaLevelRuftMinutes) * (startSoc - 10);
    const socCurrentAltPct = Number(Math.max(5, startSoc - drainCur).toFixed(1));
    const socSeaLevelPct = Number(Math.max(5, startSoc - drainSl).toFixed(1));
    const sag = Math.min(1.4, curA * 0.015);
    const voltageCurrentAltV = Number(Math.max(19.2, 20.1 + (socCurrentAltPct / 100) * 5.0 - sag).toFixed(2));
    ruftCurve.push({
      minute,
      socCurrentAltPct,
      socSeaLevelPct,
      voltageCurrentAltV,
    });
  }

  const tipSpeedMs = Math.PI * D * nRps;
  const tipMach = tipSpeedMs / speedOfSound;

  return {
    airDensityKgM3: Number(rho.toFixed(3)),
    densityRatioPct: Number(((rho / RHO_SEA_LEVEL) * 100).toFixed(1)),
    tipSpeedMs: Number(tipSpeedMs.toFixed(1)),
    tipMach: Number(tipMach.toFixed(3)),
    operatingJ,
    operatingCt: op.Ct,
    operatingCp: op.Cp,
    operatingEtaPct: Number((op.etaP * 100).toFixed(1)),
    singleRotorThrustN: Number(singleRotorThrustN.toFixed(2)),
    quadTotalThrustN: Number(quadTotalThrustN.toFixed(1)),
    quadMechanicalPowerW: Number(quadMechanicalPowerW.toFixed(0)),
    quadElectricalPowerW: Number(quadElectricalPowerW.toFixed(0)),
    seaLevelElectricalPowerW: Number(seaLevelElectricalPowerW.toFixed(0)),
    ruftMinutes: Number(ruftMinutes.toFixed(1)),
    seaLevelRuftMinutes: Number(seaLevelRuftMinutes.toFixed(1)),
    highAltEndurancePenaltyPct,
    curve,
    ruftCurve,
  };
}
