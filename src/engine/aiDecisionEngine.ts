import { getRangeConfig } from '../data/worldEnvironment';
import {
  AIDecisionSnapshot,
  AIRecommendation,
  DroneState,
  EnvironmentState,
  FaultInjectionState,
  TestRangeId,
  UserSettings,
  Waypoint,
} from '../types/drone';

export interface ObstacleProximity {
  name: string;
  distanceM: number;
  repulseX: number;
  repulseZ: number;
  requiredClearanceAlt: number;
}

export function evaluateObstacleProximity(
  x: number,
  y: number,
  z: number,
  env: EnvironmentState
): ObstacleProximity {
  const range = getRangeConfig(env.testRange);
  let nearestName = 'Clear Airspace';
  let minDistance = 999;
  let repulseX = 0;
  let repulseZ = 0;
  let requiredClearanceAlt = 15;

  if (env.showBuildings) {
    for (const b of range.buildings) {
      const halfW = b.width / 2;
      const halfD = b.depth / 2;
      const dx = Math.max(Math.abs(x - b.x) - halfW, 0);
      const dz = Math.max(Math.abs(z - b.z) - halfD, 0);
      const dy = Math.max(y - b.height, 0);
      const dist = Math.sqrt(dx * dx + dz * dz + dy * dy);
      if (dist < minDistance) {
        minDistance = dist;
        nearestName = b.name;
        requiredClearanceAlt = b.height + 8;
      }
      if (dist < 10 && y < b.height + 4) {
        const vx = x - b.x;
        const vz = z - b.z;
        const len = Math.hypot(vx, vz) || 1;
        const weight = (10 - dist) / 10;
        repulseX += (vx / len) * weight;
        repulseZ += (vz / len) * weight;
      }
    }
  }

  if (env.showObstacles) {
    for (const obs of range.obstacles) {
      const horiz = Math.max(Math.hypot(x - obs.x, z - obs.z) - obs.radius, 0);
      const vert = obs.type === 'Restricted Zone' ? 0 : Math.max(y - obs.height, 0);
      const dist = Math.sqrt(horiz * horiz + vert * vert);
      if (dist < minDistance) {
        minDistance = dist;
        nearestName = obs.name;
        requiredClearanceAlt = obs.height + 6;
      }
      if (dist < 12 && (obs.type === 'Restricted Zone' || y < obs.height + 5)) {
        const vx = x - obs.x;
        const vz = z - obs.z;
        const len = Math.hypot(vx, vz) || 1;
        const weight = (12 - dist) / 12;
        repulseX += (vx / len) * weight * 1.45;
        repulseZ += (vz / len) * weight * 1.45;
      }
    }
  }

  return {
    name: nearestName,
    distanceM: minDistance === 999 ? 120 : minDistance,
    repulseX,
    repulseZ,
    requiredClearanceAlt,
  };
}

export function findNearestLandingZone(x: number, z: number, rangeId: TestRangeId = 'CHALLAKERE_ATR') {
  const zones = getRangeConfig(rangeId).landingZones;
  let nearest = zones[0];
  let minDist = Infinity;
  for (const lz of zones) {
    const d = Math.hypot(x - lz.x, z - lz.z);
    if (d < minDist) {
      minDist = d;
      nearest = lz;
    }
  }
  return { zone: nearest, distanceM: minDist };
}

export function computeRouteMetrics(waypoints: Waypoint[], env: EnvironmentState, settings: UserSettings) {
  if (waypoints.length === 0) {
    return {
      totalDistanceM: 0,
      estimatedDurationSec: 0,
      estimatedBatteryPct: 0,
      obstacleConflicts: 0,
    };
  }

  let dist = 0;
  let duration = 0;
  let conflicts = 0;
  let prevX = 0;
  let prevY = 0;
  let prevZ = 0;

  for (const wp of waypoints) {
    const segDist = Math.hypot(wp.x - prevX, wp.altitudeM - prevY, wp.z - prevZ);
    dist += segDist;
    const effectiveSpeed = Math.max(2, wp.speedMs - env.windSpeedMs * 0.12);
    duration += segDist / effectiveSpeed + (wp.action === 'Hover' || wp.action === 'Scan' ? 6 : 0);

    const midX = (prevX + wp.x) / 2;
    const midY = (prevY + wp.altitudeM) / 2;
    const midZ = (prevZ + wp.z) / 2;
    const prox = evaluateObstacleProximity(midX, midY, midZ, env);
    if (prox.distanceM < 6) {
      conflicts += 1;
    }

    prevX = wp.x;
    prevY = wp.altitudeM;
    prevZ = wp.z;
  }

  const windPenalty = 1 + env.windSpeedMs * 0.025 + env.rainIntensity * 0.12;
  const payloadPenalty = 1 + settings.drone.payloadKg * 0.08;
  const capacityFactor = 6800 / Math.max(3000, settings.drone.batteryCapacityMah);
  const batteryPct = Math.min(99, (duration / 60) * 3.2 * windPenalty * payloadPenalty * capacityFactor);

  return {
    totalDistanceM: dist,
    estimatedDurationSec: duration,
    estimatedBatteryPct: batteryPct,
    obstacleConflicts: conflicts,
  };
}

export function optimizeWaypointsAI(waypoints: Waypoint[], env: EnvironmentState): Waypoint[] {
  if (waypoints.length <= 2) return waypoints;

  const hasFinalLand = waypoints[waypoints.length - 1].action === 'Land';
  const pool = hasFinalLand ? waypoints.slice(0, -1) : [...waypoints];
  const ordered: Waypoint[] = [];
  let curX = 0;
  let curZ = 0;

  while (pool.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < pool.length; i++) {
      const d = Math.hypot(pool[i].x - curX, pool[i].z - curZ);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const chosen = { ...pool.splice(bestIdx, 1)[0] };
    const prox = evaluateObstacleProximity(chosen.x, chosen.altitudeM, chosen.z, env);
    if (prox.distanceM < 8) {
      chosen.altitudeM = Math.min(95, Math.max(chosen.altitudeM, Math.ceil(prox.requiredClearanceAlt)));
    }
    ordered.push(chosen);
    curX = chosen.x;
    curZ = chosen.z;
  }

  if (hasFinalLand) {
    ordered.push({ ...waypoints[waypoints.length - 1] });
  }

  return ordered.map((wp, idx) => ({
    ...wp,
    label: wp.label.replace(/^WP-\d+/, `WP-${String(idx + 1).padStart(2, '0')}`),
  }));
}

export function computeAIDecisions(
  drone: DroneState,
  env: EnvironmentState,
  waypoints: Waypoint[],
  settings: UserSettings,
  faults: FaultInjectionState
): AIDecisionSnapshot {
  const prox = evaluateObstacleProximity(drone.position.x, drone.position.y, drone.position.z, env);
  const nearestLz = findNearestLandingZone(drone.position.x, drone.position.z, env.testRange);

  let collisionRisk = 0;
  if (drone.position.y > 0.6) {
    if (prox.distanceM < 5) collisionRisk = 94;
    else if (prox.distanceM < 10) collisionRisk = Math.round(85 - (prox.distanceM - 5) * 8);
    else if (prox.distanceM < 22) collisionRisk = Math.round(45 - (prox.distanceM - 10) * 3);
    else collisionRisk = Math.max(3, Math.round(12 - prox.distanceM * 0.1));
    collisionRisk = Math.min(
      99,
      Math.round(collisionRisk + drone.horizontalSpeedMs * 0.8 + (env.windSpeedMs + faults.crosswindShearMs) * 0.6)
    );
  } else {
    collisionRisk = 2;
  }

  const rtlFlightSec = nearestLz.distanceM / 6.5 + drone.position.y / 2.5 + 12;
  const batteryRequiredToRtlPct = Math.min(
    45,
    Math.max(4, (rtlFlightSec / 60) * 3.8 * (1 + (env.windSpeedMs + faults.crosswindShearMs) * 0.03))
  );
  const batteryMarginPct = drone.sensors.battery.percentage - batteryRequiredToRtlPct;

  const effectiveWind = env.windSpeedMs + faults.crosswindShearMs;
  const weatherSafetyScore = Math.max(
    10,
    Math.min(
      100,
      Math.round(
        100 -
          effectiveWind * 2.6 -
          env.rainIntensity * 28 -
          env.fogDensity * 22 -
          (env.ambientTempC < 2 || env.ambientTempC > 42 ? 10 : 0)
      )
    )
  );

  const recommendedCruiseSpeedMs = Math.max(
    4,
    Number((settings.drone.maxHorizontalSpeedMs * (weatherSafetyScore / 100) * 0.62).toFixed(1))
  );
  const recommendedAltitudeM = Math.min(
    settings.drone.maxAltitudeM,
    Math.max(24, Math.ceil(prox.requiredClearanceAlt + (effectiveWind > 12 ? -4 : 4)))
  );

  const recommendations: AIRecommendation[] = [];

  // FDIR Active Advisories
  if (faults.rotorEfficiencyLossPct >= 10) {
    recommendations.push({
      id: 'rec-fdir-rotor',
      category: 'FDIR',
      severity: faults.rotorEfficiencyLossPct >= 35 ? 'critical' : 'warning',
      title: `FDIR Isolated Rotor M${faults.rotorLossMotorIndex + 1} (${faults.rotorEfficiencyLossPct}% Loss)`,
      explanation: `Control-allocation mixer re-weighted opposing rotors to maintain roll/pitch authority. Bus draw increased to ${drone.sensors.battery.currentA.toFixed(1)} A. Recommended recovery to ${nearestLz.zone.name}.`,
      confidencePct: 97,
      actionLabel: 'Execute FDIR RTL',
      actionType: 'RTL',
    });
  }

  if (faults.navicFaultMode !== 'NOMINAL' || faults.gpsLoss) {
    recommendations.push({
      id: 'rec-fdir-navic',
      category: 'FDIR',
      severity: 'critical',
      title: `NavIC / IRNSS ${faults.navicFaultMode === 'SPOOFING' ? 'Spoofing' : 'Jamming'} Rejected by EKF`,
      explanation: `Kalman position innovation reached ${drone.ekf.posInnovationM.toFixed(2)} m (χ² = ${drone.ekf.nisChiSquare.toFixed(1)} > ${drone.ekf.nisThreshold}). Tightly-coupled INS dead-reckoning engaged.`,
      confidencePct: 96,
      actionLabel: 'Safe INS Recovery',
      actionType: 'LAND_NEAREST',
    });
  }

  if (faults.crosswindShearMs >= 6) {
    recommendations.push({
      id: 'rec-fdir-shear',
      category: 'Weather',
      severity: faults.crosswindShearMs >= 12 ? 'critical' : 'warning',
      title: `Crosswind Shear Gust (+${faults.crosswindShearMs.toFixed(0)} m/s) Envelope Load`,
      explanation: `Angle of attack α = ${drone.sixDof.alphaDeg.toFixed(1)}°, airspeed Va = ${drone.sixDof.airspeedMs.toFixed(1)} m/s. Cap cruise velocity to preserve pitch/roll control margin.`,
      confidencePct: 93,
      actionLabel: 'Cap Cruise Envelope',
      actionType: 'REDUCE_SPEED',
    });
  }

  if (drone.sensors.battery.percentage <= 22 || batteryMarginPct < 10) {
    recommendations.push({
      id: 'rec-battery-crit',
      category: 'Battery',
      severity: 'critical',
      title: 'Propulsion Bus Reserve Approaching RTL Floor',
      explanation: `Battery at ${drone.sensors.battery.percentage.toFixed(1)}% (${drone.sensors.battery.voltageV.toFixed(2)} V). ${batteryRequiredToRtlPct.toFixed(1)}% required to reach ${nearestLz.zone.name}.`,
      confidencePct: 96,
      actionLabel: 'Return to Landing Zone',
      actionType: 'RTL',
    });
  }

  if (collisionRisk >= 60) {
    recommendations.push({
      id: 'rec-obstacle-high',
      category: 'Obstacle',
      severity: 'critical',
      title: `Airspace Conflict Near ${prox.name}`,
      explanation: `Slant separation ${prox.distanceM.toFixed(1)} m. Climb to ${Math.ceil(prox.requiredClearanceAlt)} m AGL or trigger A*/RRT* corridor replan.`,
      confidencePct: 94,
      actionLabel: `Climb to ${Math.ceil(prox.requiredClearanceAlt)} m`,
      actionType: 'CLIMB_SAFE',
    });
  }

  const routeMetrics = computeRouteMetrics(waypoints, env, settings);
  if (routeMetrics.obstacleConflicts > 0) {
    recommendations.push({
      id: 'rec-route-opt',
      category: 'Route',
      severity: 'warning',
      title: 'Trajectory Intersects Structure / NFZ Buffer',
      explanation: `${routeMetrics.obstacleConflicts} route leg(s) violate minimum separation. Engage A* / RRT* obstacle avoidance replanner.`,
      confidencePct: 93,
      actionLabel: 'Optimize Corridor',
      actionType: 'OPTIMIZE_ROUTE',
    });
  }

  if (recommendations.length < 2) {
    recommendations.push({
      id: 'rec-nominal-ready',
      category: 'Autonomous',
      severity: 'info',
      title: `Nominal Flight Envelope · ${nearestLz.zone.name} Verified`,
      explanation: `EKF innovation χ² = ${drone.ekf.nisChiSquare.toFixed(2)} (nominal < ${drone.ekf.nisThreshold}). ${waypoints.length}-leg route requires ~${routeMetrics.estimatedBatteryPct.toFixed(1)}% bus energy.`,
      confidencePct: 94,
      actionLabel: 'Execute Autonomous Sortie',
      actionType: 'START_AUTO',
    });
  }

  return {
    collisionRiskPct: collisionRisk,
    nearestObstacleName: prox.name,
    nearestObstacleDistM: prox.distanceM,
    nearestLandingZoneName: nearestLz.zone.name,
    nearestLandingZoneDistM: nearestLz.distanceM,
    batteryRequiredToRtlPct,
    batteryMarginPct,
    weatherSafetyScore,
    recommendedCruiseSpeedMs,
    recommendedAltitudeM,
    recommendations,
  };
}
