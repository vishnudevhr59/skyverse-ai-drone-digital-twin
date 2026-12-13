import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Maximize2, Minimize2, X } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { getRangeConfig } from '../../data/worldEnvironment';

type SensorPalette = 'EO_DAY' | 'IR_WHOT' | 'IR_IRON';
type ZoomLevel = 1 | 4 | 10;

interface TrackedTarget {
  id: string;
  label: string;
  classification: string;
  x: number;
  y: number;
  z: number;
  tempC: number;
}

export const GimbalPipOverlay: React.FC = () => {
  const {
    drone,
    droneRef,
    environment,
    pipGimbalVisible,
    setPipGimbalVisible,
    windStreamlinesEnabled,
    setWindStreamlinesEnabled,
  } = useSimulation();
  const [sensorMode, setSensorMode] = useState<SensorPalette>('IR_IRON');
  const [zoom, setZoom] = useState<ZoomLevel>(4);
  const [targetIdx, setTargetIdx] = useState<number>(0);
  const [minimized, setMinimized] = useState<boolean>(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const rangeCfg = useMemo(() => getRangeConfig(environment.testRange), [environment.testRange]);

  const targets: TrackedTarget[] = useMemo(() => {
    const list: TrackedTarget[] = [];
    const primaryLz = rangeCfg.landingZones[0];
    if (primaryLz) {
      list.push({
        id: primaryLz.id,
        label: `${primaryLz.code} PAD`,
        classification: 'HELIPAD BEACON',
        x: primaryLz.x,
        y: 0.2,
        z: primaryLz.z,
        tempC: 31.4,
      });
    }
    if (drone.swarmAgents[0]) {
      list.push({
        id: drone.swarmAgents[0].id,
        label: drone.swarmAgents[0].callsign,
        classification: 'FRIENDLY UAV',
        x: drone.swarmAgents[0].position.x,
        y: drone.swarmAgents[0].position.y,
        z: drone.swarmAgents[0].position.z,
        tempC: 48.2,
      });
    }
    const tower = rangeCfg.buildings[2] ?? rangeCfg.buildings[0];
    if (tower) {
      list.push({
        id: tower.id,
        label: tower.name.slice(0, 16).toUpperCase(),
        classification: 'RF/RADAR STRUCT',
        x: tower.x,
        y: tower.height * 0.7,
        z: tower.z,
        tempC: 39.8,
      });
    }
    const nfz = rangeCfg.obstacles.find((o) => o.type === 'Restricted Zone') ?? rangeCfg.obstacles[0];
    if (nfz) {
      list.push({
        id: nfz.id,
        label: nfz.name.slice(0, 16).toUpperCase(),
        classification: 'NFZ BOUNDARY',
        x: nfz.x,
        y: 6,
        z: nfz.z,
        tempC: 35.1,
      });
    }
    return list;
  }, [drone.swarmAgents, rangeCfg]);

  const activeTarget = targets[targetIdx % Math.max(1, targets.length)];

  // Live LRF (Laser Rangefinder) slant distance & elevation calculation
  const lrfMetrics = useMemo(() => {
    if (!activeTarget) {
      return { slantM: 0, azDeg: 0, elDeg: -15, targetMslM: rangeCfg.elevationMsl };
    }
    const dx = activeTarget.x - drone.position.x;
    const dy = activeTarget.y - drone.position.y;
    const dz = activeTarget.z - drone.position.z;
    const horiz = Math.hypot(dx, dz) || 0.1;
    const slantM = Math.hypot(dx, dy, dz);
    const azDeg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
    const elDeg = (Math.atan2(dy, horiz) * 180) / Math.PI;
    const targetMslM = rangeCfg.elevationMsl + activeTarget.y;
    return { slantM, azDeg, elDeg, targetMslM };
  }, [activeTarget, drone.position.x, drone.position.y, drone.position.z, rangeCfg.elevationMsl]);

  // Render live synchronized EO / FLIR IR feed onto compact 2D canvas
  useEffect(() => {
    if (!pipGimbalVisible || minimized) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastDraw = 0;

    const drawFrame = (ts: number) => {
      rafId = requestAnimationFrame(drawFrame);
      if (ts - lastDraw < 65) return; // ~15 FPS lightweight synthetic EO/IR feed
      lastDraw = ts;

      const W = canvas.width;
      const H = canvas.height;
      const d = droneRef.current;

      // 1. Sensor background gradient (EO vs Thermal White-Hot vs Ironbow)
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      if (sensorMode === 'EO_DAY') {
        bgGrad.addColorStop(0, '#0c1c30');
        bgGrad.addColorStop(0.42, '#162c44');
        bgGrad.addColorStop(0.46, '#14202e');
        bgGrad.addColorStop(1, '#091018');
      } else if (sensorMode === 'IR_WHOT') {
        bgGrad.addColorStop(0, '#090b0f');
        bgGrad.addColorStop(0.45, '#181c24');
        bgGrad.addColorStop(0.5, '#252a35');
        bgGrad.addColorStop(1, '#101319');
      } else {
        // Ironbow FLIR thermal palette
        bgGrad.addColorStop(0, '#0b051c');
        bgGrad.addColorStop(0.44, '#240b4c');
        bgGrad.addColorStop(0.52, '#4a1259');
        bgGrad.addColorStop(1, '#180726');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // 2. Horizon tilt & perspective terrain elevation contours
      const pitchShift = (d.pitchDeg * 1.15) * (zoom === 1 ? 0.7 : zoom === 4 ? 1.1 : 1.5);
      const rollRad = (-d.rollDeg * Math.PI) / 180;
      const horizonY = H * 0.44 + pitchShift;

      ctx.save();
      ctx.translate(W / 2, horizonY);
      ctx.rotate(rollRad * 0.45);

      const gridColor =
        sensorMode === 'EO_DAY'
          ? 'rgba(56, 189, 248, 0.22)'
          : sensorMode === 'IR_WHOT'
          ? 'rgba(226, 232, 240, 0.16)'
          : 'rgba(249, 115, 22, 0.24)';

      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;

      // Perspective ground grid lines moving with UAV yaw & forward groundspeed
      const yawOffset = ((d.yawDeg % 30) / 30) * 28;
      const travelPhase = (ts * 0.012 * Math.max(0.5, d.horizontalSpeedMs * 0.25)) % 22;
      for (let row = 1; row <= 6; row++) {
        const yOff = Math.pow(row, 1.55) * 6.5 + (travelPhase * row) * 0.22;
        if (yOff > H) continue;
        ctx.beginPath();
        ctx.moveTo(-W, yOff);
        ctx.lineTo(W, yOff);
        ctx.stroke();
      }
      for (let col = -5; col <= 5; col++) {
        ctx.beginPath();
        ctx.moveTo(col * 24 - yawOffset, 0);
        ctx.lineTo(col * 64 - yawOffset * 2.2, H);
        ctx.stroke();
      }

      // Synthetic terrain ridge silhouette along horizon (Bhuvan DEM elevation contour)
      ctx.beginPath();
      ctx.moveTo(-W / 2, 0);
      for (let px = -W / 2; px <= W / 2; px += 10) {
        const ridgeH =
          -6 -
          Math.sin((px + d.yawDeg * 2) * 0.045) * 7 -
          Math.cos((px - d.yawDeg * 1.4) * 0.08) * 4;
        ctx.lineTo(px, ridgeH);
      }
      ctx.lineTo(W / 2, 0);
      ctx.closePath();
      ctx.fillStyle =
        sensorMode === 'EO_DAY'
          ? 'rgba(15, 34, 54, 0.72)'
          : sensorMode === 'IR_WHOT'
          ? 'rgba(148, 163, 184, 0.22)'
          : 'rgba(147, 51, 234, 0.35)';
      ctx.fill();
      ctx.restore();

      // 3. Projected Thermal / Optical Target Signature near center (locked by gimbal!)
      const jitterX = Math.sin(ts * 0.0028) * (zoom === 10 ? 4.5 : 2.2);
      const jitterY = Math.cos(ts * 0.0021) * (zoom === 10 ? 3.5 : 1.6);
      const tx = W / 2 + jitterX;
      const ty = H * 0.56 + jitterY;
      const sigScale = zoom === 10 ? 1.55 : zoom === 4 ? 1.05 : 0.65;

      // Thermal heat signature blob
      const heatGrad = ctx.createRadialGradient(tx, ty, 2, tx, ty, 22 * sigScale);
      if (sensorMode === 'IR_WHOT') {
        heatGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        heatGrad.addColorStop(0.4, 'rgba(203, 213, 225, 0.55)');
        heatGrad.addColorStop(1, 'rgba(203, 213, 225, 0)');
      } else if (sensorMode === 'IR_IRON') {
        heatGrad.addColorStop(0, 'rgba(254, 240, 138, 0.96)');
        heatGrad.addColorStop(0.35, 'rgba(249, 115, 22, 0.75)');
        heatGrad.addColorStop(0.7, 'rgba(168, 85, 247, 0.35)');
        heatGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      } else {
        heatGrad.addColorStop(0, 'rgba(56, 189, 248, 0.85)');
        heatGrad.addColorStop(0.5, 'rgba(14, 165, 233, 0.35)');
        heatGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      }
      ctx.fillStyle = heatGrad;
      ctx.beginPath();
      ctx.arc(tx, ty, 22 * sigScale, 0, Math.PI * 2);
      ctx.fill();

      // Target Lock-On Bounding Box (Corner Brackets)
      const boxHalf = 19 * sigScale;
      const bracketLen = 7;
      ctx.strokeStyle = sensorMode === 'IR_IRON' ? '#fde047' : '#10b981';
      ctx.lineWidth = 1.5;
      // Top-left
      ctx.beginPath();
      ctx.moveTo(tx - boxHalf, ty - boxHalf + bracketLen);
      ctx.lineTo(tx - boxHalf, ty - boxHalf);
      ctx.lineTo(tx - boxHalf + bracketLen, ty - boxHalf);
      // Top-right
      ctx.moveTo(tx + boxHalf - bracketLen, ty - boxHalf);
      ctx.lineTo(tx + boxHalf, ty - boxHalf);
      ctx.lineTo(tx + boxHalf, ty - boxHalf + bracketLen);
      // Bottom-left
      ctx.moveTo(tx - boxHalf, ty + boxHalf - bracketLen);
      ctx.lineTo(tx - boxHalf, ty + boxHalf);
      ctx.lineTo(tx - boxHalf + bracketLen, ty + boxHalf);
      // Bottom-right
      ctx.moveTo(tx + boxHalf - bracketLen, ty + boxHalf);
      ctx.lineTo(tx + boxHalf, ty + boxHalf);
      ctx.lineTo(tx + boxHalf, ty + boxHalf - bracketLen);
      ctx.stroke();

      // Secondary tracked object box (off-center)
      const sx = W * 0.24 - jitterX * 0.6;
      const sy = H * 0.62 + jitterY * 0.5;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx - 9, sy - 7, 18, 14);

      // 4. Center Zoom Crosshair Reticle
      const cx = W / 2;
      const cy = H / 2;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy);
      ctx.lineTo(cx - 7, cy);
      ctx.moveTo(cx + 7, cy);
      ctx.lineTo(cx + 24, cy);
      ctx.moveTo(cx, cy - 18);
      ctx.lineTo(cx, cy - 6);
      ctx.moveTo(cx, cy + 6);
      ctx.lineTo(cx, cy + 18);
      ctx.stroke();

      // Subtle thermal scanline texture
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      for (let yLine = 0; yLine < H; yLine += 4) {
        ctx.fillRect(0, yLine, W, 1);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [droneRef, minimized, pipGimbalVisible, sensorMode, zoom]);

  if (!pipGimbalVisible) return null;

  if (minimized) {
    return (
      <div className="absolute top-3 right-3 z-20 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#060B14]/95 border border-slate-700 text-[11px] font-mono text-slate-200">
        <Crosshair className="w-3.5 h-3.5 text-[#10B981]" />
        <span>EO/IR {zoom}x · LRF {lrfMetrics.slantM.toFixed(0)}m</span>
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="text-slate-400 hover:text-[#38BDF8] cursor-pointer"
          title="Expand Gimbal PiP"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="absolute top-3 right-3 z-20 w-[256px] sm:w-[276px] rounded-lg border border-slate-700/90 bg-[#060B14]/95 overflow-hidden select-none">
      {/* Header Bar */}
      <div className="px-2.5 py-1.5 border-b border-slate-800 flex items-center justify-between gap-2 text-[10px] font-mono">
        <span className="text-[#10B981] font-semibold truncate">
          GIMBAL POD · {sensorMode === 'EO_DAY' ? 'EO DAYLIGHT' : sensorMode === 'IR_WHOT' ? 'FLIR WHOT' : 'FLIR FALSE-COLOR'}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="p-0.5 text-slate-400 hover:text-slate-100 cursor-pointer"
            title="Minimize PiP"
          >
            <Minimize2 className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => setPipGimbalVisible(false)}
            className="p-0.5 text-slate-400 hover:text-rose-400 cursor-pointer"
            title="Hide PiP Feed"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Synthetic EO/IR Gimbal Viewport */}
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={276}
          height={138}
          className="block w-full h-[132px] cursor-crosshair"
          onClick={() => setTargetIdx((prev) => (prev + 1) % Math.max(1, targets.length))}
          title="Click viewport to cycle Target Lock-On"
        />

        {/* Top-Left Lock Tag */}
        <div className="absolute top-1.5 left-2 text-[10px] font-mono leading-tight pointer-events-none">
          <span className="text-[#10B981] font-semibold block">
            LOCK: {activeTarget?.label ?? 'SCANNING'}
          </span>
          <span className="text-slate-300 text-[9px]">
            {activeTarget?.classification ?? 'OPTICAL'} · {activeTarget?.tempC.toFixed(1) ?? '30.0'}°C
          </span>
        </div>

        {/* Top-Right Zoom Badge */}
        <div className="absolute top-1.5 right-2 text-[10px] font-mono text-[#38BDF8] font-semibold pointer-events-none">
          {zoom}.0x FOV
        </div>

        {/* Bottom Laser Rangefinder (LRF) Readout */}
        <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between text-[9px] font-mono text-slate-200 pointer-events-none tabular-nums">
          <span className="text-[#F59E0B] font-semibold">
            LRF {lrfMetrics.slantM.toFixed(1)}m
          </span>
          <span>
            ELV {lrfMetrics.targetMslM.toFixed(0)}m MSL
          </span>
          <span>
            AZ {lrfMetrics.azDeg.toFixed(0)}°
          </span>
        </div>
      </div>

      {/* Interactive Controls Footer: Sensor Palette, Zoom Reticle, Cycle Target */}
      <div className="px-2 py-1.5 border-t border-slate-800 flex items-center justify-between gap-1 text-[10px] font-mono">
        <div className="flex items-center gap-0.5">
          {(['EO_DAY', 'IR_WHOT', 'IR_IRON'] as SensorPalette[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setSensorMode(p)}
              className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                sensorMode === p
                  ? 'bg-[#38BDF8] text-[#070B14] font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
              title={
                p === 'EO_DAY'
                  ? 'EO Daylight Camera'
                  : p === 'IR_WHOT'
                  ? 'Thermal FLIR White-Hot'
                  : 'Thermal FLIR False-Color Ironbow'
              }
            >
              {p === 'EO_DAY' ? 'EO' : p === 'IR_WHOT' ? 'WHOT' : 'FLIR'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-0.5">
          {([1, 4, 10] as ZoomLevel[]).map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZoom(z)}
              className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                zoom === z
                  ? 'bg-[#10B981] text-[#070B14] font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {z}x
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setWindStreamlinesEnabled(!windStreamlinesEnabled)}
            className={`px-1.5 py-0.5 rounded border cursor-pointer transition-colors ${
              windStreamlinesEnabled
                ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#38BDF8] font-semibold'
                : 'border-slate-700 text-slate-400 hover:text-slate-100'
            }`}
            title="Toggle 3D Wind Streamlines Overlay"
          >
            WND
          </button>
          <button
            type="button"
            onClick={() => setTargetIdx((prev) => (prev + 1) % Math.max(1, targets.length))}
            className="px-1.5 py-0.5 rounded border border-slate-700 text-slate-300 hover:border-[#10B981] hover:text-[#10B981] cursor-pointer"
            title="Cycle Gimbal Target Lock"
          >
            TGT
          </button>
        </div>
      </div>
    </div>
  );
};
