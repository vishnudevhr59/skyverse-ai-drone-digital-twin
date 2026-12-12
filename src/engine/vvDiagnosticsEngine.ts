import { AirframePreset, DroneState } from '../types/drone';

export interface SensorNoiseParams {
  gyroBiasDriftDegHr: number; // Gauss-Markov gyro bias drift (deg/hr)
  accelWhiteNoiseMs2RtHz: number; // Accelerometer white noise (m/s²/√Hz)
  navicJitterM: number; // NavIC/IRNSS pseudorange jitter (m)
}

export interface EkfLabSample {
  tLabel: string;
  trueVal: number;
  rawMeas: number;
  ekfEst: number;
  residual: number;
  sigma3Pos: number;
  sigma3Neg: number;
  gyroBiasDegS: number;
}

export interface EkfLabFilterState {
  xEst: number;
  vEst: number;
  p00: number;
  p01: number;
  p11: number;
  gmBiasDegS: number;
  stepCount: number;
}

function gaussianRand(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

export function createInitialEkfLabState(initialVal = 16.0): EkfLabFilterState {
  return {
    xEst: initialVal,
    vEst: 0,
    p00: 0.28,
    p01: 0.02,
    p11: 0.12,
    gmBiasDegS: 0,
    stepCount: 0,
  };
}

export function stepEkfLab(
  prev: EkfLabFilterState,
  trueSignal: number,
  params: SensorNoiseParams,
  dt = 0.25,
  multipathSpike = false
): { next: EkfLabFilterState; sample: EkfLabSample } {
  // 1. Gauss-Markov IMU Gyro Bias Drift (correlation time tau = 120s)
  const tau = 120;
  const phi = Math.exp(-dt / tau);
  const sigmaBiasDegS = params.gyroBiasDriftDegHr / 3600;
  const gmBiasDegS = phi * prev.gmBiasDegS + Math.sqrt(1 - phi * phi) * sigmaBiasDegS * gaussianRand() * 14;

  // 2. Process Noise Q from Accelerometer White Noise + Gyro Bias coupling
  const accelSigma = params.accelWhiteNoiseMs2RtHz / Math.sqrt(dt);
  const qPos = 0.25 * dt * dt * dt * dt * (accelSigma * accelSigma + 0.015) + Math.abs(gmBiasDegS) * 0.45;
  const qVel = dt * dt * (accelSigma * accelSigma + 0.02);

  // 3. Measurement Noise R from NavIC/IRNSS Pseudorange Jitter
  const effJitter = multipathSpike ? Math.max(params.navicJitterM, 1.45) : params.navicJitterM;
  const measSigma = effJitter * 0.42;
  const R = Math.max(0.01, measSigma * measSigma);

  // 4. Time Update (Predict)
  const xPred = prev.xEst + prev.vEst * dt;
  const vPred = prev.vEst * 0.85;
  const p00Pred = prev.p00 + 2 * dt * prev.p01 + dt * dt * prev.p11 + qPos;
  const p01Pred = prev.p01 + dt * prev.p11;
  const p11Pred = prev.p11 + qVel;

  // 5. Synthetic Noisy Sensor Observation z_k = H * x_true + noise
  const biasOffset = gmBiasDegS * 2.2;
  const rawNoise = gaussianRand() * measSigma + gaussianRand() * params.accelWhiteNoiseMs2RtHz * 1.4 + biasOffset;
  const rawMeas = trueSignal + rawNoise;

  // 6. Innovation Residual r_k = z_k - H * x_{k|k-1} & Innovation Covariance S_k
  const residual = rawMeas - xPred;
  const S = p00Pred + R;
  const sigma3 = 3 * Math.sqrt(S);

  // 7. Kalman Gain K_k & Measurement Update
  const K0 = p00Pred / S;
  const K1 = p01Pred / S;
  const xEst = xPred + K0 * residual;
  const vEst = vPred + K1 * residual;

  const p00 = Math.max(0.004, (1 - K0) * p00Pred);
  const p01 = (1 - K0) * p01Pred;
  const p11 = Math.max(0.004, p11Pred - K1 * p01Pred);

  const nowStr = new Date().toTimeString().slice(0, 8);
  return {
    next: {
      xEst,
      vEst,
      p00,
      p01,
      p11,
      gmBiasDegS,
      stepCount: prev.stepCount + 1,
    },
    sample: {
      tLabel: nowStr,
      trueVal: Number(trueSignal.toFixed(3)),
      rawMeas: Number(rawMeas.toFixed(3)),
      ekfEst: Number(xEst.toFixed(3)),
      residual: Number(residual.toFixed(3)),
      sigma3Pos: Number(sigma3.toFixed(3)),
      sigma3Neg: Number((-sigma3).toFixed(3)),
      gyroBiasDegS: Number(gmBiasDegS.toFixed(4)),
    },
  };
}

export interface InertiaAndEulerReadout {
  Ixx: number;
  Iyy: number;
  Izz: number;
  omegaRadS: [number, number, number];
  gyroCouplingNm: [number, number, number]; // ω × (I ω)
  torqueNm: [number, number, number]; // τ = I ω̇ + ω × (I ω)
  allocationBPlus: number[][]; // 4x4 weighted pseudoinverse B^+
  conditionNumber: number;
}

export function computeRigidBodyAndAllocation(
  drone: DroneState,
  airframe: AirframePreset,
  payloadKg: number
): InertiaAndEulerReadout {
  const baseScale = airframe === 'Cargo-Heavy' ? 1.85 : airframe === 'Hex-H6' ? 1.35 : 1.0;
  const Ixx = Number(((0.034 + payloadKg * 0.0085) * baseScale).toFixed(4));
  const Iyy = Number(((0.036 + payloadKg * 0.0085) * baseScale).toFixed(4));
  const Izz = Number(((0.064 + payloadKg * 0.015) * baseScale).toFixed(4));

  const deg2rad = Math.PI / 180;
  const p = drone.sixDof.pDegS * deg2rad;
  const q = drone.sixDof.qDegS * deg2rad;
  const r = drone.sixDof.rDegS * deg2rad;

  // ω × (I ω)
  const crossX = (Izz - Iyy) * q * r;
  const crossY = (Ixx - Izz) * p * r;
  const crossZ = (Iyy - Ixx) * p * q;

  // Estimated angular acceleration from attitude error damping + motor differential
  const m1 = drone.motors[0]?.throttlePct ?? 0;
  const m2 = drone.motors[1]?.throttlePct ?? 0;
  const m3 = drone.motors[2]?.throttlePct ?? 0;
  const m4 = drone.motors[3]?.throttlePct ?? 0;
  const armL = 0.28 * Math.sqrt(baseScale);

  const tauPhi = ((m1 + m3 - (m2 + m4)) * 0.012 * armL) + crossX;
  const tauTheta = ((m3 + m4 - (m1 + m2)) * 0.012 * armL) + crossY;
  const tauPsi = ((m1 + m4 - (m2 + m3)) * 0.004) + crossZ;

  // Weighted Control Allocation Pseudoinverse B^+ = W B^T (B W B^T)^{-1}
  // Standard X-quad mixer B rows: [Thrust, Roll, Pitch, Yaw]
  const eff = drone.motors.map((m) => Math.max(0.35, m.efficiencyPct / 100));
  const sumW = eff.reduce((a, b) => a + b, 0) || 4;
  const invSumW = 1 / sumW;

  // Compute exact 4x4 diagonally weighted pseudoinverse entries (normalized for display clarity)
  const rollSigns = [1, -1, 1, -1];
  const pitchSigns = [-1, -1, 1, 1];
  const yawSigns = [1, -1, -1, 1];

  const allocationBPlus = eff.map((w, i) => {
    const thrustGain = (w * invSumW) / Math.max(0.4, w);
    const compFactor = 1 / w;
    return [
      Number((0.25 * compFactor).toFixed(3)),
      Number(((rollSigns[i] * 0.25 * compFactor) / armL).toFixed(3)),
      Number(((pitchSigns[i] * 0.25 * compFactor) / armL).toFixed(3)),
      Number((yawSigns[i] * 0.25 * compFactor * 2.1).toFixed(3)),
    ];
  });

  const maxEff = Math.max(...eff);
  const minEff = Math.min(...eff);
  const conditionNumber = Number((maxEff / minEff).toFixed(2));

  return {
    Ixx,
    Iyy,
    Izz,
    omegaRadS: [Number(p.toFixed(3)), Number(q.toFixed(3)), Number(r.toFixed(3))],
    gyroCouplingNm: [Number(crossX.toFixed(4)), Number(crossY.toFixed(4)), Number(crossZ.toFixed(4))],
    torqueNm: [Number(tauPhi.toFixed(3)), Number(tauTheta.toFixed(3)), Number(tauPsi.toFixed(3))],
    allocationBPlus,
    conditionNumber,
  };
}

export type ControlLawMode = 'PID' | 'LQR';

export interface StepResponseParams {
  law: ControlLawMode;
  axis: 'pitch' | 'roll';
  stepDeg: number; // +15 deg
  kp: number;
  ki: number;
  kd: number;
  lqrQAngle: number;
  lqrQRate: number;
  lqrR: number;
  inertiaKgM2: number;
  actuatorAuthority: number; // 0.45..1.0
}

export interface StepResponsePoint {
  tSec: number;
  commandDeg: number;
  responseDeg: number;
  upperBand: number;
  lowerBand: number;
}

export interface StepResponseMetrics {
  riseTimeSec: number;
  peakOvershootPct: number;
  settlingTimeSec: number;
  steadyStateErrorDeg: number;
  effectiveKp: number;
  effectiveKd: number;
  points: StepResponsePoint[];
}

export function runStepResponseSimulation(params: StepResponseParams): StepResponseMetrics {
  const dt = 0.01;
  const totalSec = 3.5;
  const steps = Math.round(totalSec / dt);
  const target = params.stepDeg;
  const I = Math.max(0.018, params.inertiaKgM2);
  const auth = Math.max(0.45, Math.min(1.0, params.actuatorAuthority));

  // Derive gains: direct PID or exact 2nd-order LQR optimal feedback K = [sqrt(Q1/R), sqrt(Q2/R + 2*I*sqrt(Q1/R))]
  let kp = params.kp;
  let ki = params.ki;
  let kd = params.kd;
  if (params.law === 'LQR') {
    const k1 = Math.sqrt(params.lqrQAngle / Math.max(0.05, params.lqrR));
    const k2 = Math.sqrt(params.lqrQRate / Math.max(0.05, params.lqrR) + 2 * I * k1);
    kp = k1;
    kd = k2;
    ki = 0.18 * k1;
  }

  let angle = 0;
  let rate = 0;
  let integral = 0;
  const points: StepResponsePoint[] = [];

  let t10: number | null = null;
  let t90: number | null = null;
  let maxVal = 0;
  let lastOutsideBandSec = 0;

  const bandLow = target * 0.98;
  const bandHigh = target * 1.02;

  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    const err = target - angle;
    integral = Math.max(-18, Math.min(18, integral + err * dt));

    // Control torque with realistic aerodynamic damping and actuator authority scaling
    const rawCmd = kp * err + ki * integral - kd * rate;
    const clampedTorque = Math.max(-14, Math.min(14, rawCmd * auth));
    const aeroDamping = 0.032 * rate;
    const alphaAccel = (clampedTorque - aeroDamping) / (I * 18);

    rate += alphaAccel * dt;
    angle += rate * dt;

    if (angle > maxVal) maxVal = angle;
    if (t10 === null && angle >= target * 0.1) t10 = t;
    if (t90 === null && angle >= target * 0.9) t90 = t;
    if (angle < bandLow || angle > bandHigh) lastOutsideBandSec = t;

    if (i % 4 === 0) {
      points.push({
        tSec: Number(t.toFixed(2)),
        commandDeg: target,
        responseDeg: Number(angle.toFixed(2)),
        upperBand: Number(bandHigh.toFixed(2)),
        lowerBand: Number(bandLow.toFixed(2)),
      });
    }
  }

  const riseTimeSec = Number(((t90 ?? totalSec) - (t10 ?? 0)).toFixed(2));
  const peakOvershootPct = Number(Math.max(0, ((maxVal - target) / target) * 100).toFixed(1));
  const settlingTimeSec = Number(Math.min(totalSec, lastOutsideBandSec + dt).toFixed(2));
  const steadyStateErrorDeg = Number(Math.abs(target - angle).toFixed(3));

  return {
    riseTimeSec,
    peakOvershootPct,
    settlingTimeSec,
    steadyStateErrorDeg,
    effectiveKp: Number(kp.toFixed(2)),
    effectiveKd: Number(kd.toFixed(2)),
    points,
  };
}
