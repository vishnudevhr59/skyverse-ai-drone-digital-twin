import React from 'react';
import { CloudRain, Eye, Layers, Wind } from 'lucide-react';
import { getRangeConfig, TREES } from '../../data/worldEnvironment';
import { useSimulation } from '../../context/SimulationContext';
import { TestRangeId, TimeOfDay, WeatherCondition } from '../../types/drone';
import { formatSpeed, formatTemp } from '../../utils/units';
import { DroneDigitalTwinCanvas } from '../three/DroneDigitalTwinCanvas';

const WEATHER_PRESETS: WeatherCondition[] = ['Clear', 'Windy', 'Rain', 'Fog', 'Storm'];
const TIME_PRESETS: TimeOfDay[] = ['Dawn', 'Noon', 'Dusk', 'Night'];

export const EnvironmentTwinModule: React.FC = () => {
  const {
    drone,
    environment,
    settings,
    aiSnapshot,
    updateEnvironment,
    applyWeatherPreset,
    selectTestRange,
    takeoff,
  } = useSimulation();

  const u = settings.units;
  const rangeCfg = getRangeConfig(environment.testRange);
  const windDisp = formatSpeed(environment.windSpeedMs, u);
  const tempDisp = formatTemp(environment.ambientTempC, u);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
            Spatial World Model · Real-Time Aerodynamic &amp; Visibility Coupling
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Environmental Digital Twin
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {WEATHER_PRESETS.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => applyWeatherPreset(w)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                environment.weather === w
                  ? 'bg-cyan-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-slate-700 dark:text-slate-300 hover:border-cyan-500/60'
              }`}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Left Parameter Controls + Right Live 3D World Twin */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left Atmospheric & Spatial Controls */}
        <div className="xl:col-span-4 space-y-4">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] space-y-4">
            <div className="flex items-center gap-2">
              <Wind className="w-4 h-4 text-cyan-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Atmospheric &amp; Weather Controls
              </h2>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-slate-600 dark:text-slate-400">Wind Speed</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {windDisp.value} {windDisp.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  step={0.5}
                  value={environment.windSpeedMs}
                  onChange={(e) => updateEnvironment({ windSpeedMs: Number(e.target.value) })}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-slate-600 dark:text-slate-400">Wind Direction (Bearing)</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {environment.windDirectionDeg}°
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={355}
                  step={5}
                  value={environment.windDirectionDeg}
                  onChange={(e) => updateEnvironment({ windDirectionDeg: Number(e.target.value) })}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-slate-600 dark:text-slate-400">Precipitation / Rain</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {Math.round(environment.rainIntensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={environment.rainIntensity}
                  onChange={(e) => updateEnvironment({ rainIntensity: Number(e.target.value) })}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-slate-600 dark:text-slate-400">Fog &amp; Haze Density</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {Math.round(environment.fogDensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={environment.fogDensity}
                  onChange={(e) => updateEnvironment({ fogDensity: Number(e.target.value) })}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-slate-600 dark:text-slate-400">Ambient Temperature</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {tempDisp.value} {tempDisp.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={-10}
                  max={45}
                  step={0.5}
                  value={environment.ambientTempC}
                  onChange={(e) => updateEnvironment({ ambientTempC: Number(e.target.value) })}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-slate-600 dark:text-slate-400 mb-2">Solar Illumination Phase</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {TIME_PRESETS.map((tod) => (
                    <button
                      key={tod}
                      type="button"
                      onClick={() => updateEnvironment({ timeOfDay: tod })}
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        environment.timeOfDay === tod
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-[#080d1a] text-slate-600 dark:text-slate-300 hover:text-cyan-400'
                      }`}
                    >
                      {tod}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 3D World Layer Toggles & Test Range Preset */}
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] space-y-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Test Range &amp; Spatial Layers
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pb-2 border-b border-slate-100 dark:border-slate-800">
              {(
                [
                  { id: 'CHALLAKERE_ATR', label: 'Challakere ATR' },
                  { id: 'BENGALURU_URBAN', label: 'Bengaluru Urban' },
                ] as { id: TestRangeId; label: string }[]
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => selectTestRange(r.id)}
                  className={`py-1.5 px-2 text-xs font-mono rounded-md cursor-pointer transition-colors ${
                    environment.testRange === r.id
                      ? 'bg-[#38BDF8] text-[#070B14] font-semibold'
                      : 'bg-slate-100 dark:bg-[#080d1a] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            {[
              { key: 'showBuildings' as const, label: `Range Structures (${rangeCfg.buildings.length})` },
              { key: 'showTrees' as const, label: `Vegetation & Tree Groves (${TREES.length})` },
              { key: 'showObstacles' as const, label: `Aerial Hazards & NFZ (${rangeCfg.obstacles.length})` },
              { key: 'showLandingZones' as const, label: `Landing Zones (${rangeCfg.landingZones.length})` },
              { key: 'showWindVectors' as const, label: '3D Wind Streamline Vectors' },
            ].map((item) => (
              <label key={item.key} className="flex items-center justify-between text-xs cursor-pointer py-1">
                <span className="text-slate-700 dark:text-slate-300">{item.label}</span>
                <input
                  type="checkbox"
                  checked={environment[item.key]}
                  onChange={(e) => updateEnvironment({ [item.key]: e.target.checked })}
                  className="h-4 w-4 accent-cyan-500 cursor-pointer"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Right 3D Environment Viewport + Live Drone Aerodynamic Response */}
        <div className="xl:col-span-8 flex flex-col gap-4">
          <div className="flex-1 min-h-[400px] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-[#060a13] relative">
            <DroneDigitalTwinCanvas cameraPreset="orbit" />
            {!drone.armed && (
              <div className="absolute top-3 right-3 z-10">
                <button
                  type="button"
                  onClick={takeoff}
                  className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium cursor-pointer"
                >
                  Takeoff to Observe Wind Drift
                </button>
              </div>
            )}
          </div>

          {/* Real-Time Environmental Effect Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <CloudRain className="w-3.5 h-3.5 text-cyan-500" />
                <span>Power Load Impact</span>
              </div>
              <p className="mt-2 text-2xl font-mono font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
                {drone.sensors.battery.powerW.toFixed(0)} <span className="text-xs text-slate-400">W</span>
              </p>
              <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                Pitch Tilt: {drone.pitchDeg.toFixed(1)}° · Roll: {drone.rollDeg.toFixed(1)}°
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Eye className="w-3.5 h-3.5 text-cyan-500" />
                <span>Optical Visibility Range</span>
              </div>
              <p className="mt-2 text-2xl font-mono font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
                {Math.round(500 * (1 - environment.fogDensity * 0.85))}{' '}
                <span className="text-xs text-slate-400">m</span>
              </p>
              <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                RF Signal: {drone.signalStrengthPct}% · {environment.weather}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Wind className="w-3.5 h-3.5 text-cyan-500" />
                <span>Weather Safety Index</span>
              </div>
              <p
                className={`mt-2 text-2xl font-mono font-semibold tabular-nums ${
                  aiSnapshot.weatherSafetyScore < 55
                    ? 'text-rose-500'
                    : aiSnapshot.weatherSafetyScore < 75
                    ? 'text-amber-500'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {aiSnapshot.weatherSafetyScore} <span className="text-xs text-slate-400">/ 100</span>
              </p>
              <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                {rangeCfg.shortName} · {rangeCfg.buildings.length} Structs · {rangeCfg.obstacles.length} Hazards · {rangeCfg.landingZones.length} LZs
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
