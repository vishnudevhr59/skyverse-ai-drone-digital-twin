import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Radio, ShieldCheck } from 'lucide-react';

const BOOT_STAGES = [
  { threshold: 0, code: '[1/4]', label: '6-DOF Newton-Euler Kernel...' },
  { threshold: 26, code: '[2/4]', label: 'NavIC/NVS-01 L5+S Lock...' },
  { threshold: 54, code: '[3/4]', label: 'EKF & CBF Safety Filter...' },
  { threshold: 84, code: '[4/4]', label: 'STANAG 4586 Online' },
];

interface AerospaceSplashScreenProps {
  visible: boolean;
  onLaunch: () => void;
}

export const AerospaceSplashScreen: React.FC<AerospaceSplashScreenProps> = ({ visible, onLaunch }) => {
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mouseRef = useRef({ nx: 0, ny: 0 });

  // 2.6s smooth boot sequence progress
  useEffect(() => {
    if (!visible) return;
    setExiting(false);
    setProgress(0);

    const durationMs = 2600;
    const start = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 2.2);
      setProgress(Math.round(eased * 100));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [visible]);

  // Live 60 FPS HTML5 Canvas: Glowing LIDAR Wireframe Terrain Grid + Tactical UAV + Scan Beams
  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const startTime = performance.now();

    const terrainHeight = (gx: number, gz: number) => {
      return (
        Math.sin(gx * 0.24) * Math.cos(gz * 0.21) * 34 +
        Math.sin((gx + gz) * 0.14) * 18 +
        Math.cos(gx * 0.48 - gz * 0.32) * 8
      );
    };

    const draw = (now: number) => {
      const t = (now - startTime) * 0.001;
      const px = mouseRef.current.nx * 24;
      const py = mouseRef.current.ny * 14;

      // Deep Obsidian Base (#060A13)
      ctx.fillStyle = '#060A13';
      ctx.fillRect(0, 0, width, height);

      // Upper Atmospheric Horizon Glow
      const horizonY = height * 0.56 + py * 0.4;
      const skyGrad = ctx.createRadialGradient(
        width * 0.5 + px * 0.5,
        horizonY - 40,
        20,
        width * 0.5,
        horizonY,
        Math.max(width, height) * 0.65
      );
      skyGrad.addColorStop(0, 'rgba(56, 189, 248, 0.17)');
      skyGrad.addColorStop(0.45, 'rgba(14, 42, 78, 0.12)');
      skyGrad.addColorStop(1, 'rgba(6, 10, 19, 0)');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle Orbital NavIC/IRNSS Satellite Arc in Upper Sky
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.ellipse(width * 0.5, horizonY + 140, width * 0.44, height * 0.48, 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      ctx.setLineDash([]);

      const satLabels = ['IRNSS-1B', 'IRNSS-1C', 'IRNSS-1I', 'NVS-01'];
      satLabels.forEach((lbl, idx) => {
        const ang = Math.PI * (1.18 + idx * 0.21 + Math.sin(t * 0.15 + idx) * 0.02);
        const sx = width * 0.5 + Math.cos(ang) * width * 0.44 + px * 0.2;
        const sy = horizonY + 140 + Math.sin(ang) * height * 0.48 + py * 0.2;
        ctx.fillStyle = idx === 3 ? '#10B981' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.48)';
        ctx.fillText(lbl, sx + 7, sy + 3);
      });
      ctx.restore();

      // 3D Perspective Scrolling LIDAR Wireframe Terrain Mesh
      const cols = 30;
      const rows = 20;
      const fov = Math.min(width, height) * 0.92;
      const scrollZ = t * 2.6;
      const scanWaveRow = ((t * 3.8) % rows);

      const project = (wx: number, wy: number, wz: number) => {
        const camZ = wz + 4.5;
        if (camZ <= 0.5) return null;
        const scale = fov / (camZ * 16);
        return {
          x: width * 0.5 + (wx * 16 + px * 0.6) * scale,
          y: horizonY + (wy + 135) * scale * 0.42,
          scale,
        };
      };

      const gridPts: ({ x: number; y: number; h: number; row: number } | null)[][] = [];
      for (let r = 0; r < rows; r++) {
        const rowArr: ({ x: number; y: number; h: number; row: number } | null)[] = [];
        const wz = r * 1.15 - (scrollZ % 1.15);
        const worldZ = r * 1.15 + Math.floor(scrollZ / 1.15) * 1.15;
        for (let c = 0; c < cols; c++) {
          const wx = (c - (cols - 1) / 2) * 1.35;
          const h = terrainHeight(wx, worldZ);
          const p = project(wx, -h, wz);
          rowArr.push(p ? { x: p.x, y: p.y, h, row: r } : null);
        }
        gridPts.push(rowArr);
      }

      // Draw longitudinal & latitudinal wireframe terrain lines
      for (let r = 0; r < rows - 1; r++) {
        const depthAlpha = Math.max(0.05, Math.min(0.45, (1 - r / rows) * 0.52));
        const nearScan = Math.abs(r - scanWaveRow) < 1.35;

        ctx.beginPath();
        for (let c = 0; c < cols - 1; c++) {
          const p1 = gridPts[r][c];
          const p2 = gridPts[r][c + 1];
          const p3 = gridPts[r + 1][c];
          if (p1 && p2) {
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
          }
          if (p1 && p3) {
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p3.x, p3.y);
          }
        }
        ctx.strokeStyle = nearScan
          ? `rgba(245, 158, 11, ${Math.min(0.75, depthAlpha + 0.35)})`
          : `rgba(56, 189, 248, ${depthAlpha})`;
        ctx.lineWidth = nearScan ? 1.45 : 0.85;
        ctx.stroke();

        // LIDAR point-cloud returns along the active amber/cyan sweep wave
        if (nearScan) {
          for (let c = 2; c < cols - 2; c += 2) {
            const pt = gridPts[r][c];
            if (!pt) continue;
            ctx.fillStyle = pt.h > 10 ? 'rgba(245, 158, 11, 0.88)' : 'rgba(16, 185, 129, 0.78)';
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 2.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Tactical UAV Silhouette Hovering in Upper-Right Tactical Offset with Live LIDAR Cone
      const uavX = width * 0.78 + Math.sin(t * 0.9) * 18 - px * 0.7;
      const uavY = height * 0.29 + Math.cos(t * 1.25) * 10 - py * 0.6;
      const uavBank = Math.sin(t * 0.9) * 0.08;

      // Volumetric LIDAR Beam from UAV onto Wireframe Grid
      const scanTargetX = uavX - 110 + Math.sin(t * 1.8) * 85;
      const scanTargetY = horizonY + height * 0.22;
      const beamGrad = ctx.createLinearGradient(uavX, uavY + 12, scanTargetX, scanTargetY);
      beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0.32)');
      beamGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.11)');
      beamGrad.addColorStop(1, 'rgba(245, 158, 11, 0.02)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(uavX, uavY + 10);
      ctx.lineTo(scanTargetX - 75, scanTargetY);
      ctx.lineTo(scanTargetX + 75, scanTargetY);
      ctx.closePath();
      ctx.fill();

      // Secondary Amber Lock Line
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(uavX, uavY + 10);
      ctx.lineTo(scanTargetX, scanTargetY);
      ctx.stroke();

      // Draw Vector Tactical UAV Frame
      ctx.save();
      ctx.translate(uavX, uavY);
      ctx.rotate(uavBank);
      // Carbon X-arms
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-46, -12);
      ctx.lineTo(46, 12);
      ctx.moveTo(46, -12);
      ctx.lineTo(-46, 12);
      ctx.stroke();

      // Swept VTOL wing outline hint
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-64, 4);
      ctx.lineTo(-14, -6);
      ctx.lineTo(14, -6);
      ctx.lineTo(64, 4);
      ctx.stroke();

      // Spinning Rotor Blur Ellipses
      const rotorOffsets = [
        [-46, -12],
        [46, -12],
        [-46, 12],
        [46, 12],
      ];
      rotorOffsets.forEach(([rx, ry], idx) => {
        ctx.strokeStyle = idx === 3 ? 'rgba(245, 158, 11, 0.85)' : 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 17, 5, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Spinning blade strobe
        const bladeAng = t * 24 * (idx % 2 === 0 ? 1 : -1);
        ctx.beginPath();
        ctx.moveTo(rx - Math.cos(bladeAng) * 15, ry - Math.sin(bladeAng) * 3.5);
        ctx.lineTo(rx + Math.cos(bladeAng) * 15, ry + Math.sin(bladeAng) * 3.5);
        ctx.stroke();
      });

      // Central Fuselage Pod
      ctx.fillStyle = '#0D1526';
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(14, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Emerald Beacon Core
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Subtle Wingman UAV in Far Left Depth
      const wmX = width * 0.21 + Math.cos(t * 0.75) * 14 - px * 0.4;
      const wmY = height * 0.33 + Math.sin(t * 1.1) * 8 - py * 0.4;
      ctx.save();
      ctx.translate(wmX, wmY);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-24, -6);
      ctx.lineTo(24, 6);
      ctx.moveTo(24, -6);
      ctx.lineTo(-24, 6);
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Inter-Swarm Tactical Mesh Line
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(wmX, wmY);
      ctx.lineTo(uavX, uavY);
      ctx.stroke();
      ctx.setLineDash([]);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape') {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!visible) return null;

  const bootComplete = progress >= 100;
  const activeStageIndex = BOOT_STAGES.reduce(
    (acc, stage, idx) => (progress >= stage.threshold ? idx : acc),
    0
  );
  const activeStage = BOOT_STAGES[activeStageIndex];

  const handleDismiss = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => {
      onLaunch();
    }, 320);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    mouseRef.current = {
      nx: (e.clientX / window.innerWidth - 0.5) * 2,
      ny: (e.clientY / window.innerHeight - 0.5) * 2,
    };
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      role="dialog"
      aria-modal="true"
      aria-label="SKYVERSE AI Mission Boot Sequence"
      className={`fixed inset-0 z-50 overflow-hidden bg-[#060A13] text-slate-100 select-none transition-all duration-300 ${
        exiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Live 60 FPS Procedural HTML5 Canvas LIDAR Terrain & Tactical UAV Backdrop */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {/* Measured Atmospheric Vignette Scrim */}
      <div
        className="absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,transparent_12%,rgba(6,10,19,0.82)_86%)] pointer-events-none"
        aria-hidden="true"
      />

      {/* Precision SVG HUD Targeting Reticles & Azimuth Framing */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none opacity-65"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="hudCyanLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="120" y1="92" x2="1320" y2="92" stroke="url(#hudCyanLine)" strokeWidth="1" />
        <line x1="120" y1="808" x2="1320" y2="808" stroke="url(#hudCyanLine)" strokeWidth="1" />
        <g stroke="#38BDF8" strokeWidth="1.5" fill="none" strokeOpacity="0.55">
          <path d="M 76 112 L 76 76 L 112 76" />
          <path d="M 1364 112 L 1364 76 L 1328 76" />
          <path d="M 76 788 L 76 824 L 112 824" />
          <path d="M 1364 788 L 1364 824 L 1328 824" />
        </g>
        <g stroke="#38BDF8" strokeWidth="1" strokeOpacity="0.32">
          {[240, 300, 360, 420, 480, 540, 600, 660].map((y) => (
            <React.Fragment key={y}>
              <line x1="84" y1={y} x2={y % 120 === 0 ? '106' : '96'} y2={y} />
              <line x1="1356" y1={y} x2={y % 120 === 0 ? '1334' : '1344'} y2={y} />
            </React.Fragment>
          ))}
        </g>
      </svg>

      {/* Foreground Content Frame */}
      <div className="relative z-10 h-full flex flex-col justify-between px-6 sm:px-12 py-7 sm:py-9 max-w-[1440px] mx-auto">
        {/* Top Mission Classification Bar */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs font-mono text-slate-300">
            <ShieldCheck className="w-4 h-4 text-[#38BDF8]" />
            <span className="text-slate-100 font-medium">DRDO ADE / CAIR DIGITAL TWIN CONSOLE</span>
            <span className="hidden md:inline text-slate-500">·</span>
            <span className="hidden md:inline text-slate-400">ISRO NavIC L5+S · CHALLAKERE ATR / HAL BENGALURU</span>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-700/90 bg-[#0B1222]/85 hover:border-[#38BDF8] text-xs font-mono text-slate-300 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            Skip Intro
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Centerpiece Emblem, Radar Sweep & Boot Sequence Console */}
        <div className="flex flex-col items-center text-center my-auto max-w-2xl mx-auto w-full">
          {/* Animated SKYVERSE AI Emblem with Glowing Radar Sweep Ring */}
          <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center mb-6">
            <svg
              className="absolute inset-0 w-full h-full animate-radar-counter"
              viewBox="0 0 144 144"
              aria-hidden="true"
            >
              <circle
                cx="72"
                cy="72"
                r="68"
                fill="none"
                stroke="#38BDF8"
                strokeOpacity="0.28"
                strokeWidth="1.2"
                strokeDasharray="6 6"
              />
              <circle cx="72" cy="72" r="55" fill="none" stroke="#38BDF8" strokeOpacity="0.42" strokeWidth="1" />
              <circle
                cx="72"
                cy="72"
                r="38"
                fill="none"
                stroke="#F59E0B"
                strokeOpacity="0.3"
                strokeWidth="1"
                strokeDasharray="3 5"
              />
            </svg>

            <div
              className="absolute inset-2 rounded-full animate-radar-sweep pointer-events-none"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(56,189,248,0.55) 0deg, rgba(56,189,248,0.12) 48deg, transparent 92deg, transparent 360deg)',
              }}
              aria-hidden="true"
            />

            <div className="relative w-20 h-20 rounded-full bg-[#060A13]/95 border border-[#38BDF8]/70 shadow-[0_0_32px_rgba(56,189,248,0.34)] flex items-center justify-center">
              <svg className="w-11 h-11" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <line x1="16" y1="16" x2="48" y2="48" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
                <line x1="48" y1="16" x2="16" y2="48" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
                <circle cx="16" cy="16" r="7.5" stroke="#38BDF8" strokeWidth="1.8" strokeOpacity="0.85" />
                <circle cx="48" cy="16" r="7.5" stroke="#38BDF8" strokeWidth="1.8" strokeOpacity="0.85" />
                <circle cx="16" cy="48" r="7.5" stroke="#38BDF8" strokeWidth="1.8" strokeOpacity="0.85" />
                <circle cx="48" cy="48" r="7.5" stroke="#F59E0B" strokeWidth="1.8" strokeOpacity="0.9" />
                <polygon points="32,20 40,32 32,44 24,32" fill="#0D1526" stroke="#E2E8F0" strokeWidth="1.8" />
                <circle cx="32" cy="32" r="2.6" fill="#10B981" />
              </svg>
            </div>
          </div>

          <p className="text-xs font-mono tracking-[0.22em] text-[#38BDF8] mb-2">
            AEROSPACE UAV DIGITAL TWIN &amp; AUTONOMOUS CONTROL CONSOLE
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-wider text-white drop-shadow-[0_2px_20px_rgba(56,189,248,0.3)]">
            SKYVERSE <span className="text-[#38BDF8]">AI</span>
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
            Real-time 6-DOF Newton-Euler dynamics, Moore-Penrose FDIR control reallocation, NavIC/NVS-01 L5+S navigation,
            and DGCA Digital Sky CBF safety shielding.
          </p>

          {/* Dark-Obsidian Glass Boot Sequence Card */}
          <div className="mt-7 w-full max-w-xl rounded-2xl border border-slate-700/80 bg-[#0A1120]/88 backdrop-blur-md p-5 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.72)] text-left space-y-4">
            <div className="flex items-center justify-between gap-3 text-xs font-mono">
              <span className="text-[#38BDF8] font-medium truncate">
                {activeStage.code} {activeStage.label}
              </span>
              <span
                className={`font-semibold tabular-nums shrink-0 ${
                  bootComplete ? 'text-[#10B981]' : 'text-slate-200'
                }`}
              >
                {progress}%
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-75 ease-out"
                style={{
                  width: `${progress}%`,
                  background: bootComplete
                    ? 'linear-gradient(90deg, #38BDF8 0%, #10B981 100%)'
                    : 'linear-gradient(90deg, #0284C7 0%, #38BDF8 70%, #F59E0B 100%)',
                  boxShadow: bootComplete
                    ? '0 0 18px rgba(16, 185, 129, 0.65)'
                    : '0 0 16px rgba(56, 189, 248, 0.55)',
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 pt-1 text-[11px] font-mono">
              {BOOT_STAGES.map((st, idx) => {
                const done = progress >= (BOOT_STAGES[idx + 1]?.threshold ?? 100);
                const active = idx === activeStageIndex && !done;
                return (
                  <div
                    key={st.code}
                    className={`flex items-center gap-2 truncate ${
                      done ? 'text-[#10B981]' : active ? 'text-[#38BDF8]' : 'text-slate-500'
                    }`}
                  >
                    {done ? (
                      <Check className="w-3.5 h-3.5 shrink-0 text-[#10B981]" />
                    ) : (
                      <span className="w-3.5 text-center shrink-0">{active ? '▸' : '·'}</span>
                    )}
                    <span className="truncate">
                      {st.code} {st.label.replace('...', '')}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
              <button
                type="button"
                onClick={handleDismiss}
                className={`w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl font-display text-sm font-semibold tracking-wider transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  bootComplete
                    ? 'bg-gradient-to-r from-[#0284C7] via-[#38BDF8] to-[#10B981] text-[#05080F] shadow-[0_0_28px_rgba(56,189,248,0.55)] hover:shadow-[0_0_38px_rgba(56,189,248,0.8)] hover:brightness-110'
                    : 'bg-[#0E1A30] border border-[#38BDF8]/55 text-[#38BDF8] hover:bg-[#38BDF8]/15'
                }`}
              >
                LAUNCH MISSION CONTROL
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Telemetry Readiness Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-slate-400">
          <div className="flex items-center gap-2">
            <Radio className="w-3.5 h-3.5 text-[#10B981]" />
            <span>STANAG 4586 / MAVLink 2.0 60 FPS Telemetry Bus Ready</span>
          </div>
          <div className="flex items-center gap-3">
            <span>ISRO NavIC / NVS-01</span>
            <span className="text-slate-600">·</span>
            <span>Moore-Penrose FDIR Allocator</span>
            <span className="text-slate-600">·</span>
            <span>Press Enter to Launch</span>
          </div>
        </div>
      </div>
    </div>
  );
};
