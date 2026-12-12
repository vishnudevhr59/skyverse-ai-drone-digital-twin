import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Compass,
  Navigation,
  OctagonAlert,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import {
  formatAltitude,
  formatCoord,
  formatDuration,
  formatSpeed,
  formatTemp,
} from '../../utils/units';
import { DroneDigitalTwinCanvas } from '../three/DroneDigitalTwinCanvas';
import { CameraPreset } from '../../types/drone';

export const CommandCenterModule: React.FC = () => {
  const {
    drone,
    environment,
    settings,
    aiSnapshot,
    cameraPreset,
    setCameraPreset,
    takeoff,
    land,
    returnToLaunch,
    emergencyStop,
    startAutonomousMission,
    resetSimulation,
    setActiveModule,
  } = useSimulation();

  const u = settings.units;
  const alt = formatAltitude(drone.position.y, u);
  const hSpeed = formatSpeed(drone.horizontalSpeedMs, u);
  const vSpeed = formatSpeed(drone.verticalSpeedMs, u);
  const wind = formatSpeed(environment.windSpeedMs, u);
  const temp = formatTemp(drone.sensors.temperature.avionicsC, u);
  const ambTemp = formatTemp(environment.ambientTempC, u);

  const nominalMotors = drone.motors.filter((m) => m.status === 'Nominal').length;

  const modeTone =
    drone.mode === 'EMERGENCY_STOP'
      ? 'text-rose-500'
      : drone.mode === 'AUTONOMOUS' || drone.mode === 'RTL'
      ? 'text-cyan-500 dark:text-cyan-400'
      : drone.armed
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-amber-600 dark:text-amber-400';

  const cameraButtons: { id: CameraPreset; label: string }[] = [
    { id: 'orbit', label: 'Orbit 360' },
    { id: 'chase', label: 'Chase' },
    { id: 'top', label: 'Tactical' },
    { id: 'fpv', label: 'Gimbal' },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
            Mission Control Overview · Virtual Digital Twin Simulation
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Command Center
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={takeoff}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            Takeoff
          </button>
          <button
            type="button"
            onClick={() => startAutonomousMission()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Run Waypoints
          </button>
          <button
            type="button"
            onClick={land}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-slate-800 dark:text-slate-200 hover:border-cyan-500/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            Land
          </button>
          <button
            type="button"
            onClick={() => returnToLaunch()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-slate-800 dark:text-slate-200 hover:border-cyan-500/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5" />
            Return to LZ
          </button>
          <button
            type="button"
            onClick={emergencyStop}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <OctagonAlert className="w-3.5 h-3.5" />
            Emergency Stop
          </button>
          <button
            type="button"
            onClick={resetSimulation}
            className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-slate-700 dark:text-slate-300 hover:text-cyan-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Reset Drone to LZ-Alpha"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Primary Hero Stage: 3D Drone Visualization + Operational Status Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-8 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-slate-100">Live 3D Digital Twin</span>
              <span aria-hidden="true">·</span>
              <span className={`font-mono font-medium ${modeTone}`}>{drone.mode.replace('_', ' ')}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{settings.drone.airframe}</span>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#070b14]">
              {cameraButtons.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setCameraPreset(btn.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cameraPreset === btn.id
                      ? 'bg-cyan-600 text-white'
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
            <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#070c18]/90 border border-slate-800 text-xs font-mono text-slate-300 pointer-events-none">
              <span>
                POS X:{drone.position.x.toFixed(1)}m · Y:{drone.position.y.toFixed(1)}m · Z:{drone.position.z.toFixed(1)}m
              </span>
              <span>
                ATT P:{drone.pitchDeg.toFixed(1)}° · R:{drone.rollDeg.toFixed(1)}° · YAW:{drone.yawDeg.toFixed(0)}°
              </span>
            </div>
          </div>
        </div>

        {/* Right Telemetry Stack: Operational Summary + Mission Progress + AI Highlight */}
        <div className="xl:col-span-4 flex flex-col justify-between gap-4">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Flight Operations Summary</h2>
              <span className={`text-xs font-mono font-semibold ${modeTone}`}>
                {drone.armed ? 'ARMED' : 'DISARMED'}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-2">
                <span className="text-slate-500 dark:text-slate-400">Operational Status</span>
                <span className={`font-mono font-semibold ${modeTone}`}>{drone.mode.replace('_', ' ')}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-2">
                <span className="text-slate-500 dark:text-slate-400">GPS Coordinates</span>
                <span className="font-mono text-slate-900 dark:text-slate-100">
                  {formatCoord(drone.sensors.gps.lat, 'N', 'S')}, {formatCoord(drone.sensors.gps.lon, 'E', 'W')}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-2">
                <span className="text-slate-500 dark:text-slate-400">Flight Duration</span>
                <span className="font-mono text-slate-900 dark:text-slate-100">
                  {formatDuration(drone.flightDurationSec)}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-2">
                <span className="text-slate-500 dark:text-slate-400">Motor Health</span>
                <span className="font-mono text-slate-900 dark:text-slate-100">
                  {nominalMotors}/4 Nominal
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Mission Progress</span>
                <span className="font-mono text-cyan-600 dark:text-cyan-400 font-semibold">
                  {drone.missionProgressPct}%
                </span>
              </div>
            </div>

            <div>
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all duration-300"
                  style={{ width: `${drone.missionProgressPct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono">
                <span>Nearest LZ: {aiSnapshot.nearestLandingZoneName}</span>
                <span>{aiSnapshot.nearestLandingZoneDistM.toFixed(0)} m</span>
              </div>
            </div>
          </div>

          {/* Primary Simulated AI Advisory Card */}
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] flex-1 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-900 dark:text-slate-100">Simulated AI Co-Pilot</span>
                <span className="font-mono text-cyan-600 dark:text-cyan-400">
                  Collision Risk: {aiSnapshot.collisionRiskPct}%
                </span>
              </div>
              {aiSnapshot.recommendations[0] && (
                <div className="mt-3">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {aiSnapshot.recommendations[0].title}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {aiSnapshot.recommendations[0].explanation}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <button
                type="button"
                onClick={() => setActiveModule('ai-control')}
                className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
              >
                Open AI Flight Control
              </button>
              <button
                type="button"
                onClick={() => setActiveModule('digital-twin')}
                className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-cyan-400 cursor-pointer"
              >
                Full 3D Simulator
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 12-Metric Aerospace Telemetry Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <MetricCard
          label="Battery Reserve"
          value={drone.sensors.battery.percentage.toFixed(1)}
          unit="%"
          sub={`${drone.sensors.battery.voltageV.toFixed(2)} V · ${drone.sensors.battery.estimatedMinutesLeft} min`}
          tone={
            drone.sensors.battery.percentage <= 20
              ? 'text-rose-500'
              : drone.sensors.battery.percentage <= 35
              ? 'text-amber-500'
              : 'text-emerald-600 dark:text-emerald-400'
          }
        />
        <MetricCard
          label="Current Altitude"
          value={alt.value}
          unit={alt.unit}
          sub={`Peak ${formatAltitude(drone.maxAltitudeReachedM, u).value} ${alt.unit} AGL`}
        />
        <MetricCard
          label="Horizontal Velocity"
          value={hSpeed.value}
          unit={hSpeed.unit}
          sub={`Heading ${drone.yawDeg.toFixed(0)}°`}
        />
        <MetricCard
          label="Vertical Velocity"
          value={(drone.verticalSpeedMs >= 0 ? '+' : '') + vSpeed.value}
          unit={vSpeed.unit}
          sub={drone.verticalSpeedMs > 0.2 ? 'Climbing' : drone.verticalSpeedMs < -0.2 ? 'Descending' : 'Level Hold'}
        />
        <MetricCard
          label="Comm Signal"
          value={String(drone.signalStrengthPct)}
          unit="%"
          sub={`GNSS ${drone.sensors.gps.satellites} sats · ${drone.sensors.gps.signalDbm} dBm`}
          tone={drone.signalStrengthPct < 50 ? 'text-rose-500' : 'text-cyan-600 dark:text-cyan-400'}
        />
        <MetricCard
          label="Thermal & Wind"
          value={temp.value}
          unit={temp.unit}
          sub={`Wind ${wind.value} ${wind.unit} · Amb ${ambTemp.value}${ambTemp.unit}`}
          tone={environment.windSpeedMs >= 13 ? 'text-amber-500' : undefined}
        />
      </div>

      {/* Quad-Motor Telemetry Strip */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-cyan-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Propulsion & ESC Telemetry Matrix
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Total Draw: {drone.sensors.battery.currentA.toFixed(1)} A · {drone.sensors.battery.powerW.toFixed(0)} W
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {drone.motors.map((m) => (
            <div
              key={m.id}
              className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-[#080d1a]"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">{m.label}</span>
                <span
                  className={`font-mono font-medium ${
                    m.status === 'Fault'
                      ? 'text-rose-500'
                      : m.status === 'Warning' || m.status === 'Elevated'
                      ? 'text-amber-500'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {m.status}
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-xl font-mono font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
                  {m.rpm}
                </span>
                <span className="text-xs font-mono text-slate-400">RPM</span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    m.status === 'Fault' ? 'bg-rose-500' : 'bg-cyan-500'
                  }`}
                  style={{ width: `${m.throttlePct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
                <span>Throttle {m.throttlePct}%</span>
                <span>{formatTemp(m.tempC, u).value}{formatTemp(m.tempC, u).unit}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface MetricCardProps {
  label: string;
  value: string;
  unit: string;
  sub: string;
  tone?: string;
}

const MetricCard: React.FC<MetricCardProps> = ({ label, value, unit, sub, tone }) => (
  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] flex flex-col justify-between">
    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
    <div className="mt-2 flex items-baseline gap-1.5">
      <span className={`text-2xl font-mono font-semibold tabular-nums ${tone || 'text-slate-900 dark:text-slate-50'}`}>
        {value}
      </span>
      <span className="text-xs font-mono text-slate-400">{unit}</span>
    </div>
    <p className="mt-2 text-xs font-mono text-slate-500 dark:text-slate-400 truncate">{sub}</p>
  </div>
);
