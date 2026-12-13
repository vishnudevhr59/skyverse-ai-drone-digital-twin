import React, { useEffect, useMemo, useState } from 'react';
import {
  Globe2,
  Mountain,
  Play,
  Satellite,
  ShieldCheck,
  Wind,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSimulation } from '../../context/SimulationContext';
import {
  computeNavicConstellation,
  DGCA_AIRSPACE_ZONES,
  generateBhuvanDemSlice,
  generateMosdacBoundaryLayerProfile,
  GpsFailoverMode,
} from '../../data/indianAerospaceData';
import { getRangeConfig } from '../../data/worldEnvironment';

type SpaceTab = 'navic' | 'mosdac' | 'bhuvan' | 'drdo';

export const IndianSpaceResourcesDrawer: React.FC = () => {
  const {
    spaceResourcesOpen,
    setSpaceResourcesOpen,
    drone,
    environment,
    faults,
    settings,
    gpsFailoverMode,
    setGpsFailoverMode,
    selectIndianMissionPreset,
    setWireframeTerrain,
    setIndividualRotorHealth,
    engageTacticalMode,
    probeDgcaRedZone,
    updateEnvironment,
    setCrosswindShear,
    setWindStreamlinesEnabled,
  } = useSimulation();

  const [tab, setTab] = useState<SpaceTab>('navic');
  const [simTickSec, setSimTickSec] = useState(0);

  useEffect(() => {
    if (!spaceResourcesOpen) return;
    const t = window.setInterval(() => setSimTickSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [spaceResourcesOpen]);

  const rangeCfg = useMemo(() => getRangeConfig(environment.testRange), [environment.testRange]);
  const weatherPenalty = environment.rainIntensity * 1.4 + environment.fogDensity * 0.8;
  const navicSnapshot = useMemo(
    () =>
      computeNavicConstellation(
        simTickSec,
        environment.testRange,
        faults.navicFaultMode,
        gpsFailoverMode,
        weatherPenalty
      ),
    [environment.testRange, faults.navicFaultMode, gpsFailoverMode, simTickSec, weatherPenalty]
  );

  const mosdacProfile = useMemo(
    () => generateMosdacBoundaryLayerProfile(environment.windSpeedMs, faults.crosswindShearMs),
    [environment.windSpeedMs, faults.crosswindShearMs]
  );
  const bhuvanSlice = useMemo(
    () => generateBhuvanDemSlice(environment.testRange, drone.position.y),
    [environment.testRange, drone.position.y]
  );
  const dgcaZones = DGCA_AIRSPACE_ZONES[environment.testRange] ?? [];

  if (!spaceResourcesOpen) return null;

  const isDark = settings.theme === 'dark';
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisTick = isDark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#060A13' : '#ffffff',
    borderColor: isDark ? '#1e293b' : '#cbd5e1',
    fontSize: '11px',
    fontFamily: 'JetBrains Mono, monospace',
  };

  const applyMosdacPreset = (preset: 'calm' | 'monsoon' | 'squall') => {
    setWindStreamlinesEnabled(true);
    if (preset === 'calm') {
      updateEnvironment({ windSpeedMs: 3.8, windDirectionDeg: 210, weather: 'Clear' });
      setCrosswindShear(0);
    } else if (preset === 'monsoon') {
      updateEnvironment({ windSpeedMs: 10.5, windDirectionDeg: 255, weather: 'Windy' });
      setCrosswindShear(7.5);
    } else {
      updateEnvironment({ windSpeedMs: 14.5, windDirectionDeg: 280, weather: 'Storm' });
      setCrosswindShear(14.0);
    }
  };

  const launchDrdoBenchmark = (benchmark: 'ade-vtol' | 'cair-fdir' | 'hal-cbf') => {
    if (benchmark === 'ade-vtol') {
      selectIndianMissionPreset('MALE_HALE_RPAS');
    } else if (benchmark === 'cair-fdir') {
      selectIndianMissionPreset('MUM_T_SWARM');
      setIndividualRotorHealth(2, 60);
    } else {
      selectIndianMissionPreset('QUAD_X_ISR');
      probeDgcaRedZone();
    }
    setSpaceResourcesOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65"
      onClick={() => setSpaceResourcesOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Indian Space and Defense Resources Hub"
    >
      <aside
        className="w-full max-w-xl h-full bg-white dark:bg-[#060A13] border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-slate-50 dark:bg-[#0A1120]">
          <div>
            <p className="text-[11px] font-mono text-[#38BDF8]">
              NavIC NVS-03 ICD · MOSDAC · Bhuvan 3D DEM · DRDO Challakere ATR
            </p>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-[#38BDF8]" />
              ISRO / DRDO Resources
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setSpaceResourcesOpen(false)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close ISRO and DRDO Resources Drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 Live Resource Tabs */}
        <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {[
            { id: 'navic' as SpaceTab, label: 'NavIC NVS-03', icon: Satellite },
            { id: 'mosdac' as SpaceTab, label: 'MOSDAC Wind', icon: Wind },
            { id: 'bhuvan' as SpaceTab, label: 'Bhuvan 3D DEM', icon: Mountain },
            { id: 'drdo' as SpaceTab, label: 'ATR Protocols', icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#38BDF8] text-[#060A13] font-semibold'
                    : 'bg-slate-100 dark:bg-[#0D1526] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {tab === 'navic' && (
            <>
              {/* Live Embedded Interactive Polar Skyplot */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0A1120] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                      ISRO NVS-03 / NavIC 28nm ASIC Skyplot
                    </h3>
                    <p className="text-[11px] font-mono text-slate-500">{navicSnapshot.observerLabel}</p>
                  </div>
                  <span className="text-[11px] font-mono font-semibold text-[#10B981]">
                    {navicSnapshot.lockedCount}/{navicSnapshot.satellites.length} SV LOCKED · PDOP {navicSnapshot.pdop}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  {/* Polar Azimuth / Elevation SVG */}
                  <svg viewBox="0 0 220 220" className="w-48 h-48 mx-auto select-none" aria-label="NavIC Polar Skyplot">
                    <circle cx="110" cy="110" r="92" fill="#060A13" stroke="#1e293b" strokeWidth="1.2" />
                    <circle cx="110" cy="110" r="61" fill="none" stroke="#1e293b" strokeDasharray="3 3" />
                    <circle cx="110" cy="110" r="30" fill="none" stroke="#1e293b" strokeDasharray="3 3" />
                    <line x1="110" y1="18" x2="110" y2="202" stroke="#1e293b" strokeWidth="1" />
                    <line x1="18" y1="110" x2="202" y2="110" stroke="#1e293b" strokeWidth="1" />
                    <text x="110" y="13" textAnchor="middle" fill="#38BDF8" fontSize="9" fontFamily="monospace">N</text>
                    <text x="110" y="215" textAnchor="middle" fill="#64748b" fontSize="9" fontFamily="monospace">S</text>
                    <text x="210" y="113" textAnchor="middle" fill="#64748b" fontSize="9" fontFamily="monospace">E</text>
                    <text x="10" y="113" textAnchor="middle" fill="#64748b" fontSize="9" fontFamily="monospace">W</text>

                    {navicSnapshot.satellites.map((sat) => {
                      const r = ((90 - sat.elevationDeg) / 90) * 86;
                      const rad = ((sat.azimuthDeg - 90) * Math.PI) / 180;
                      const cx = 110 + Math.cos(rad) * r;
                      const cy = 110 + Math.sin(rad) * r;
                      const isNvs = sat.orbitType === 'GSO-NVS';
                      const color =
                        sat.status === 'JAMMED' || sat.status === 'SPOOFED'
                          ? '#EF4444'
                          : sat.status === 'S-BAND ONLY'
                          ? '#F59E0B'
                          : isNvs
                          ? '#10B981'
                          : '#38BDF8';
                      return (
                        <g key={sat.id}>
                          <circle cx={cx} cy={cy} r={isNvs ? 5.2 : 4} fill={color} />
                          <text
                            x={cx + 6}
                            y={cy + 3}
                            fill="#cbd5e1"
                            fontSize="8"
                            fontFamily="monospace"
                          >
                            {sat.id.replace('IRNSS-', '')}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  {/* Interactive Failover Controls */}
                  <div className="space-y-2">
                    <p className="text-[11px] font-mono text-slate-400">ACTIVE NAVIGATION SOLUTION</p>
                    <p className="text-xs font-mono text-[#38BDF8] font-semibold">
                      {navicSnapshot.activeNavSolution}
                    </p>
                    <div className="space-y-1.5 pt-1">
                      {(
                        [
                          { id: 'NOMINAL', label: 'NavIC NVS-03 (L1+L5+S) Nominal' },
                          { id: 'GPS_JAMMED_NAVIC_FAILOVER', label: 'GPS Jammed → S-Band Failover' },
                          { id: 'FULL_DENIED_INS', label: 'GPS-Denied → CAIR VIO SLAM' },
                        ] as { id: GpsFailoverMode; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setGpsFailoverMode(opt.id)}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer ${
                            gpsFailoverMode === opt.id
                              ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] font-semibold'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#060A13] text-slate-500 hover:text-slate-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                <SpecTile label="L1 / L5 / S-Band ICD" value="1575 / 1176 / 2492 MHz" sub="ISRO 28nm ASIC Triple-Freq" />
                <SpecTile
                  label="Avg C/N₀ (L1 / L5 / S)"
                  value={`${navicSnapshot.avgL1Cn0} / ${navicSnapshot.avgL5Cn0} / ${navicSnapshot.avgSBandCn0}`}
                  sub={`HDOP ${navicSnapshot.hdop} · VDOP ${navicSnapshot.vdop}`}
                  highlight
                />
                <SpecTile
                  label="CAIR VIO SLAM"
                  value={`${drone.vioSlam.active ? 'ACTIVE' : 'STANDBY'} · ${drone.vioSlam.trackedFeatures} pts`}
                  sub={`Drift ${drone.vioSlam.driftRatePct.toFixed(2)}% · χ² ${drone.ekf.nisChiSquare.toFixed(1)}`}
                />
                <SpecTile label="NVS-01/02/03 Clocks" value="Indigenous Rb AFS" sub="L1 SPS + L5 + S-Band" />
              </div>
            </>
          )}

          {tab === 'mosdac' && (
            <>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0A1120] space-y-3">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                    ISRO MOSDAC Boundary-Layer Wind Profiles
                  </h3>
                  <p className="mt-1 text-slate-600 dark:text-slate-400">
                    INSAT-3DR &amp; SCATSAT-1 Deccan Plateau wind-shear presets directly coupled to the 6-DOF aerodynamic drag model and 3D streamlines.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => applyMosdacPreset('calm')}
                    className="px-2.5 py-2 rounded-lg border border-[#10B981]/50 bg-[#10B981]/10 hover:bg-[#10B981] text-[#10B981] hover:text-[#060A13] font-mono font-semibold text-[11px] transition-colors cursor-pointer"
                  >
                    Calm Morning (3.8 m/s)
                  </button>
                  <button
                    type="button"
                    onClick={() => applyMosdacPreset('monsoon')}
                    className="px-2.5 py-2 rounded-lg border border-[#F59E0B]/50 bg-[#F59E0B]/10 hover:bg-[#F59E0B] text-[#F59E0B] hover:text-[#060A13] font-mono font-semibold text-[11px] transition-colors cursor-pointer"
                  >
                    SW Monsoon (18 m/s)
                  </button>
                  <button
                    type="button"
                    onClick={() => applyMosdacPreset('squall')}
                    className="px-2.5 py-2 rounded-lg border border-rose-500/50 bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white font-mono font-semibold text-[11px] transition-colors cursor-pointer"
                  >
                    Severe Squall (28 m/s)
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A1120] space-y-2">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Altitude vs. Wind Velocity Profile (10 m – 1,500 m AGL)
                  </span>
                  <span className="text-[#38BDF8]">Live: {(environment.windSpeedMs + faults.crosswindShearMs).toFixed(1)} m/s</span>
                </div>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={mosdacProfile}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="altitudeM" tick={{ fill: axisTick, fontSize: 10 }} unit="m" />
                      <YAxis tick={{ fill: axisTick, fontSize: 10 }} unit=" m/s" width={46} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Line type="monotone" dataKey="liveUavWindMs" name="Live Twin Wind" stroke="#38BDF8" strokeWidth={2.2} dot={false} />
                      <Line type="monotone" dataKey="challakereWindMs" name="MOSDAC Challakere" stroke="#F59E0B" strokeWidth={1.8} strokeDasharray="4 3" dot={false} />
                      <Line type="monotone" dataKey="bengaluruWindMs" name="MOSDAC Bengaluru" stroke="#10B981" strokeWidth={1.6} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                <SpecTile
                  label="Active Range Roughness α"
                  value={environment.testRange === 'BENGALURU_URBAN' ? '0.24 (Urban)' : '0.16 (Plateau)'}
                  sub="Power-law shear exponent"
                />
                <SpecTile
                  label="Current Gust + Shear"
                  value={`${(environment.windSpeedMs + faults.crosswindShearMs).toFixed(1)} m/s`}
                  sub={`Heading ${environment.windDirectionDeg}° · AoA ${drone.sixDof.alphaDeg.toFixed(1)}°`}
                  highlight
                />
              </div>
            </>
          )}

          {tab === 'bhuvan' && (
            <>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0A1120] space-y-3">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                    NRSC Bhuvan 3D Cartosat-1 DEM Elevation Bridge
                  </h3>
                  <p className="mt-1 text-slate-600 dark:text-slate-400">
                    CartoDEM v3R1 (2.5 m Cartosat-1 stereo) elevation surface feeds the UAV LIDAR AGL terrain-following controller and EO/IR Laser Rangefinder MSL telemetry.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      engageTacticalMode('TERRAIN_FOLLOW');
                      setSpaceResourcesOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#38BDF8] text-[#060A13] font-mono font-semibold text-[11px] cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    Engage LIDAR Terrain Follow
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setWireframeTerrain(true);
                      setSpaceResourcesOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/10 text-[#38BDF8] font-mono font-semibold text-[11px] cursor-pointer"
                  >
                    Enable 3D DEM Wireframe
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A1120] space-y-2">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Bhuvan DEM Cross-Section ({rangeCfg.shortName})
                  </span>
                  <span className="text-[#10B981]">
                    UAV MSL: {(rangeCfg.elevationMsl + drone.position.y).toFixed(1)} m
                  </span>
                </div>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={bhuvanSlice}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="distM" tick={{ fill: axisTick, fontSize: 10 }} unit="m" />
                      <YAxis tick={{ fill: axisTick, fontSize: 10 }} domain={['dataMin - 10', 'dataMax + 15']} width={46} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Area type="monotone" dataKey="safeAglCeilingM" name="UAV Safe AGL Envelope (m MSL)" stroke="#38BDF8" fill="#38BDF8" fillOpacity={0.1} />
                      <Area type="monotone" dataKey="canopyTopM" name="Urban / Canopy DSM (m MSL)" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.2} />
                      <Area type="monotone" dataKey="groundMslM" name="CartoDEM Bare Earth (m MSL)" stroke="#10B981" fill="#10B981" fillOpacity={0.32} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                <SpecTile label="Base Datum Elevation" value={`${rangeCfg.elevationMsl} m MSL`} sub="WGS-84 / EGM96 Geoid" />
                <SpecTile
                  label="LIDAR AGL Clearance"
                  value={`${drone.position.y.toFixed(1)} m AGL`}
                  sub={`Max Range ${settings.sensors.lidarRangeM} m`}
                  highlight
                />
              </div>
            </>
          )}

          {tab === 'drdo' && (
            <>
              {/* One-Click Executable DRDO ADE/CAIR Flight-Test Benchmarks */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                  DRDO Challakere ATR &amp; CAIR Test Protocols
                </h3>

                {[
                  {
                    id: 'ade-vtol' as const,
                    badge: 'DRDO ADE · CHALLAKERE ATR',
                    title: 'MALE / HALE-RPAS (6-Ton Strategic Endurance Profile)',
                    desc: 'Configures Fixed-Wing VTOL rig over Challakere ATR (14.31°N, 76.65°E) with Bhuvan DEM contour tracking and NVS-03 L1+L5+S lock.',
                    tone: 'cyan',
                  },
                  {
                    id: 'cair-fdir' as const,
                    badge: 'DRDO CAIR · MUM-T SWARM + FDIR',
                    title: 'MUM-T Loyal Wingman Swarm + 40% Rotor-3 Reallocation',
                    desc: 'Launches 3-UAV collaborative swarm and injects a 40% Rotor-3 actuator loss so Moore-Penrose B⁺ reallocates healthy motor PWMs live.',
                    tone: 'amber',
                  },
                  {
                    id: 'hal-cbf' as const,
                    badge: 'CAIR VIO SLAM · HAL DGCA RED ZONE',
                    title: 'GPS-Denied Canyon VIO SLAM & HAL Red-Zone CBF Clamp',
                    desc: 'Engages Quad-X Tactical ISR over Bengaluru HAL airspace with CAIR VIO SLAM and probes the Red NFZ boundary to prove zero-breach CBF.',
                    tone: 'emerald',
                  },
                ].map((bench) => (
                  <div
                    key={bench.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0A1120] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono font-semibold text-[#38BDF8]">{bench.badge}</span>
                      <button
                        type="button"
                        onClick={() => launchDrdoBenchmark(bench.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#38BDF8] hover:bg-sky-300 text-[#060A13] font-mono text-[11px] font-semibold cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        Load Preset
                      </button>
                    </div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{bench.title}</p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">{bench.desc}</p>
                  </div>
                ))}
              </div>

              {/* Active DGCA Digital Sky Airspace Zones */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                  Active DGCA Digital Sky Airspace Zones ({rangeCfg.shortName})
                </h3>
                {dgcaZones.map((z) => (
                  <div
                    key={z.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A1120] space-y-1 font-mono"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-semibold ${
                          z.zoneClass === 'RED'
                            ? 'text-rose-400'
                            : z.zoneClass === 'YELLOW'
                            ? 'text-[#F59E0B]'
                            : 'text-[#10B981]'
                        }`}
                      >
                        {z.zoneClass} ZONE · {z.name}
                      </span>
                      <span className="text-[11px] text-slate-500">0–{z.ceilingM} m AGL</span>
                    </div>
                    <p className="text-[11px] text-slate-500">{z.regulationRef}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
};

const SpecTile: React.FC<{ label: string; value: string; sub: string; highlight?: boolean }> = ({
  label,
  value,
  sub,
  highlight,
}) => (
  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0A1120]">
    <span className="block text-[10px] text-slate-500">{label}</span>
    <span
      className={`block mt-1 text-sm font-semibold truncate ${
        highlight ? 'text-[#38BDF8]' : 'text-slate-900 dark:text-slate-100'
      }`}
    >
      {value}
    </span>
    <span className="block mt-0.5 text-[10px] text-slate-500 truncate">{sub}</span>
  </div>
);
