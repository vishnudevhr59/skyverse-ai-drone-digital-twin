import React, { useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  BrainCircuit,
  Compass,
  Crosshair,
  FlaskConical,
  Grid3x3,
  Layers,
  Navigation,
  OctagonAlert,
  PanelLeftClose,
  PanelLeftOpen,
  Plane,
  Radio,
  RefreshCw,
  RotateCcw,
  Scale,
  ShieldAlert,
  Sliders,
  Users,
  Wind,
} from 'lucide-react';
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
import { getRangeConfig } from '../../data/worldEnvironment';
import {
  formatAltitude,
  formatCoord,
  formatDuration,
  formatSpeed,
  formatTemp,
} from '../../utils/units';
import { DroneDigitalTwinCanvas } from '../three/DroneDigitalTwinCanvas';
import { FlightInstrumentsHUD } from '../hud/FlightInstrumentsHUD';
import { GimbalPipOverlay } from '../hud/GimbalPipOverlay';
import { Px4CbfStateMachinePanel } from '../avionics/Px4CbfStateMachinePanel';
import { NavicSkyplotAndDgcaPanel } from '../indian/NavicSkyplotAndDgcaPanel';
import {
  CameraPreset,
  IndianMissionPreset,
  NavicFaultMode,
  TacticalFlightPreset,
} from '../../types/drone';

const INDIAN_MISSION_PRESETS: {
  id: IndianMissionPreset;
  title: string;
  tag: string;
  desc: string;
}[] = [
  {
    id: 'QUAD_X_ISR',
    title: 'Quad-X Tactical ISR',
    tag: 'CAIR VIO SLAM',
    desc: 'GPS-denied urban canyon SLAM',
  },
  {
    id: 'MALE_HALE_RPAS',
    title: 'MALE / HALE-RPAS',
    tag: 'ADE 6-Ton',
    desc: 'Strategic endurance VTOL profile',
  },
  {
    id: 'MUM_T_SWARM',
    title: 'MUM-T Wingman Swarm',
    tag: '3-UAV Teaming',
    desc: 'Manned-Unmanned collaborative mesh',
  },
];

const FLIGHT_MODES: { id: TacticalFlightPreset; label: string; desc: string; tone: string }[] = [
  { id: 'HOVER', label: 'HOVER', desc: 'Stabilized 6-DOF hold', tone: 'emerald' },
  { id: 'WAYPOINT_SWARM', label: 'WAYPOINT SWARM', desc: '3-UAV A*/RRT* sortie', tone: 'cyan' },
  { id: 'TERRAIN_FOLLOW', label: 'TERRAIN FOLLOW', desc: 'LIDAR AGL contour', tone: 'cyan' },
  { id: 'FDIR_RECOVERY', label: 'FDIR DEGRADED RECOVERY', desc: 'Fault mixer & pad RTL', tone: 'amber' },
];

const ONE_CLICK_PROMPTS = [
  {
    label: 'Control Stability Margin',
    prompt: 'Analyze 6-DOF roll/pitch/yaw stability margins, phase/gain estimates, and damping under current flight mode.',
  },
  {
    label: 'Actuator & FDIR Audit',
    prompt: 'Diagnose rotor efficiency loss, control-allocation mixer headroom, and propulsion bus saturation risk.',
  },
  {
    label: 'NavIC & EKF Residuals',
    prompt: 'Evaluate NavIC/IRNSS lock status, Kalman filter NIS chi-square residuals, and INS dead-reckoning drift.',
  },
];

export const CommandCenterModule: React.FC = () => {
  const {
    missionId,
    setActiveModule,
    drone,
    environment,
    faults,
    settings,
    telemetryHistory,
    swarmEnabled,
    setSwarmEnabled,
    showCorridors,
    setShowCorridors,
    pipGimbalVisible,
    setPipGimbalVisible,
    windStreamlinesEnabled,
    setWindStreamlinesEnabled,
    dgcaAirspaceEnabled,
    setDgcaAirspaceEnabled,
    airframeMode,
    setAirframeMode,
    indianMissionPreset,
    selectIndianMissionPreset,
    wireframeTerrain,
    setWireframeTerrain,
    targetAltitudeM,
    setTargetAltitudeM,
    plannerAlgorithm,
    cameraPreset,
    setCameraPreset,
    activeTacticalPreset,
    engageTacticalMode,
    setIndividualRotorHealth,
    setNavicFaultMode,
    setCrosswindShear,
    setPayloadMassShift,
    triggerFdirAutonomousReplan,
    clearAllFaults,
    openAnalystWithPrompt,
    setAnalystOpen,
    takeoff,
    land,
    returnToLaunch,
    emergencyStop,
    resetSimulation,
  } = useSimulation();

  const [plotMode, setPlotMode] = useState<'state' | 'ekf'>('state');
  const [leftDrawerOpen, setLeftDrawerOpen] = useState<boolean>(true);

  const u = settings.units;
  const rangeCfg = getRangeConfig(environment.testRange);
  const alt = formatAltitude(drone.position.y, u);
  const vaDisp = formatSpeed(drone.sixDof.airspeedMs, u);
  const vgDisp = formatSpeed(drone.sixDof.groundspeedMs, u);
  const nominalMotors = drone.motors.filter((m) => m.status === 'Nominal').length;
  const isDark = settings.theme === 'dark';
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisTick = isDark ? '#94a3b8' : '#64748b';

  const modeTone =
    drone.mode === 'EMERGENCY_STOP'
      ? 'text-rose-400'
      : drone.mode === 'FDIR_RECOVERY' || drone.ekf.fdirStatus !== 'NOMINAL'
      ? 'text-[#F59E0B]'
      : drone.mode === 'AUTONOMOUS' || drone.mode === 'TERRAIN_FOLLOW' || drone.mode === 'RTL'
      ? 'text-[#38BDF8]'
      : drone.armed
      ? 'text-[#10B981]'
      : 'text-[#F59E0B]';

  const cameraButtons: { id: CameraPreset; label: string }[] = [
    { id: 'chase', label: 'Chase' },
    { id: 'top', label: 'Tactical Top-Down' },
    { id: 'fpv', label: 'EO/IR Gimbal Pod' },
    { id: 'orbit', label: 'Orbit 360' },
  ];

  return (
    <div className="space-y-5">
      {/* Compact Command Strip */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800/90 pb-3.5">
        <div>
          <p className="text-xs font-mono text-sky-600 dark:text-[#38BDF8]">
            {rangeCfg.agencyTag} · {missionId} · Planner: {plannerAlgorithm} · MET {formatDuration(drone.flightDurationSec)}
          </p>
          <h1 className="mt-0.5 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Autonomous UAV &amp; Swarm Mission Control
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLeftDrawerOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              leftDrawerOpen
                ? 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1526] text-slate-700 dark:text-slate-200 hover:border-[#38BDF8]'
                : 'border-[#38BDF8] bg-[#38BDF8]/15 text-sky-700 dark:text-[#38BDF8] font-semibold'
            }`}
            title="Toggle Collapsible Left Flight-Control & Fault Drawer"
          >
            {leftDrawerOpen ? <PanelLeftClose className="w-3.5 h-3.5" /> : <PanelLeftOpen className="w-3.5 h-3.5" />}
            {leftDrawerOpen ? 'Hide Controls' : 'Show Controls'}
          </button>
          <button
            type="button"
            onClick={takeoff}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#38BDF8] hover:bg-sky-300 text-[#070B14] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            Takeoff
          </button>
          <button
            type="button"
            onClick={land}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1526] text-slate-800 dark:text-slate-200 hover:border-[#38BDF8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            Land
          </button>
          <button
            type="button"
            onClick={() => returnToLaunch()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1526] text-slate-800 dark:text-slate-200 hover:border-[#38BDF8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5" />
            RTL
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('vv-diagnostics')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#10B981]/55 bg-[#10B981]/15 hover:bg-[#10B981] text-emerald-700 dark:text-[#10B981] hover:text-[#060A13] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Run V&amp;V Suite
          </button>
          <button
            type="button"
            onClick={emergencyStop}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <OctagonAlert className="w-3.5 h-3.5" />
            Terminate
          </button>
          <button
            type="button"
            onClick={resetSimulation}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1526] text-slate-700 dark:text-slate-300 hover:text-[#38BDF8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Reset Simulation & Faults"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* High-Visibility Dockable 3-Pane Mission Control Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* PANE 1 (Collapsible Left Drawer · 3 cols): Indian UAV Presets + Flight Modes + FDIR Sliders */}
        {leftDrawerOpen && (
        <div className="xl:col-span-3 flex flex-col gap-4">
          {/* DRDO ADE / CAIR Airframe & Mission Presets */}
          <div className="p-4 rounded-xl border border-[#38BDF8]/35 bg-white dark:bg-[#0D1526]/90 backdrop-blur-md space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Plane className="w-4 h-4 text-[#38BDF8]" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                  DRDO Airframe Presets
                </h2>
              </div>
              <span className="text-[10px] font-mono text-[#10B981] font-semibold">ADE / CAIR</span>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {INDIAN_MISSION_PRESETS.map((preset) => {
                const selected = indianMissionPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => selectIndianMissionPreset(preset.id)}
                    className={`w-full px-3 py-2 rounded-lg border text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-sky-800 dark:text-[#38BDF8]'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080E1B] text-slate-700 dark:text-slate-200 hover:border-[#38BDF8]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold truncate">{preset.title}</span>
                      <span
                        className={`text-[10px] font-mono shrink-0 ${
                          selected ? 'text-[#10B981] font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {preset.tag}
                      </span>
                    </div>
                    <span className="block mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                      {preset.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Flight-Mode Selector */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0D1526]/90 backdrop-blur-md space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#38BDF8]" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                  Tactical Flight Modes
                </h2>
              </div>
              <span className={`text-[11px] font-mono font-semibold ${modeTone}`}>
                {drone.mode.replace('_', ' ')}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {FLIGHT_MODES.map((fm) => {
                const isSelected = activeTacticalPreset === fm.id && drone.armed;
                const activeClasses =
                  fm.tone === 'amber'
                    ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-amber-800 dark:text-[#F59E0B]'
                    : fm.tone === 'emerald'
                    ? 'border-[#10B981] bg-[#10B981]/15 text-emerald-800 dark:text-[#10B981]'
                    : 'border-[#38BDF8] bg-[#38BDF8]/15 text-sky-800 dark:text-[#38BDF8]';
                return (
                  <button
                    key={fm.id}
                    type="button"
                    onClick={() => engageTacticalMode(fm.id)}
                    className={`w-full px-3 py-2 rounded-lg border text-left transition-all cursor-pointer ${
                      isSelected
                        ? activeClasses
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080E1B] text-slate-700 dark:text-slate-200 hover:border-[#38BDF8]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold">{fm.label}</span>
                      {isSelected && <span className="text-[10px] font-mono">ACTIVE</span>}
                    </div>
                    <span className="block mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">{fm.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tactile Sliders: Wind Shear, Rotor Health, NavIC Lock */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0D1526]/90 backdrop-blur-md space-y-4 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#F59E0B]" />
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                    FDIR &amp; Disturbance Controls
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={clearAllFaults}
                  className="text-[11px] font-mono text-slate-500 hover:text-[#38BDF8] cursor-pointer"
                >
                  Reset
                </button>
              </div>

              {/* 0. Throttle / Altitude Target Slider (0 - 100 m AGL) */}
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between font-mono">
                  <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <ArrowUp className="w-3.5 h-3.5 text-[#10B981]" />
                    Altitude Target
                  </span>
                  <span className="text-[#10B981] font-semibold tabular-nums">
                    {targetAltitudeM} m <span className="text-slate-500 font-normal">(AGL {drone.position.y.toFixed(1)}m)</span>
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={targetAltitudeM}
                  onChange={(e) => setTargetAltitudeM(Number(e.target.value))}
                  className="w-full accent-[#10B981] cursor-pointer"
                  aria-label="Throttle and Target Altitude"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500">
                  <span>0 m Land</span>
                  <span>50 m</span>
                  <span>100 m Ceiling</span>
                </div>
              </div>

              {/* 1. Crosswind Shear Slider (0 - 25 m/s) */}
              <div className="space-y-1.5 text-xs pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center justify-between font-mono">
                  <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <Wind className="w-3.5 h-3.5 text-[#F59E0B]" />
                    Wind Shear Gust
                  </span>
                  <span className={faults.crosswindShearMs > 0 ? 'text-[#F59E0B] font-semibold' : 'text-slate-400'}>
                    +{faults.crosswindShearMs.toFixed(1)} m/s
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  step={0.5}
                  value={faults.crosswindShearMs}
                  onChange={(e) => setCrosswindShear(Number(e.target.value))}
                  className="w-full accent-[#F59E0B] cursor-pointer"
                  aria-label="Crosswind Shear Gust"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500">
                  <span>0 m/s Calm</span>
                  <span>25 m/s Gale</span>
                </div>
              </div>

              {/* 1b. Payload Mass Shift / CG Offset Slider (-2.0 to +2.0 kg) */}
              <div className="space-y-1.5 text-xs pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center justify-between font-mono">
                  <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <Scale className="w-3.5 h-3.5 text-[#38BDF8]" />
                    Payload Mass Shift
                  </span>
                  <span
                    className={
                      Math.abs(faults.payloadMassShiftKg) >= 0.8
                        ? 'text-[#F59E0B] font-semibold'
                        : Math.abs(faults.payloadMassShiftKg) > 0.05
                        ? 'text-[#38BDF8] font-semibold'
                        : 'text-slate-400'
                    }
                  >
                    {faults.payloadMassShiftKg >= 0 ? '+' : ''}
                    {faults.payloadMassShiftKg.toFixed(1)} kg
                  </span>
                </div>
                <input
                  type="range"
                  min={-2.0}
                  max={2.0}
                  step={0.1}
                  value={faults.payloadMassShiftKg}
                  onChange={(e) => setPayloadMassShift(Number(e.target.value))}
                  className="w-full accent-[#38BDF8] cursor-pointer"
                  aria-label="Payload Mass Center of Gravity Shift"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500">
                  <span>-2.0 kg Aft</span>
                  <span>0 kg Trim</span>
                  <span>+2.0 kg Fwd</span>
                </div>
              </div>

              {/* 2. Individual Rotor Health Sliders (M1–M4: 100% -> 20%) + Moore-Penrose B+ Allocator */}
              <div className="space-y-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-slate-600 dark:text-slate-300">Rotor Health M1–M4</span>
                  <span
                    className={`text-[10px] font-semibold ${
                      drone.allocatorConditionNumber > 1.25 ? 'text-[#F59E0B]' : 'text-[#10B981]'
                    }`}
                  >
                    B⁺ κ={drone.allocatorConditionNumber.toFixed(2)}
                  </span>
                </div>
                <div className="space-y-2">
                  {[0, 1, 2, 3].map((idx) => {
                    const health = faults.rotorHealthPct[idx] ?? 100;
                    const motor = drone.motors[idx];
                    const boost = motor?.allocatorBoostPct ?? 0;
                    return (
                      <div key={idx} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                          <span className="text-slate-600 dark:text-slate-300">
                            M{idx + 1}{' '}
                            <span
                              className={
                                health <= 60
                                  ? 'text-rose-400 font-semibold'
                                  : health < 95
                                  ? 'text-[#F59E0B] font-semibold'
                                  : 'text-[#10B981]'
                              }
                            >
                              {health}%
                            </span>
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {motor?.pwmUs ?? 1000}µs
                            {boost > 1 && <span className="ml-1 text-[#F59E0B] font-semibold">+{boost}%B⁺</span>}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={20}
                          max={100}
                          step={5}
                          value={health}
                          onChange={(e) => setIndividualRotorHealth(idx, Number(e.target.value))}
                          className="w-full h-1.5 accent-[#38BDF8] cursor-pointer"
                          aria-label={`Rotor M${idx + 1} Health`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3. NavIC / IRNSS Signal Lock Selector */}
              <div className="space-y-1.5 text-xs pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center justify-between font-mono">
                  <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <Radio className="w-3.5 h-3.5 text-[#38BDF8]" />
                    NavIC Signal Lock
                  </span>
                  <span
                    className={
                      faults.navicFaultMode === 'NOMINAL' ? 'text-[#10B981] font-semibold' : 'text-rose-400 font-semibold'
                    }
                  >
                    {faults.navicFaultMode === 'NOMINAL' ? 'LOCKED' : faults.navicFaultMode}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['NOMINAL', 'JAMMING', 'SPOOFING'] as NavicFaultMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setNavicFaultMode(mode)}
                      className={`py-1.5 rounded-md text-[11px] font-mono transition-colors cursor-pointer ${
                        faults.navicFaultMode === mode
                          ? mode === 'NOMINAL'
                            ? 'bg-[#10B981] text-[#070B14] font-semibold'
                            : 'bg-rose-600 text-white font-semibold'
                          : 'bg-slate-100 dark:bg-[#080E1B] text-slate-500 hover:text-slate-200'
                      }`}
                    >
                      {mode === 'NOMINAL' ? 'Lock' : mode === 'JAMMING' ? 'Jam' : 'Spoof'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                triggerFdirAutonomousReplan(
                  'Operator triggered A* FDIR recovery trajectory from Mission Control.'
                )
              }
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/10 hover:bg-[#38BDF8]/20 text-sky-700 dark:text-[#38BDF8] text-xs font-mono font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Autonomous A* Replan
            </button>
          </div>
        </div>
        )}

        {/* PANE 2 (Center · 6 or 9 cols when drawer collapsed): Interactive 3D Digital Twin + Live State-Space / EKF Chart */}
        <div className={`${leftDrawerOpen ? 'xl:col-span-6' : 'xl:col-span-9'} flex flex-col gap-4`}>
          {/* Primary 3D Digital Twin Viewport */}
          <div className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0A1120] overflow-hidden flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="font-semibold text-slate-900 dark:text-slate-100">3D Digital Twin</span>
                <button
                  type="button"
                  onClick={() => setSwarmEnabled(!swarmEnabled)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] cursor-pointer transition-colors ${
                    swarmEnabled
                      ? 'border-[#38BDF8]/60 bg-[#38BDF8]/15 text-sky-700 dark:text-[#38BDF8]'
                      : 'border-slate-300 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  <Users className="w-3 h-3" />
                  {swarmEnabled ? '3-UAV Swarm' : 'Solo UAV'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCorridors(!showCorridors)}
                  className={`px-2 py-0.5 rounded border text-[11px] cursor-pointer transition-colors ${
                    showCorridors
                      ? 'border-[#10B981]/60 bg-[#10B981]/15 text-emerald-700 dark:text-[#10B981]'
                      : 'border-slate-300 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  Corridors
                </button>
                <button
                  type="button"
                  onClick={() => setWindStreamlinesEnabled(!windStreamlinesEnabled)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] cursor-pointer transition-colors ${
                    windStreamlinesEnabled
                      ? 'border-[#38BDF8]/60 bg-[#38BDF8]/15 text-sky-700 dark:text-[#38BDF8]'
                      : 'border-slate-300 dark:border-slate-700 text-slate-500'
                  }`}
                  title="Toggle 3D Wind-Field & Rotor Wake Particle Streamlines"
                >
                  <Wind className="w-3 h-3" />
                  Streamlines
                </button>
                <button
                  type="button"
                  onClick={() => setDgcaAirspaceEnabled(!dgcaAirspaceEnabled)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] cursor-pointer transition-colors ${
                    dgcaAirspaceEnabled
                      ? 'border-[#F59E0B]/60 bg-[#F59E0B]/15 text-amber-700 dark:text-[#F59E0B]'
                      : 'border-slate-300 dark:border-slate-700 text-slate-500'
                  }`}
                  title="Toggle DGCA Digital Sky Red/Yellow/Green Airspace Layer"
                >
                  <Layers className="w-3 h-3" />
                  DGCA Zones
                </button>
                <button
                  type="button"
                  onClick={() => setAirframeMode(airframeMode === 'QUAD_X' ? 'FIXED_WING_VTOL' : 'QUAD_X')}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] cursor-pointer transition-colors ${
                    airframeMode === 'FIXED_WING_VTOL'
                      ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-sky-700 dark:text-[#38BDF8] font-semibold'
                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#38BDF8]'
                  }`}
                  title="Switch 3D Airframe between Quad-X Rotorcraft and Fixed-Wing VTOL"
                >
                  <Plane className="w-3 h-3" />
                  {airframeMode === 'FIXED_WING_VTOL' ? 'Fixed-Wing VTOL' : 'Quad-X'}
                </button>
                <button
                  type="button"
                  onClick={() => setWireframeTerrain(!wireframeTerrain)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] cursor-pointer transition-colors ${
                    wireframeTerrain
                      ? 'border-[#38BDF8]/60 bg-[#38BDF8]/15 text-sky-700 dark:text-[#38BDF8]'
                      : 'border-slate-300 dark:border-slate-700 text-slate-500'
                  }`}
                  title="Toggle Shaded vs. LIDAR Wireframe 3D Mesh"
                >
                  <Grid3x3 className="w-3 h-3" />
                  {wireframeTerrain ? 'Wireframe' : 'Shaded'}
                </button>
                <button
                  type="button"
                  onClick={() => setPipGimbalVisible(!pipGimbalVisible)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] cursor-pointer transition-colors ${
                    pipGimbalVisible
                      ? 'border-[#10B981]/60 bg-[#10B981]/15 text-emerald-700 dark:text-[#10B981]'
                      : 'border-slate-300 dark:border-slate-700 text-slate-500'
                  }`}
                  title="Toggle Picture-in-Picture EO/IR Gimbal Feed"
                >
                  <Crosshair className="w-3 h-3" />
                  EO/IR PiP
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-[#060A13]">
                {cameraButtons.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setCameraPreset(btn.id)}
                    className={`px-2.5 py-1 text-[11px] font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      cameraPreset === btn.id
                        ? 'bg-[#38BDF8] text-[#060A13] font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative flex-1 min-h-[380px] lg:min-h-[430px]">
              <DroneDigitalTwinCanvas cameraPreset={cameraPreset} compact />
              {/* Picture-in-Picture EO / Thermal IR Gimbal Feed */}
              <GimbalPipOverlay />
              {/* Clean Solid Telemetry Strip (zero backdrop-blur over WebGL) */}
              <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#060A13]/95 border border-slate-800 text-[11px] font-mono text-slate-300 pointer-events-none">
                <span>
                  ENU X:{drone.position.x.toFixed(1)}m · AGL:{drone.position.y.toFixed(1)}m · Z:{drone.position.z.toFixed(1)}m
                </span>
                <span className="text-[#38BDF8]">
                  {airframeMode === 'FIXED_WING_VTOL' ? 'Fixed-Wing VTOL' : 'Quad-X'} · B⁺ κ:{drone.allocatorConditionNumber.toFixed(2)} · EKF χ²:{drone.ekf.nisChiSquare.toFixed(1)}
                </span>
              </div>
            </div>
          </div>

          {/* Live State-Space & Kalman EKF Innovation Plot */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0D1526]/90 backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                  {plotMode === 'state'
                    ? 'Real-Time 6-DOF Attitude & AoA Response (°)'
                    : 'Kalman Filter (EKF) Innovation Residuals & χ² Fault Gate'}
                </h2>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {plotMode === 'state'
                    ? 'Cyan: Roll φ · Emerald: Pitch θ · Amber: Angle of Attack α'
                    : `EKF Pos Residual: ${drone.ekf.posInnovationM.toFixed(2)} m · NIS χ²: ${drone.ekf.nisChiSquare.toFixed(2)} (Gate 9.21)`}
                </p>
              </div>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-[#070B14] text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => setPlotMode('state')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                    plotMode === 'state'
                      ? 'bg-[#38BDF8] text-[#070B14] font-semibold'
                      : 'text-slate-500 hover:text-slate-200'
                  }`}
                >
                  6-DOF State
                </button>
                <button
                  type="button"
                  onClick={() => setPlotMode('ekf')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                    plotMode === 'ekf'
                      ? 'bg-[#F59E0B] text-[#070B14] font-semibold'
                      : 'text-slate-500 hover:text-slate-200'
                  }`}
                >
                  EKF Residuals
                </button>
              </div>
            </div>

            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {plotMode === 'state' ? (
                  <LineChart data={telemetryHistory}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="timeLabel" tick={{ fill: axisTick, fontSize: 10 }} minTickGap={26} />
                    <YAxis tick={{ fill: axisTick, fontSize: 10 }} domain={[-30, 30]} width={32} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#070B14' : '#ffffff',
                        borderColor: isDark ? '#1e293b' : '#cbd5e1',
                        fontSize: '11px',
                        fontFamily: 'JetBrains Mono, monospace',
                      }}
                    />
                    <Line type="monotone" dataKey="rollDeg" name="Roll φ (°)" stroke="#38BDF8" strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="pitchDeg" name="Pitch θ (°)" stroke="#10B981" strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="alphaDeg" name="AoA α (°)" stroke="#F59E0B" strokeWidth={1.6} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
                  </LineChart>
                ) : (
                  <LineChart data={telemetryHistory}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="timeLabel" tick={{ fill: axisTick, fontSize: 10 }} minTickGap={26} />
                    <YAxis tick={{ fill: axisTick, fontSize: 10 }} width={32} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#070B14' : '#ffffff',
                        borderColor: isDark ? '#1e293b' : '#cbd5e1',
                        fontSize: '11px',
                        fontFamily: 'JetBrains Mono, monospace',
                      }}
                    />
                    <ReferenceLine y={9.21} stroke="#ef4444" strokeDasharray="4 3" label={{ value: 'χ² Gate', fill: '#ef4444', fontSize: 10, position: 'insideTopRight' }} />
                    <Line type="monotone" dataKey="ekfNisChiSq" name="NIS χ²" stroke="#F59E0B" strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="ekfPosResidualM" name="Pos Residual (m)" stroke="#38BDF8" strokeWidth={1.8} dot={false} isAnimationActive={false} />
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* PANE 3 (Right · 3 cols): Animated Attitude Instruments + 6-DOF Readouts + CAIR AI Prompts */}
        <div className="xl:col-span-3 flex flex-col gap-4">
          {/* Artificial Horizon + Compass Tape */}
          <FlightInstrumentsHUD
            rollDeg={drone.sixDof.phiDeg}
            pitchDeg={drone.sixDof.thetaDeg}
            yawDeg={drone.sixDof.psiDeg}
            altitudeM={drone.position.y}
            airspeedMs={drone.sixDof.airspeedMs}
          />

          {/* Compact High-Contrast 6-DOF Telemetry Matrix */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0D1526]/90 backdrop-blur-md space-y-3">
            <div className="flex items-center justify-between text-xs">
              <h2 className="font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                State-Space Bus
              </h2>
              <span className="font-mono text-[#10B981] font-semibold">
                {drone.sensors.battery.percentage.toFixed(1)}%
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-xs font-mono">
              <StateCell label="p (°/s)" value={drone.sixDof.pDegS.toFixed(1)} />
              <StateCell label="q (°/s)" value={drone.sixDof.qDegS.toFixed(1)} />
              <StateCell label="r (°/s)" value={drone.sixDof.rDegS.toFixed(1)} />
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-xs font-mono">
              <StateCell label="Va Airspeed" value={`${vaDisp.value} ${vaDisp.unit}`} accent />
              <StateCell label="Vg Ground" value={`${vgDisp.value} ${vgDisp.unit}`} />
              <StateCell
                label="AoA α"
                value={`${drone.sixDof.alphaDeg.toFixed(1)}°`}
                warn={Math.abs(drone.sixDof.alphaDeg) > 14}
              />
              <StateCell label="AGL Alt" value={`${alt.value} ${alt.unit}`} emerald />
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-[11px] font-mono">
              <div className="flex justify-between">
                <span className="text-slate-500">Bus V / I</span>
                <span className="text-[#38BDF8] font-semibold">
                  {drone.sensors.battery.voltageV.toFixed(2)}V · {drone.sensors.battery.currentA.toFixed(1)}A
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">NavIC Fix</span>
                <span className="text-slate-700 dark:text-slate-300 truncate ml-2">
                  {formatCoord(drone.sensors.gps.lat, 'N', 'S')}, {formatCoord(drone.sensors.gps.lon, 'E', 'W')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">BEMT ηₚ = J·Cₜ/Cₚ</span>
                <span className="text-[#10B981] font-semibold tabular-nums">
                  {drone.bemt.propellerEfficiencyPct.toFixed(1)}% · J={drone.bemt.advanceRatioJ.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 inline-flex items-center gap-1">
                  <Activity className="w-3 h-3 text-[#38BDF8]" />
                  Nav Solution
                </span>
                <span
                  className={`font-semibold tabular-nums ${
                    drone.vioSlam.active ? 'text-[#F59E0B]' : 'text-[#10B981]'
                  }`}
                >
                  {drone.vioSlam.active
                    ? `CAIR VIO (${drone.vioSlam.trackedFeatures}pts)`
                    : 'NVS-03 L1+L5+S'}
                </span>
              </div>
            </div>
          </div>

          {/* DRDO CAIR AI Flight Director One-Click Prompt Launcher */}
          <div className="p-4 rounded-xl border border-[#38BDF8]/40 bg-white dark:bg-[#0D1526]/90 backdrop-blur-md space-y-2.5 flex-1 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                  <BrainCircuit className="w-4 h-4 text-[#38BDF8]" />
                  AI Flight Director (CAIR)
                </span>
                <button
                  type="button"
                  onClick={() => setAnalystOpen(true)}
                  className="text-[11px] font-mono text-[#38BDF8] hover:underline cursor-pointer"
                >
                  Open Drawer
                </button>
              </div>
              <div className="space-y-1.5">
                {ONE_CLICK_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => openAnalystWithPrompt(item.prompt)}
                    className="w-full text-left px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080E1B] hover:border-[#38BDF8]/70 text-[11px] font-mono text-slate-700 dark:text-slate-200 transition-colors cursor-pointer flex items-center justify-between gap-2"
                  >
                    <span className="truncate">{item.label}</span>
                    <span className="text-[#38BDF8] shrink-0">→</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* PX4 Autonomous Flight-Mode State Machine & Control Barrier Function (CBF) Safety Shield */}
      <Px4CbfStateMachinePanel />

      {/* NavIC / IRNSS Constellation Skyplot & DGCA Digital Sky Airspace UTM */}
      <NavicSkyplotAndDgcaPanel />

      {/* Propulsion Bus & Quad-Rotor Health Matrix */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0D1526]/90 backdrop-blur-md p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#38BDF8]" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Propulsion Bus &amp; Actuator Efficiency Matrix ({nominalMotors}/4 Nominal)
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Bus: {drone.sensors.battery.voltageV.toFixed(2)} V · {drone.sensors.battery.currentA.toFixed(1)} A ·{' '}
            {drone.sensors.battery.powerW.toFixed(0)} W
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {drone.motors.map((m) => (
            <div
              key={m.id}
              className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14]"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">{m.label}</span>
                <span
                  className={`font-mono font-medium ${
                    m.status === 'Fault'
                      ? 'text-rose-400'
                      : m.status === 'Warning' || m.status === 'Elevated'
                      ? 'text-[#F59E0B]'
                      : 'text-[#10B981]'
                  }`}
                >
                  {m.efficiencyPct}% · {m.status}
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-xl font-mono font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
                    {m.rpm}
                  </span>
                  <span className="text-xs font-mono text-slate-400">RPM</span>
                </div>
                <span className="text-xs font-mono text-slate-500">{m.currentA.toFixed(1)} A</span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    m.status === 'Fault' ? 'bg-rose-500' : m.status === 'Warning' ? 'bg-[#F59E0B]' : 'bg-[#38BDF8]'
                  }`}
                  style={{ width: `${m.throttlePct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-500">
                <span className="text-[#38BDF8] font-medium">
                  PWM {m.pwmUs} µs
                  {m.allocatorBoostPct > 1 && (
                    <span className="ml-1.5 text-[#F59E0B] font-semibold">+{m.allocatorBoostPct}% B⁺</span>
                  )}
                </span>
                <span>
                  {formatTemp(m.tempC, u).value}
                  {formatTemp(m.tempC, u).unit}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const StateCell: React.FC<{
  label: string;
  value: string;
  accent?: boolean;
  emerald?: boolean;
  warn?: boolean;
}> = ({ label, value, accent, emerald, warn }) => (
  <div className="p-2 rounded-md border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14]">
    <span className="block text-[10px] text-slate-500 dark:text-slate-400">{label}</span>
    <span
      className={`block mt-0.5 text-xs font-semibold tabular-nums ${
        warn
          ? 'text-[#F59E0B]'
          : emerald
          ? 'text-[#10B981]'
          : accent
          ? 'text-[#38BDF8]'
          : 'text-slate-900 dark:text-slate-100'
      }`}
    >
      {value}
    </span>
  </div>
);
