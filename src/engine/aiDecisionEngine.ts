import { BUILDINGS, LANDING_ZONES, OBSTACLES } from '../data/worldEnvironment';
import {
  AIDecisionSnapshot,
  AIRecommendation,
  DroneState,
  EnvironmentState,
  FaultInjectionState,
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
  let nearestName = 'Clear Airspace';
  let minDistance = 999;
  let repulseX = 0;
  let repulseZ = 0;
  let requiredClearanceAlt = 15;

  if (env.showBuildings) {
    for (const b of BUILDINGS) {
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
    for (const obs of OBSTACLES) {
      const horiz = Math.max(Math.hypot(x - obs.x, z - obs.z) - obs.radius, 0);
      const vert = Math.max(y - obs.height, 0);
      const dist = Math.sqrt(horiz * horiz + vert * vert);
      if (dist < minDistance) {
        minDistance = dist;
        nearestName = obs.name;
        requiredClearanceAlt = obs.height + 6;
      }
      if (dist < 12 && y < obs.height + 5) {
        const vx = x - obs.x;
        const vz = z - obs.z;
        const len = Math.hypot(vx, vz) || 1;
        const weight = (12 - dist) / 12;
        repulseX += (vx / len) * weight * 1.3;
        repulseZ += (vz / len) * weight * 1.3;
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

export function findNearestLandingZone(x: number, z: number) {
  let nearest = LANDING_ZONES[0];
  let minDist = Infinity;
  for (const lz of LANDING_ZONES) {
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

    // Check midpoint clearance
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
  const capacityFactor = 6200 / Math.max(3000, settings.drone.batteryCapacityMah);
  const batteryPct = Math.min(99, (duration / 60) * 3.4 * windPenalty * payloadPenalty * capacityFactor);

  return {
    totalDistanceM: dist,
    estimatedDurationSec: duration,
    estimatedBatteryPct: batteryPct,
    obstacleConflicts: conflicts,
  };
}

export function optimizeWaypointsAI(waypoints: Waypoint[], env: EnvironmentState): Waypoint[] {
  if (waypoints.length <= 2) return waypoints;

  // Keep landing waypoint at the end if the last waypoint is a Land action
  const hasFinalLand = waypoints[waypoints.length - 1].action === 'Land';
  const pool = hasFinalLand ? waypoints.slice(0, -1) : [...waypoints];
  const ordered: Waypoint[] = [];
  let curX = 0;
  let curZ = 0;

  // Nearest-neighbor greedy TSP optimization + obstacle clearance elevation lift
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
      chosen.altitudeM = Math.min(90, Math.max(chosen.altitudeM, Math.ceil(prox.requiredClearanceAlt)));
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
  const nearestLz = findNearestLandingZone(drone.position.x, drone.position.z);

  // Collision risk calculation (0-100)
  let collisionRisk = 0;
  if (drone.position.y > 0.6) {
    if (prox.distanceM < 5) collisionRisk = 94;
    else if (prox.distanceM < 10) collisionRisk = Math.round(85 - (prox.distanceM - 5) * 8);
    else if (prox.distanceM < 22) collisionRisk = Math.round(45 - (prox.distanceM - 10) * 3);
    else collisionRisk = Math.max(3, Math.round(12 - prox.distanceM * 0.1));
    // Add speed & wind coupling
    collisionRisk = Math.min(99, Math.round(collisionRisk + drone.horizontalSpeedMs * 0.8 + env.windSpeedMs * 0.6));
  } else {
    collisionRisk = 2;
  }

  // Energy to return to nearest landing zone
  const rtlFlightSec = nearestLz.distanceM / 6.5 + drone.position.y / 2.5 + 12;
  const batteryRequiredToRtlPct = Math.min(
    45,
    Math.max(4, (rtlFlightSec / 60) * 3.8 * (1 + env.windSpeedMs * 0.03))
  );
  const batteryMarginPct = drone.sensors.battery.percentage - batteryRequiredToRtlPct;

  // Weather safety score (0 - 100)
  const weatherSafetyScore = Math.max(
    12,
    Math.min(
      100,
      Math.round(
        100 -
          env.windSpeedMs * 2.7 -
          env.rainIntensity * 28 -
          env.fogDensity * 22 -
          (env.ambientTempC < 2 || env.ambientTempC > 38 ? 10 : 0)
      )
    )
  );

  const recommendedCruiseSpeedMs = Math.max(
    4,
    Number((settings.drone.maxHorizontalSpeedMs * (weatherSafetyScore / 100) * 0.62).toFixed(1))
  );
  const recommendedAltitudeM = Math.min(
    settings.drone.maxAltitudeM,
    Math.max(24, Math.ceil(prox.requiredClearanceAlt + (env.windSpeedMs > 12 ? -4 : 4)))
  );

  const recommendations: AIRecommendation[] = [];

  // 1. Battery-aware flight planning
  if (drone.sensors.battery.percentage <= 22 || batteryMarginPct < 10) {
    recommendations.push({
      id: 'rec-battery-crit',
      category: 'Battery',
      severity: 'critical',
      title: 'Battery Reserve Approaching RTL Threshold',
      explanation: `Battery level is at ${drone.sensors.battery.percentage.toFixed(1)}% with an estimated ${batteryRequiredToRtlPct.toFixed(1)}% needed to reach ${nearestLz.zone.name} (${nearestLz.distanceM.toFixed(0)} m away). Recommended action is to return to the landing zone immediately.`,
      confidencePct: 96,
      actionLabel: 'Return to Landing Zone',
      actionType: 'RTL',
    });
  } else if (drone.sensors.battery.percentage <= 40) {
    recommendations.push({
      id: 'rec-battery-warn',
      category: 'Battery',
      severity: 'warning',
      title: 'Battery Level Decreasing Under Load',
      explanation: `Current power draw is ${drone.sensors.battery.powerW.toFixed(0)} W. Plan recovery to ${nearestLz.zone.name} within ${drone.sensors.battery.estimatedMinutesLeft.toFixed(1)} min to maintain a 20% safety reserve.`,
      confidencePct: 91,
      actionLabel: 'Plan Return to LZ',
      actionType: 'RTL',
    });
  }

  // 2. Obstacle & Collision Risk
  if (collisionRisk >= 60) {
    recommendations.push({
      id: 'rec-obstacle-high',
      category: 'Obstacle',
      severity: 'critical',
      title: `Proximity Hazard Near ${prox.name}`,
      explanation: `Simulated LiDAR detects ${prox.name} at ${prox.distanceM.toFixed(1)} m slant range. Recommended action is to climb to ${Math.ceil(prox.requiredClearanceAlt)} m AGL to clear the vertical obstacle envelope.`,
      confidencePct: 94,
      actionLabel: `Climb to ${Math.ceil(prox.requiredClearanceAlt)} m`,
      actionType: 'CLIMB_SAFE',
    });
  } else if (collisionRisk >= 35) {
    recommendations.push({
      id: 'rec-obstacle-mod',
      category: 'Obstacle',
      severity: 'advisory',
      title: `Monitor Clearance Around ${prox.name}`,
      explanation: `Nearest vertical structure (${prox.name}) is ${prox.distanceM.toFixed(1)} m away. Auto-avoidance boundary is active.`,
      confidencePct: 87,
      actionLabel: 'Elevate Cruise Layer',
      actionType: 'CLIMB_SAFE',
    });
  }

  // 3. Weather-based recommendation
  if (env.windSpeedMs >= 13 || env.weather === 'Storm') {
    recommendations.push({
      id: 'rec-weather-severe',
      category: 'Weather',
      severity: 'warning',
      title: 'High Crosswind & Turbulence Advisory',
      explanation: `Sustained wind of ${env.windSpeedMs.toFixed(1)} m/s from ${env.windDirectionDeg}° increases motor load and drift error. Reduce cruise speed to ${recommendedCruiseSpeedMs} m/s or land at ${nearestLz.zone.name}.`,
      confidencePct: 92,
      actionLabel: 'Land at Nearest LZ',
      actionType: 'LAND_NEAREST',
    });
  } else if (env.rainIntensity > 0.3 || env.fogDensity > 0.45) {
    recommendations.push({
      id: 'rec-weather-vis',
      category: 'Weather',
      severity: 'advisory',
      title: 'Reduced Optical Visibility Conditions',
      explanation: `Simulated ${env.weather.toLowerCase()} reduces optical camera range. Prioritize Barometer + LiDAR altitude hold and limit cruise velocity to ${recommendedCruiseSpeedMs} m/s.`,
      confidencePct: 86,
      actionLabel: 'Apply Safe Speed Profile',
      actionType: 'REDUCE_SPEED',
    });
  }

  // 4. Fault awareness
  if (faults.gpsLoss || faults.commDrop || faults.imuDrift) {
    recommendations.push({
      id: 'rec-fault-resp',
      category: 'Landing',
      severity: 'critical',
      title: 'Degraded Sensor / Link Telemetry Detected',
      explanation: `Active simulated anomaly (${[
        faults.gpsLoss && 'GPS signal loss',
        faults.commDrop && 'RF comm drop',
        faults.imuDrift && 'IMU drift',
      ]
        .filter(Boolean)
        .join(', ')}). Initiate controlled descent at ${nearestLz.zone.name} using optical-flow fallback.`,
      confidencePct: 95,
      actionLabel: 'Execute Safe Landing',
      actionType: 'LAND_NEAREST',
    });
  }

  // 5. Route Optimization & Autonomous Guidance
  const routeMetrics = computeRouteMetrics(waypoints, env, settings);
  if (routeMetrics.obstacleConflicts > 0) {
    recommendations.push({
      id: 'rec-route-opt',
      category: 'Route',
      severity: 'warning',
      title: 'Waypoint Trajectory Intersects Safety Buffer',
      explanation: `${routeMetrics.obstacleConflicts} planned route segment(s) pass within 6 m of mapped structures. Run AI route optimization to re-order waypoints and elevate clearance altitudes.`,
      confidencePct: 93,
      actionLabel: 'Optimize Flight Path',
      actionType: 'OPTIMIZE_ROUTE',
    });
  } else if (drone.mode === 'STANDBY' || drone.mode === 'HOVER') {
    recommendations.push({
      id: 'rec-auto-ready',
      category: 'Autonomous',
      severity: 'info',
      title: 'Autonomous Mission Profile Validated',
      explanation: `Current ${waypoints.length}-waypoint mission (${routeMetrics.totalDistanceM.toFixed(0)} m) requires ~${routeMetrics.estimatedBatteryPct.toFixed(1)}% battery under current wind conditions. Ready for simulated autonomous execution.`,
      confidencePct: 89,
      actionLabel: 'Start Autonomous Flight',
      actionType: 'START_AUTO',
    });
  }

  // Always guarantee at least 2 meaningful engineering insights
  if (recommendations.length < 2) {
    recommendations.push({
      id: 'rec-landing-zone',
      category: 'Landing',
      severity: 'info',
      title: `Primary Recovery Site: ${nearestLz.zone.name}`,
      explanation: `${nearestLz.zone.name} is ${nearestLz.distanceM.toFixed(0)} m from current position with clear approach vector. Estimated recovery energy: ${batteryRequiredToRtlPct.toFixed(1)}% battery.`,
      confidencePct: 94,
      actionLabel: 'Route to Landing Zone',
      actionType: 'RTL',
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
