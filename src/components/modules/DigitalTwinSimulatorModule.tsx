import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  CornerUpLeft,
  CornerUpRight,
  OctagonAlert,
  RotateCcw,
  Save,
} from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { CameraPreset, FlightControlInput } from '../../types/drone';
import { formatAltitude, formatSpeed } from '../../utils/units';
import { DroneDigitalTwinCanvas } from '../three/DroneDigitalTwinCanvas';

export const DigitalTwinSimulatorModule: React.FC = () => {
  const {
    drone,
    settings,
    cameraPreset,
    setCameraPreset,
    takeoff,
    land,
    emergencyStop,
    resetSimulation,
    setControlInput,
    saveCurrentFlightToHistory,
  } = useSimulation();

  const [dockOpen, setDockOpen] = useState(true);
  const [activeKeys, setActiveKeys] = useState<Record<string, boolean>>({});

  // Keyboard flight controls (only active inside Digital Twin Simulator)
  useEffect(() => {
    const keyMap: Record<string, keyof FlightControlInput> = {
      KeyW: 'forward',
      ArrowUp: 'forward',
      KeyS: 'backward',
      ArrowDown: 'backward',
      KeyA: 'left',
      ArrowLeft: 'left',
      KeyD: 'right',
      ArrowRight: 'right',
      Space: 'ascend',
      KeyR: 'ascend',
      ShiftLeft: 'descend',
      ShiftRight: 'descend',
      KeyF: 'descend',
      KeyQ: 'yawLeft',
      KeyE: 'yawRight',
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'KeyT') {
        takeoff();
        return;
      }
      if (e.code === 'KeyL') {
        land();
        return;
      }
      if (e.code === 'KeyX') {
        emergencyStop();
        return;
      }
      if (e.code === 'KeyH') {
        setDockOpen((prev) => !prev);
        return;
      }
      const mapped = keyMap[e.code];
      if (mapped) {
        e.preventDefault();
        setControlInput(mapped, true);
        setActiveKeys((prev) => ({ ...prev, [mapped]: true }));
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = keyMap[e.code];
      if (mapped) {
        setControlInput(mapped, false);
        setActiveKeys((prev) => ({ ...prev, [mapped]: false }));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      (Object.values(keyMap) as (keyof FlightControlInput)[]).forEach((k) => setControlInput(k, false));
    };
  }, [emergencyStop, land, setControlInput, takeoff]);

  const holdHandlers = (dir: keyof FlightControlInput) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      setControlInput(dir, true);
      setActiveKeys((prev) => ({ ...prev, [dir]: true }));
    },
    onPointerUp: () => {
      setControlInput(dir, false);
      setActiveKeys((prev) => ({ ...prev, [dir]: false }));
    },
    onPointerLeave: () => {
      setControlInput(dir, false);
      setActiveKeys((prev) => ({ ...prev, [dir]: false }));
    },
  });

  const u = settings.units;
  const alt = formatAltitude(drone.position.y, u);
  const spd = formatSpeed(drone.horizontalSpeedMs, u);

  const presets: { id: CameraPreset; label: string }[] = [
    { id: 'orbit', label: 'Orbit 360°' },
    { id: 'chase', label: 'Chase Cam' },
    { id: 'top', label: 'Top-Down' },
    { id: 'fpv', label: 'Gimbal FPV' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
            Virtual Physics Sandbox · No Real Hardware Link
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Interactive 3D Digital Twin Simulator
          </h1>
        </div>
        <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
          Keys: WASD Move · Q/E Yaw · Space/Shift Alt · T Takeoff · L Land · X E-Stop · H Toggle Dock
        </div>
      </div>

      {/* Unobstructed 3D Viewport with Single Collapsible Bottom Control Dock (Zero Side Card Occlusion & Zero backdrop-blur over WebGL) */}
      <div className="relative w-full h-[calc(100vh-195px)] min-h-[540px] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-[#060a13]">
        <DroneDigitalTwinCanvas cameraPreset={cameraPreset} />

        {/* Minimal Top-Left Spec Bar (solid rgba surface, no backdrop-blur) */}
        <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-3 px-3.5 py-2 rounded-lg bg-[#080e1d]/92 border border-slate-800 text-xs font-mono text-slate-200">
          <span className="font-semibold text-cyan-400">{drone.mode.replace('_', ' ')}</span>
          <span className="text-slate-600">|</span>
          <span>
            ALT {alt.value} {alt.unit}
          </span>
          <span className="text-slate-600">|</span>
          <span>
            SPD {spd.value} {spd.unit}
          </span>
          <span className="text-slate-600">|</span>
          <span>YAW {drone.yawDeg.toFixed(0)}°</span>
          <span className="text-slate-600">|</span>
          <span className={drone.sensors.battery.percentage <= 22 ? 'text-rose-400' : 'text-emerald-400'}>
            BAT {drone.sensors.battery.percentage.toFixed(1)}%
          </span>
        </div>

        {/* Unified Collapsible Bottom Control Dock */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(960px,96%)] flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#080e1d]/95 border border-slate-700 text-xs font-medium text-slate-200 hover:border-cyan-500 transition-colors cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            {dockOpen ? 'Hide Controls (H)' : 'Show Flight Controls (H)'}
          </button>

          {dockOpen && (
            <div className="w-full p-3.5 rounded-xl bg-[#080e1d]/95 border border-slate-700/90 text-slate-100 shadow-xl">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                {/* Directional Horizontal Pad */}
                <div className="lg:col-span-4 flex items-center justify-center gap-2">
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      {...holdHandlers('yawLeft')}
                      className={`h-9 w-11 rounded-md border text-xs font-mono flex items-center justify-center transition-colors cursor-pointer ${
                        activeKeys.yawLeft
                          ? 'bg-cyan-600 border-cyan-400 text-white'
                          : 'bg-[#0f172a] border-slate-700 text-slate-300 hover:border-cyan-500'
                      }`}
                      title="Yaw Left (Q)"
                    >
                      <CornerUpLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      {...holdHandlers('forward')}
                      className={`h-9 w-11 rounded-md border text-xs font-mono flex items-center justify-center transition-colors cursor-pointer ${
                        activeKeys.forward
                          ? 'bg-cyan-600 border-cyan-400 text-white'
                          : 'bg-[#0f172a] border-slate-700 text-slate-200 hover:border-cyan-500'
                      }`}
                      title="Forward (W)"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      {...holdHandlers('yawRight')}
                      className={`h-9 w-11 rounded-md border text-xs font-mono flex items-center justify-center transition-colors cursor-pointer ${
                        activeKeys.yawRight
                          ? 'bg-cyan-600 border-cyan-400 text-white'
                          : 'bg-[#0f172a] border-slate-700 text-slate-300 hover:border-cyan-500'
                      }`}
                      title="Yaw Right (E)"
                    >
                      <CornerUpRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      {...holdHandlers('left')}
                      className={`h-9 w-11 rounded-md border text-xs font-mono flex items-center justify-center transition-colors cursor-pointer ${
                        activeKeys.left
                          ? 'bg-cyan-600 border-cyan-400 text-white'
                          : 'bg-[#0f172a] border-slate-700 text-slate-200 hover:border-cyan-500'
                      }`}
                      title="Left (A)"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      {...holdHandlers('backward')}
                      className={`h-9 w-11 rounded-md border text-xs font-mono flex items-center justify-center transition-colors cursor-pointer ${
                        activeKeys.backward
                          ? 'bg-cyan-600 border-cyan-400 text-white'
                          : 'bg-[#0f172a] border-slate-700 text-slate-200 hover:border-cyan-500'
                      }`}
                      title="Backward (S)"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      {...holdHandlers('right')}
                      className={`h-9 w-11 rounded-md border text-xs font-mono flex items-center justify-center transition-colors cursor-pointer ${
                        activeKeys.right
                          ? 'bg-cyan-600 border-cyan-400 text-white'
                          : 'bg-[#0f172a] border-slate-700 text-slate-200 hover:border-cyan-500'
                      }`}
                      title="Right (D)"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Ascend / Descend Column */}
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      {...holdHandlers('ascend')}
                      className={`h-9 px-3 rounded-md border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        activeKeys.ascend
                          ? 'bg-cyan-600 border-cyan-400 text-white'
                          : 'bg-[#0f172a] border-slate-700 text-slate-200 hover:border-cyan-500'
                      }`}
                    >
                      Ascend
                    </button>
                    <button
                      type="button"
                      {...holdHandlers('descend')}
                      className={`h-9 px-3 rounded-md border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        activeKeys.descend
                          ? 'bg-cyan-600 border-cyan-400 text-white'
                          : 'bg-[#0f172a] border-slate-700 text-slate-200 hover:border-cyan-500'
                      }`}
                    >
                      Descend
                    </button>
                  </div>
                </div>

                {/* Primary Flight Actions */}
                <div className="lg:col-span-5 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={takeoff}
                    className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Takeoff
                  </button>
                  <button
                    type="button"
                    onClick={land}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Land
                  </button>
                  <button
                    type="button"
                    onClick={emergencyStop}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <OctagonAlert className="w-3.5 h-3.5" />
                    Emergency Stop
                  </button>
                  <button
                    type="button"
                    onClick={() => saveCurrentFlightToHistory('Manual Simulator Session', 'Completed')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                    title="Log Current Flight to Mission History"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Log Flight
                  </button>
                  <button
                    type="button"
                    onClick={resetSimulation}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs transition-colors whitespace-nowrap cursor-pointer"
                    title="Reset Drone Position"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Camera Preset Selector */}
                <div className="lg:col-span-3 flex flex-wrap items-center justify-center lg:justify-end gap-1">
                  {presets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setCameraPreset(p.id)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        cameraPreset === p.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
