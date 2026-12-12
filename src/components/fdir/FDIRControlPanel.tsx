import React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Radio, RotateCcw, ShieldAlert, Wind } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { NavicFaultMode } from '../../types/drone';

export const FDIRControlPanel: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const {
    drone,
    faults,
    telemetryHistory,
    settings,
    setRotorEfficiencyLoss,
    setNavicFaultMode,
    setCrosswindShear,
    triggerFdirAutonomousReplan,
    clearAllFaults,
  } = useSimulation();

  const isDark = settings.theme === 'dark';
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisTick = isDark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#070b14' : '#ffffff',
    borderColor: isDark ? '#1e293b' : '#cbd5e1',
    fontSize: '11px',
    fontFamily: 'JetBrains Mono, monospace',
  };

  const fdirTone =
    drone.ekf.fdirStatus === 'NOMINAL'
      ? 'text-emerald-500'
      : drone.ekf.fdirStatus === 'TRAJECTORY_REPLANNED'
      ? 'text-cyan-400'
      : 'text-amber-500';

  const navModes: { id: NavicFaultMode; label: string }[] = [
    { id: 'NOMINAL', label: 'Nominal' },
    { id: 'JAMMING', label: 'Jamming' },
    { id: 'SPOOFING', label: 'Spoofing' },
  ];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0a101d] p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Fault Injection &amp; FDIR (Fault Detection, Isolation &amp; Recovery)
            </h2>
          </div>
          <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
            Status: <span className={`font-semibold ${fdirTone}`}>{drone.ekf.fdirStatus.replace('_', ' ')}</span> ·
            Isolated: <span className="text-slate-800 dark:text-slate-200">{drone.ekf.isolatedSubsystem}</span> ·
            Replans: {drone.ekf.autonomousReplanCount}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => triggerFdirAutonomousReplan()}
            className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            Execute Autonomous Replan
          </button>
          <button
            type="button"
            onClick={clearAllFaults}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-cyan-500 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear Faults
          </button>
        </div>
      </div>

      {/* 3 Primary Defense Fault Injection Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* (a) Rotor / Actuator Efficiency Loss (10% - 60%) */}
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070b14] space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              (a) Rotor / Actuator Efficiency Loss
            </span>
            <span
              className={`font-mono font-semibold ${
                faults.rotorEfficiencyLossPct >= 30
                  ? 'text-rose-500'
                  : faults.rotorEfficiencyLossPct >= 10
                  ? 'text-amber-500'
                  : 'text-emerald-500'
              }`}
            >
              -{faults.rotorEfficiencyLossPct}%
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[0, 1, 2, 3].map((mIdx) => (
              <button
                key={mIdx}
                type="button"
                onClick={() => setRotorEfficiencyLoss(mIdx, faults.rotorEfficiencyLossPct || 25)}
                className={`py-1 rounded text-xs font-mono transition-colors cursor-pointer ${
                  faults.rotorLossMotorIndex === mIdx
                    ? 'bg-cyan-600 text-white'
                    : 'bg-white dark:bg-[#0e1628] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                M{mIdx + 1}
              </button>
            ))}
          </div>

          <div>
            <input
              type="range"
              min={0}
              max={60}
              step={5}
              value={faults.rotorEfficiencyLossPct}
              onChange={(e) => setRotorEfficiencyLoss(faults.rotorLossMotorIndex, Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
            <div className="mt-1 flex justify-between text-[11px] font-mono text-slate-500">
              <span>0%</span>
              <span>10%</span>
              <span>35%</span>
              <span>60%</span>
            </div>
          </div>

          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Mixer Reconfig: {drone.ekf.controlAllocationReconfigured ? 'ACTIVE (Compensating)' : 'Standby'}
          </p>
        </div>

        {/* (b) GPS / NavIC Spoofing or Jamming */}
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070b14] space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
              <Radio className="w-3.5 h-3.5 text-cyan-500" />
              (b) GPS / NavIC RF Denial
            </span>
            <span
              className={`font-mono font-semibold ${
                faults.navicFaultMode === 'NOMINAL' ? 'text-emerald-500' : 'text-rose-500'
              }`}
            >
              {faults.navicFaultMode}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {navModes.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setNavicFaultMode(m.id)}
                className={`py-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                  faults.navicFaultMode === m.id
                    ? m.id === 'NOMINAL'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-rose-600 text-white'
                    : 'bg-white dark:bg-[#0e1628] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 space-y-1">
            <p>Nav Solution: {drone.sensors.gps.navSource}</p>
            <p>
              Pos Residual: {drone.ekf.posInnovationM.toFixed(2)} m · χ² Gate: {drone.ekf.nisChiSquare.toFixed(2)} /{' '}
              {drone.ekf.nisThreshold}
            </p>
          </div>
        </div>

        {/* (c) Crosswind Shear Gusts */}
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070b14] space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
              <Wind className="w-3.5 h-3.5 text-cyan-500" />
              (c) Crosswind Shear Gusts
            </span>
            <span
              className={`font-mono font-semibold ${
                faults.crosswindShearMs >= 12
                  ? 'text-rose-500'
                  : faults.crosswindShearMs >= 5
                  ? 'text-amber-500'
                  : 'text-emerald-500'
              }`}
            >
              +{faults.crosswindShearMs.toFixed(0)} m/s
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={22}
            step={1}
            value={faults.crosswindShearMs}
            onChange={(e) => setCrosswindShear(Number(e.target.value))}
            className="w-full accent-cyan-500 cursor-pointer"
          />

          <div className="grid grid-cols-3 gap-1.5">
            {[0, 10, 18].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setCrosswindShear(val)}
                className="py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-[11px] font-mono text-slate-700 dark:text-slate-300 hover:border-cyan-500 cursor-pointer"
              >
                {val === 0 ? 'Calm' : `+${val} m/s`}
              </button>
            ))}
          </div>

          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Va: {drone.sixDof.airspeedMs.toFixed(1)} m/s · AoA α: {drone.sixDof.alphaDeg.toFixed(1)}°
          </p>
        </div>
      </div>

      {/* Live Kalman Filter (EKF) Innovation Residuals Plot + Replan Note */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center">
        <div className="xl:col-span-8">
          <div className="flex items-center justify-between mb-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
              <Activity className="w-3.5 h-3.5 text-cyan-500" />
              Live Kalman Filter (EKF) Innovation Residuals &amp; χ² Fault Gate
            </span>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              Cyan: Pos Residual (m) · Amber: NIS χ² (Gate 9.21)
            </span>
          </div>
          <div className={compact ? 'h-40 w-full' : 'h-48 w-full'}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={telemetryHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="timeLabel" tick={{ fill: axisTick, fontSize: 10 }} minTickGap={22} />
                <YAxis tick={{ fill: axisTick, fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <ReferenceLine y={9.21} stroke="#ef4444" strokeDasharray="4 4" />
                <Line
                  type="monotone"
                  dataKey="ekfPosResidualM"
                  name="Pos Residual (m)"
                  stroke="#06b6d4"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="ekfNisChiSq"
                  name="EKF NIS χ²"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070b14] space-y-2.5 text-xs font-mono">
          <p className="font-sans font-semibold text-slate-900 dark:text-slate-100">EKF Innovation Vector</p>
          <div className="flex justify-between">
            <span className="text-slate-500">Position Residual ||ν_p||</span>
            <span className={drone.ekf.posInnovationM > 2.5 ? 'text-rose-500 font-semibold' : 'text-cyan-500'}>
              {drone.ekf.posInnovationM.toFixed(2)} m
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Velocity Residual ||ν_v||</span>
            <span className="text-slate-900 dark:text-slate-100">{drone.ekf.velInnovationMs.toFixed(2)} m/s</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Attitude Residual ||ν_a||</span>
            <span className="text-slate-900 dark:text-slate-100">{drone.ekf.attInnovationDeg.toFixed(2)}°</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Chi-Square NIS (χ²)</span>
            <span className={drone.ekf.nisChiSquare > drone.ekf.nisThreshold ? 'text-rose-500 font-semibold' : 'text-emerald-500'}>
              {drone.ekf.nisChiSquare.toFixed(2)} / {drone.ekf.nisThreshold}
            </span>
          </div>
          <p className="pt-2 border-t border-slate-200 dark:border-slate-800 font-sans text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            {drone.ekf.lastReplanNote}
          </p>
        </div>
      </div>
    </div>
  );
};
