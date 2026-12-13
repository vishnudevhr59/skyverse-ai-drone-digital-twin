import React, { useEffect, useMemo, useState } from 'react';
import {
  Globe2,
  Layers,
  Radio,
  Satellite,
  ShieldAlert,
  Wind,
} from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import {
  computeNavicConstellation,
  DGCA_AIRSPACE_ZONES,
  GpsFailoverMode,
} from '../../data/indianAerospaceData';

const FAILOVER_OPTIONS: { id: GpsFailoverMode; label: string; desc: string }[] = [
  { id: 'NOMINAL', label: 'NavIC L1+L5+S', desc: 'ISRO 28nm ASIC triple-frequency' },
  { id: 'GPS_JAMMED_NAVIC_FAILOVER', label: 'GPS Jam → S-Band', desc: '2492 MHz anti-jam failover' },
  { id: 'FULL_DENIED_INS', label: 'GPS-Denied → VIO', desc: 'CAIR Visual-Inertial Odometry SLAM' },
];

export const NavicSkyplotAndDgcaPanel: React.FC = () => {
  const {
    drone,
    environment,
    faults,
    gpsFailoverMode,
    setGpsFailoverMode,
    dgcaAirspaceEnabled,
    setDgcaAirspaceEnabled,
    windStreamlinesEnabled,
    setWindStreamlinesEnabled,
    probeDgcaRedZone,
    setSpaceResourcesOpen,
    selectTestRange,
  } = useSimulation();

  const [clockSec, setClockSec] = useState<number>(() => Date.now() / 1000);
  const [selectedSatId, setSelectedSatId] = useState<string>('NVS-03');

  useEffect(() => {
    const id = window.setInterval(() => setClockSec(Date.now() / 1000), 1000);
    return () => window.clearInterval(id);
  }, []);

  const weatherPenalty = environment.rainIntensity * 1.4 + environment.fogDensity * 0.8;
  const constellation = useMemo(
    () =>
      computeNavicConstellation(
        clockSec,
        environment.testRange,
        faults.navicFaultMode,
        gpsFailoverMode,
        weatherPenalty
      ),
    [clockSec, environment.testRange, faults.navicFaultMode, gpsFailoverMode, weatherPenalty]
  );

  const selectedSat =
    constellation.satellites.find((s) => s.id === selectedSatId) ?? constellation.satellites[0];

  const dgcaZones = DGCA_AIRSPACE_ZONES[environment.testRange] ?? [];

  // Compute live horizontal distance from UAV to each DGCA zone center/boundary
  const zoneMetrics = useMemo(() => {
    return dgcaZones.map((zone) => {
      const distCenter = Math.hypot(drone.position.x - zone.x, drone.position.z - zone.z);
      const edgeDist = distCenter - zone.radius;
      const inside = edgeDist <= 0 && drone.position.y <= zone.ceilingM;
      return { zone, distCenter, edgeDist, inside };
    });
  }, [dgcaZones, drone.position.x, drone.position.y, drone.position.z]);

  const redZoneMetric = zoneMetrics.find((z) => z.zone.zoneClass === 'RED');
  const redCbfActive =
    drone.cbf.activeOverride && drone.cbf.activeConstraint.toUpperCase().includes('DGCA');

  // SVG Polar Skyplot geometry
  const cx = 115;
  const cy = 115;
  const maxR = 92;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* LEFT (7 cols): NavIC / IRNSS Constellation Polar Skyplot + L5/S-Band C/N0 */}
      <section className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0D1526]/90 p-4 sm:p-5 flex flex-col justify-between gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Satellite className="w-4 h-4 text-[#38BDF8]" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                ISRO NVS-03 / NavIC 28nm ASIC (L1 + L5 + S-Band)
              </h2>
            </div>
            <p className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Observer: {constellation.observerLabel} · {constellation.activeNavSolution}
            </p>
          </div>

          {/* GPS-Jamming Failover Segmented Switch */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800">
            {FAILOVER_OPTIONS.map((opt) => {
              const active = gpsFailoverMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGpsFailoverMode(opt.id)}
                  title={opt.desc}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? opt.id === 'FULL_DENIED_INS'
                        ? 'bg-rose-600 text-white font-semibold'
                        : opt.id === 'GPS_JAMMED_NAVIC_FAILOVER'
                        ? 'bg-[#F59E0B] text-[#070B14] font-semibold'
                        : 'bg-[#10B981] text-[#070B14] font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Polar Skyplot + C/N0 Signal Bars */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* Polar Skyplot SVG */}
          <div className="md:col-span-5 flex flex-col items-center">
            <svg
              viewBox="0 0 230 230"
              className="w-full max-w-[230px] h-auto select-none"
              role="img"
              aria-label="NavIC IRNSS Polar Skyplot"
            >
              {/* Deep sky disc */}
              <circle cx={cx} cy={cy} r={maxR} fill="#070B14" stroke="#1e293b" strokeWidth="1.2" />
              {/* Concentric Elevation Rings (30°, 60°) */}
              <circle cx={cx} cy={cy} r={maxR * (2 / 3)} fill="none" stroke="#1e293b" strokeDasharray="3 3" />
              <circle cx={cx} cy={cy} r={maxR * (1 / 3)} fill="none" stroke="#1e293b" strokeDasharray="3 3" />
              {/* Crosshairs (N-S, E-W) */}
              <line x1={cx} y1={cy - maxR} x2={cx} y2={cy + maxR} stroke="#1e293b" strokeWidth="1" />
              <line x1={cx - maxR} y1={cy} x2={cx + maxR} y2={cy} stroke="#1e293b" strokeWidth="1" />

              {/* Elevation Labels */}
              <text x={cx + 3} y={cy - maxR * (2 / 3) + 10} fill="#64748b" fontSize="8" fontFamily="monospace">
                30°
              </text>
              <text x={cx + 3} y={cy - maxR * (1 / 3) + 10} fill="#64748b" fontSize="8" fontFamily="monospace">
                60°
              </text>

              {/* Cardinal Bearings */}
              <text x={cx} y={cy - maxR - 6} textAnchor="middle" fill="#38BDF8" fontSize="10" fontFamily="monospace" fontWeight="600">
                N
              </text>
              <text x={cx + maxR + 9} y={cy + 3} textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
                E
              </text>
              <text x={cx} y={cy + maxR + 13} textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
                S
              </text>
              <text x={cx - maxR - 10} y={cy + 3} textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
                W
              </text>

              {/* Satellite Markers */}
              {constellation.satellites.map((sat) => {
                const r = maxR * ((90 - sat.elevationDeg) / 90);
                const rad = ((sat.azimuthDeg - 90) * Math.PI) / 180;
                const sx = cx + Math.cos(rad) * r;
                const sy = cy + Math.sin(rad) * r;
                const isSelected = sat.id === selectedSat.id;
                const color =
                  sat.status === 'JAMMED' || sat.status === 'SPOOFED'
                    ? '#ef4444'
                    : sat.status === 'S-BAND ONLY'
                    ? '#F59E0B'
                    : sat.orbitType === 'GSO-NVS'
                    ? '#10B981'
                    : '#38BDF8';

                return (
                  <g
                    key={sat.id}
                    onClick={() => setSelectedSatId(sat.id)}
                    className="cursor-pointer"
                  >
                    {isSelected && (
                      <circle cx={sx} cy={sy} r={10} fill="none" stroke={color} strokeWidth="1.2" opacity="0.85" />
                    )}
                    {sat.orbitType === 'GEO' ? (
                      <polygon
                        points={`${sx},${sy - 5.5} ${sx + 5.5},${sy} ${sx},${sy + 5.5} ${sx - 5.5},${sy}`}
                        fill={color}
                        stroke="#070B14"
                        strokeWidth="1"
                      />
                    ) : (
                      <circle
                        cx={sx}
                        cy={sy}
                        r={sat.orbitType === 'GSO-NVS' ? 5.5 : 4.6}
                        fill={color}
                        stroke="#070B14"
                        strokeWidth="1"
                      />
                    )}
                    <text
                      x={sx + 7}
                      y={sy + 3}
                      fill={isSelected ? '#f8fafc' : '#cbd5e1'}
                      fontSize="8.2"
                      fontFamily="monospace"
                      fontWeight={isSelected ? '700' : '500'}
                    >
                      {sat.id.replace('IRNSS-', '')}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Selected Satellite Micro-Readout */}
            <div className="mt-2 w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] text-[11px] font-mono flex flex-wrap items-center justify-between gap-2 tabular-nums">
              <span className="text-[#38BDF8] font-semibold">
                {selectedSat.id} ({selectedSat.orbitType} · {selectedSat.slotLonDeg}°E)
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                AZ {selectedSat.azimuthDeg.toFixed(0)}° · EL {selectedSat.elevationDeg.toFixed(0)}°
              </span>
            </div>
          </div>

          {/* Right side of NavIC card: DOP Readouts + Dual-Band C/N0 Bars */}
          <div className="md:col-span-7 space-y-3">
            {/* PDOP / HDOP / VDOP / Lock Metrics */}
            <div className="grid grid-cols-4 gap-2 text-xs font-mono tabular-nums">
              <DopCell
                label="PDOP"
                value={constellation.pdop.toFixed(2)}
                warn={constellation.pdop > 3.5}
              />
              <DopCell
                label="HDOP"
                value={constellation.hdop.toFixed(2)}
                warn={constellation.hdop > 2.2}
              />
              <DopCell
                label="VDOP"
                value={constellation.vdop.toFixed(2)}
                warn={constellation.vdop > 3.0}
              />
              <DopCell
                label="LOCK"
                value={`${constellation.lockedCount}/${constellation.satellites.length}`}
                good={constellation.lockedCount >= 6}
                warn={constellation.lockedCount < 4}
              />
            </div>

            {/* Triple-Frequency L1 (1575.42 MHz) + L5 (1176.45 MHz) + S-Band (2492.028 MHz) C/N0 Bars */}
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px] font-mono">
                <span className="text-slate-700 dark:text-slate-200 font-semibold">
                  Triple-Freq C/N₀ (dB-Hz)
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  <span className="text-[#F59E0B]">L1 ({constellation.avgL1Cn0})</span> ·{' '}
                  <span className="text-[#38BDF8]">L5 ({constellation.avgL5Cn0})</span> ·{' '}
                  <span className="text-[#10B981]">S ({constellation.avgSBandCn0})</span>
                </span>
              </div>

              <div className="grid grid-cols-9 gap-1 items-end h-24 pt-2">
                {constellation.satellites.map((sat) => {
                  const l1Pct =
                    sat.l1Available && sat.l1Cn0DbHz > 0
                      ? Math.max(8, Math.min(100, ((sat.l1Cn0DbHz - 10) / 45) * 100))
                      : 0;
                  const l5Pct = Math.max(8, Math.min(100, ((sat.l5Cn0DbHz - 10) / 45) * 100));
                  const sPct = Math.max(8, Math.min(100, ((sat.sBandCn0DbHz - 10) / 45) * 100));
                  const isSel = sat.id === selectedSat.id;
                  return (
                    <button
                      key={sat.id}
                      type="button"
                      onClick={() => setSelectedSatId(sat.id)}
                      className={`flex flex-col items-center gap-1 h-full justify-end cursor-pointer rounded px-0.5 py-0.5 transition-colors ${
                        isSel ? 'bg-slate-200/70 dark:bg-slate-800/80' : 'hover:bg-slate-200/40 dark:hover:bg-slate-800/40'
                      }`}
                      title={`${sat.id}: ${sat.l1Available ? `L1 ${sat.l1Cn0DbHz} · ` : ''}L5 ${sat.l5Cn0DbHz} · S-Band ${sat.sBandCn0DbHz} dB-Hz`}
                    >
                      <div className="flex items-end gap-[2px] h-16 w-full justify-center">
                        {sat.l1Available && (
                          <div
                            className={`w-1.5 rounded-t-sm transition-all ${
                              sat.l1Cn0DbHz < 28 ? 'bg-rose-500' : 'bg-[#F59E0B]'
                            }`}
                            style={{ height: `${l1Pct}%` }}
                          />
                        )}
                        <div
                          className={`w-1.5 rounded-t-sm transition-all ${
                            sat.l5Cn0DbHz < 28 ? 'bg-rose-500' : 'bg-[#38BDF8]'
                          }`}
                          style={{ height: `${l5Pct}%` }}
                        />
                        <div
                          className={`w-1.5 rounded-t-sm transition-all ${
                            sat.sBandCn0DbHz < 30 ? 'bg-rose-500' : 'bg-[#10B981]'
                          }`}
                          style={{ height: `${sPct}%` }}
                        />
                      </div>
                      <span className="text-[8.5px] font-mono text-slate-600 dark:text-slate-400 truncate">
                        {sat.id.replace('IRNSS-', '')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* CAIR Visual-Inertial Odometry (VIO) SLAM Failover Strip */}
            <div
              className={`px-3 py-2 rounded-lg border text-[11px] font-mono flex flex-wrap items-center justify-between gap-2 tabular-nums ${
                drone.vioSlam.active || constellation.vioSlamActive
                  ? 'border-[#F59E0B]/60 bg-[#F59E0B]/10 text-amber-800 dark:text-[#F59E0B]'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] text-slate-600 dark:text-slate-300'
              }`}
            >
              <span className="font-semibold">
                {drone.vioSlam.active || constellation.vioSlamActive
                  ? 'CAIR VIO SLAM ENGAGED (GPS-Denied Canyon)'
                  : 'CAIR VIO SLAM Hot-Standby'}
              </span>
              <span>
                Features: <strong>{drone.vioSlam.trackedFeatures}</strong> pts · Drift:{' '}
                <strong>{drone.vioSlam.driftRatePct.toFixed(2)}%</strong> · Conf:{' '}
                <strong>{drone.vioSlam.confidencePct.toFixed(0)}%</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-[#10B981]" />
                {selectedSat.clockSource} · {selectedSat.l1Available ? 'L1 + L5 + S-Band' : 'L5 + S-Band'}
              </span>
              <span
                className={
                  selectedSat.status === 'LOCKED'
                    ? 'text-[#10B981] font-semibold'
                    : selectedSat.status === 'S-BAND ONLY'
                    ? 'text-[#F59E0B] font-semibold'
                    : 'text-rose-400 font-semibold'
                }
              >
                {selectedSat.id}: {selectedSat.status}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* RIGHT (5 cols): DGCA Digital Sky & Challakere ATR Airspace Layer + 3D Wind Streamlines */}
      <section className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0D1526]/90 p-4 sm:p-5 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#F59E0B]" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  DGCA Digital Sky &amp; ATR Airspace UTM
                </h2>
              </div>
              <p className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                UAS Rules 2021 Red/Yellow/Green Geofences · Automated CBF Repulsion
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSpaceResourcesOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/10 hover:bg-[#38BDF8]/20 text-sky-700 dark:text-[#38BDF8] text-[11px] font-mono font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe2 className="w-3.5 h-3.5" />
              ISRO / DRDO Resources
            </button>
          </div>

          {/* 3D Overlay Layer Switches (Airspace + Wind Streamlines + Range Quick Switch) */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDgcaAirspaceEnabled(!dgcaAirspaceEnabled)}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs font-mono transition-colors cursor-pointer ${
                dgcaAirspaceEnabled
                  ? 'border-[#10B981]/60 bg-[#10B981]/12 text-emerald-700 dark:text-[#10B981]'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] text-slate-500'
              }`}
            >
              <span className="truncate">DGCA 3D Zones</span>
              <span className="font-semibold">{dgcaAirspaceEnabled ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setWindStreamlinesEnabled(!windStreamlinesEnabled)}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs font-mono transition-colors cursor-pointer ${
                windStreamlinesEnabled
                  ? 'border-[#38BDF8]/60 bg-[#38BDF8]/12 text-sky-700 dark:text-[#38BDF8]'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] text-slate-500'
              }`}
            >
              <span className="inline-flex items-center gap-1 truncate">
                <Wind className="w-3.5 h-3.5 shrink-0" />
                3D Streamlines
              </span>
              <span className="font-semibold">{windStreamlinesEnabled ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          {/* Red / Yellow / Green Zone List */}
          <div className="space-y-2">
            {zoneMetrics.map(({ zone, edgeDist, inside }) => {
              const toneClass =
                zone.zoneClass === 'RED'
                  ? 'text-rose-400'
                  : zone.zoneClass === 'YELLOW'
                  ? 'text-[#F59E0B]'
                  : 'text-[#10B981]';
              return (
                <div
                  key={zone.id}
                  className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                      <span className={toneClass}>{zone.zoneClass}</span> · {zone.name}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      ≤ {zone.ceilingM} m AGL
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <span className="truncate">{zone.regulationRef}</span>
                    <span
                      className={`whitespace-nowrap tabular-nums ${
                        zone.zoneClass === 'RED' && edgeDist < 12
                          ? 'text-rose-400 font-semibold'
                          : inside
                          ? 'text-[#10B981]'
                          : 'text-slate-400'
                      }`}
                    >
                      {inside ? 'INSIDE' : `${Math.max(0, edgeDist).toFixed(1)} m clr`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Action Row: CBF Red Zone Test + Range Toggle */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-mono">
            <span className="text-slate-500">CBF Repulsion: </span>
            <span className={redCbfActive ? 'text-rose-400 font-semibold' : 'text-[#10B981] font-semibold'}>
              {redCbfActive
                ? 'ACTIVE CLAMPING'
                : redZoneMetric
                ? `ARMED (${Math.max(0, redZoneMetric.edgeDist).toFixed(1)}m)`
                : 'ARMED'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                selectTestRange(
                  environment.testRange === 'CHALLAKERE_ATR' ? 'BENGALURU_URBAN' : 'CHALLAKERE_ATR'
                )
              }
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080E1B] hover:border-[#38BDF8] text-[11px] font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
            >
              Switch to {environment.testRange === 'CHALLAKERE_ATR' ? 'Bengaluru HAL' : 'Challakere ATR'}
            </button>
            <button
              type="button"
              onClick={probeDgcaRedZone}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-mono font-semibold whitespace-nowrap cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Test Red CBF
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

const DopCell: React.FC<{ label: string; value: string; good?: boolean; warn?: boolean }> = ({
  label,
  value,
  good,
  warn,
}) => (
  <div className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14]">
    <span className="block text-[10px] text-slate-500">{label}</span>
    <span
      className={`block mt-0.5 text-sm font-semibold ${
        warn
          ? 'text-rose-400'
          : good
          ? 'text-[#10B981]'
          : 'text-slate-900 dark:text-slate-100'
      }`}
    >
      {value}
    </span>
  </div>
);
