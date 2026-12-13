import { NavicFaultMode, TestRangeId } from '../types/drone';

export type GpsFailoverMode = 'NOMINAL' | 'GPS_JAMMED_NAVIC_FAILOVER' | 'FULL_DENIED_INS';
export type DgcaZoneClass = 'RED' | 'YELLOW' | 'GREEN';

export interface DgcaAirspaceZone {
  id: string;
  name: string;
  zoneClass: DgcaZoneClass;
  regulationRef: string;
  shape: 'cylinder' | 'corridor';
  x: number;
  z: number;
  radius: number; // for cylinder
  width?: number; // for corridor
  length?: number; // for corridor
  rotationDeg?: number;
  floorM: number;
  ceilingM: number;
  cbfEnforced: boolean;
  description: string;
}

export interface NavicSatelliteTelemetry {
  id: string;
  prn: string;
  orbitType: 'GEO' | 'IGSO' | 'GSO-NVS';
  slotLonDeg: number;
  azimuthDeg: number;
  elevationDeg: number;
  l1Cn0DbHz: number;
  l5Cn0DbHz: number;
  sBandCn0DbHz: number;
  l1Available: boolean;
  clockSource: 'Indigenous Rb AFS (28nm ASIC)' | 'Rubidium AFS';
  usedInFix: boolean;
  status: 'LOCKED' | 'S-BAND ONLY' | 'JAMMED' | 'SPOOFED';
}

export interface NavicConstellationSnapshot {
  observerLabel: string;
  observerLat: number;
  observerLon: number;
  satellites: NavicSatelliteTelemetry[];
  lockedCount: number;
  pdop: number;
  hdop: number;
  vdop: number;
  avgL1Cn0: number;
  avgL5Cn0: number;
  avgSBandCn0: number;
  vioSlamActive: boolean;
  activeNavSolution: string;
}

export const DGCA_AIRSPACE_ZONES: Record<TestRangeId, DgcaAirspaceZone[]> = {
  BENGALURU_URBAN: [
    {
      id: 'dgca-blr-red-hal',
      name: 'HAL Bengaluru Airport Approach Funnel',
      zoneClass: 'RED',
      regulationRef: 'DGCA UAS Rules 2021 · 0–5 km Red Zone (VOBG)',
      shape: 'cylinder',
      x: -42,
      z: -4,
      radius: 17.5,
      floorM: 0,
      ceilingM: 58,
      cbfEnforced: true,
      description: 'Active military & test-flight runway funnel; mandatory CBF hard boundary repulsion.',
    },
    {
      id: 'dgca-blr-yellow-ctrl',
      name: 'HAL / BLR Outer Control Perimeter',
      zoneClass: 'YELLOW',
      regulationRef: 'DGCA Digital Sky · 5–12 km Yellow ATC Zone',
      shape: 'corridor',
      x: 34,
      z: -24,
      radius: 26,
      width: 34,
      length: 56,
      rotationDeg: -22,
      floorM: 0,
      ceilingM: 60,
      cbfEnforced: false,
      description: 'Controlled ATC permission corridor capped at 60 m (200 ft) AGL with NPNT token.',
    },
    {
      id: 'dgca-blr-green-cair',
      name: 'CV Raman Nagar / CAIR Green Test Box',
      zoneClass: 'GREEN',
      regulationRef: 'DGCA UAS Rules 2021 · Green Zone (≤ 120 m AGL)',
      shape: 'cylinder',
      x: 4,
      z: 6,
      radius: 56,
      floorM: 0,
      ceilingM: 120,
      cbfEnforced: false,
      description: 'Cleared DRDO CAIR/ADE urban autonomy trials envelope up to 400 ft AGL.',
    },
  ],
  CHALLAKERE_ATR: [
    {
      id: 'dgca-atr-red-core',
      name: 'ATR Restricted Radar & Ordnance Core',
      zoneClass: 'RED',
      regulationRef: 'DRDO ADE Range Safety · Permanent Red NFZ',
      shape: 'cylinder',
      x: -40,
      z: -2,
      radius: 16.5,
      floorM: 0,
      ceilingM: 55,
      cbfEnforced: true,
      description: 'High-power S-Band calibration & range safety exclusion volume with CBF clamping.',
    },
    {
      id: 'dgca-atr-yellow-corridor',
      name: 'DRDO Challakere ATR Tactical Runway Corridor',
      zoneClass: 'YELLOW',
      regulationRef: 'ADE Challakere ATR · Restricted Test Corridor',
      shape: 'corridor',
      x: 24,
      z: -12,
      radius: 28,
      width: 30,
      length: 76,
      rotationDeg: 14,
      floorM: 0,
      ceilingM: 90,
      cbfEnforced: false,
      description: 'Cleared BVLOS flight-test runway corridor for Rustom / Tapas / swarm digital twin trials.',
    },
    {
      id: 'dgca-atr-green-outer',
      name: 'Chitradurga Outer Telemetry Perimeter',
      zoneClass: 'GREEN',
      regulationRef: 'DGCA Digital Sky · Segregated Range Green Zone',
      shape: 'cylinder',
      x: 0,
      z: 0,
      radius: 62,
      floorM: 0,
      ceilingM: 120,
      cbfEnforced: false,
      description: 'Primary Challakere ATR test airspace supporting multi-UAV swarm formation maneuvers.',
    },
  ],
};

interface NavicOrbitalSeed {
  id: string;
  prn: string;
  orbitType: 'GEO' | 'IGSO' | 'GSO-NVS';
  slotLonDeg: number;
  baseAzDeg: number;
  baseElDeg: number;
  azAmpDeg: number;
  elAmpDeg: number;
  phaseRad: number;
  baseL1: number;
  baseL5: number;
  baseS: number;
  l1Available: boolean;
  clockSource: 'Indigenous Rb AFS (28nm ASIC)' | 'Rubidium AFS';
}

const NAVIC_SEEDS: NavicOrbitalSeed[] = [
  {
    id: 'IRNSS-1B',
    prn: 'I02',
    orbitType: 'IGSO',
    slotLonDeg: 55.0,
    baseAzDeg: 246,
    baseElDeg: 56,
    azAmpDeg: 14,
    elAmpDeg: 11,
    phaseRad: 0.4,
    baseL1: 0,
    baseL5: 44.8,
    baseS: 46.2,
    l1Available: false,
    clockSource: 'Rubidium AFS',
  },
  {
    id: 'IRNSS-1C',
    prn: 'I03',
    orbitType: 'GEO',
    slotLonDeg: 83.0,
    baseAzDeg: 158,
    baseElDeg: 74,
    azAmpDeg: 2.2,
    elAmpDeg: 1.8,
    phaseRad: 1.1,
    baseL1: 0,
    baseL5: 47.4,
    baseS: 48.6,
    l1Available: false,
    clockSource: 'Rubidium AFS',
  },
  {
    id: 'IRNSS-1D',
    prn: 'I04',
    orbitType: 'IGSO',
    slotLonDeg: 111.75,
    baseAzDeg: 102,
    baseElDeg: 47,
    azAmpDeg: 13,
    elAmpDeg: 12,
    phaseRad: 2.1,
    baseL1: 0,
    baseL5: 43.2,
    baseS: 44.7,
    l1Available: false,
    clockSource: 'Rubidium AFS',
  },
  {
    id: 'IRNSS-1E',
    prn: 'I05',
    orbitType: 'IGSO',
    slotLonDeg: 111.75,
    baseAzDeg: 64,
    baseElDeg: 42,
    azAmpDeg: 15,
    elAmpDeg: 10,
    phaseRad: 3.3,
    baseL1: 0,
    baseL5: 42.5,
    baseS: 44.1,
    l1Available: false,
    clockSource: 'Rubidium AFS',
  },
  {
    id: 'IRNSS-1F',
    prn: 'I06',
    orbitType: 'GEO',
    slotLonDeg: 32.5,
    baseAzDeg: 256,
    baseElDeg: 35,
    azAmpDeg: 2.0,
    elAmpDeg: 1.5,
    phaseRad: 4.0,
    baseL1: 0,
    baseL5: 41.6,
    baseS: 43.5,
    l1Available: false,
    clockSource: 'Rubidium AFS',
  },
  {
    id: 'IRNSS-1I',
    prn: 'I09',
    orbitType: 'IGSO',
    slotLonDeg: 55.0,
    baseAzDeg: 298,
    baseElDeg: 51,
    azAmpDeg: 14,
    elAmpDeg: 11,
    phaseRad: 5.5,
    baseL1: 0,
    baseL5: 45.1,
    baseS: 46.8,
    l1Available: false,
    clockSource: 'Rubidium AFS',
  },
  {
    id: 'NVS-01',
    prn: 'N01',
    orbitType: 'GSO-NVS',
    slotLonDeg: 129.5,
    baseAzDeg: 132,
    baseElDeg: 63,
    azAmpDeg: 3.5,
    elAmpDeg: 2.4,
    phaseRad: 0.9,
    baseL1: 47.6,
    baseL5: 48.2,
    baseS: 49.4,
    l1Available: true,
    clockSource: 'Indigenous Rb AFS (28nm ASIC)',
  },
  {
    id: 'NVS-02',
    prn: 'N02',
    orbitType: 'GSO-NVS',
    slotLonDeg: 111.75,
    baseAzDeg: 38,
    baseElDeg: 68,
    azAmpDeg: 4.2,
    elAmpDeg: 3.0,
    phaseRad: 2.6,
    baseL1: 48.1,
    baseL5: 48.7,
    baseS: 49.8,
    l1Available: true,
    clockSource: 'Indigenous Rb AFS (28nm ASIC)',
  },
  {
    id: 'NVS-03',
    prn: 'N03',
    orbitType: 'GSO-NVS',
    slotLonDeg: 83.0,
    baseAzDeg: 204,
    baseElDeg: 78,
    azAmpDeg: 2.8,
    elAmpDeg: 2.1,
    phaseRad: 4.4,
    baseL1: 49.2,
    baseL5: 49.6,
    baseS: 50.4,
    l1Available: true,
    clockSource: 'Indigenous Rb AFS (28nm ASIC)',
  },
];

export function computeNavicConstellation(
  simTimeSec: number,
  rangeId: TestRangeId,
  navicFaultMode: NavicFaultMode,
  failoverMode: GpsFailoverMode,
  weatherFogRainPenalty = 0
): NavicConstellationSnapshot {
  const isBlr = rangeId === 'BENGALURU_URBAN';
  const observerLat = isBlr ? 12.9716 : 14.3168;
  const observerLon = isBlr ? 77.5946 : 76.652;
  const observerLabel = isBlr ? 'Bengaluru (12.97°N, 77.59°E)' : 'DRDO Challakere ATR (14.31°N, 76.65°E)';

  const omega = 0.045;
  const isFullDenied = failoverMode === 'FULL_DENIED_INS' || navicFaultMode === 'JAMMING';
  const isSpoofed = navicFaultMode === 'SPOOFING';
  const isGpsJammedNavicOnly = failoverMode === 'GPS_JAMMED_NAVIC_FAILOVER' && !isFullDenied && !isSpoofed;

  const satellites: NavicSatelliteTelemetry[] = NAVIC_SEEDS.map((seed, idx) => {
    const theta = simTimeSec * omega + seed.phaseRad;
    const az = (seed.baseAzDeg + Math.sin(theta) * seed.azAmpDeg + (isBlr ? 0 : -1.4) + 360) % 360;
    const el = Math.max(
      14,
      Math.min(86, seed.baseElDeg + Math.cos(theta * 0.5) * seed.elAmpDeg + (isBlr ? 0 : 1.1))
    );

    const microRipple = Math.sin(simTimeSec * 0.7 + idx * 1.3) * 0.7;
    let l1Cn0 = seed.l1Available ? seed.baseL1 - weatherFogRainPenalty * 2.0 + microRipple : 0;
    let l5Cn0 = seed.baseL5 - weatherFogRainPenalty * 2.2 + microRipple;
    let sBandCn0 = seed.baseS - weatherFogRainPenalty * 1.4 + microRipple * 0.8;
    let status: NavicSatelliteTelemetry['status'] = 'LOCKED';
    let usedInFix = true;

    if (isFullDenied) {
      l1Cn0 = seed.l1Available ? Math.max(10, 14 + microRipple * 2.0) : 0;
      l5Cn0 = Math.max(12, 17 + microRipple * 2.5);
      sBandCn0 = Math.max(14, 21 + microRipple * 2.0);
      status = 'JAMMED';
      usedInFix = false;
    } else if (isSpoofed) {
      l1Cn0 = seed.l1Available ? Math.min(54, seed.baseL1 + 5.2 + microRipple) : 0;
      l5Cn0 = Math.min(54, seed.baseL5 + 4.5 + microRipple);
      sBandCn0 = Math.max(24, seed.baseS - 11.5);
      status = 'SPOOFED';
      usedInFix = false;
    } else if (isGpsJammedNavicOnly) {
      l1Cn0 = seed.l1Available ? Math.max(16, seed.baseL1 - 19.0 + microRipple) : 0;
      l5Cn0 = Math.max(19, seed.baseL5 - 16.5 + microRipple);
      sBandCn0 = Math.max(38, seed.baseS - 1.8 + microRipple * 0.7);
      status = 'S-BAND ONLY';
      usedInFix = sBandCn0 >= 36;
    }

    return {
      id: seed.id,
      prn: seed.prn,
      orbitType: seed.orbitType,
      slotLonDeg: seed.slotLonDeg,
      azimuthDeg: Number(az.toFixed(1)),
      elevationDeg: Number(el.toFixed(1)),
      l1Cn0DbHz: Number(l1Cn0.toFixed(1)),
      l5Cn0DbHz: Number(l5Cn0.toFixed(1)),
      sBandCn0DbHz: Number(sBandCn0.toFixed(1)),
      l1Available: seed.l1Available,
      clockSource: seed.clockSource,
      usedInFix,
      status,
    };
  });

  const locked = satellites.filter((s) => s.usedInFix);
  const lockedCount = locked.length;

  let hdop = 5.4;
  let vdop = 7.2;
  let pdop = 9.0;
  if (lockedCount >= 4) {
    const meanEl = locked.reduce((acc, s) => acc + s.elevationDeg, 0) / lockedCount;
    const geomSpread = Math.min(1, lockedCount / 9);
    hdop = Number((0.64 + (1 - geomSpread) * 0.85 + (isGpsJammedNavicOnly ? 0.25 : 0)).toFixed(2));
    vdop = Number((1.08 + (1 - meanEl / 90) * 0.82 + (isGpsJammedNavicOnly ? 0.31 : 0)).toFixed(2));
    pdop = Number(Math.hypot(hdop, vdop).toFixed(2));
  }

  const l1Sats = satellites.filter((s) => s.l1Available);
  const avgL1Cn0 = Number(
    (l1Sats.reduce((acc, s) => acc + s.l1Cn0DbHz, 0) / Math.max(1, l1Sats.length)).toFixed(1)
  );
  const avgL5Cn0 = Number(
    (satellites.reduce((acc, s) => acc + s.l5Cn0DbHz, 0) / satellites.length).toFixed(1)
  );
  const avgSBandCn0 = Number(
    (satellites.reduce((acc, s) => acc + s.sBandCn0DbHz, 0) / satellites.length).toFixed(1)
  );

  const vioSlamActive = isFullDenied || isSpoofed;

  const activeNavSolution = isFullDenied
    ? 'CAIR VIO SLAM + INS (GPS-Denied Canyon Failover)'
    : isSpoofed
    ? 'NavIC Spoof Rejected (χ²) → CAIR VIO SLAM Lock'
    : isGpsJammedNavicOnly
    ? 'NavIC 28nm ASIC S-Band (2492 MHz) Anti-Jam Lock'
    : 'ISRO NVS-03 28nm ASIC · L1+L5+S Triple-Band RTK';

  return {
    observerLabel,
    observerLat,
    observerLon,
    satellites,
    lockedCount,
    pdop,
    hdop,
    vdop,
    avgL1Cn0,
    avgL5Cn0,
    avgSBandCn0,
    vioSlamActive,
    activeNavSolution,
  };
}

export interface MosdacWindLayerPoint {
  altitudeM: number;
  bengaluruWindMs: number;
  challakereWindMs: number;
  liveUavWindMs: number;
  turbulenceIntensityPct: number;
}

export function generateMosdacBoundaryLayerProfile(
  baseSurfaceWindMs: number,
  crosswindShearMs: number
): MosdacWindLayerPoint[] {
  const altitudes = [10, 25, 50, 100, 200, 400, 750, 1100, 1500];
  return altitudes.map((alt) => {
    // Atmospheric boundary layer power law v(z) = v_ref * (z / z_ref)^alpha
    const blrAlpha = 0.24; // urban canopy roughness
    const atrAlpha = 0.16; // semi-arid Chitradurga plateau
    const blrWind = Number((4.4 * Math.pow(alt / 10, blrAlpha)).toFixed(1));
    const atrWind = Number((6.2 * Math.pow(alt / 10, atrAlpha)).toFixed(1));
    const liveWind = Number(
      (Math.max(1.2, baseSurfaceWindMs) * Math.pow(alt / 10, 0.19) + (alt >= 25 ? crosswindShearMs * 0.45 : 0)).toFixed(1)
    );
    const turbPct = Number(Math.max(6, Math.min(42, 24 * Math.pow(10 / alt, 0.22) + crosswindShearMs * 0.7)).toFixed(1));
    return {
      altitudeM: alt,
      bengaluruWindMs: blrWind,
      challakereWindMs: atrWind,
      liveUavWindMs: liveWind,
      turbulenceIntensityPct: turbPct,
    };
  });
}

export interface BhuvanTerrainProfilePoint {
  distM: number;
  groundMslM: number;
  canopyTopM: number;
  safeAglCeilingM: number;
}

export function generateBhuvanDemSlice(rangeId: TestRangeId, uavAglM: number): BhuvanTerrainProfilePoint[] {
  const baseMsl = rangeId === 'BENGALURU_URBAN' ? 920 : 610;
  const pts: BhuvanTerrainProfilePoint[] = [];
  for (let d = -60; d <= 60; d += 12) {
    const undulation =
      rangeId === 'BENGALURU_URBAN'
        ? Math.sin(d * 0.06) * 5.2 + Math.cos(d * 0.11) * 3.1
        : Math.sin(d * 0.045) * 3.4 + Math.cos(d * 0.08) * 1.8;
    const urbanSpike =
      rangeId === 'BENGALURU_URBAN' && (Math.abs(d - 24) < 10 || Math.abs(d + 36) < 10)
        ? 26
        : rangeId === 'CHALLAKERE_ATR' && Math.abs(d + 12) < 10
        ? 18
        : 4;
    const groundMsl = Number((baseMsl + undulation).toFixed(1));
    pts.push({
      distM: d,
      groundMslM: groundMsl,
      canopyTopM: Number((groundMsl + urbanSpike).toFixed(1)),
      safeAglCeilingM: Number((groundMsl + Math.max(15, uavAglM)).toFixed(1)),
    });
  }
  return pts;
}
