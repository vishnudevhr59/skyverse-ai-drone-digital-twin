import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Radio, ShieldCheck } from 'lucide-react';

const HERO_IMAGE_PATH = '/src/assets/images/tactical_uav_splash_1797080433651.jpg';

const BOOT_STAGES = [
  { threshold: 0, code: '[1/4]', label: 'Initializing 6-DOF Physics Kernel...' },
  { threshold: 26, code: '[2/4]', label: 'Locking NavIC/IRNSS Satellites...' },
  { threshold: 54, code: '[3/4]', label: 'Calibrating Kalman FDIR Observer...' },
  { threshold: 84, code: '[4/4]', label: 'Digital Twin Online' },
];

interface AerospaceSplashScreenProps {
  visible: boolean;
  onLaunch: () => void;
}

export const AerospaceSplashScreen: React.FC<AerospaceSplashScreenProps> = ({ visible, onLaunch }) => {
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!visible) return;
    setExiting(false);
    setProgress(0);

    const durationMs = 2500;
    const start = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth ease-out progression reaching 100% cleanly at 2.5s
      const eased = 1 - Math.pow(1 - t, 2.2);
      setProgress(Math.round(eased * 100));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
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
    }, 340);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    setParallax({ x: nx * 12, y: ny * 8 });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      role="dialog"
      aria-modal="true"
      aria-label="SKYVERSE AI Mission Boot Sequence"
      className={`fixed inset-0 z-50 overflow-hidden bg-[#070B14] text-slate-100 select-none transition-all duration-300 ${
        exiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Background Hero Layer with Subtle Parallax & Ken Burns Zoom */}
      <div
        className="absolute inset-0 transition-transform duration-300 ease-out"
        style={{
          transform: `translate3d(${-parallax.x}px, ${-parallax.y}px, 0) scale(1.04)`,
        }}
      >
        {!imgError ? (
          <img
            src={HERO_IMAGE_PATH}
            alt="Autonomous tactical UAV flying over glowing wireframe terrain grid with cyan and amber LIDAR scan beams"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover animate-ken-burns opacity-75"
          />
        ) : (
          <div className="w-full h-full bg-[radial-gradient(ellipse_at_50%_35%,rgba(56,189,248,0.22),rgba(7,11,20,0.96)_72%)]" />
        )}
      </div>

      {/* Measured Atmospheric Scrims for High-Contrast Foreground Legibility */}
      <div
        className="absolute inset-0 bg-gradient-to-b from-[#070B14]/85 via-[#070B14]/55 to-[#070B14]/95 pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,transparent_15%,rgba(7,11,20,0.86)_85%)] pointer-events-none"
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

        {/* Top & Bottom Horizon Rules */}
        <line x1="120" y1="92" x2="1320" y2="92" stroke="url(#hudCyanLine)" strokeWidth="1" />
        <line x1="120" y1="808" x2="1320" y2="808" stroke="url(#hudCyanLine)" strokeWidth="1" />

        {/* Corner Acquisition Brackets */}
        <g stroke="#38BDF8" strokeWidth="1.5" fill="none" strokeOpacity="0.55">
          <path d="M 76 112 L 76 76 L 112 76" />
          <path d="M 1364 112 L 1364 76 L 1328 76" />
          <path d="M 76 788 L 76 824 L 112 824" />
          <path d="M 1364 788 L 1364 824 L 1328 824" />
        </g>

        {/* Left & Right Elevation Scales */}
        <g stroke="#38BDF8" strokeWidth="1" strokeOpacity="0.32">
          {[240, 300, 360, 420, 480, 540, 600, 660].map((y) => (
            <React.Fragment key={y}>
              <line x1="84" y1={y} x2={y % 120 === 0 ? '106' : '96'} y2={y} />
              <line x1="1356" y1={y} x2={y % 120 === 0 ? '1334' : '1344'} y2={y} />
            </React.Fragment>
          ))}
        </g>

        {/* Amber LIDAR Lock Crosshair Markers */}
        <g stroke="#F59E0B" strokeWidth="1.2" fill="none" strokeOpacity="0.55">
          <circle cx="310" cy="590" r="18" strokeDasharray="4 4" />
          <line x1="286" y1="590" x2="298" y2="590" />
          <line x1="322" y1="590" x2="334" y2="590" />
          <circle cx="1140" cy="560" r="16" strokeDasharray="3 4" />
          <line x1="1140" y1="538" x2="1140" y2="549" />
          <line x1="1140" y1="571" x2="1140" y2="582" />
        </g>
      </svg>

      {/* Foreground Content Frame */}
      <div className="relative z-10 h-full flex flex-col justify-between px-6 sm:px-12 py-7 sm:py-9 max-w-[1440px] mx-auto">
        {/* Top Mission Classification Bar */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs font-mono text-slate-300">
            <ShieldCheck className="w-4 h-4 text-[#38BDF8]" />
            <span className="text-slate-100 font-medium">DRDO CAIR / ADE DIGITAL TWIN WORKBENCH</span>
            <span className="hidden md:inline text-slate-500">·</span>
            <span className="hidden md:inline text-slate-400">CHALLAKERE ATR / BENGALURU AIRSPACE</span>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-700/90 bg-[#0D1526]/80 hover:border-[#38BDF8] text-xs font-mono text-slate-300 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            Skip Intro
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Centerpiece Emblem, Radar Sweep & Boot Sequence Console */}
        <div className="flex flex-col items-center text-center my-auto max-w-2xl mx-auto w-full">
          {/* Animated SKYVERSE AI Emblem with Glowing Radar Sweep Ring */}
          <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center mb-6">
            {/* Outer Counter-Rotating Azimuth Ring */}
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
              <circle
                cx="72"
                cy="72"
                r="55"
                fill="none"
                stroke="#38BDF8"
                strokeOpacity="0.4"
                strokeWidth="1"
              />
              <circle
                cx="72"
                cy="72"
                r="38"
                fill="none"
                stroke="#F59E0B"
                strokeOpacity="0.26"
                strokeWidth="1"
                strokeDasharray="3 5"
              />
            </svg>

            {/* Rotating Glowing Conic Radar Sweep */}
            <div
              className="absolute inset-2 rounded-full animate-radar-sweep pointer-events-none"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(56,189,248,0.52) 0deg, rgba(56,189,248,0.12) 48deg, transparent 92deg, transparent 360deg)',
              }}
              aria-hidden="true"
            />

            {/* Inner Emblem Disc with Tactical Quadrotor Glyph */}
            <div className="relative w-20 h-20 rounded-full bg-[#070B14]/92 border border-[#38BDF8]/65 shadow-[0_0_32px_rgba(56,189,248,0.32)] flex items-center justify-center">
              <svg className="w-11 h-11" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                {/* X-Frame Tactical UAV Arms */}
                <line x1="16" y1="16" x2="48" y2="48" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
                <line x1="48" y1="16" x2="16" y2="48" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
                {/* 4 Rotor Rings */}
                <circle cx="16" cy="16" r="7.5" stroke="#38BDF8" strokeWidth="1.8" strokeOpacity="0.85" />
                <circle cx="48" cy="16" r="7.5" stroke="#38BDF8" strokeWidth="1.8" strokeOpacity="0.85" />
                <circle cx="16" cy="48" r="7.5" stroke="#38BDF8" strokeWidth="1.8" strokeOpacity="0.85" />
                <circle cx="48" cy="48" r="7.5" stroke="#F59E0B" strokeWidth="1.8" strokeOpacity="0.9" />
                {/* Fuselage Core */}
                <polygon
                  points="32,20 40,32 32,44 24,32"
                  fill="#0D1526"
                  stroke="#E2E8F0"
                  strokeWidth="1.8"
                />
                <circle cx="32" cy="32" r="2.6" fill="#10B981" />
              </svg>
            </div>
          </div>

          {/* Brand Display Lockup */}
          <p className="text-xs font-mono tracking-[0.22em] text-[#38BDF8] mb-2">
            AUTONOMOUS UAV &amp; SWARM DIGITAL TWIN PLATFORM
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-wider text-white drop-shadow-[0_2px_20px_rgba(56,189,248,0.28)]">
            SKYVERSE <span className="text-[#38BDF8]">AI</span>
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
            6-DOF flight dynamics, NavIC/IRNSS + INS tightly-coupled Kalman FDIR, A* / RRT* swarm trajectory
            planning, and real-time Gemini mission analysis.
          </p>

          {/* Dark-Glass Boot Sequence Card */}
          <div className="mt-7 w-full max-w-xl rounded-2xl border border-slate-700/80 bg-[#0B1222]/85 backdrop-blur-md p-5 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.65)] text-left space-y-4">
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

            {/* Luminous Cyan-to-Emerald Boot Progress Bar */}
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

            {/* 4-Stage Boot Checklist */}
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

            {/* Primary Launch Mission Control CTA */}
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
            <span>STANAG 4586 / MAVLink 2.0 Simulation Bus Ready</span>
          </div>
          <div className="flex items-center gap-3">
            <span>NavIC / IRNSS + INS</span>
            <span className="text-slate-600">·</span>
            <span>6-DOF EKF Observer</span>
            <span className="text-slate-600">·</span>
            <span>Press Enter to Launch</span>
          </div>
        </div>
      </div>
    </div>
  );
};
