import { getRangeConfig, WORLD_RADIUS_M, worldToGps } from '../data/worldEnvironment';
import { DGCA_AIRSPACE_ZONES } from '../data/indianAerospaceData';
import {
  DroneState,
  EnvironmentState,
  FaultInjectionState,
  FlightControlInput,
  MotorTelemetry,
  SwarmAgentState,
  SwarmFormation,
  TelemetrySample,
  UserSettings,
  Waypoint,
} from '../types/drone';
import { evaluateObstacleProximity, findNearestLandingZone } from './aiDecisionEngine';

function noise(enabled: boolean, amplitude: number): number {
  if (!enabled) return 0;
  return (Math.random() - 0.5) * 2 * amplitude;
}

export function createInitialDroneState(rangeId: EnvironmentState['testRange'] = 'CHALLAKERE_ATR'): DroneState {
  const gps = worldToGps(0, 0, rangeId);
  return {
    mode: 'STANDBY',
    armed: false,
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    pitchDeg: 0,
    rollDeg: 0,
    yawDeg: 0,
    sixDof: {
      phiDeg: 0,
      thetaDeg: 0,
      psiDeg: 0,
      pDegS: 0,
      qDegS: 0,
      rDegS: 0,
      airspeedMs: 4.8,
      groundspeedMs: 0,
      alphaDeg: 0,
      betaDeg: 0,
    },
    ekf: {
      posInnovationM: 0.14,
      velInnovationMs: 0.05,
      attInnovationDeg: 0.12,
      nisChiSquare: 1.42,
      nisThreshold: 9.21,
      fdirStatus: 'NOMINAL',
      isolatedSubsystem: 'None',
      controlAllocationReconfigured: false,
      autonomousReplanCount: 0,
      lastReplanNote: 'Tightly-coupled NavIC/IRNSS + INS Kalman filter converged.',
    },
    cbf: {
      shieldEnabled: true,
      activeOverride: false,
      barrierValueH: 18.4,
      gammaGain: 1.4,
      nominalSpeedMs: 0,
      clampedSpeedMs: 0,
      clampedDeltaMs: 0,
      nominalVec: { vx: 0, vz: 0 },
      safeVec: { vx: 0, vz: 0 },
      activeConstraint: 'Clear Airspace',
      interventionsCount: 0,
    },
    swarmAgents: [
      {
        id: 'uav-2',
        callsign: 'CAIR-SWARM-02',
        role: 'Wingman-Port',
        position: { x: -10, y: 0, z: 8 },
        yawDeg: 0,
        pitchDeg: 0,
        rollDeg: 0,
        separationM: 12.8,
        corridorStatus: 'Clear',
        batteryPct: 95.2,
      },
      {
        id: 'uav-3',
        callsign: 'CAIR-SWARM-03',
        role: 'Wingman-Stbd',
        position: { x: 10, y: 0, z: 8 },
        yawDeg: 0,
        pitchDeg: 0,
        rollDeg: 0,
        separationM: 12.8,
        corridorStatus: 'Clear',
        batteryPct: 94.8,
      },
    ],
    horizontalSpeedMs: 0,
    verticalSpeedMs: 0,
    flightDurationSec: 0,
    totalDistanceM: 0,
    maxAltitudeReachedM: 0,
    missionProgressPct: 0,
    activeWaypointIndex: 0,
    signalStrengthPct: 98,
    targetAltitudeM: 16,
    allocatorConditionNumber: 1.0,
    bemt: {
      advanceRatioJ: 0.0,
      thrustCoeffCt: 0.104,
      powerCoeffCp: 0.048,
      propellerEfficiencyPct: 0.0,
    },
    vioSlam: {
      active: false,
      trackedFeatures: 148,
      driftRatePct: 0.08,
      confidencePct: 98.4,
    },
    motors: [
      { id: 'M1', label: 'M1 Front-Left', rpm: 0, pwmUs: 1000, throttlePct: 0, efficiencyPct: 100, allocatorBoostPct: 0, tempC: 28, currentA: 0.2, status: 'Nominal' },
      { id: 'M2', label: 'M2 Front-Right', rpm: 0, pwmUs: 1000, throttlePct: 0, efficiencyPct: 100, allocatorBoostPct: 0, tempC: 28, currentA: 0.2, status: 'Nominal' },
      { id: 'M3', label: 'M3 Rear-Left', rpm: 0, pwmUs: 1000, throttlePct: 0, efficiencyPct: 100, allocatorBoostPct: 0, tempC: 27, currentA: 0.2, status: 'Nominal' },
      { id: 'M4', label: 'M4 Rear-Right', rpm: 0, pwmUs: 1000, throttlePct: 0, efficiencyPct: 100, allocatorBoostPct: 0, tempC: 27, currentA: 0.2, status: 'Nominal' },
    ],
    sensors: {
      gps: {
        lat: gps.lat,
        lon: gps.lon,
        altitudeM: 0,
        satellites: 19,
        hdop: 0.62,
        signalDbm: -61,
        navSource: 'NavIC NVS-03 + INS',
        status: 'Nominal',
      },
      imu: { pitchDeg: 0, rollDeg: 0, yawDeg: 0, status: 'Nominal' },
      accelerometer: { ax: 0, ay: 9.81, az: 0, magnitude: 9.81, status: 'Nominal' },
      gyroscope: { gx: 0, gy: 0, gz: 0, status: 'Nominal' },
      barometer: { pressureHpa: 943.4, altitudeM: 0, status: 'Nominal' },
      magnetometer: { mx: 29.4, my: -4.2, mz: 31.8, headingDeg: 0, status: 'Nominal' },
      temperature: { ambientC: 26.5, avionicsC: 34.2, batteryC: 30.1, status: 'Nominal' },
      battery: {
        percentage: 95.0,
        voltageV: 24.92,
        currentA: 1.2,
        powerW: 29.9,
        mahConsumed: 340,
        estimatedMinutesLeft: 31.4,
        status: 'Nominal',
      },
    },
    trail: [{ x: 0, y: 0.2, z: 0 }],
  };
}

export function createSeedTelemetrySeries(): TelemetrySample[] {
  const now = Date.now();
  const samples: TelemetrySample[] = [];
  for (let i = 29; i >= 0; i--) {
    const t = now - i * 1000;
    const d = new Date(t);
    const phase = (30 - i) * 0.22;
    samples.push({
      timestamp: t,
      timeLabel: d.toTimeString().slice(0, 8),
      altitudeM: 0,
      horizontalSpeedMs: 0,
      airspeedMs: Number((4.8 + Math.sin(phase) * 0.3).toFixed(1)),
      verticalSpeedMs: 0,
      alphaDeg: Number((Math.sin(phase) * 0.4).toFixed(1)),
      batteryPct: Number((95.2 - (30 - i) * 0.008).toFixed(2)),
      voltageV: Number((24.94 - (30 - i) * 0.001).toFixed(2)),
      currentA: Number((1.2 + Math.sin(phase) * 0.08).toFixed(1)),
      powerW: Number((29.5 + Math.sin(phase) * 1.4).toFixed(1)),
      motorAvgRpm: 0,
      stabilityScore: Number((98.1 + Math.sin(phase) * 0.4).toFixed(1)),
      efficiencyScore: Number((93.2 + Math.cos(phase) * 0.6).toFixed(1)),
      sensorReliabilityPct: Number((99.3 + Math.sin(phase * 0.7) * 0.2).toFixed(1)),
      routeEfficiencyPct: 95.4,
      pitchDeg: Number((Math.sin(phase) * 0.12).toFixed(2)),
      rollDeg: Number((Math.cos(phase) * 0.1).toFixed(2)),
      pDegS: Number((Math.cos(phase) * 0.18).toFixed(2)),
      qDegS: Number((Math.sin(phase) * 0.15).toFixed(2)),
      rDegS: Number((Math.sin(phase * 0.5) * 0.09).toFixed(2)),
      accelZ: Number((9.81 + Math.sin(phase) * 0.03).toFixed(2)),
      gyroZ: Number((Math.cos(phase) * 0.06).toFixed(2)),
      baroHpa: Number((943.4 + Math.sin(phase * 0.5) * 0.04).toFixed(2)),
      magHeading: Number(((360 + Math.sin(phase) * 0.3) % 360).toFixed(1)),
      tempC: Number((34.2 + Math.sin(phase * 0.3) * 0.2).toFixed(1)),
      windMs: Number((4.8 + Math.sin(phase * 0.6) * 0.35).toFixed(1)),
      signalStrengthPct: 98,
      ekfPosResidualM: Number((0.14 + Math.abs(Math.sin(phase)) * 0.06).toFixed(2)),
      ekfVelResidualMs: Number((0.05 + Math.abs(Math.cos(phase)) * 0.02).toFixed(2)),
      ekfNisChiSq: Number((1.4 + Math.abs(Math.sin(phase)) * 0.7).toFixed(2)),
    });
  }
  return samples;
}

export interface PhysicsStepResult {
  nextState: DroneState;
  missionCompleted: boolean;
}

export function stepDronePhysics(
  prev: DroneState,
  dtRaw: number,
  input: FlightControlInput,
  env: EnvironmentState,
  waypoints: Waypoint[],
  settings: UserSettings,
  faults: FaultInjectionState,
  swarmEnabled: boolean,
  swarmFormation: SwarmFormation,
  rtlTargetOverride?: { x: number; z: number } | null,
  cbfShieldEnabled = true,
  dgcaAirspaceEnabled = true,
  targetAltitudeM = 16
): PhysicsStepResult {
  const dt = Math.min(0.1, Math.max(0.005, dtRaw)) * settings.simulation.timeScale;
  const maxSpeed = settings.drone.maxHorizontalSpeedMs;
  const maxAlt = settings.drone.maxAltitudeM;
  const rangeCfg = getRangeConfig(env.testRange);

  let mode = prev.mode;
  let armed = prev.armed;
  let { x, y, z } = prev.position;
  let { x: vx, y: vy, z: vz } = prev.velocity;
  let yawDeg = prev.yawDeg;
  let activeWaypointIndex = prev.activeWaypointIndex;
  let missionProgressPct = prev.missionProgressPct;
  let missionCompleted = false;

  const hasManualInput =
    input.forward ||
    input.backward ||
    input.left ||
    input.right ||
    input.ascend ||
    input.descend ||
    input.yawLeft ||
    input.yawRight;

  if (hasManualInput && mode !== 'EMERGENCY_STOP' && mode !== 'STANDBY') {
    mode = 'MANUAL';
  }

  let targetVx = 0;
  let targetVy = 0;
  let targetVz = 0;

  if (mode === 'EMERGENCY_STOP') {
    armed = false;
    targetVx = 0;
    targetVz = 0;
    if (y > 0) {
      vy = Math.max(-14, vy - 9.81 * dt);
      vx *= Math.max(0, 1 - 1.5 * dt);
      vz *= Math.max(0, 1 - 1.5 * dt);
    } else {
      y = 0;
      vx = 0;
      vy = 0;
      vz = 0;
    }
  } else if (mode === 'STANDBY') {
    armed = false;
    vx = 0;
    vy = 0;
    vz = 0;
    y = 0;
  } else if (mode === 'TAKING_OFF') {
    armed = true;
    const takeoffAlt = Math.max(4, Math.min(maxAlt, targetAltitudeM));
    if (Math.abs(y - takeoffAlt) > 0.35) {
      targetVy = Math.max(-3.8, Math.min(4.8, (takeoffAlt - y) * 0.95));
    } else {
      mode = 'HOVER';
      targetVy = 0;
    }
  } else if (mode === 'HOVER') {
    armed = true;
    const desiredAlt = Math.max(1.5, Math.min(maxAlt, targetAltitudeM));
    const altErr = desiredAlt - y;
    targetVy = Math.abs(altErr) > 0.12 ? Math.max(-4.5, Math.min(5.2, altErr * 1.15)) : 0;
  } else if (mode === 'LANDING') {
    armed = true;
    if (y > 0.25) {
      targetVy = -Math.max(1.2, Math.min(3.5, y * 0.45));
    } else {
      y = 0;
      vx = 0;
      vy = 0;
      vz = 0;
      armed = false;
      mode = 'STANDBY';
    }
  } else if (mode === 'RTL') {
    armed = true;
    const targetLz = rtlTargetOverride ?? findNearestLandingZone(x, z, env.testRange).zone;
    const dx = targetLz.x - x;
    const dz = targetLz.z - z;
    const horizDist = Math.hypot(dx, dz);
    const safeRtlAlt = 26;

    if (horizDist > 2.0) {
      const speed = Math.min(maxSpeed * 0.65, Math.max(3, horizDist * 0.6));
      targetVx = (dx / horizDist) * speed;
      targetVz = (dz / horizDist) * speed;
      const altErr = safeRtlAlt - y;
      targetVy = Math.max(-3, Math.min(4, altErr * 0.6));
      yawDeg = (Math.atan2(dx, -dz) * 180) / Math.PI;
    } else {
      mode = 'LANDING';
    }
  } else if (mode === 'TERRAIN_FOLLOW') {
    armed = true;
    const tSec = Date.now() * 0.00028;
    const orbitR = 34;
    const targetX = Math.cos(tSec) * orbitR;
    const targetZ = Math.sin(tSec) * orbitR;
    const dx = targetX - x;
    const dz = targetZ - z;
    const horiz = Math.hypot(dx, dz) || 1;
    const cruise = Math.min(maxSpeed * 0.65, 9.5);
    targetVx = (dx / horiz) * cruise;
    targetVz = (dz / horiz) * cruise;

    // Terrain-following LIDAR AGL contour (11m–23m smooth elevation tracking)
    const prox = evaluateObstacleProximity(x, y, z, env);
    const contourBase = 14 + Math.sin(x * 0.09) * 3.8 + Math.cos(z * 0.09) * 2.6;
    const clearanceBoost = prox.distanceM < 18 ? 7.5 : 0;
    const targetAlt = Math.max(9, Math.min(maxAlt, contourBase + clearanceBoost));
    targetVy = Math.max(-3.6, Math.min(4.2, (targetAlt - y) * 1.1));

    const desiredYaw = (Math.atan2(targetVx, -targetVz) * 180) / Math.PI;
    const diff = ((desiredYaw - yawDeg + 540) % 360) - 180;
    yawDeg = (yawDeg + diff * Math.min(1, dt * 3.2) + 360) % 360;
  } else if (mode === 'FDIR_RECOVERY') {
    armed = true;
    const safeLz = rangeCfg.landingZones[0];
    const dx = safeLz.x - x;
    const dz = safeLz.z - z;
    const horizDist = Math.hypot(dx, dz);
    const safeCorridorAlt = 22;
    if (horizDist > 3.0) {
      const recoverySpeed = Math.min(maxSpeed * 0.45, Math.max(2.6, horizDist * 0.45));
      targetVx = (dx / horizDist) * recoverySpeed;
      targetVz = (dz / horizDist) * recoverySpeed;
      targetVy = Math.max(-2.5, Math.min(3.2, (safeCorridorAlt - y) * 0.7));
      const desiredYaw = (Math.atan2(dx, -dz) * 180) / Math.PI;
      const diff = ((desiredYaw - yawDeg + 540) % 360) - 180;
      yawDeg = (yawDeg + diff * Math.min(1, dt * 2.5) + 360) % 360;
    } else {
      // Hold stabilized recovery hover over primary pad so operator can inspect FDIR residuals
      targetVx = 0;
      targetVz = 0;
      targetVy = Math.max(-2.0, Math.min(2.0, (14 - y) * 0.7));
    }
  } else if (mode === 'AUTONOMOUS' && waypoints.length > 0) {
    armed = true;
    const wp = waypoints[Math.min(activeWaypointIndex, waypoints.length - 1)];
    const dx = wp.x - x;
    const dy = wp.altitudeM - y;
    const dz = wp.z - z;
    const dist3d = Math.hypot(dx, dy, dz);

    if (dist3d < 2.4) {
      if (activeWaypointIndex < waypoints.length - 1) {
        activeWaypointIndex += 1;
      } else {
        missionProgressPct = 100;
        missionCompleted = true;
        mode = wp.action === 'Land' ? 'LANDING' : 'HOVER';
      }
    } else {
      const desiredSpeed = Math.min(maxSpeed, wp.speedMs);
      const horiz = Math.hypot(dx, dz) || 1;
      const horizSpeed = Math.min(desiredSpeed, Math.max(2.2, horiz * 0.8));
      targetVx = (dx / horiz) * horizSpeed;
      targetVz = (dz / horiz) * horizSpeed;
      targetVy = Math.max(-4.5, Math.min(5.0, dy * 0.9));

      if (horiz > 1.2) {
        const desiredYaw = (Math.atan2(dx, -dz) * 180) / Math.PI;
        const diff = ((desiredYaw - yawDeg + 540) % 360) - 180;
        yawDeg = (yawDeg + diff * Math.min(1, dt * 3.5) + 360) % 360;
      }
    }

    const basePct = (activeWaypointIndex / waypoints.length) * 100;
    const subPct = Math.max(0, 1 - Math.min(dist3d, 35) / 35) * (100 / waypoints.length);
    missionProgressPct = Math.min(100, Math.round(basePct + subPct));
  } else {
    armed = true;
    const yawRad = (yawDeg * Math.PI) / 180;
    const forwardX = Math.sin(yawRad);
    const forwardZ = -Math.cos(yawRad);
    const rightX = Math.cos(yawRad);
    const rightZ = Math.sin(yawRad);

    let fwdAxis = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    let sideAxis = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const len = Math.hypot(fwdAxis, sideAxis);
    if (len > 1) {
      fwdAxis /= len;
      sideAxis /= len;
    }

    const moveSpeed = maxSpeed * 0.72;
    targetVx = (forwardX * fwdAxis + rightX * sideAxis) * moveSpeed;
    targetVz = (forwardZ * fwdAxis + rightZ * sideAxis) * moveSpeed;
    targetVy = ((input.ascend ? 1 : 0) - (input.descend ? 1 : 0)) * 5.2;

    const yawRate = ((input.yawRight ? 1 : 0) - (input.yawLeft ? 1 : 0)) * 78;
    yawDeg = (yawDeg + yawRate * dt + 360) % 360;

    if (!hasManualInput && mode === 'MANUAL' && Math.hypot(vx, vy, vz) < 0.35) {
      mode = 'HOVER';
    }
  }

  // Save pre-CBF nominal horizontal velocity command
  const nomVx = targetVx;
  const nomVz = targetVz;
  const nomSpeedMs = Math.hypot(nomVx, nomVz);

  // Control Barrier Function (CBF-QP) Safety Filter (ISL Sub-Project 4a)
  // h(x) = ||p - p_obs|| - R_safe >= 0; enforces grad(h)·u + gamma * h(x) >= 0
  const gammaCbf = 1.4;
  let minBarrierH = 24.0;
  let activeConstraint = 'Clear Airspace';
  let cbfOverride = false;
  let safeVx = nomVx;
  let safeVz = nomVz;

  if (armed && y > 0.5) {
    // 1. Evaluate obstacle / NFZ geofence barrier functions
    for (const obs of rangeCfg.obstacles) {
      if (y > obs.height + 5) continue;
      const dx = x - obs.x;
      const dz = z - obs.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const rSafe = obs.radius + 7.5;
      const hVal = dist - rSafe;
      if (hVal < minBarrierH) {
        minBarrierH = hVal;
        activeConstraint = obs.name;
      }
      if (cbfShieldEnabled && hVal < 8.0) {
        const nx = dx / dist;
        const nz = dz / dist;
        const hDot = nx * safeVx + nz * safeVz;
        const cbfLhs = hDot + gammaCbf * hVal;
        if (cbfLhs < 0) {
          // Closed-form QP projection onto safe half-space
          safeVx -= cbfLhs * nx;
          safeVz -= cbfLhs * nz;
          cbfOverride = true;
          activeConstraint = `${obs.name} (CBF NFZ Clamp)`;
        }
      }
    }

    // 2. Evaluate building barrier functions
    for (const b of rangeCfg.buildings) {
      if (y > b.height + 4) continue;
      const dx = x - b.x;
      const dz = z - b.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const rSafe = Math.max(b.width, b.depth) * 0.62 + 5.5;
      const hVal = dist - rSafe;
      if (hVal < minBarrierH) {
        minBarrierH = hVal;
        activeConstraint = b.name;
      }
      if (cbfShieldEnabled && hVal < 7.0) {
        const nx = dx / dist;
        const nz = dz / dist;
        const hDot = nx * safeVx + nz * safeVz;
        const cbfLhs = hDot + gammaCbf * hVal;
        if (cbfLhs < 0) {
          safeVx -= cbfLhs * nx;
          safeVz -= cbfLhs * nz;
          cbfOverride = true;
          activeConstraint = `${b.name} (CBF Structural Clamp)`;
        }
      }
    }

    // 3. Evaluate DGCA Digital Sky Red Zone Airspace CBF Boundary Repulsion
    if (dgcaAirspaceEnabled) {
      const dgcaZones = DGCA_AIRSPACE_ZONES[env.testRange] ?? [];
      for (const zone of dgcaZones) {
        if (zone.zoneClass !== 'RED' || !zone.cbfEnforced) continue;
        if (y > zone.ceilingM + 4) continue;
        const dx = x - zone.x;
        const dz = z - zone.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        const rSafe = zone.radius + 5.5;
        const hVal = dist - rSafe;
        if (hVal < minBarrierH) {
          minBarrierH = hVal;
          activeConstraint = `DGCA RED: ${zone.name}`;
        }
        if (cbfShieldEnabled && hVal < 9.5) {
          const nx = dx / dist;
          const nz = dz / dist;
          const hDot = nx * safeVx + nz * safeVz;
          const cbfLhs = hDot + gammaCbf * hVal;
          if (cbfLhs < 0) {
            safeVx -= cbfLhs * nx;
            safeVz -= cbfLhs * nz;
            cbfOverride = true;
            activeConstraint = `DGCA RED ZONE (${zone.name}) · CBF Repulsion`;
          }
        }
      }
    }

    // 4. Evaluate Wind-Shear Velocity Envelope CBF
    const totalExpectedWind = env.windSpeedMs + faults.crosswindShearMs;
    if (cbfShieldEnabled && totalExpectedWind >= 14.5) {
      const safeCap = Math.max(5.0, 12.5 - (totalExpectedWind - 14.5) * 0.55);
      const curSpd = Math.hypot(safeVx, safeVz);
      if (curSpd > safeCap) {
        const scale = safeCap / curSpd;
        safeVx *= scale;
        safeVz *= scale;
        cbfOverride = true;
        activeConstraint = `Wind-Shear Envelope (${totalExpectedWind.toFixed(1)} m/s)`;
        minBarrierH = Math.min(minBarrierH, Number((safeCap - curSpd).toFixed(2)));
      }
    }

    if (cbfShieldEnabled) {
      targetVx = safeVx;
      targetVz = safeVz;
    } else if (settings.simulation.autoObstacleAvoidance) {
      const prox = evaluateObstacleProximity(x, y, z, env);
      if (prox.repulseX !== 0 || prox.repulseZ !== 0) {
        targetVx += prox.repulseX * 8.0;
        targetVz += prox.repulseZ * 8.0;
      }
    }
  }

  const clampedSpeedMs = Math.hypot(safeVx, safeVz);
  const clampedDeltaMs = Math.hypot(safeVx - nomVx, safeVz - nomVz);
  const cbfInterventionsCount =
    cbfOverride && !prev.cbf.activeOverride ? prev.cbf.interventionsCount + 1 : prev.cbf.interventionsCount;

  // Wind + Crosswind Shear Gust vector
  const windRad = ((env.windDirectionDeg + 180) * Math.PI) / 180;
  const gustOsc = settings.simulation.windTurbulence
    ? 1 + Math.sin(Date.now() * 0.0025) * 0.2 + Math.cos(Date.now() * 0.0048) * 0.14
    : 1;
  const shearBurst =
    faults.crosswindShearMs > 0
      ? faults.crosswindShearMs * (0.75 + 0.45 * Math.sin(Date.now() * 0.0052))
      : 0;
  const totalWindMs = env.windSpeedMs * gustOsc + shearBurst;
  const windVx = Math.sin(windRad) * totalWindMs;
  const windVz = -Math.cos(windRad) * totalWindMs;
  const windVy = faults.crosswindShearMs > 0 ? Math.sin(Date.now() * 0.0061) * (faults.crosswindShearMs * 0.18) : 0;

  // Rotor efficiency degradation authority factor (supports independent M1..M4 health 20..100%)
  const healthArr: [number, number, number, number] = faults.rotorHealthPct ?? [100, 100, 100, 100];
  const avgRotorLoss =
    healthArr.reduce((acc, h) => acc + Math.max(0, 100 - h), 0) / (4 * 100);
  const maxRotorLoss = Math.max(...healthArr.map((h) => (100 - h) / 100));
  const rotorLoss = Math.max(avgRotorLoss, maxRotorLoss * 0.65);
  const effectiveAuthority = Math.max(0.45, 1 - rotorLoss * 0.48);

  if (armed && y > 0.4) {
    const residualWindFactor = 0.15 + rotorLoss * 0.14;
    targetVx += windVx * residualWindFactor;
    targetVz += windVz * residualWindFactor;
    targetVy += windVy * 0.25;

    const response = Math.min(1, dt * 3.8 * effectiveAuthority);
    vx += (targetVx - vx) * response;
    vy += (targetVy - vy) * Math.min(1, dt * 4.2 * effectiveAuthority);
    vz += (targetVz - vz) * response;
  } else if (mode !== 'EMERGENCY_STOP') {
    vx = 0;
    vy = Math.max(0, targetVy);
    vz = 0;
  }

  // Integrate position
  const nextX = Math.max(-WORLD_RADIUS_M, Math.min(WORLD_RADIUS_M, x + vx * dt));
  const nextY = Math.max(0, Math.min(maxAlt, y + vy * dt));
  const nextZ = Math.max(-WORLD_RADIUS_M, Math.min(WORLD_RADIUS_M, z + vz * dt));

  const stepDist = Math.hypot(nextX - x, nextY - y, nextZ - z);
  x = nextX;
  y = nextY;
  z = nextZ;

  if (mode === 'MANUAL' && input.descend && y <= 0.05) {
    y = 0;
    vy = 0;
    vx = 0;
    vz = 0;
    armed = false;
    mode = 'STANDBY';
  }

  if (mode === 'EMERGENCY_STOP' && y <= 0.01) {
    y = 0;
    vx = 0;
    vy = 0;
    vz = 0;
  }

  // 6-DOF Attitude & Aerodynamic Angles (φ, θ, ψ, p, q, r, Va, Vg, α, β)
  const yawRad = (yawDeg * Math.PI) / 180;
  const bodyFwdVel = vx * Math.sin(yawRad) - vz * Math.cos(yawRad);
  const bodyRightVel = vx * Math.cos(yawRad) + vz * Math.sin(yawRad);

  // Relative airspeed vector V_air = V_ground - V_wind
  const relVx = vx - windVx;
  const relVy = vy - windVy;
  const relVz = vz - windVz;
  const airspeedMs = Math.hypot(relVx, relVy, relVz);
  const groundspeedMs = Math.hypot(vx, vz);

  const bodyAirFwd = relVx * Math.sin(yawRad) - relVz * Math.cos(yawRad);
  const bodyAirRight = relVx * Math.cos(yawRad) + relVz * Math.sin(yawRad);
  const alphaDeg =
    airspeedMs > 0.6
      ? Math.max(-28, Math.min(28, (Math.atan2(-relVy, Math.max(0.8, Math.abs(bodyAirFwd))) * 180) / Math.PI))
      : 0;
  const betaDeg =
    airspeedMs > 0.6
      ? Math.max(-30, Math.min(30, (Math.asin(Math.max(-1, Math.min(1, bodyAirRight / Math.max(0.8, airspeedMs)))) * 180) / Math.PI))
      : 0;

  // Actuator asymmetry disturbance across all 4 rotors (mitigated by B_W+ control allocator)
  const loss0 = (100 - healthArr[0]) / 100;
  const loss1 = (100 - healthArr[1]) / 100;
  const loss2 = (100 - healthArr[2]) / 100;
  const loss3 = (100 - healthArr[3]) / 100;
  const pitchAsym = (loss0 + loss1 - loss2 - loss3) * 8.5;
  const rollAsym = (loss1 + loss3 - loss0 - loss2) * 8.5;
  const rotorOsc = 0.45 + 0.18 * Math.sin(Date.now() * 0.0085);
  const shearRollKick = armed && faults.crosswindShearMs > 0 ? Math.sin(Date.now() * 0.0065) * faults.crosswindShearMs * 0.55 : 0;
  const imuDriftBias = faults.imuDrift ? Math.sin(Date.now() * 0.003) * 9.5 : 0;
  const windTilt = armed ? Math.min(12, totalWindMs * 0.36) : 0;

  const massShiftKg = faults.payloadMassShiftKg ?? 0;
  const cgPitchBiasDeg = armed ? massShiftKg * 4.2 : 0;
  const cgRollBiasDeg = armed ? massShiftKg * 2.1 : 0;

  const targetPitch = armed
    ? Math.max(-32, Math.min(32, -bodyFwdVel * 1.9 + windTilt * 0.4 + pitchAsym * rotorOsc + cgPitchBiasDeg + imuDriftBias))
    : 0;
  const targetRoll = armed
    ? Math.max(-32, Math.min(32, bodyRightVel * 1.9 - windTilt * 0.3 + rollAsym * rotorOsc + cgRollBiasDeg + shearRollKick + imuDriftBias * 0.6))
    : 0;

  const pitchDeg = prev.pitchDeg + (targetPitch - prev.pitchDeg) * Math.min(1, dt * 6.5);
  const rollDeg = prev.rollDeg + (targetRoll - prev.rollDeg) * Math.min(1, dt * 6.5);

  const sn = settings.simulation.sensorNoise;
  const filterGain = settings.sensors.kalmanFilter ? 0.42 : 1.0;

  const pDegS = Number(((rollDeg - prev.rollDeg) / Math.max(dt, 0.016) + noise(sn, 0.35 * filterGain)).toFixed(2));
  const qDegS = Number(((pitchDeg - prev.pitchDeg) / Math.max(dt, 0.016) + noise(sn, 0.35 * filterGain)).toFixed(2));
  let yawDelta = yawDeg - prev.yawDeg;
  if (yawDelta > 180) yawDelta -= 360;
  if (yawDelta < -180) yawDelta += 360;
  const rDegS = Number((yawDelta / Math.max(dt, 0.016) + noise(sn, 0.25 * filterGain)).toFixed(2));

  // Propulsion & Weighted Moore-Penrose Pseudo-Inverse Control Allocator B_W^+ = W B^T (B W B^T)^-1
  const payloadFactor = 1 + (settings.drone.payloadKg + Math.abs(massShiftKg) * 0.45) * 0.1;
  const airframeBaseRpm =
    settings.drone.airframe === 'Cargo-Heavy'
      ? 4800
      : settings.drone.airframe === 'Fixed-Wing VTOL'
      ? 5400
      : settings.drone.airframe === 'Hex-H6'
      ? 5200
      : 5600;
  const hoverThrottle = armed ? Math.min(82, 44 * payloadFactor + totalWindMs * 0.75) : 0;
  const climbDelta = armed ? vy * 3.9 : 0;
  const speedDelta = armed ? groundspeedMs * 0.92 : 0;

  // CG payload shift directly loads front (+massShiftKg) or rear (-massShiftKg) rotors via B_W^+
  const cgFrontLoad = massShiftKg * 7.2;
  const cgRightLoad = massShiftKg * 3.1;
  const motorOffsets = [
    -pitchDeg * 0.35 + rollDeg * 0.35 + cgFrontLoad - cgRightLoad,
    -pitchDeg * 0.35 - rollDeg * 0.35 + cgFrontLoad + cgRightLoad,
    pitchDeg * 0.35 + rollDeg * 0.35 - cgFrontLoad - cgRightLoad,
    pitchDeg * 0.35 - rollDeg * 0.35 - cgFrontLoad + cgRightLoad,
  ];

  const wNorm = healthArr.map((h) => Math.max(0.2, Math.min(1.0, h / 100)));
  const wSum = wNorm.reduce((a, b) => a + b, 0);
  const wMax = Math.max(...wNorm);
  const wMin = Math.min(...wNorm);
  const allocatorConditionNumber = Number((wMax / Math.max(0.15, wMin) + Math.abs(massShiftKg) * 0.14).toFixed(2));
  const fdirMixerActive = wMin < 0.95 || faults.motorImbalance || Math.abs(massShiftKg) > 0.15;

  const motors: MotorTelemetry[] = prev.motors.map((m, idx) => {
    const efficiencyPct = Math.max(20, Math.min(100, Math.round(healthArr[idx])));
    const lossPct = 100 - efficiencyPct;
    const isDegradedMotor = lossPct >= 8;

    // Weighted pseudo-inverse lift allocation factor: (w_i / sum(w)) * 4
    // Healthy rotors automatically absorb lost lift from degraded rotors!
    const nominalShare = 0.25;
    const reallocatedShare = wNorm[idx] / Math.max(0.4, wSum);
    const boostRatio = fdirMixerActive ? Math.max(0, (reallocatedShare - nominalShare) / nominalShare) : 0;
    const allocatorBoostPct = armed ? Number((boostRatio * 100).toFixed(1)) : 0;

    const baseDemand = hoverThrottle + climbDelta + speedDelta + motorOffsets[idx];
    const reallocatedThrottle = armed
      ? Math.max(12, Math.min(100, baseDemand * (1 + boostRatio * 0.88)))
      : 0;
    const effectiveLiftThrottle = reallocatedThrottle * (efficiencyPct / 100);
    const pwmUs = armed ? Math.round(1000 + (reallocatedThrottle / 100) * 1000) : 1000;
    const rpm = armed
      ? Math.round(airframeBaseRpm * (0.42 + (effectiveLiftThrottle / 100) * 1.12) + noise(sn, 55))
      : 0;
    const targetTemp =
      env.ambientTempC +
      (armed ? 14 + reallocatedThrottle * 0.46 + (isDegradedMotor ? lossPct * 0.38 : 0) : 4);
    const tempC = m.tempC + (targetTemp - m.tempC) * Math.min(1, dt * 0.5);
    const currentA = armed
      ? Number((2.2 + (reallocatedThrottle / 100) * 13.8 + (isDegradedMotor ? 2.1 : 0)).toFixed(2))
      : 0.2;
    const status: MotorTelemetry['status'] =
      lossPct >= 25
        ? 'Fault'
        : lossPct >= 10 || tempC > 68 || reallocatedThrottle > 90
        ? 'Warning'
        : tempC > 55 || allocatorBoostPct >= 12
        ? 'Elevated'
        : 'Nominal';

    return {
      ...m,
      rpm,
      pwmUs,
      throttlePct: Math.round(reallocatedThrottle),
      efficiencyPct,
      allocatorBoostPct,
      tempC: Number(tempC.toFixed(1)),
      currentA,
      status,
    };
  });

  // Electrical Propulsion Bus
  const totalCurrentA = motors.reduce((acc, m) => acc + m.currentA, 0) + (armed ? 2.6 : 0.9);
  let batteryPct = prev.sensors.battery.percentage;
  if (faults.lowBatteryTest && batteryPct > 16) {
    batteryPct = 15.8;
  } else {
    const mahDelta = (totalCurrentA * 1000 * dt) / 3600;
    const drainPct = (mahDelta / settings.drone.batteryCapacityMah) * 100 * (armed ? 3.0 : 0.06);
    batteryPct = Math.max(0, batteryPct - drainPct);
  }

  if (batteryPct <= 3 && armed) {
    mode = 'LANDING';
  }

  const nominalVoltage = 20.4 + (batteryPct / 100) * 4.8;
  const voltageSag = Math.min(1.3, totalCurrentA * 0.016);
  const voltageV = Number(Math.max(19.6, nominalVoltage - voltageSag).toFixed(2));
  const powerW = Number((voltageV * totalCurrentA).toFixed(1));
  const mahConsumed = Math.round(((100 - batteryPct) / 100) * settings.drone.batteryCapacityMah);
  const estimatedMinutesLeft =
    totalCurrentA > 0.5
      ? Number((((batteryPct / 100) * settings.drone.batteryCapacityMah) / (totalCurrentA * 1000) * 60 / 3.0).toFixed(1))
      : 45;

  // EKF Innovation Residuals & FDIR State Machine
  const navicCompromised = faults.navicFaultMode !== 'NOMINAL' || faults.gpsLoss;
  const basePosInnov =
    faults.navicFaultMode === 'SPOOFING'
      ? 14.5 + Math.abs(Math.sin(Date.now() * 0.004)) * 9.2
      : faults.navicFaultMode === 'JAMMING' || faults.gpsLoss
      ? 6.4 + Math.abs(Math.cos(Date.now() * 0.003)) * 3.1
      : 0.14 + (faults.crosswindShearMs > 0 ? faults.crosswindShearMs * 0.06 : 0) + Math.abs(noise(sn, 0.07));

  const baseVelInnov =
    (faults.navicFaultMode === 'SPOOFING' ? 3.8 : faults.navicFaultMode === 'JAMMING' ? 1.9 : 0.06) +
    faults.crosswindShearMs * 0.08 +
    (faults.rotorEfficiencyLossPct / 100) * 0.9 +
    Math.abs(noise(sn, 0.03));

  const baseAttInnov =
    (faults.imuDrift ? 6.8 : 0.14) +
    (faults.rotorEfficiencyLossPct / 100) * 3.8 +
    Math.abs(massShiftKg) * 0.75 +
    faults.crosswindShearMs * 0.12 +
    Math.abs(noise(sn, 0.06));

  // Live Blade Element Momentum Theory (BEMT) Propeller Efficiency: eta_p = J * C_T / C_P
  const avgRpm = motors.reduce((acc, m) => acc + m.rpm, 0) / 4;
  const nRevSec = Math.max(15, avgRpm / 60);
  const propDiamM = settings.drone.airframe === 'Fixed-Wing VTOL' ? 0.56 : 0.42;
  const advanceRatioJ = armed ? Number(Math.min(0.85, airspeedMs / (nRevSec * propDiamM)).toFixed(3)) : 0;
  const thrustCoeffCt = Number(Math.max(0.015, 0.108 - 0.088 * advanceRatioJ - 0.032 * advanceRatioJ * advanceRatioJ).toFixed(4));
  const powerCoeffCp = Number(Math.max(0.018, 0.049 + 0.014 * advanceRatioJ - 0.038 * advanceRatioJ * advanceRatioJ).toFixed(4));
  const propellerEfficiencyPct = armed
    ? Number(Math.max(0, Math.min(86.4, (advanceRatioJ * thrustCoeffCt / powerCoeffCp) * 100 + (advanceRatioJ < 0.06 ? 62.5 : 0))).toFixed(1))
    : 0;

  // CAIR Visual-Inertial Odometry (VIO) SLAM state for GPS-denied canyons
  const vioSlamActive = navicCompromised;
  const vioTrackedFeatures = Math.max(
    42,
    Math.round(168 - env.fogDensity * 72 - env.rainIntensity * 34 + Math.sin(Date.now() * 0.002) * 12)
  );
  const vioDriftRatePct = Number((0.09 + env.fogDensity * 0.18 + Math.abs(massShiftKg) * 0.02).toFixed(2));
  const vioConfidencePct = Number(Math.max(76, Math.min(99.2, 98.6 - env.fogDensity * 14 - env.rainIntensity * 7)).toFixed(1));

  const nisChiSquare = Number(
    Math.min(
      65,
      (basePosInnov * basePosInnov) / 1.8 + (baseVelInnov * baseVelInnov) / 0.45 + (baseAttInnov * baseAttInnov) / 1.5 + 1.1
    ).toFixed(2)
  );

  const activeFaultLabels: string[] = [];
  healthArr.forEach((h, idx) => {
    if (h <= 90) activeFaultLabels.push(`M${idx + 1} (${h}% health)`);
  });
  if (Math.abs(massShiftKg) >= 0.25) activeFaultLabels.push(`CG Shift ${massShiftKg > 0 ? '+' : ''}${massShiftKg.toFixed(1)}kg`);
  if (faults.navicFaultMode !== 'NOMINAL') activeFaultLabels.push(`NavIC ${faults.navicFaultMode}`);
  else if (faults.gpsLoss) activeFaultLabels.push('NavIC Loss');
  if (faults.crosswindShearMs >= 5) activeFaultLabels.push(`Wind Shear +${faults.crosswindShearMs}m/s`);
  if (faults.imuDrift) activeFaultLabels.push('IMU Drift');
  if (faults.commDrop) activeFaultLabels.push('STANAG Link Drop');

  const fdirStatus: DroneState['ekf']['fdirStatus'] =
    activeFaultLabels.length === 0
      ? 'NOMINAL'
      : prev.ekf.autonomousReplanCount > 0 && (navicCompromised || faults.rotorEfficiencyLossPct >= 25)
      ? 'TRAJECTORY_REPLANNED'
      : fdirMixerActive || navicCompromised
      ? 'ISOLATED_RECONFIGURED'
      : 'DETECTED';

  // Communication Signal Strength (STANAG 4586 / MAVLink 2.0)
  const distFromHq = Math.hypot(x - rangeCfg.landingZones[0].x, z - rangeCfg.landingZones[0].z, y);
  const weatherAttenuation = env.rainIntensity * 7 + env.fogDensity * 4 + (faults.navicFaultMode === 'JAMMING' ? 14 : 0);
  const signalStrengthPct = faults.commDrop
    ? Math.max(14, Math.round(24 + noise(sn, 6)))
    : Math.max(38, Math.min(100, Math.round(100 - distFromHq * 0.12 - weatherAttenuation + noise(sn, 1.2))));

  // NavIC/IRNSS + INS Tightly-Coupled Sensor Readings
  const spoofOffsetM = faults.navicFaultMode === 'SPOOFING' ? 18 : 0;
  const gpsCoords = worldToGps(x + spoofOffsetM, z - spoofOffsetM * 0.6, env.testRange);
  const satellites =
    faults.navicFaultMode === 'JAMMING' || faults.gpsLoss
      ? Math.max(2, Math.round(3 + noise(sn, 1)))
      : settings.sensors.gpsMode === 'NavIC-RTK'
      ? 19
      : 15;

  const basePressureAtMsl = 1013.25 * Math.pow(1 - 0.0000225577 * rangeCfg.elevationMsl, 5.25588);
  const baroPressureHpa = Number(
    (basePressureAtMsl * Math.pow(1 - 0.0000225577 * y, 5.25588) + noise(sn, 0.06 * filterGain)).toFixed(2)
  );

  const ax = Number(((vx - prev.velocity.x) / Math.max(dt, 0.016) + noise(sn, 0.16 * filterGain)).toFixed(2));
  const ay = Number((9.81 + (vy - prev.velocity.y) / Math.max(dt, 0.016) + noise(sn, 0.12 * filterGain)).toFixed(2));
  const az = Number(((vz - prev.velocity.z) / Math.max(dt, 0.016) + noise(sn, 0.16 * filterGain)).toFixed(2));

  const magRad = (yawDeg * Math.PI) / 180;
  const mx = Number((29.2 * Math.cos(magRad) + noise(sn, 0.4)).toFixed(1));
  const my = Number((-4.5 * Math.sin(magRad) + noise(sn, 0.4)).toFixed(1));
  const mz = Number((32.0 + noise(sn, 0.4)).toFixed(1));

  // Multi-UAV Swarm Wingman Formation Kinematics (SKY-02 & SKY-03)
  const formationOffsets: Record<SwarmFormation, [{ rx: number; rz: number; ry: number }, { rx: number; rz: number; ry: number }]> = {
    V_WEDGE: [
      { rx: -11, rz: 9, ry: 0.5 },
      { rx: 11, rz: 9, ry: 0.5 },
    ],
    ECHELON: [
      { rx: 10, rz: 8, ry: 1.0 },
      { rx: 20, rz: 16, ry: 2.0 },
    ],
    DIAMOND: [
      { rx: -12, rz: 0, ry: 1.2 },
      { rx: 12, rz: 0, ry: -1.2 },
    ],
  };

  const offsets = formationOffsets[swarmFormation];
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);

  const swarmAgents: SwarmAgentState[] = prev.swarmAgents.map((agent, idx) => {
    const off = offsets[idx];
    const desiredX = Math.max(-WORLD_RADIUS_M + 4, Math.min(WORLD_RADIUS_M - 4, x + off.rx * cosY + off.rz * sinY));
    const desiredZ = Math.max(-WORLD_RADIUS_M + 4, Math.min(WORLD_RADIUS_M - 4, z + off.rx * sinY - off.rz * cosY));
    const desiredY = armed ? Math.max(1.5, Math.min(maxAlt, y + off.ry)) : 0;

    // Inter-obstacle deconfliction for wingmen
    const prox = evaluateObstacleProximity(desiredX, desiredY, desiredZ, env);
    const deconflicting = swarmEnabled && armed && prox.distanceM < 9;
    const finalTargetX = desiredX + (deconflicting ? prox.repulseX * 7 : 0);
    const finalTargetZ = desiredZ + (deconflicting ? prox.repulseZ * 7 : 0);

    const followAlpha = Math.min(1, dt * (swarmEnabled ? 2.8 : 4.0));
    const nx = agent.position.x + (finalTargetX - agent.position.x) * followAlpha;
    const ny = agent.position.y + (desiredY - agent.position.y) * followAlpha;
    const nz = agent.position.z + (finalTargetZ - agent.position.z) * followAlpha;

    const sep = Math.hypot(nx - x, ny - y, nz - z);
    const batDrain = swarmEnabled && armed ? dt * 0.018 : 0;

    return {
      ...agent,
      position: { x: nx, y: ny, z: nz },
      yawDeg,
      pitchDeg: pitchDeg * 0.9,
      rollDeg: rollDeg * 0.9,
      separationM: Number(sep.toFixed(1)),
      corridorStatus: deconflicting || sep < 7 ? 'Deconflicting' : 'Clear',
      batteryPct: Number(Math.max(12, agent.batteryPct - batDrain).toFixed(1)),
    };
  });

  // Trail update
  let trail = prev.trail;
  const lastTrail = trail[trail.length - 1];
  if (!lastTrail || Math.hypot(x - lastTrail.x, y - lastTrail.y, z - lastTrail.z) >= 1.2) {
    trail = [...trail.slice(-180), { x, y: Math.max(0.25, y), z }];
  }

  return {
    missionCompleted,
    nextState: {
      mode,
      armed,
      position: { x, y, z },
      velocity: { x: vx, y: vy, z: vz },
      pitchDeg: Number(pitchDeg.toFixed(2)),
      rollDeg: Number(rollDeg.toFixed(2)),
      yawDeg: Number(yawDeg.toFixed(1)),
      sixDof: {
        phiDeg: Number(rollDeg.toFixed(2)),
        thetaDeg: Number(pitchDeg.toFixed(2)),
        psiDeg: Number(yawDeg.toFixed(1)),
        pDegS,
        qDegS,
        rDegS,
        airspeedMs: Number(airspeedMs.toFixed(2)),
        groundspeedMs: Number(groundspeedMs.toFixed(2)),
        alphaDeg: Number(alphaDeg.toFixed(2)),
        betaDeg: Number(betaDeg.toFixed(2)),
      },
      ekf: {
        ...prev.ekf,
        posInnovationM: Number(basePosInnov.toFixed(2)),
        velInnovationMs: Number(baseVelInnov.toFixed(2)),
        attInnovationDeg: Number(baseAttInnov.toFixed(2)),
        nisChiSquare,
        nisThreshold: 9.21,
        fdirStatus,
        isolatedSubsystem: activeFaultLabels.length > 0 ? activeFaultLabels.join(' + ') : 'None',
        controlAllocationReconfigured: fdirMixerActive,
      },
      cbf: {
        shieldEnabled: cbfShieldEnabled,
        activeOverride: cbfOverride,
        barrierValueH: Number(minBarrierH.toFixed(2)),
        gammaGain: gammaCbf,
        nominalSpeedMs: Number(nomSpeedMs.toFixed(2)),
        clampedSpeedMs: Number(clampedSpeedMs.toFixed(2)),
        clampedDeltaMs: Number(clampedDeltaMs.toFixed(2)),
        nominalVec: { vx: Number(nomVx.toFixed(2)), vz: Number(nomVz.toFixed(2)) },
        safeVec: { vx: Number(safeVx.toFixed(2)), vz: Number(safeVz.toFixed(2)) },
        activeConstraint,
        interventionsCount: cbfInterventionsCount,
      },
      swarmAgents,
      horizontalSpeedMs: Number(groundspeedMs.toFixed(2)),
      verticalSpeedMs: Number(vy.toFixed(2)),
      flightDurationSec: armed ? prev.flightDurationSec + dt : prev.flightDurationSec,
      totalDistanceM: prev.totalDistanceM + stepDist,
      maxAltitudeReachedM: Math.max(prev.maxAltitudeReachedM, y),
      missionProgressPct,
      activeWaypointIndex,
      signalStrengthPct,
      targetAltitudeM,
      allocatorConditionNumber,
      bemt: {
        advanceRatioJ,
        thrustCoeffCt,
        powerCoeffCp,
        propellerEfficiencyPct,
      },
      vioSlam: {
        active: vioSlamActive,
        trackedFeatures: vioTrackedFeatures,
        driftRatePct: vioDriftRatePct,
        confidencePct: vioConfidencePct,
      },
      motors,
      trail,
      sensors: {
        gps: {
          lat: gpsCoords.lat,
          lon: gpsCoords.lon,
          altitudeM: Number((y + noise(sn, 0.14 * filterGain)).toFixed(2)),
          satellites,
          hdop: navicCompromised ? 5.2 : settings.sensors.gpsMode === 'NavIC-RTK' ? 0.58 : 1.1,
          signalDbm: navicCompromised ? -114 : Math.round(-60 - distFromHq * 0.08),
          navSource: navicCompromised ? 'CAIR VIO SLAM + INS' : 'NavIC NVS-03 + INS',
          status:
            faults.navicFaultMode === 'SPOOFING'
              ? 'Spoofed'
              : faults.navicFaultMode === 'JAMMING' || faults.gpsLoss
              ? 'Lost'
              : env.weather === 'Storm'
              ? 'Degraded'
              : 'Nominal',
        },
        imu: {
          pitchDeg: Number(pitchDeg.toFixed(2)),
          rollDeg: Number(rollDeg.toFixed(2)),
          yawDeg: Number(yawDeg.toFixed(1)),
          status: faults.imuDrift ? 'Drifting' : 'Nominal',
        },
        accelerometer: {
          ax,
          ay,
          az,
          magnitude: Number(Math.hypot(ax, ay, az).toFixed(2)),
          status: faults.imuDrift ? 'Drifting' : 'Nominal',
        },
        gyroscope: {
          gx: pDegS,
          gy: rDegS,
          gz: qDegS,
          status: faults.imuDrift ? 'Drifting' : 'Nominal',
        },
        barometer: {
          pressureHpa: baroPressureHpa,
          altitudeM: Number((y + noise(sn, 0.12 * filterGain)).toFixed(2)),
          status: 'Nominal',
        },
        magnetometer: {
          mx,
          my,
          mz,
          headingDeg: Number(yawDeg.toFixed(1)),
          status: env.weather === 'Storm' || faults.navicFaultMode === 'JAMMING' ? 'Interference' : 'Nominal',
        },
        temperature: {
          ambientC: Number(env.ambientTempC.toFixed(1)),
          avionicsC: Number((env.ambientTempC + (armed ? 14.2 : 7.8) + totalCurrentA * 0.15).toFixed(1)),
          batteryC: Number((env.ambientTempC + (armed ? 10.8 : 4.8) + totalCurrentA * 0.22).toFixed(1)),
          status: env.ambientTempC + totalCurrentA * 0.22 > 54 ? 'Elevated' : 'Nominal',
        },
        battery: {
          percentage: Number(batteryPct.toFixed(1)),
          voltageV,
          currentA: Number(totalCurrentA.toFixed(1)),
          powerW,
          mahConsumed,
          estimatedMinutesLeft,
          status: batteryPct <= 18 ? 'Critical' : batteryPct <= 35 ? 'Low' : 'Nominal',
        },
      },
    },
  };
}
