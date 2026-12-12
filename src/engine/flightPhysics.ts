import { LANDING_ZONES, WORLD_RADIUS_M, worldToGps } from '../data/worldEnvironment';
import {
  DroneState,
  EnvironmentState,
  FaultInjectionState,
  FlightControlInput,
  MotorTelemetry,
  TelemetrySample,
  UserSettings,
  Waypoint,
} from '../types/drone';
import { evaluateObstacleProximity, findNearestLandingZone } from './aiDecisionEngine';

function noise(enabled: boolean, amplitude: number): number {
  if (!enabled) return 0;
  return (Math.random() - 0.5) * 2 * amplitude;
}

export function createInitialDroneState(): DroneState {
  const gps = worldToGps(0, 0);
  return {
    mode: 'STANDBY',
    armed: false,
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    pitchDeg: 0,
    rollDeg: 0,
    yawDeg: 0,
    horizontalSpeedMs: 0,
    verticalSpeedMs: 0,
    flightDurationSec: 0,
    totalDistanceM: 0,
    maxAltitudeReachedM: 0,
    missionProgressPct: 0,
    activeWaypointIndex: 0,
    signalStrengthPct: 98,
    motors: [
      { id: 'M1', label: 'M1 Front-Left', rpm: 0, throttlePct: 0, tempC: 26, currentA: 0.2, status: 'Nominal' },
      { id: 'M2', label: 'M2 Front-Right', rpm: 0, throttlePct: 0, tempC: 26, currentA: 0.2, status: 'Nominal' },
      { id: 'M3', label: 'M3 Rear-Left', rpm: 0, throttlePct: 0, tempC: 25, currentA: 0.2, status: 'Nominal' },
      { id: 'M4', label: 'M4 Rear-Right', rpm: 0, throttlePct: 0, tempC: 25, currentA: 0.2, status: 'Nominal' },
    ],
    sensors: {
      gps: {
        lat: gps.lat,
        lon: gps.lon,
        altitudeM: 0,
        satellites: 17,
        hdop: 0.72,
        signalDbm: -64,
        status: 'Nominal',
      },
      imu: { pitchDeg: 0, rollDeg: 0, yawDeg: 0, status: 'Nominal' },
      accelerometer: { ax: 0, ay: 9.81, az: 0, magnitude: 9.81, status: 'Nominal' },
      gyroscope: { gx: 0, gy: 0, gz: 0, status: 'Nominal' },
      barometer: { pressureHpa: 1013.25, altitudeM: 0, status: 'Nominal' },
      magnetometer: { mx: 24.5, my: -14.2, mz: 41.8, headingDeg: 0, status: 'Nominal' },
      temperature: { ambientC: 21.5, avionicsC: 31.2, batteryC: 27.4, status: 'Nominal' },
      battery: {
        percentage: 94.0,
        voltageV: 24.85,
        currentA: 1.1,
        powerW: 27.3,
        mahConsumed: 372,
        estimatedMinutesLeft: 28.4,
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
    const phase = (30 - i) * 0.2;
    samples.push({
      timestamp: t,
      timeLabel: d.toTimeString().slice(0, 8),
      altitudeM: 0,
      horizontalSpeedMs: 0,
      verticalSpeedMs: 0,
      batteryPct: Number((94.3 - (30 - i) * 0.01).toFixed(2)),
      voltageV: Number((24.88 - (30 - i) * 0.001).toFixed(2)),
      powerW: Number((26.5 + Math.sin(phase) * 1.4).toFixed(1)),
      motorAvgRpm: 0,
      stabilityScore: Number((97.4 + Math.sin(phase) * 0.6).toFixed(1)),
      efficiencyScore: Number((91.8 + Math.cos(phase) * 0.9).toFixed(1)),
      sensorReliabilityPct: Number((99.1 + Math.sin(phase * 0.7) * 0.3).toFixed(1)),
      routeEfficiencyPct: 94.2,
      pitchDeg: Number((Math.sin(phase) * 0.15).toFixed(2)),
      rollDeg: Number((Math.cos(phase) * 0.12).toFixed(2)),
      accelZ: Number((9.81 + Math.sin(phase) * 0.04).toFixed(2)),
      gyroZ: Number((Math.cos(phase) * 0.08).toFixed(2)),
      baroHpa: Number((1013.25 + Math.sin(phase * 0.5) * 0.05).toFixed(2)),
      magHeading: Number(((360 + Math.sin(phase) * 0.4) % 360).toFixed(1)),
      tempC: Number((31.2 + Math.sin(phase * 0.3) * 0.2).toFixed(1)),
      windMs: Number((4.2 + Math.sin(phase * 0.6) * 0.35).toFixed(1)),
      signalStrengthPct: 98,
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
  rtlTargetOverride?: { x: number; z: number } | null
): PhysicsStepResult {
  const dt = Math.min(0.1, Math.max(0.005, dtRaw)) * settings.simulation.timeScale;
  const maxSpeed = settings.drone.maxHorizontalSpeedMs;
  const maxAlt = settings.drone.maxAltitudeM;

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
    // Gravity free-fall / ballistic descent if airborne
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
    const takeoffAlt = 14;
    if (y < takeoffAlt - 0.3) {
      targetVy = Math.min(4.2, (takeoffAlt - y) * 0.9 + 1.1);
    } else {
      mode = 'HOVER';
      targetVy = 0;
    }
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
    const targetLz = rtlTargetOverride ?? findNearestLandingZone(x, z).zone;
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
  } else if (mode === 'AUTONOMOUS' && waypoints.length > 0) {
    armed = true;
    const wp = waypoints[Math.min(activeWaypointIndex, waypoints.length - 1)];
    const dx = wp.x - x;
    const dy = wp.altitudeM - y;
    const dz = wp.z - z;
    const dist3d = Math.hypot(dx, dy, dz);

    if (dist3d < 2.2) {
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
        let diff = ((desiredYaw - yawDeg + 540) % 360) - 180;
        yawDeg = (yawDeg + diff * Math.min(1, dt * 3.5) + 360) % 360;
      }
    }

    const basePct = (activeWaypointIndex / waypoints.length) * 100;
    const subPct = Math.max(0, 1 - Math.min(dist3d, 35) / 35) * (100 / waypoints.length);
    missionProgressPct = Math.min(100, Math.round(basePct + subPct));
  } else {
    // MANUAL or HOVER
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

  // Apply obstacle auto-avoidance repulsor when airborne and enabled
  if (armed && y > 0.6 && settings.simulation.autoObstacleAvoidance) {
    const prox = evaluateObstacleProximity(x, y, z, env);
    if (prox.repulseX !== 0 || prox.repulseZ !== 0) {
      targetVx += prox.repulseX * 7.5;
      targetVz += prox.repulseZ * 7.5;
    }
  }

  // Apply environmental wind force & turbulence when airborne
  if (armed && y > 0.4) {
    const windRad = ((env.windDirectionDeg + 180) * Math.PI) / 180;
    const gust = settings.simulation.windTurbulence
      ? 1 + Math.sin(Date.now() * 0.0023) * 0.22 + Math.cos(Date.now() * 0.0041) * 0.14
      : 1;
    // Flight controller compensates 84% of steady wind, leaving realistic drift/tilt
    const residualWind = env.windSpeedMs * gust * 0.16;
    targetVx += Math.sin(windRad) * residualWind;
    targetVz -= Math.cos(windRad) * residualWind;

    // Velocity damping toward targets
    const response = Math.min(1, dt * 3.8);
    vx += (targetVx - vx) * response;
    vy += (targetVy - vy) * Math.min(1, dt * 4.4);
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

  // Touchdown detection during manual descent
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

  // Compute attitude angles (pitch/roll) from body-frame velocity + wind compensation
  const yawRad = (yawDeg * Math.PI) / 180;
  const bodyFwdVel = vx * Math.sin(yawRad) - vz * Math.cos(yawRad);
  const bodyRightVel = vx * Math.cos(yawRad) + vz * Math.sin(yawRad);
  const windTilt = armed ? Math.min(8, env.windSpeedMs * 0.35) : 0;
  const imuDriftBias = faults.imuDrift ? Math.sin(Date.now() * 0.003) * 9.5 : 0;

  const targetPitch = armed
    ? Math.max(-28, Math.min(28, -bodyFwdVel * 1.9 + windTilt * 0.4 + imuDriftBias))
    : 0;
  const targetRoll = armed
    ? Math.max(-28, Math.min(28, bodyRightVel * 1.9 - windTilt * 0.3 + imuDriftBias * 0.6))
    : 0;

  const pitchDeg = prev.pitchDeg + (targetPitch - prev.pitchDeg) * Math.min(1, dt * 6);
  const rollDeg = prev.rollDeg + (targetRoll - prev.rollDeg) * Math.min(1, dt * 6);

  const horizontalSpeedMs = Math.hypot(vx, vz);
  const verticalSpeedMs = vy;
  const flightDurationSec = armed ? prev.flightDurationSec + dt : prev.flightDurationSec;
  const totalDistanceM = prev.totalDistanceM + stepDist;
  const maxAltitudeReachedM = Math.max(prev.maxAltitudeReachedM, y);

  // Motor physics & power model
  const payloadFactor = 1 + settings.drone.payloadKg * 0.1;
  const airframeBaseRpm =
    settings.drone.airframe === 'Cargo-Heavy'
      ? 4800
      : settings.drone.airframe === 'Hex-H6'
      ? 5200
      : 5600;
  const hoverThrottle = armed ? Math.min(82, 46 * payloadFactor + env.windSpeedMs * 0.9) : 0;
  const climbDelta = armed ? verticalSpeedMs * 3.8 : 0;
  const speedDelta = armed ? horizontalSpeedMs * 0.95 : 0;

  const motorOffsets = [
    -pitchDeg * 0.35 + rollDeg * 0.35,
    -pitchDeg * 0.35 - rollDeg * 0.35,
    pitchDeg * 0.35 + rollDeg * 0.35,
    pitchDeg * 0.35 - rollDeg * 0.35,
  ];

  const motors: MotorTelemetry[] = prev.motors.map((m, idx) => {
    const imbalance = faults.motorImbalance && idx === 1 ? -22 : 0;
    const throttle = armed
      ? Math.max(12, Math.min(100, hoverThrottle + climbDelta + speedDelta + motorOffsets[idx] + imbalance))
      : 0;
    const rpm = armed
      ? Math.round(airframeBaseRpm * (0.45 + (throttle / 100) * 1.05) + noise(settings.simulation.sensorNoise, 65))
      : 0;
    const targetTemp = env.ambientTempC + (armed ? 14 + throttle * 0.42 + (faults.motorImbalance && idx === 1 ? 26 : 0) : 4);
    const tempC = m.tempC + (targetTemp - m.tempC) * Math.min(1, dt * 0.5);
    const currentA = armed ? Number((2.2 + (throttle / 100) * 12.5).toFixed(2)) : 0.2;
    const status: MotorTelemetry['status'] =
      faults.motorImbalance && idx === 1
        ? 'Fault'
        : tempC > 68 || throttle > 90
        ? 'Warning'
        : tempC > 55
        ? 'Elevated'
        : 'Nominal';

    return {
      ...m,
      rpm,
      throttlePct: Math.round(throttle),
      tempC: Number(tempC.toFixed(1)),
      currentA,
      status,
    };
  });

  // Battery & Electrical telemetry
  const totalCurrentA = motors.reduce((acc, m) => acc + m.currentA, 0) + (armed ? 2.4 : 0.8);
  let batteryPct = prev.sensors.battery.percentage;
  if (faults.lowBatteryTest && batteryPct > 16) {
    batteryPct = 15.8;
  } else {
    const mahDelta = (totalCurrentA * 1000 * dt) / 3600;
    const drainPct = (mahDelta / settings.drone.batteryCapacityMah) * 100 * (armed ? 3.2 : 0.08);
    batteryPct = Math.max(0, batteryPct - drainPct);
  }

  // Auto-RTL or forced land if battery critically depleted
  if (batteryPct <= 3 && armed) {
    mode = 'LANDING';
  }

  const nominalVoltage = 20.4 + (batteryPct / 100) * 4.8;
  const voltageSag = Math.min(1.1, totalCurrentA * 0.015);
  const voltageV = Number(Math.max(19.6, nominalVoltage - voltageSag).toFixed(2));
  const powerW = Number((voltageV * totalCurrentA).toFixed(1));
  const mahConsumed = Math.round(((100 - batteryPct) / 100) * settings.drone.batteryCapacityMah);
  const estimatedMinutesLeft =
    totalCurrentA > 0.5
      ? Number((((batteryPct / 100) * settings.drone.batteryCapacityMah) / (totalCurrentA * 1000) * 60 / 3.2).toFixed(1))
      : 45;

  // Communication Signal Strength
  const distFromHq = Math.hypot(x - LANDING_ZONES[0].x, z - LANDING_ZONES[0].z, y);
  const weatherAttenuation = env.rainIntensity * 8 + env.fogDensity * 5;
  const signalStrengthPct = faults.commDrop
    ? Math.max(12, Math.round(24 + noise(settings.simulation.sensorNoise, 6)))
    : Math.max(
        38,
        Math.min(100, Math.round(100 - distFromHq * 0.14 - weatherAttenuation + noise(settings.simulation.sensorNoise, 1.5)))
      );

  // GPS & Full Sensor Suite
  const gpsCoords = worldToGps(x, z);
  const sn = settings.simulation.sensorNoise;
  const filterGain = settings.sensors.kalmanFilter ? 0.45 : 1.0;

  const satellites = faults.gpsLoss
    ? Math.max(2, Math.round(3 + noise(sn, 1)))
    : settings.sensors.gpsMode === 'RTK-Precision'
    ? 18
    : settings.sensors.gpsMode === 'Dual-Band'
    ? 15
    : 12;

  const baroPressureHpa = Number(
    (1013.25 * Math.pow(1 - 0.0000225577 * y, 5.25588) + noise(sn, 0.08 * filterGain)).toFixed(2)
  );

  const ax = Number(((vx - prev.velocity.x) / Math.max(dt, 0.016) + noise(sn, 0.18 * filterGain)).toFixed(2));
  const ay = Number((9.81 + (vy - prev.velocity.y) / Math.max(dt, 0.016) + noise(sn, 0.12 * filterGain)).toFixed(2));
  const az = Number(((vz - prev.velocity.z) / Math.max(dt, 0.016) + noise(sn, 0.18 * filterGain)).toFixed(2));

  const gx = Number(((pitchDeg - prev.pitchDeg) / Math.max(dt, 0.016) + noise(sn, 0.4 * filterGain)).toFixed(2));
  const gy = Number(((yawDeg - prev.yawDeg) / Math.max(dt, 0.016) + noise(sn, 0.4 * filterGain)).toFixed(2));
  const gz = Number(((rollDeg - prev.rollDeg) / Math.max(dt, 0.016) + noise(sn, 0.4 * filterGain)).toFixed(2));

  const magRad = (yawDeg * Math.PI) / 180;
  const mx = Number((25.0 * Math.cos(magRad) + noise(sn, 0.5)).toFixed(1));
  const my = Number((-14.5 * Math.sin(magRad) + noise(sn, 0.5)).toFixed(1));
  const mz = Number((42.0 + noise(sn, 0.4)).toFixed(1));

  // Append breadcrumb trail point if moved >= 1.2m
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
      horizontalSpeedMs: Number(horizontalSpeedMs.toFixed(2)),
      verticalSpeedMs: Number(verticalSpeedMs.toFixed(2)),
      flightDurationSec,
      totalDistanceM,
      maxAltitudeReachedM,
      missionProgressPct,
      activeWaypointIndex,
      signalStrengthPct,
      motors,
      trail,
      sensors: {
        gps: {
          lat: gpsCoords.lat,
          lon: gpsCoords.lon,
          altitudeM: Number((y + noise(sn, 0.15 * filterGain)).toFixed(2)),
          satellites,
          hdop: faults.gpsLoss ? 4.8 : settings.sensors.gpsMode === 'RTK-Precision' ? 0.65 : 1.15,
          signalDbm: faults.gpsLoss ? -112 : Math.round(-62 - distFromHq * 0.08),
          status: faults.gpsLoss ? 'Lost' : env.weather === 'Storm' ? 'Degraded' : 'Nominal',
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
          gx,
          gy,
          gz,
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
          status: env.weather === 'Storm' ? 'Interference' : 'Nominal',
        },
        temperature: {
          ambientC: Number(env.ambientTempC.toFixed(1)),
          avionicsC: Number((env.ambientTempC + (armed ? 14.5 : 8.5) + totalCurrentA * 0.15).toFixed(1)),
          batteryC: Number((env.ambientTempC + (armed ? 11.2 : 5.2) + totalCurrentA * 0.22).toFixed(1)),
          status: env.ambientTempC + totalCurrentA * 0.22 > 52 ? 'Elevated' : 'Nominal',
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
