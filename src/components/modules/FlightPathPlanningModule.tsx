import React, { useState } from 'react';
import { Check, Play, Plus, RotateCcw, Trash2, Users } from 'lucide-react';
import { getRangeConfig } from '../../data/worldEnvironment';
import { useSimulation } from '../../context/SimulationContext';
import { computeRouteMetrics } from '../../engine/aiDecisionEngine';
import { PathPlannerAlgorithm, Waypoint } from '../../types/drone';
import { formatAltitude, formatDistance, formatDuration } from '../../utils/units';
import { DroneDigitalTwinCanvas } from '../three/DroneDigitalTwinCanvas';

const MAP_EXTENT = 75;
const SVG_SIZE = 500;

function worldToSvg(val: number): number {
  return ((val + MAP_EXTENT) / (MAP_EXTENT * 2)) * SVG_SIZE;
}

function svgToWorld(px: number, dim: number): number {
  const norm = px / dim;
  return Math.round((norm * 2 - 1) * MAP_EXTENT);
}

export const FlightPathPlanningModule: React.FC = () => {
  const {
    missionId,
    drone,
    environment,
    waypoints,
    plannedRoute,
    plannerAlgorithm,
    setPlannerAlgorithm,
    geofenceBufferM,
    setGeofenceBufferM,
    swarmEnabled,
    setSwarmEnabled,
    showCorridors,
    setShowCorridors,
    settings,
    addWaypoint,
    updateWaypoint,
    deleteWaypoint,
    resetWaypoints,
    applyPlannedPathToMission,
    startAutonomousMission,
  } = useSimulation();

  const [newAlt, setNewAlt] = useState(28);
  const [newSpeed, setNewSpeed] = useState(8);
  const [newAction, setNewAction] = useState<Waypoint['action']>('Flythrough');
  const [missionName, setMissionName] = useState(`${missionId} Autonomous Corridor`);

  const u = settings.units;
  const rangeCfg = getRangeConfig(environment.testRange);
  const metrics = computeRouteMetrics(plannedRoute.waypoints, environment, settings);
  const distDisp = formatDistance(metrics.totalDistanceM, u);

  const handleMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(-68, Math.min(68, svgToWorld(e.clientX - rect.left, rect.width)));
    const z = Math.max(-68, Math.min(68, svgToWorld(e.clientY - rect.top, rect.height)));
    addWaypoint({
      label: `WP-${String(waypoints.length + 1).padStart(2, '0')} Target`,
      x,
      z,
      altitudeM: newAlt,
      speedMs: newSpeed,
      action: newAction,
    });
  };

  const planners: { id: PathPlannerAlgorithm; label: string }[] = [
    { id: 'DIRECT', label: 'Direct Legs' },
    { id: 'ASTAR', label: 'A* Grid Search' },
    { id: 'RRT_STAR', label: 'RRT* Rapid Tree' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
            {rangeCfg.name} · A* / RRT* Obstacle Avoidance &amp; Geofence NFZ Corridors
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Tactical Flight Path &amp; Swarm Planner
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={missionName}
            onChange={(e) => setMissionName(e.target.value)}
            aria-label="Mission Name"
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0a101d] text-xs font-mono text-slate-900 dark:text-slate-100 w-52 focus:outline-none focus:border-cyan-500"
          />
          <button
            type="button"
            onClick={applyPlannedPathToMission}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Commit {plannerAlgorithm}
          </button>
          <button
            type="button"
            onClick={() => startAutonomousMission(missionName)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Fly {swarmEnabled ? '3-UAV Swarm' : 'Route'}
          </button>
          <button
            type="button"
            onClick={resetWaypoints}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0a101d] text-slate-700 dark:text-slate-300 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Algorithm, Geofence Buffer & Swarm Control Bar */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d] flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono text-slate-500">Algorithm:</span>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#05080f]">
            {planners.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlannerAlgorithm(p.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  plannerAlgorithm === p.id
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
          <label className="flex items-center gap-2">
            <span className="text-slate-500">Geofence Buffer:</span>
            <input
              type="range"
              min={4}
              max={12}
              step={1}
              value={geofenceBufferM}
              onChange={(e) => setGeofenceBufferM(Number(e.target.value))}
              className="w-24 accent-cyan-500 cursor-pointer"
            />
            <span className="text-cyan-500 font-semibold">{geofenceBufferM} m</span>
          </label>

          <button
            type="button"
            onClick={() => setSwarmEnabled(!swarmEnabled)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
              swarmEnabled
                ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-500'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            {swarmEnabled ? '3-UAV Swarm' : 'Solo UAV'}
          </button>

          <button
            type="button"
            onClick={() => setShowCorridors(!showCorridors)}
            className={`px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
              showCorridors
                ? 'border-blue-500/60 bg-blue-500/15 text-blue-600 dark:text-blue-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-500'
            }`}
          >
            Corridors {showCorridors ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Route Estimation Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d]">
          <p className="text-xs text-slate-500 dark:text-slate-400">{plannerAlgorithm} Path Length</p>
          <p className="mt-1.5 text-2xl font-mono font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {distDisp.value} <span className="text-xs text-slate-400">{distDisp.unit}</span>
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Est. Sortie Duration</p>
          <p className="mt-1.5 text-2xl font-mono font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {formatDuration(metrics.estimatedDurationSec)}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Est. Propulsion Energy</p>
          <p className="mt-1.5 text-2xl font-mono font-semibold text-cyan-500 tabular-nums">
            {metrics.estimatedBatteryPct.toFixed(1)} <span className="text-xs text-slate-400">%</span>
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Graph Nodes / Conflicts</p>
          <p className="mt-1.5 text-2xl font-mono font-semibold text-emerald-500 tabular-nums">
            {plannedRoute.nodesEvaluated} <span className="text-xs text-slate-400">· {metrics.obstacleConflicts} alert</span>
          </p>
        </div>
      </div>

      {/* Interactive Tactical Map + 3D Trajectory Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d] overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Tactical Airspace &amp; NFZ Map (Click to Add Node)
            </span>
            <span className="text-[11px] font-mono text-cyan-500">
              {plannedRoute.waypoints.length} Solved Nodes · {geofenceBufferM}m Buffer
            </span>
          </div>

          <div className="p-3 bg-[#05080f] flex-1 flex items-center justify-center">
            <svg
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              onClick={handleMapClick}
              className="w-full max-w-[460px] aspect-square cursor-crosshair select-none rounded-lg border border-slate-800 bg-[#070c17]"
            >
              {/* Coordinate Grid */}
              {Array.from({ length: 11 }).map((_, idx) => {
                const pos = (idx * SVG_SIZE) / 10;
                return (
                  <g key={idx}>
                    <line x1={pos} y1={0} x2={pos} y2={SVG_SIZE} stroke="rgba(56,189,248,0.08)" strokeWidth="1" />
                    <line x1={0} y1={pos} x2={SVG_SIZE} y2={pos} stroke="rgba(56,189,248,0.08)" strokeWidth="1" />
                  </g>
                );
              })}

              {/* Runway / Access Roads */}
              <rect x={worldToSvg(-18.2)} y={0} width={28} height={SVG_SIZE} fill="#111a2d" />
              <rect x={0} y={worldToSvg(11.8)} width={SVG_SIZE} height={28} fill="#111a2d" />

              {/* RRT* Explored Search Tree Edges */}
              {plannerAlgorithm === 'RRT_STAR' &&
                plannedRoute.treeEdges.map(([a, b], idx) => (
                  <line
                    key={idx}
                    x1={worldToSvg(a.x)}
                    y1={worldToSvg(a.z)}
                    x2={worldToSvg(b.x)}
                    y2={worldToSvg(b.z)}
                    stroke="rgba(56, 189, 248, 0.22)"
                    strokeWidth="0.9"
                  />
                ))}

              {/* Active Test Range Buildings + Geofence Buffer */}
              {rangeCfg.buildings.map((b) => {
                const bx = worldToSvg(b.x - b.width / 2);
                const bz = worldToSvg(b.z - b.depth / 2);
                const bw = (b.width / (MAP_EXTENT * 2)) * SVG_SIZE;
                const bh = (b.depth / (MAP_EXTENT * 2)) * SVG_SIZE;
                return (
                  <g key={b.id}>
                    <rect x={bx} y={bz} width={bw} height={bh} fill="#1e293b" stroke="#475569" strokeWidth="1" />
                    <text x={bx + 2} y={bz + 9} fill="#94a3b8" fontSize="7" fontFamily="monospace">
                      {b.height}m
                    </text>
                  </g>
                );
              })}

              {/* Obstacles & Geofence No-Fly Zones (NFZ) */}
              {rangeCfg.obstacles.map((obs) => {
                const cx = worldToSvg(obs.x);
                const cy = worldToSvg(obs.z);
                const r = Math.max(5, (obs.radius / (MAP_EXTENT * 2)) * SVG_SIZE);
                const bufR = ((obs.radius + geofenceBufferM) / (MAP_EXTENT * 2)) * SVG_SIZE;
                return (
                  <g key={obs.id}>
                    {showCorridors && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={bufR}
                        fill="none"
                        stroke="rgba(245, 158, 11, 0.32)"
                        strokeWidth="1"
                        strokeDasharray="2 2"
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill={obs.type === 'Restricted Zone' ? 'rgba(245,158,11,0.2)' : 'rgba(239,68,68,0.24)'}
                      stroke={obs.type === 'Restricted Zone' ? '#f59e0b' : '#ef4444'}
                      strokeWidth="1.2"
                      strokeDasharray={obs.type === 'Restricted Zone' ? '4 2' : undefined}
                    />
                    {obs.type === 'Restricted Zone' && (
                      <text x={cx} y={cy + 3} textAnchor="middle" fill="#fbbf24" fontSize="7" fontFamily="monospace">
                        NFZ
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Landing Zones */}
              {rangeCfg.landingZones.map((lz) => {
                const cx = worldToSvg(lz.x);
                const cy = worldToSvg(lz.z);
                return (
                  <g key={lz.id}>
                    <circle cx={cx} cy={cy} r={12} fill="rgba(6,182,212,0.16)" stroke="#06b6d4" strokeWidth="1.5" />
                    <text
                      x={cx}
                      y={cy + 3}
                      textAnchor="middle"
                      fill="#e2e8f0"
                      fontSize="7"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      {lz.code}
                    </text>
                  </g>
                );
              })}

              {/* Collision Avoidance Corridor Band + Solved Trajectory */}
              {plannedRoute.waypoints.length > 0 && (
                <>
                  {showCorridors && (
                    <polyline
                      fill="none"
                      stroke="rgba(6,182,212,0.18)"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={[
                        `${worldToSvg(0)},${worldToSvg(0)}`,
                        ...plannedRoute.waypoints.map((w) => `${worldToSvg(w.x)},${worldToSvg(w.z)}`),
                      ].join(' ')}
                    />
                  )}
                  <polyline
                    fill="none"
                    stroke="#06b6d4"
                    strokeWidth="2"
                    strokeDasharray={plannerAlgorithm === 'DIRECT' ? '5 3' : undefined}
                    points={[
                      `${worldToSvg(0)},${worldToSvg(0)}`,
                      ...plannedRoute.waypoints.map((w) => `${worldToSvg(w.x)},${worldToSvg(w.z)}`),
                    ].join(' ')}
                  />
                </>
              )}

              {/* User Mission Waypoints */}
              {waypoints.map((w, idx) => {
                const cx = worldToSvg(w.x);
                const cy = worldToSvg(w.z);
                return (
                  <g key={w.id}>
                    <circle cx={cx} cy={cy} r={8} fill="#0e7490" stroke="#38bdf8" strokeWidth="1.5" />
                    <text x={cx} y={cy + 3} textAnchor="middle" fill="#ffffff" fontSize="8" fontFamily="monospace" fontWeight="bold">
                      {idx + 1}
                    </text>
                  </g>
                );
              })}

              {/* Swarm Wingmen & Separation Rings */}
              {swarmEnabled &&
                drone.swarmAgents.map((ag) => {
                  const ax = worldToSvg(ag.position.x);
                  const az = worldToSvg(ag.position.z);
                  return (
                    <g key={ag.id}>
                      {showCorridors && (
                        <circle
                          cx={ax}
                          cy={az}
                          r={13}
                          fill="none"
                          stroke={ag.corridorStatus === 'Deconflicting' ? '#f59e0b' : 'rgba(56,189,248,0.45)'}
                          strokeWidth="1"
                        />
                      )}
                      <line
                        x1={worldToSvg(drone.position.x)}
                        y1={worldToSvg(drone.position.z)}
                        x2={ax}
                        y2={az}
                        stroke="rgba(6,182,212,0.35)"
                        strokeWidth="1"
                        strokeDasharray="2 2"
                      />
                      <circle cx={ax} cy={az} r={4} fill="#38bdf8" stroke="#ffffff" strokeWidth="0.8" />
                    </g>
                  );
                })}

              {/* Lead UAV Marker + Separation Ring */}
              {showCorridors && (
                <circle
                  cx={worldToSvg(drone.position.x)}
                  cy={worldToSvg(drone.position.z)}
                  r={14}
                  fill="none"
                  stroke="rgba(16,185,129,0.5)"
                  strokeWidth="1"
                />
              )}
              <g transform={`translate(${worldToSvg(drone.position.x)}, ${worldToSvg(drone.position.z)}) rotate(${drone.yawDeg})`}>
                <polygon points="0,-9 6,6 0,3 -6,6" fill="#10b981" stroke="#ffffff" strokeWidth="1" />
              </g>
            </svg>
          </div>

          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-500">Default Alt (m)</span>
              <input
                type="number"
                min={5}
                max={110}
                value={newAlt}
                onChange={(e) => setNewAlt(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070b14] font-mono text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Cruise (m/s)</span>
              <input
                type="number"
                min={2}
                max={18}
                value={newSpeed}
                onChange={(e) => setNewSpeed(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070b14] font-mono text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Action</span>
              <select
                value={newAction}
                onChange={(e) => setNewAction(e.target.value as Waypoint['action'])}
                className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070b14] text-slate-900 dark:text-slate-100"
              >
                <option value="Flythrough">Flythrough</option>
                <option value="Scan">Scan</option>
                <option value="Hover">Hover</option>
                <option value="Land">Land</option>
              </select>
            </label>
          </div>
        </div>

        {/* 3D Trajectory Preview */}
        <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d] overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              3D Collision-Free Corridor Visualization
            </span>
            <span className="text-xs font-mono text-cyan-500">
              {plannerAlgorithm} · {swarmEnabled ? '3-UAV Swarm' : 'Solo'}
            </span>
          </div>
          <div className="flex-1 min-h-[380px]">
            <DroneDigitalTwinCanvas cameraPreset="orbit" compact />
          </div>
        </div>
      </div>

      {/* Waypoint Sequence Editor */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Mission Waypoint Manifest ({waypoints.length} User Targets → {plannedRoute.waypoints.length} Solved Nodes)
          </h2>
          <button
            type="button"
            onClick={() =>
              addWaypoint({
                label: `WP-${String(waypoints.length + 1).padStart(2, '0')} Custom Node`,
                x: Math.round((Math.random() - 0.5) * 60),
                z: Math.round((Math.random() - 0.5) * 60),
                altitudeM: newAlt,
                speedMs: newSpeed,
                action: newAction,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Waypoint
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070b14] text-slate-500 font-mono">
              <tr>
                <th className="px-4 py-2.5">Seq</th>
                <th className="px-4 py-2.5">Label</th>
                <th className="px-4 py-2.5">X (m)</th>
                <th className="px-4 py-2.5">Z (m)</th>
                <th className="px-4 py-2.5">Target Altitude</th>
                <th className="px-4 py-2.5">Speed (m/s)</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {waypoints.map((wp, idx) => (
                <tr key={wp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-2.5 font-mono text-cyan-500 font-semibold">#{idx + 1}</td>
                  <td className="px-4 py-2.5">
                    <input
                      type="text"
                      value={wp.label}
                      onChange={(e) => updateWaypoint(wp.id, { label: e.target.value })}
                      className="bg-transparent border-b border-transparent focus:border-cyan-500 focus:outline-none text-slate-900 dark:text-slate-100 w-44"
                    />
                  </td>
                  <td className="px-4 py-2.5 font-mono">
                    <input
                      type="number"
                      value={wp.x}
                      onChange={(e) => updateWaypoint(wp.id, { x: Number(e.target.value) })}
                      className="w-16 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-slate-100"
                    />
                  </td>
                  <td className="px-4 py-2.5 font-mono">
                    <input
                      type="number"
                      value={wp.z}
                      onChange={(e) => updateWaypoint(wp.id, { z: Number(e.target.value) })}
                      className="w-16 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-slate-100"
                    />
                  </td>
                  <td className="px-4 py-2.5 font-mono">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={3}
                        max={120}
                        value={wp.altitudeM}
                        onChange={(e) => updateWaypoint(wp.id, { altitudeM: Number(e.target.value) })}
                        className="w-16 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-slate-100"
                      />
                      <span className="text-slate-400">
                        ({formatAltitude(wp.altitudeM, u).value} {formatAltitude(wp.altitudeM, u).unit})
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 font-mono">
                    <input
                      type="number"
                      min={2}
                      max={18}
                      value={wp.speedMs}
                      onChange={(e) => updateWaypoint(wp.id, { speedMs: Number(e.target.value) })}
                      className="w-14 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-slate-100"
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <select
                      value={wp.action}
                      onChange={(e) => updateWaypoint(wp.id, { action: e.target.value as Waypoint['action'] })}
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#070b14] text-slate-800 dark:text-slate-200"
                    >
                      <option value="Flythrough">Flythrough</option>
                      <option value="Scan">Scan</option>
                      <option value="Hover">Hover</option>
                      <option value="Land">Land</option>
                    </select>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => deleteWaypoint(wp.id)}
                      className="p-1.5 rounded hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 cursor-pointer"
                      aria-label={`Delete ${wp.label}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
