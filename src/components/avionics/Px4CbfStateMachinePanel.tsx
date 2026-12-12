import React from 'react';
import { ArrowRight, Crosshair, GitBranch, ShieldCheck, ShieldOff } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';

type Px4NodeId = 'PRE_ARM' | 'TAKEOFF' | 'MISSION_SWARM' | 'CBF_OVERRIDE' | 'FDIR_LANDING';

interface Px4StateNode {
  id: Px4NodeId;
  label: string;
  sublabel: string;
  accent: 'slate' | 'cyan' | 'emerald' | 'amber' | 'rose';
}

const PX4_NODES: Px4StateNode[] = [
  { id: 'PRE_ARM', label: 'PRE-ARM CHECK', sublabel: 'NavIC + IMU Cal', accent: 'slate' },
  { id: 'TAKEOFF', label: 'TAKEOFF', sublabel: '16 m AGL Climb', accent: 'emerald' },
  { id: 'MISSION_SWARM', label: 'MISSION SWARM', sublabel: 'A* / RRT* Track', accent: 'cyan' },
  { id: 'CBF_OVERRIDE', label: 'CBF GEOFENCE OVERRIDE', sublabel: 'QP Vel Clamp', accent: 'amber' },
  { id: 'FDIR_LANDING', label: 'FDIR DEGRADED LANDING', sublabel: 'B⁺ Realloc RTL', accent: 'rose' },
];

export const Px4CbfStateMachinePanel: React.FC = () => {
  const {
    drone,
    cbfShieldEnabled,
    setCbfShieldEnabled,
    triggerAggressiveCbfProbe,
    resetSimulation,
    takeoff,
    engageTacticalMode,
  } = useSimulation();

  // Derive active PX4 flight-software state node directly from live avionics state
  const activeNodeId: Px4NodeId = drone.cbf.activeOverride
    ? 'CBF_OVERRIDE'
    : drone.mode === 'FDIR_RECOVERY' ||
      drone.mode === 'LANDING' ||
      drone.mode === 'RTL' ||
      drone.mode === 'EMERGENCY_STOP' ||
      drone.ekf.fdirStatus === 'TRAJECTORY_REPLANNED'
    ? 'FDIR_LANDING'
    : drone.mode === 'AUTONOMOUS' || drone.mode === 'TERRAIN_FOLLOW'
    ? 'MISSION_SWARM'
    : drone.mode === 'TAKING_OFF' || drone.mode === 'HOVER' || drone.mode === 'MANUAL'
    ? 'TAKEOFF'
    : 'PRE_ARM';

  const handleNodeTransition = (id: Px4NodeId) => {
    switch (id) {
      case 'PRE_ARM':
        resetSimulation();
        break;
      case 'TAKEOFF':
        takeoff();
        break;
      case 'MISSION_SWARM':
        engageTacticalMode('WAYPOINT_SWARM');
        break;
      case 'CBF_OVERRIDE':
        setCbfShieldEnabled(true);
        triggerAggressiveCbfProbe();
        break;
      case 'FDIR_LANDING':
        engageTacticalMode('FDIR_RECOVERY');
        break;
    }
  };

  const cbf = drone.cbf;

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0D1526]/90 backdrop-blur-md p-4 sm:p-5 space-y-4">
      {/* Header Row + CBF Safety Filter Toggle + Aggressive Probe Button */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-[#38BDF8]" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              PX4 Flight-Mode State Machine &amp; Control Barrier Function (CBF) Shield
            </h2>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              ISL Sub-Project 4a · Click any state node to command transition · Active QP Constraint: {cbf.activeConstraint}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCbfShieldEnabled(!cbfShieldEnabled)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              cbfShieldEnabled
                ? 'bg-[#10B981]/15 border border-[#10B981] text-emerald-700 dark:text-[#10B981]'
                : 'bg-rose-500/15 border border-rose-500/70 text-rose-600 dark:text-rose-400'
            }`}
          >
            {cbfShieldEnabled ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldOff className="w-3.5 h-3.5" />}
            CBF Safety Shield: {cbfShieldEnabled ? 'ARMED' : 'BYPASSED'}
          </button>

          <button
            type="button"
            onClick={triggerAggressiveCbfProbe}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#F59E0B]/60 bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 text-amber-800 dark:text-[#F59E0B] text-xs font-mono font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" />
            Probe NFZ Intrusion
          </button>
        </div>
      </div>

      {/* Interactive PX4 State-Machine Transition Graph */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-stretch">
        {PX4_NODES.map((node, idx) => {
          const isActive = activeNodeId === node.id;
          const activeStyles: Record<Px4StateNode['accent'], string> = {
            slate: 'border-[#38BDF8] bg-[#38BDF8]/15 shadow-[0_0_20px_rgba(56,189,248,0.28)]',
            emerald: 'border-[#10B981] bg-[#10B981]/15 shadow-[0_0_20px_rgba(16,185,129,0.28)]',
            cyan: 'border-[#38BDF8] bg-[#38BDF8]/15 shadow-[0_0_20px_rgba(56,189,248,0.32)]',
            amber: 'border-[#F59E0B] bg-[#F59E0B]/18 shadow-[0_0_24px_rgba(245,158,11,0.38)]',
            rose: 'border-rose-500 bg-rose-500/15 shadow-[0_0_20px_rgba(244,63,94,0.32)]',
          };
          const titleColor = isActive
            ? node.accent === 'amber'
              ? 'text-[#F59E0B]'
              : node.accent === 'emerald'
              ? 'text-[#10B981]'
              : node.accent === 'rose'
              ? 'text-rose-400'
              : 'text-[#38BDF8]'
            : 'text-slate-700 dark:text-slate-300';

          return (
            <div key={node.id} className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleNodeTransition(node.id)}
                className={`flex-1 h-full p-3 rounded-lg border text-left transition-all cursor-pointer ${
                  isActive
                    ? activeStyles[node.accent]
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] hover:border-[#38BDF8]/60'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-slate-500">S{idx}</span>
                  <span className={isActive ? `${titleColor} font-semibold` : 'text-slate-500'}>
                    {isActive ? 'ACTIVE' : 'TRIGGER'}
                  </span>
                </div>
                <p className={`mt-1 font-mono text-[11px] font-semibold leading-tight ${titleColor}`}>
                  {node.label}
                </p>
                <p className="mt-0.5 text-[10px] font-mono text-slate-500 dark:text-slate-400">{node.sublabel}</p>
              </button>
              {idx < PX4_NODES.length - 1 && (
                <ArrowRight
                  className={`hidden lg:block w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-[#38BDF8]' : 'text-slate-600'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Live CBF-QP Velocity Clamping Mathematical Readout Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1 text-xs font-mono">
        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14]">
          <span className="block text-[10px] text-slate-500">Barrier h(x) ≥ 0</span>
          <span
            className={`block mt-0.5 font-semibold tabular-nums ${
              cbf.barrierValueH < 2.0 ? 'text-[#F59E0B]' : 'text-[#10B981]'
            }`}
          >
            {cbf.barrierValueH >= 0 ? '+' : ''}
            {cbf.barrierValueH.toFixed(2)} m (γ={cbf.gammaGain})
          </span>
        </div>

        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14]">
          <span className="block text-[10px] text-slate-500">Nominal Cmd u_nom</span>
          <span className="block mt-0.5 text-slate-800 dark:text-slate-200 font-semibold tabular-nums">
            [{cbf.nominalVec.vx.toFixed(1)}, {cbf.nominalVec.vz.toFixed(1)}] m/s
          </span>
        </div>

        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14]">
          <span className="block text-[10px] text-slate-500">CBF Safe u_safe</span>
          <span className="block mt-0.5 text-[#38BDF8] font-semibold tabular-nums">
            [{cbf.safeVec.vx.toFixed(1)}, {cbf.safeVec.vz.toFixed(1)}] m/s
          </span>
        </div>

        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14]">
          <span className="block text-[10px] text-slate-500">Clamped ||Δu||</span>
          <span
            className={`block mt-0.5 font-semibold tabular-nums ${
              cbf.clampedDeltaMs > 0.1 ? 'text-[#F59E0B]' : 'text-slate-400'
            }`}
          >
            {cbf.clampedDeltaMs.toFixed(2)} m/s
          </span>
        </div>

        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] col-span-2 lg:col-span-1">
          <span className="block text-[10px] text-slate-500">QP Interventions</span>
          <span className="block mt-0.5 text-[#10B981] font-semibold tabular-nums">
            {cbf.interventionsCount} · {cbf.activeOverride ? 'CLAMPING' : 'MONITORING'}
          </span>
        </div>
      </div>
    </section>
  );
};
