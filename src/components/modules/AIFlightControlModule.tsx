import React from 'react';
import { BrainCircuit, Compass, Navigation, Play, ShieldAlert, Sparkles, Users } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { computeRouteMetrics } from '../../engine/aiDecisionEngine';
import { PathPlannerAlgorithm, SwarmFormation } from '../../types/drone';
import { formatDistance, formatDuration, formatSpeed } from '../../utils/units';

export const AIFlightControlModule: React.FC = () => {
  const {
    drone,
    environment,
    waypoints,
    plannedRoute,
    settings,
    aiSnapshot,
    swarmEnabled,
    setSwarmEnabled,
    swarmFormation,
    setSwarmFormation,
    plannerAlgorithm,
    setPlannerAlgorithm,
    showCorridors,
    setShowCorridors,
    setAnalystOpen,
    executeAIAction,
    optimizeWaypoints,
    startAutonomousMission,
    returnToLaunch,
    updateSettings,
  } = useSimulation();

  const u = settings.units;
  const routeMetrics = computeRouteMetrics(plannedRoute.waypoints, environment, settings);

  const riskTone =
    aiSnapshot.collisionRiskPct >= 60
      ? 'text-rose-500'
      : aiSnapshot.collisionRiskPct >= 35
      ? 'text-amber-500'
      : 'text-emerald-500';

  const formations: { id: SwarmFormation; label: string }[] = [
    { id: 'V_WEDGE', label: 'V-Wedge' },
    { id: 'ECHELON', label: 'Echelon' },
    { id: 'DIAMOND', label: 'Diamond' },
  ];

  const algorithms: { id: PathPlannerAlgorithm; label: string }[] = [
    { id: 'DIRECT', label: 'Direct Legs' },
    { id: 'ASTAR', label: 'A* Optimal' },
    { id: 'RRT_STAR', label: 'RRT* Tree' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
            DRDO CAIR Autonomy Alignment · Multi-UAV Swarm, A*/RRT* Avoidance &amp; Gemini Analyst
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            AI Autonomy &amp; Tactical Perception
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAnalystOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <BrainCircuit className="w-3.5 h-3.5" />
            Launch Gemini AI Analyst
          </button>
          <button
            type="button"
            onClick={optimizeWaypoints}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Optimize Sequence
          </button>
          <button
            type="button"
            onClick={() => startAutonomousMission()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Engage Autonomous Sortie
          </button>
        </div>
      </div>

      {/* Multi-UAV Swarm & Tactical Planner Control Strip */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-cyan-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Multi-UAV Swarm Coordination &amp; Collision-Avoidance Corridors
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSwarmEnabled(!swarmEnabled)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                swarmEnabled
                  ? 'bg-cyan-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              {swarmEnabled ? '3-UAV Swarm Active' : 'Enable 3-UAV Swarm'}
            </button>
            <button
              type="button"
              onClick={() => setShowCorridors(!showCorridors)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                showCorridors
                  ? 'border-blue-500/60 bg-blue-500/15 text-blue-600 dark:text-blue-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-500'
              }`}
            >
              Avoidance Corridors: {showCorridors ? 'Visible' : 'Hidden'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Formation & Planner Selectors */}
          <div className="lg:col-span-5 space-y-3 text-xs">
            <div>
              <p className="text-slate-500 dark:text-slate-400 mb-1.5">Swarm Tactical Formation</p>
              <div className="grid grid-cols-3 gap-1.5">
                {formations.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSwarmFormation(f.id)}
                    className={`py-1.5 px-2.5 rounded-md font-medium transition-colors cursor-pointer ${
                      swarmFormation === f.id
                        ? 'bg-cyan-600 text-white'
                        : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070b14] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-slate-500 dark:text-slate-400 mb-1.5">Obstacle &amp; NFZ Avoidance Planner</p>
              <div className="grid grid-cols-3 gap-1.5">
                {algorithms.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setPlannerAlgorithm(a.id)}
                    className={`py-1.5 px-2.5 rounded-md font-mono font-medium transition-colors cursor-pointer ${
                      plannerAlgorithm === a.id
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070b14] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{plannedRoute.replanReason}</p>
          </div>

          {/* Live Swarm Formation Agents Table */}
          <div className="lg:col-span-7 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-50 dark:bg-[#070b14] text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2">Callsign</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">Separation</th>
                  <th className="px-3 py-2">Corridor</th>
                  <th className="px-3 py-2">Bus Reserve</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                <tr>
                  <td className="px-3 py-2 font-semibold text-cyan-500">ADE-UAV-01</td>
                  <td className="px-3 py-2 text-slate-700 dark:text-slate-300">Swarm Lead</td>
                  <td className="px-3 py-2 text-slate-500">0.0 m (Ref)</td>
                  <td className="px-3 py-2 text-emerald-500">Primary</td>
                  <td className="px-3 py-2">{drone.sensors.battery.percentage.toFixed(1)}%</td>
                </tr>
                {drone.swarmAgents.map((ag) => (
                  <tr key={ag.id} className={swarmEnabled ? '' : 'opacity-45'}>
                    <td className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100">{ag.callsign}</td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{ag.role}</td>
                    <td className="px-3 py-2">{ag.separationM.toFixed(1)} m</td>
                    <td
                      className={`px-3 py-2 font-semibold ${
                        ag.corridorStatus === 'Deconflicting' ? 'text-amber-500' : 'text-emerald-500'
                      }`}
                    >
                      {swarmEnabled ? ag.corridorStatus : 'Standby'}
                    </td>
                    <td className="px-3 py-2">{ag.batteryPct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4 Core Autonomy Evaluation Gauges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Collision Risk Envelope</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className={`text-3xl font-mono font-semibold tabular-nums ${riskTone}`}>
              {aiSnapshot.collisionRiskPct}
            </span>
            <span className="text-xs font-mono text-slate-400">%</span>
          </div>
          <p className="mt-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Nearest: {aiSnapshot.nearestObstacleName} ({formatDistance(aiSnapshot.nearestObstacleDistM, u).value}{' '}
            {formatDistance(aiSnapshot.nearestObstacleDistM, u).unit})
          </p>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d]">
          <p className="text-xs text-slate-500 dark:text-slate-400">EKF Innovation χ²</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span
              className={`text-3xl font-mono font-semibold tabular-nums ${
                drone.ekf.nisChiSquare > drone.ekf.nisThreshold ? 'text-rose-500' : 'text-emerald-500'
              }`}
            >
              {drone.ekf.nisChiSquare.toFixed(2)}
            </span>
            <span className="text-xs font-mono text-slate-400">/ {drone.ekf.nisThreshold}</span>
          </div>
          <p className="mt-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            FDIR: {drone.ekf.fdirStatus.replace('_', ' ')}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Weather Safety Index</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-mono font-semibold tabular-nums text-cyan-500">
              {aiSnapshot.weatherSafetyScore}
            </span>
            <span className="text-xs font-mono text-slate-400">/ 100</span>
          </div>
          <p className="mt-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Rec Cruise: {formatSpeed(aiSnapshot.recommendedCruiseSpeedMs, u).value}{' '}
            {formatSpeed(aiSnapshot.recommendedCruiseSpeedMs, u).unit} · {environment.weather}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d]">
          <p className="text-xs text-slate-500 dark:text-slate-400">{plannerAlgorithm} Corridor Energy</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-mono font-semibold tabular-nums text-cyan-500">
              {routeMetrics.estimatedBatteryPct.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-400">% est. bus</span>
          </div>
          <p className="mt-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            {plannedRoute.waypoints.length} Nodes · {formatDuration(routeMetrics.estimatedDurationSec)}
          </p>
        </div>
      </div>

      {/* Recommendations + Safeguard Controls */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Real-Time Tactical &amp; FDIR Decision Advisories
            </h2>
            <span className="text-xs font-mono text-slate-500">
              {aiSnapshot.recommendations.length} active · Simulated Physics + Gemini On-Demand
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
                  ? 'text-cyan-500'
                  : 'text-emerald-500';
              return (
                <div
                  key={rec.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className={`font-semibold uppercase ${sevColor}`}>{rec.severity}</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-500">{rec.category}</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-500">Conf {rec.confidencePct}%</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{rec.title}</h3>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{rec.explanation}</p>
                  </div>
                  {rec.actionType && rec.actionLabel && (
                    <button
                      type="button"
                      onClick={() => executeAIAction(rec.actionType!)}
                      className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-500 text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {rec.actionLabel}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-4 space-y-4">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d] space-y-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-cyan-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Autonomy Safeguards</h2>
            </div>

            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">Reactive NFZ &amp; Obstacle Repulsor</p>
                  <p className="text-slate-500">Enforces minimum lateral clearance &lt; 10 m</p>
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

              <label className="flex items-center justify-between gap-3 cursor-pointer pt-2.5 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">Tightly-Coupled EKF Fusion</p>
                  <p className="text-slate-500">NavIC/IRNSS + INS innovation gating</p>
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
          </div>

          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d] space-y-3">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-cyan-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recovery Corridor</h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Primary recovery pad: <strong className="text-slate-900 dark:text-slate-100">{aiSnapshot.nearestLandingZoneName}</strong> ({formatDistance(aiSnapshot.nearestLandingZoneDistM, u).value} {formatDistance(aiSnapshot.nearestLandingZoneDistM, u).unit}, RTL energy {aiSnapshot.batteryRequiredToRtlPct.toFixed(1)}%).
            </p>
            <button
              type="button"
              onClick={() => returnToLaunch()}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 text-xs font-medium cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              Command Recovery to {aiSnapshot.nearestLandingZoneName}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
