import React from 'react';
import { BrainCircuit, Compass, Navigation, Play, ShieldAlert, Sparkles } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { computeRouteMetrics } from '../../engine/aiDecisionEngine';
import { formatAltitude, formatDistance, formatDuration, formatSpeed } from '../../utils/units';

export const AIFlightControlModule: React.FC = () => {
  const {
    drone,
    environment,
    waypoints,
    settings,
    aiSnapshot,
    executeAIAction,
    optimizeWaypoints,
    startAutonomousMission,
    returnToLaunch,
    updateSettings,
  } = useSimulation();

  const u = settings.units;
  const routeMetrics = computeRouteMetrics(waypoints, environment, settings);

  const riskTone =
    aiSnapshot.collisionRiskPct >= 60
      ? 'text-rose-500'
      : aiSnapshot.collisionRiskPct >= 35
      ? 'text-amber-500'
      : 'text-emerald-600 dark:text-emerald-400';

  const weatherTone =
    aiSnapshot.weatherSafetyScore < 50
      ? 'text-rose-500'
      : aiSnapshot.weatherSafetyScore < 75
      ? 'text-amber-500'
      : 'text-emerald-600 dark:text-emerald-400';

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
            Decision Support Engine · Simulated Heuristic AI Model (Non-Flight-Certified)
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            AI-Assisted Flight Control
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={optimizeWaypoints}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Optimize Route
          </button>
          <button
            type="button"
            onClick={() => startAutonomousMission('AI-Guided Waypoint Mission')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Autonomous Waypoint Navigation
          </button>
          <button
            type="button"
            onClick={() => returnToLaunch()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-slate-800 dark:text-slate-200 hover:border-cyan-500 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5" />
            Intelligent Return to LZ
          </button>
        </div>
      </div>

      {/* Explicit Transparency Disclaimer */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#0b1326] text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        <span className="font-semibold text-slate-900 dark:text-slate-100">Simulation Notice:</span> All obstacle
        detection, collision-risk estimates, battery return margins, and route optimization outputs shown in this module
        are computed by a local deterministic physics &amp; heuristic AI simulation engine. They do not connect to real
        aircraft or an external flight-certified ML model unless bridged via the Python inference API in Settings.
      </div>

      {/* 4 Core AI Evaluation Gauges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Collision Risk Estimation</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className={`text-3xl font-mono font-semibold tabular-nums ${riskTone}`}>
              {aiSnapshot.collisionRiskPct}
            </span>
            <span className="text-xs font-mono text-slate-400">%</span>
          </div>
          <p className="mt-2 text-xs font-mono text-slate-500 dark:text-slate-400">
            Nearest: {aiSnapshot.nearestObstacleName} ({formatDistance(aiSnapshot.nearestObstacleDistM, u).value}{' '}
            {formatDistance(aiSnapshot.nearestObstacleDistM, u).unit})
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Battery-Aware RTL Margin</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span
              className={`text-3xl font-mono font-semibold tabular-nums ${
                aiSnapshot.batteryMarginPct < 15 ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {aiSnapshot.batteryMarginPct >= 0 ? '+' : ''}
              {aiSnapshot.batteryMarginPct.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-400">% reserve</span>
          </div>
          <p className="mt-2 text-xs font-mono text-slate-500 dark:text-slate-400">
            RTL Cost: {aiSnapshot.batteryRequiredToRtlPct.toFixed(1)}% · {aiSnapshot.nearestLandingZoneName}
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Weather Flight Suitability</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className={`text-3xl font-mono font-semibold tabular-nums ${weatherTone}`}>
              {aiSnapshot.weatherSafetyScore}
            </span>
            <span className="text-xs font-mono text-slate-400">/ 100</span>
          </div>
          <p className="mt-2 text-xs font-mono text-slate-500 dark:text-slate-400">
            Rec Cruise: {formatSpeed(aiSnapshot.recommendedCruiseSpeedMs, u).value}{' '}
            {formatSpeed(aiSnapshot.recommendedCruiseSpeedMs, u).unit} · {environment.weather}
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Planned Route Assessment</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-mono font-semibold tabular-nums text-cyan-600 dark:text-cyan-400">
              {routeMetrics.estimatedBatteryPct.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-400">% est. energy</span>
          </div>
          <p className="mt-2 text-xs font-mono text-slate-500 dark:text-slate-400">
            {waypoints.length} WPs · {formatDuration(routeMetrics.estimatedDurationSec)} ·{' '}
            {routeMetrics.obstacleConflicts} conflicts
          </p>
        </div>
      </div>

      {/* Main Split: Actionable AI Recommendations + Autonomous Safety Parameters */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BrainCircuit className="w-4 h-4 text-cyan-500" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Active AI Recommendations &amp; Reasoning
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {aiSnapshot.recommendations.length} live advisories
            </span>
          </div>

          <div className="space-y-3">
            {aiSnapshot.recommendations.map((rec) => {
              const sevColor =
                rec.severity === 'critical'
                  ? 'text-rose-500'
                  : rec.severity === 'warning'
                  ? 'text-amber-500'
                  : rec.severity === 'advisory'
                  ? 'text-cyan-600 dark:text-cyan-400'
                  : 'text-emerald-600 dark:text-emerald-400';

              return (
                <div
                  key={rec.id}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className={`font-semibold uppercase ${sevColor}`}>{rec.severity}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500 dark:text-slate-400">{rec.category}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        Simulated Confidence {rec.confidencePct}%
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{rec.title}</h3>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 max-w-2xl">
                      {rec.explanation}
                    </p>
                  </div>

                  {rec.actionType && rec.actionLabel && (
                    <button
                      type="button"
                      onClick={() => executeAIAction(rec.actionType!)}
                      className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {rec.actionLabel}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Autonomous Subsystems Toggle & Envelope Panel */}
        <div className="xl:col-span-4 space-y-4">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] space-y-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-cyan-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Autonomous Safeguard Controls
              </h2>
            </div>

            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between gap-3 cursor-pointer py-1">
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">Auto Obstacle Repulsion</p>
                  <p className="text-slate-500 dark:text-slate-400">Steer away from buildings &amp; masts &lt; 10 m</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.simulation.autoObstacleAvoidance}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      simulation: { ...prev.simulation, autoObstacleAvoidance: e.target.checked },
                    }))
                  }
                  className="h-4 w-4 accent-cyan-500 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer py-1 border-t border-slate-100 dark:border-slate-800 pt-3">
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">Kalman Sensor Fusion</p>
                  <p className="text-slate-500 dark:text-slate-400">Attenuates GPS &amp; IMU estimation noise</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.sensors.kalmanFilter}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      sensors: { ...prev.sensors, kalmanFilter: e.target.checked },
                    }))
                  }
                  className="h-4 w-4 accent-cyan-500 cursor-pointer"
                />
              </label>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Recommended Altitude</span>
                <span className="text-slate-900 dark:text-slate-100">
                  {formatAltitude(aiSnapshot.recommendedAltitudeM, u).value}{' '}
                  {formatAltitude(aiSnapshot.recommendedAltitudeM, u).unit}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Active Waypoint</span>
                <span className="text-cyan-600 dark:text-cyan-400">
                  {drone.mode === 'AUTONOMOUS'
                    ? `${drone.activeWaypointIndex + 1} / ${waypoints.length}`
                    : 'Standby'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">LiDAR Scan Radius</span>
                <span className="text-slate-900 dark:text-slate-100">{settings.sensors.lidarRangeM} m</span>
              </div>
            </div>
          </div>

          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] space-y-3">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-cyan-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Intelligent Landing Recommendation
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Evaluated all 3 mapped helipads against wind vector ({environment.windDirectionDeg}°) and current drone
              energy state. Optimal touchdown zone is{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {aiSnapshot.nearestLandingZoneName}
              </span>{' '}
              at {formatDistance(aiSnapshot.nearestLandingZoneDistM, u).value}{' '}
              {formatDistance(aiSnapshot.nearestLandingZoneDistM, u).unit}.
            </p>
            <button
              type="button"
              onClick={() => returnToLaunch()}
              className="w-full py-2 px-4 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 text-xs font-medium transition-colors cursor-pointer"
            >
              Execute Automated Recovery to {aiSnapshot.nearestLandingZoneName}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
