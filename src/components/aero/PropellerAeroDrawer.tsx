import React, { useMemo, useState } from 'react';
import { BatteryCharging, Fan, Mountain, RefreshCw, X } from 'lucide-react';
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
import { useSimulation } from '../../context/SimulationContext';
import { computeBemtAeroPerformance } from '../../engine/bemtAeroModel';

const ALTITUDE_PRESETS = [
  { label: 'Sea Level (0 m)', altM: 0 },
  { label: 'Bengaluru (920 m)', altM: 920 },
  { label: 'Ladakh / Leh (3,500 m)', altM: 3500 },
  { label: 'Himalayan Peak (4,000 m)', altM: 4000 },
];

export const PropellerAeroDrawer: React.FC = () => {
  const { aeroDrawerOpen, setAeroDrawerOpen, drone, settings } = useSimulation();

  const [rpm, setRpm] = useState<number>(6200);
  const [bladePitchDeg, setBladePitchDeg] = useState<number>(15.5);
  const [altitudeM, setAltitudeM] = useState<number>(920);
  const [airspeedMs, setAirspeedMs] = useState<number>(11.5);

  const aero = useMemo(
    () =>
      computeBemtAeroPerformance({
        rpm,
        bladePitchDeg,
        altitudeM,
        airspeedMs,
        diameterM: 0.45,
        batteryCapacityMah: settings.drone.batteryCapacityMah,
        currentSocPct: drone.sensors.battery.percentage,
      }),
    [rpm, bladePitchDeg, altitudeM, airspeedMs, settings.drone.batteryCapacityMah, drone.sensors.battery.percentage]
  );

  if (!aeroDrawerOpen) return null;

  const isDark = settings.theme === 'dark';
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisTick = isDark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#070B14' : '#ffffff',
    borderColor: isDark ? '#1e293b' : '#cbd5e1',
    fontSize: '11px',
    fontFamily: 'JetBrains Mono, monospace',
  };

  const syncFromLiveDrone = () => {
    const avgRpm = Math.round(drone.motors.reduce((s, m) => s + m.rpm, 0) / drone.motors.length);
    setRpm(Math.max(2500, Math.min(9500, avgRpm > 2000 ? avgRpm : 5800)));
    setAirspeedMs(Number(Math.max(0, Math.min(28, drone.sixDof.airspeedMs)).toFixed(1)));
  };

  return (
    <aside className="fixed inset-y-0 right-0 z-40 w-full sm:w-[490px] flex flex-col bg-white dark:bg-[#070B14] border-l border-slate-200 dark:border-slate-800 shadow-2xl">
      {/* Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Fan className="w-4 h-4 text-[#38BDF8] shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
              IIT Ropar / MUSE Lab BEMT Aero Lab
            </h2>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
              Blade-Element Propeller &amp; High-Altitude RUFT (ISL 2a)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setAeroDrawerOpen(false)}
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
          aria-label="Close Propeller & Aero Lab Drawer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Live Operating Strip + Sync Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1526] text-[11px] font-mono">
          <div>
            <span className="text-slate-400">ISA ρ(h): </span>
            <span className="text-[#38BDF8] font-semibold">{aero.airDensityKgM3} kg/m³</span>
            <span className="text-slate-500"> ({aero.densityRatioPct}% SL)</span>
          </div>
          <button
            type="button"
            onClick={syncFromLiveDrone}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8] hover:bg-[#38BDF8]/20 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Sync Live UAV
          </button>
        </div>

        {/* High-Altitude Presets (Sea Level -> 4,000 m Ladakh/Himalayan) */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <Mountain className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Density-Altitude Test Envelope Presets</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {ALTITUDE_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setAltitudeM(p.altM)}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-mono text-left transition-colors cursor-pointer ${
                  altitudeM === p.altM
                    ? 'bg-[#38BDF8] text-[#070B14] font-semibold'
                    : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1526] text-slate-600 dark:text-slate-300 hover:border-[#38BDF8]/60'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* 4 Interactive Aerodynamic Sliders */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1222] space-y-3.5 text-xs font-mono">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-500 dark:text-slate-400">Rotor Speed (n)</span>
              <span className="text-[#38BDF8] font-semibold tabular-nums">
                {rpm} RPM (M_tip {aero.tipMach})
              </span>
            </div>
            <input
              type="range"
              min={2500}
              max={9500}
              step={100}
              value={rpm}
              onChange={(e) => setRpm(Number(e.target.value))}
              className="w-full accent-[#38BDF8] cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-500 dark:text-slate-400">Blade Pitch Angle (β₀.₇₅)</span>
              <span className="text-[#10B981] font-semibold tabular-nums">{bladePitchDeg.toFixed(1)}°</span>
            </div>
            <input
              type="range"
              min={8}
              max={28}
              step={0.5}
              value={bladePitchDeg}
              onChange={(e) => setBladePitchDeg(Number(e.target.value))}
              className="w-full accent-[#10B981] cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-500 dark:text-slate-400">Density Altitude h → ρ(h)</span>
              <span className="text-[#F59E0B] font-semibold tabular-nums">
                {altitudeM} m · {aero.airDensityKgM3} kg/m³
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={4000}
              step={100}
              value={altitudeM}
              onChange={(e) => setAltitudeM(Number(e.target.value))}
              className="w-full accent-[#F59E0B] cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-500 dark:text-slate-400">Forward Airspeed (V)</span>
              <span className="text-slate-900 dark:text-slate-100 font-semibold tabular-nums">
                {airspeedMs.toFixed(1)} m/s
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={28}
              step={0.5}
              value={airspeedMs}
              onChange={(e) => setAirspeedMs(Number(e.target.value))}
              className="w-full accent-[#38BDF8] cursor-pointer"
            />
          </div>
        </div>

        {/* Key Dimensionless BEMT Coefficients Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
          <AeroStat label="Adv. Ratio J" value={aero.operatingJ.toFixed(3)} tone="cyan" />
          <AeroStat label="Eff. η_p" value={`${aero.operatingEtaPct.toFixed(1)}%`} tone="emerald" />
          <AeroStat label="Thrust C_T" value={aero.operatingCt.toFixed(4)} tone="slate" />
          <AeroStat label="Power C_P" value={aero.operatingCp.toFixed(4)} tone="amber" />
        </div>

        <div className="grid grid-cols-3 gap-2 font-mono text-xs">
          <AeroStat label="4-Rotor Thrust" value={`${aero.quadTotalThrustN} N`} tone="cyan" />
          <AeroStat label="Bus Power" value={`${aero.quadElectricalPowerW} W`} tone="amber" />
          <AeroStat label="RUFT Endurance" value={`${aero.ruftMinutes} min`} tone="emerald" />
        </div>

        {/* Chart 1: Advance Ratio J vs Efficiency η_p, C_T, C_P */}
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1222]">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              Advance Ratio (J = V/nD) vs. ηₚ, C_T &amp; C_P
            </span>
            <span className="font-mono text-[10px] text-[#38BDF8]">J_op = {aero.operatingJ}</span>
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={aero.curve}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="J" tick={{ fill: axisTick, fontSize: 10 }} />
                <YAxis yAxisId="eff" tick={{ fill: axisTick, fontSize: 10 }} domain={[0, 100]} unit="%" width={34} />
                <YAxis yAxisId="coeff" orientation="right" tick={{ fill: axisTick, fontSize: 10 }} domain={[0, 0.2]} width={34} />
                <Tooltip contentStyle={tooltipStyle} />
                <ReferenceLine
                  yAxisId="eff"
                  x={Number((Math.round(aero.operatingJ * 20) / 20).toFixed(2))}
                  stroke="#F59E0B"
                  strokeDasharray="4 3"
                />
                <Line yAxisId="eff" type="monotone" dataKey="etaPct" name="Efficiency ηₚ (%)" stroke="#10B981" strokeWidth={2.2} dot={false} isAnimationActive={false} />
                <Line yAxisId="coeff" type="monotone" dataKey="Ct" name="Thrust Coeff C_T" stroke="#38BDF8" strokeWidth={1.8} dot={false} isAnimationActive={false} />
                <Line yAxisId="coeff" type="monotone" dataKey="Cp" name="Power Coeff C_P" stroke="#F59E0B" strokeWidth={1.8} strokeDasharray="4 2" dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Remaining Useful Flight Time (RUFT) Battery Discharge Curve (ISL Sub-Project 2a) */}
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1222]">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
              <BatteryCharging className="w-3.5 h-3.5 text-[#10B981]" />
              RUFT Battery Discharge Curve (ISL 2a)
            </span>
            <span className="font-mono text-[10px] text-[#F59E0B]">
              Alt Penalty: −{aero.highAltEndurancePenaltyPct}%
            </span>
          </div>
          <p className="text-[10px] font-mono text-slate-500 mb-2">
            Cyan: SoC @ {altitudeM}m ({aero.ruftMinutes}m) · Dashed Emerald: Sea Level ({aero.seaLevelRuftMinutes}m)
          </p>
          <div className="h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={aero.ruftCurve}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="minute" tick={{ fill: axisTick, fontSize: 10 }} unit="m" />
                <YAxis tick={{ fill: axisTick, fontSize: 10 }} domain={[0, 100]} unit="%" width={34} />
                <Tooltip contentStyle={tooltipStyle} />
                <ReferenceLine y={15} stroke="#ef4444" strokeDasharray="3 3" />
                <Line type="monotone" dataKey="socCurrentAltPct" name={`SoC @ ${altitudeM}m (%)`} stroke="#38BDF8" strokeWidth={2.2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="socSeaLevelPct" name="Sea Level SoC (%)" stroke="#10B981" strokeWidth={1.6} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </aside>
  );
};

const AeroStat: React.FC<{ label: string; value: string; tone: 'cyan' | 'emerald' | 'amber' | 'slate' }> = ({
  label,
  value,
  tone,
}) => {
  const color =
    tone === 'cyan'
      ? 'text-[#38BDF8]'
      : tone === 'emerald'
      ? 'text-[#10B981]'
      : tone === 'amber'
      ? 'text-[#F59E0B]'
      : 'text-slate-900 dark:text-slate-100';
  return (
    <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1222]">
      <span className="block text-[10px] text-slate-500">{label}</span>
      <span className={`block mt-0.5 text-sm font-semibold tabular-nums ${color}`}>{value}</span>
    </div>
  );
};
