import React from 'react';
import { Cpu, Moon, RotateCcw, Server, Sliders, Sun, User } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { AirframePreset } from '../../types/drone';

export const SettingsModule: React.FC = () => {
  const { settings, updateSettings, resetSettings } = useSimulation();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
            Platform Configuration · Automatically Saved to Local Storage
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            System Settings
          </h1>
        </div>

        <button
          type="button"
          onClick={resetSettings}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-slate-700 dark:text-slate-300 hover:border-cyan-500 text-xs font-medium whitespace-nowrap cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Restore Defaults
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* 1. Drone Airframe & Propulsion Configuration */}
        <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] space-y-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Drone Configuration</h2>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <p className="text-slate-600 dark:text-slate-400 mb-2">Airframe Architecture</p>
              <div className="grid grid-cols-3 gap-2">
                {(['Quad-X4', 'Hex-H6', 'Cargo-Heavy'] as AirframePreset[]).map((af) => (
                  <button
                    key={af}
                    type="button"
                    onClick={() => updateSettings((p) => ({ ...p, drone: { ...p.drone, airframe: af } }))}
                    className={`py-2 px-3 rounded-lg font-medium transition-colors cursor-pointer ${
                      settings.drone.airframe === af
                        ? 'bg-cyan-600 text-white'
                        : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d1a] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {af}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-600 dark:text-slate-400">Max Horizontal Velocity</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {settings.drone.maxHorizontalSpeedMs} m/s
                </span>
              </div>
              <input
                type="range"
                min={6}
                max={24}
                step={1}
                value={settings.drone.maxHorizontalSpeedMs}
                onChange={(e) =>
                  updateSettings((p) => ({
                    ...p,
                    drone: { ...p.drone, maxHorizontalSpeedMs: Number(e.target.value) },
                  }))
                }
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-600 dark:text-slate-400">Geofence Altitude Ceiling</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {settings.drone.maxAltitudeM} m AGL
                </span>
              </div>
              <input
                type="range"
                min={30}
                max={180}
                step={10}
                value={settings.drone.maxAltitudeM}
                onChange={(e) =>
                  updateSettings((p) => ({
                    ...p,
                    drone: { ...p.drone, maxAltitudeM: Number(e.target.value) },
                  }))
                }
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400">Battery Pack (mAh)</span>
                <input
                  type="number"
                  min={3000}
                  max={22000}
                  step={200}
                  value={settings.drone.batteryCapacityMah}
                  onChange={(e) =>
                    updateSettings((p) => ({
                      ...p,
                      drone: { ...p.drone, batteryCapacityMah: Number(e.target.value) },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d1a] font-mono text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400">Payload Mass (kg)</span>
                <input
                  type="number"
                  min={0}
                  max={8}
                  step={0.2}
                  value={settings.drone.payloadKg}
                  onChange={(e) =>
                    updateSettings((p) => ({
                      ...p,
                      drone: { ...p.drone, payloadKg: Number(e.target.value) },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d1a] font-mono text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
          </div>
        </section>

        {/* 2. Simulation & Sensor Configuration */}
        <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Simulation &amp; Sensor Configuration
            </h2>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-600 dark:text-slate-400">Physics Time Scale</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {settings.simulation.timeScale.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.25}
                value={settings.simulation.timeScale}
                onChange={(e) =>
                  updateSettings((p) => ({
                    ...p,
                    simulation: { ...p.simulation, timeScale: Number(e.target.value) },
                  }))
                }
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400">GNSS Receiver Mode</span>
                <select
                  value={settings.sensors.gpsMode}
                  onChange={(e) =>
                    updateSettings((p) => ({
                      ...p,
                      sensors: {
                        ...p.sensors,
                        gpsMode: e.target.value as typeof p.sensors.gpsMode,
                      },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d1a] text-slate-900 dark:text-slate-100"
                >
                  <option value="RTK-Precision">RTK-Precision (cm-level)</option>
                  <option value="Dual-Band">Dual-Band L1/L5</option>
                  <option value="Standard-GNSS">Standard GNSS</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-400">LiDAR Scan Range (m)</span>
                <input
                  type="number"
                  min={15}
                  max={80}
                  value={settings.sensors.lidarRangeM}
                  onChange={(e) =>
                    updateSettings((p) => ({
                      ...p,
                      sensors: { ...p.sensors, lidarRangeM: Number(e.target.value) },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d1a] font-mono text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              {[
                {
                  label: 'Dynamic Wind Gust Turbulence',
                  checked: settings.simulation.windTurbulence,
                  onChange: (v: boolean) =>
                    updateSettings((p) => ({ ...p, simulation: { ...p.simulation, windTurbulence: v } })),
                },
                {
                  label: 'Synthetic Sensor Gaussian Noise',
                  checked: settings.simulation.sensorNoise,
                  onChange: (v: boolean) =>
                    updateSettings((p) => ({ ...p, simulation: { ...p.simulation, sensorNoise: v } })),
                },
                {
                  label: 'Extended Kalman Filter (EKF) Smoothing',
                  checked: settings.sensors.kalmanFilter,
                  onChange: (v: boolean) =>
                    updateSettings((p) => ({ ...p, sensors: { ...p.sensors, kalmanFilter: v } })),
                },
              ].map((t) => (
                <label key={t.label} className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-700 dark:text-slate-300">{t.label}</span>
                  <input
                    type="checkbox"
                    checked={t.checked}
                    onChange={(e) => t.onChange(e.target.checked)}
                    className="h-4 w-4 accent-cyan-500 cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Theme, Measurement Units & User Profile */}
        <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] space-y-4">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-cyan-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Display Units, Theme &amp; Researcher Profile
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <p className="text-slate-600 dark:text-slate-400 mb-2">Measurement Units</p>
              <div className="grid grid-cols-2 gap-2">
                {(['metric', 'imperial'] as const).map((unitSys) => (
                  <button
                    key={unitSys}
                    type="button"
                    onClick={() => updateSettings((p) => ({ ...p, units: unitSys }))}
                    className={`py-2 px-3 rounded-lg font-medium capitalize cursor-pointer ${
                      settings.units === unitSys
                        ? 'bg-cyan-600 text-white'
                        : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d1a] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {unitSys === 'metric' ? 'Metric (m, m/s, °C)' : 'Imperial (ft, mph, °F)'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-slate-600 dark:text-slate-400 mb-2">Interface Theme</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updateSettings((p) => ({ ...p, theme: 'dark' }))}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg font-medium cursor-pointer ${
                    settings.theme === 'dark'
                      ? 'bg-cyan-600 text-white'
                      : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d1a] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  Dark Space
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings((p) => ({ ...p, theme: 'light' }))}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg font-medium cursor-pointer ${
                    settings.theme === 'light'
                      ? 'bg-cyan-600 text-white'
                      : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d1a] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  Light Lab
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <label className="space-y-1">
              <span className="text-slate-600 dark:text-slate-400">Operator / Researcher Name</span>
              <input
                type="text"
                value={settings.profile.operatorName}
                onChange={(e) =>
                  updateSettings((p) => ({
                    ...p,
                    profile: { ...p.profile, operatorName: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d1a] text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-600 dark:text-slate-400">Callsign</span>
              <input
                type="text"
                value={settings.profile.callsign}
                onChange={(e) =>
                  updateSettings((p) => ({
                    ...p,
                    profile: { ...p.profile, callsign: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d1a] font-mono text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-600 dark:text-slate-400">Engineering Role</span>
              <input
                type="text"
                value={settings.profile.role}
                onChange={(e) =>
                  updateSettings((p) => ({
                    ...p,
                    profile: { ...p.profile, role: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d1a] text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-600 dark:text-slate-400">University / Lab</span>
              <input
                type="text"
                value={settings.profile.institution}
                onChange={(e) =>
                  updateSettings((p) => ({
                    ...p,
                    profile: { ...p.profile, institution: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d1a] text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
        </section>

        {/* 4. Python / Express / WebSocket API-Ready Bridge Configuration */}
        <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] space-y-4">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-cyan-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              API &amp; WebSocket Backend Readiness
            </h2>
          </div>

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Currently executing inside the browser physics runtime. Endpoints below define the decoupled REST &amp;
            WebSocket contract for connecting external Node.js Express telemetry brokers or Python FastAPI / PyTorch
            inference services.
          </p>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="text-slate-600 dark:text-slate-400">Node.js / Express REST Endpoint</span>
              <input
                type="text"
                value={settings.backend.expressApiUrl}
                onChange={(e) =>
                  updateSettings((p) => ({
                    ...p,
                    backend: { ...p.backend, expressApiUrl: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d1a] font-mono text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-600 dark:text-slate-400">Python AI / ML Inference Service URL</span>
              <input
                type="text"
                value={settings.backend.pythonAiUrl}
                onChange={(e) =>
                  updateSettings((p) => ({
                    ...p,
                    backend: { ...p.backend, pythonAiUrl: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d1a] font-mono text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-600 dark:text-slate-400">WebSocket Telemetry Broker</span>
              <input
                type="text"
                value={settings.backend.wsTelemetryUrl}
                onChange={(e) =>
                  updateSettings((p) => ({
                    ...p,
                    backend: { ...p.backend, wsTelemetryUrl: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080d1a] font-mono text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
        </section>
      </div>
    </div>
  );
};
