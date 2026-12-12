import React, { useState } from 'react';
import { Play, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { BUILDINGS, LANDING_ZONES, OBSTACLES } from '../../data/worldEnvironment';
import { useSimulation } from '../../context/SimulationContext';
import { computeRouteMetrics } from '../../engine/aiDecisionEngine';
import { Waypoint } from '../../types/drone';
import { formatAltitude, formatDistance, formatDuration } from '../../utils/units';
import { DroneDigitalTwinCanvas } from '../three/DroneDigitalTwinCanvas';

const MAP_EXTENT = 75; // -75m to +75m mapped to 0..500 SVG space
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
    drone,
    environment,
    waypoints,
    settings,
    addWaypoint,
    updateWaypoint,
    deleteWaypoint,
    resetWaypoints,
    optimizeWaypoints,
    startAutonomousMission,
  } = useSimulation();

  const [newAlt, setNewAlt] = useState(26);
  const [newSpeed, setNewSpeed] = useState(8);
  const [newAction, setNewAction] = useState<Waypoint['action']>('Flythrough');
  const [missionName, setMissionName] = useState('Campus Autonomous Inspection');

  const u = settings.units;
  const metrics = computeRouteMetrics(waypoints, environment, settings);
  const distDisp = formatDistance(metrics.totalDistanceM, u);

  const handleMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(-68, Math.min(68, svgToWorld(e.clientX - rect.left, rect.width)));
    const z = Math.max(-68, Math.min(68, svgToWorld(e.clientY - rect.top, rect.height)));
    addWaypoint({
      label: `WP-${String(waypoints.length + 1).padStart(2, '0')} Waypoint`,
      x,
      z,
      altitudeM: newAlt,
      speedMs: newSpeed,
      action: newAction,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
            3D Mission Routing · Interactive Tactical Airspace Grid
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Flight Path Planning
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={missionName}
            onChange={(e) => setMissionName(e.target.value)}
            aria-label="Mission Name"
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1324] text-xs text-slate-900 dark:text-slate-100 w-52 focus:outline-none focus:border-cyan-500"
            placeholder="Mission name"
          />
          <button
            type="button"
            onClick={optimizeWaypoints}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Optimize
          </button>
          <button
            type="button"
            onClick={() => startAutonomousMission(missionName)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Execute Route
          </button>
          <button
            type="button"
            onClick={resetWaypoints}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-slate-700 dark:text-slate-300 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Route Estimation Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Planned Route Distance</p>
          <p className="mt-1.5 text-2xl font-mono font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {distDisp.value} <span className="text-xs text-slate-400">{distDisp.unit}</span>
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Estimated Flight Duration</p>
          <p className="mt-1.5 text-2xl font-mono font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {formatDuration(metrics.estimatedDurationSec)}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Est. Battery Consumption</p>
          <p
            className={`mt-1.5 text-2xl font-mono font-semibold tabular-nums ${
              metrics.estimatedBatteryPct > drone.sensors.battery.percentage
                ? 'text-rose-500'
                : 'text-cyan-600 dark:text-cyan-400'
            }`}
          >
            {metrics.estimatedBatteryPct.toFixed(1)} <span className="text-xs text-slate-400">%</span>
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Obstacle Clearance Check</p>
          <p
            className={`mt-1.5 text-2xl font-mono font-semibold tabular-nums ${
              metrics.obstacleConflicts > 0 ? 'text-amber-500' : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {metrics.obstacleConflicts === 0 ? 'Clear' : `${metrics.obstacleConflicts} Alert`}
          </p>
        </div>
      </div>

      {/* Main Tactical Map + 3D Flight Trajectory Dual View */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Interactive 2D Tactical Map */}
        <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Interactive Tactical Map (Click to Add Waypoint)
            </span>
            <div className="flex items-center gap-3 text-xs font-mono text-slate-500 dark:text-slate-400">
              <span>Alt: {newAlt} m</span>
              <span>Speed: {newSpeed} m/s</span>
            </div>
          </div>

          <div className="p-3 bg-[#070b15] flex-1 flex items-center justify-center">
            <svg
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              onClick={handleMapClick}
              className="w-full max-w-[460px] aspect-square cursor-crosshair select-none rounded-lg border border-slate-800 bg-[#09101f]"
            >
              {/* Coordinate Grid */}
              {Array.from({ length: 11 }).map((_, idx) => {
                const pos = (idx * SVG_SIZE) / 10;
                return (
                  <g key={idx}>
                    <line x1={pos} y1={0} x2={pos} y2={SVG_SIZE} stroke="rgba(56,189,248,0.09)" strokeWidth="1" />
                    <line x1={0} y1={pos} x2={SVG_SIZE} y2={pos} stroke="rgba(56,189,248,0.09)" strokeWidth="1" />
                  </g>
                );
              })}

              {/* Roads */}
              <rect x={worldToSvg(-18.2)} y={0} width={28} height={SVG_SIZE} fill="#162033" />
              <rect x={0} y={worldToSvg(11.8)} width={SVG_SIZE} height={28} fill="#162033" />

              {/* Buildings */}
              {BUILDINGS.map((b) => {
                const bx = worldToSvg(b.x - b.width / 2);
                const bz = worldToSvg(b.z - b.depth / 2);
                const bw = (b.width / (MAP_EXTENT * 2)) * SVG_SIZE;
                const bh = (b.depth / (MAP_EXTENT * 2)) * SVG_SIZE;
                return (
                  <g key={b.id}>
                    <rect
                      x={bx}
                      y={bz}
                      width={bw}
                      height={bh}
                      fill="#1e293b"
                      stroke="#475569"
                      strokeWidth="1"
                    />
                    <text x={bx + 2} y={bz + 9} fill="#94a3b8" fontSize="7" fontFamily="monospace">
                      {b.height}m
                    </text>
                  </g>
                );
              })}

              {/* Obstacles & Restricted NFZ */}
              {OBSTACLES.map((obs) => {
                const cx = worldToSvg(obs.x);
                const cy = worldToSvg(obs.z);
                const r = Math.max(5, (obs.radius / (MAP_EXTENT * 2)) * SVG_SIZE);
                return (
                  <g key={obs.id}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill={obs.type === 'Restricted Zone' ? 'rgba(245,158,11,0.18)' : 'rgba(239,68,68,0.22)'}
                      stroke={obs.type === 'Restricted Zone' ? '#f59e0b' : '#ef4444'}
                      strokeWidth="1.2"
                      strokeDasharray={obs.type === 'Restricted Zone' ? '3 2' : undefined}
                    />
                  </g>
                );
              })}

              {/* Landing Zones */}
              {LANDING_ZONES.map((lz) => {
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
                      fontSize="8"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      {lz.code}
                    </text>
                  </g>
                );
              })}

              {/* Planned Trajectory Polyline */}
              {waypoints.length > 0 && (
                <polyline
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="2"
                  strokeDasharray="5 3"
                  points={[
                    `${worldToSvg(0)},${worldToSvg(0)}`,
                    ...waypoints.map((w) => `${worldToSvg(w.x)},${worldToSvg(w.z)}`),
                  ].join(' ')}
                />
              )}

              {/* Waypoint Nodes */}
              {waypoints.map((w, idx) => {
                const cx = worldToSvg(w.x);
                const cy = worldToSvg(w.z);
                return (
                  <g key={w.id}>
                    <circle cx={cx} cy={cy} r={8} fill="#0e7490" stroke="#38bdf8" strokeWidth="1.5" />
                    <text
                      x={cx}
                      y={cy + 3}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="8"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      {idx + 1}
                    </text>
                  </g>
                );
              })}

              {/* Live Drone Marker */}
              <g
                transform={`translate(${worldToSvg(drone.position.x)}, ${worldToSvg(drone.position.z)}) rotate(${drone.yawDeg})`}
              >
                <polygon points="0,-9 6,6 0,3 -6,6" fill="#10b981" stroke="#ffffff" strokeWidth="1" />
              </g>
            </svg>
          </div>

          {/* Default New Waypoint Parameters */}
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-500 dark:text-slate-400">Default Alt (m)</span>
              <input
                type="number"
                min={5}
                max={110}
                value={newAlt}
                onChange={(e) => setNewAlt(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d1a] font-mono text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500 dark:text-slate-400">Cruise Speed (m/s)</span>
              <input
                type="number"
                min={2}
                max={16}
                value={newSpeed}
                onChange={(e) => setNewSpeed(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d1a] font-mono text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500 dark:text-slate-400">Action</span>
              <select
                value={newAction}
                onChange={(e) => setNewAction(e.target.value as Waypoint['action'])}
                className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d1a] text-slate-900 dark:text-slate-100"
              >
                <option value="Flythrough">Flythrough</option>
                <option value="Scan">Scan</option>
                <option value="Hover">Hover</option>
                <option value="Land">Land</option>
              </select>
            </label>
          </div>
        </div>

        {/* 3D Trajectory Preview Viewport */}
        <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              3D Flight Trajectory Visualization
            </span>
            <span className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
              {waypoints.length} 3D Nodes Active
            </span>
          </div>
          <div className="flex-1 min-h-[380px]">
            <DroneDigitalTwinCanvas cameraPreset="orbit" compact />
          </div>
        </div>
      </div>

      {/* Waypoint Sequence Editor Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Waypoint Mission Manifest ({waypoints.length})
          </h2>
          <button
            type="button"
            onClick={() =>
              addWaypoint({
                label: `WP-${String(waypoints.length + 1).padStart(2, '0')} Custom Point`,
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

        {waypoints.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No waypoints configured. Click anywhere on the tactical map above or click &ldquo;Add Waypoint&rdquo; to
            begin plotting a 3D flight trajectory.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d1a] text-slate-500 dark:text-slate-400 font-mono">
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
                    <td className="px-4 py-2.5 font-mono text-cyan-600 dark:text-cyan-400 font-semibold">
                      #{idx + 1}
                    </td>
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
                        max={16}
                        value={wp.speedMs}
                        onChange={(e) => updateWaypoint(wp.id, { speedMs: Number(e.target.value) })}
                        className="w-14 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-slate-100"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <select
                        value={wp.action}
                        onChange={(e) => updateWaypoint(wp.id, { action: e.target.value as Waypoint['action'] })}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080d1a] text-slate-800 dark:text-slate-200"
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
                        className="p-1.5 rounded hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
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
        )}
      </div>
    </div>
  );
};
