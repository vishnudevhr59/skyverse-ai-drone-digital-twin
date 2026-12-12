import {
  BuildingFootprint,
  EnvironmentState,
  LandingZoneEntity,
  MissionRecord,
  ObstacleEntity,
  UserSettings,
  Waypoint,
} from '../types/drone';

// Aerospace test range origin coordinates (simulated Pasadena aerospace corridor)
export const ORIGIN_LAT = 34.1478;
export const ORIGIN_LON = -118.1445;

// World spatial bounds (meters from center origin)
export const WORLD_RADIUS_M = 120;

export const BUILDINGS: BuildingFootprint[] = [
  {
    id: 'bldg-hq',
    name: 'Mission Control Complex',
    x: -36,
    z: -28,
    width: 18,
    depth: 14,
    height: 16,
    category: 'Control Complex',
  },
  {
    id: 'bldg-hangar-1',
    name: 'UAV Hangar Alpha',
    x: -38,
    z: 18,
    width: 22,
    depth: 14,
    height: 10,
    category: 'Hangar',
  },
  {
    id: 'bldg-lab-north',
    name: 'Autonomous Robotics Lab',
    x: 28,
    z: -34,
    width: 16,
    depth: 16,
    height: 22,
    category: 'Research Lab',
  },
  {
    id: 'bldg-tower-east',
    name: 'Telemetry Spire East',
    x: 44,
    z: 6,
    width: 12,
    depth: 12,
    height: 30,
    category: 'Tower',
  },
  {
    id: 'bldg-hangar-2',
    name: 'Propulsion Test Bay',
    x: 26,
    z: 36,
    width: 20,
    depth: 12,
    height: 11,
    category: 'Hangar',
  },
  {
    id: 'bldg-substation',
    name: 'Avionics Calibration Wing',
    x: -10,
    z: -48,
    width: 16,
    depth: 10,
    height: 13,
    category: 'Research Lab',
  },
  {
    id: 'bldg-tower-sw',
    name: 'Atmospheric Observatory',
    x: -48,
    z: 44,
    width: 11,
    depth: 11,
    height: 25,
    category: 'Tower',
  },
];

export const OBSTACLES: ObstacleEntity[] = [
  {
    id: 'obs-mast-1',
    name: 'S-Band Telemetry Mast',
    type: 'Radio Mast',
    x: 16,
    z: -14,
    radius: 3.5,
    height: 34,
    severity: 'Critical',
  },
  {
    id: 'obs-crane-1',
    name: 'Gantry Crane North',
    type: 'Crane Boom',
    x: -18,
    z: 34,
    radius: 6,
    height: 28,
    severity: 'High',
  },
  {
    id: 'obs-pylon-1',
    name: 'High-Voltage Pylon East',
    type: 'Power Pylon',
    x: 54,
    z: -24,
    radius: 4.5,
    height: 26,
    severity: 'High',
  },
  {
    id: 'obs-nfz-1',
    name: 'Radar Calibration Zone (NFZ)',
    type: 'Restricted Zone',
    x: -44,
    z: -4,
    radius: 10,
    height: 40,
    severity: 'Critical',
  },
];

export const LANDING_ZONES: LandingZoneEntity[] = [
  {
    id: 'lz-alpha',
    name: 'LZ-Alpha Primary Pad',
    code: 'LZ-A',
    x: 0,
    z: 0,
    radius: 6.5,
    isPrimary: true,
  },
  {
    id: 'lz-bravo',
    name: 'LZ-Bravo North Field',
    code: 'LZ-B',
    x: 6,
    z: -42,
    radius: 5.5,
    isPrimary: false,
  },
  {
    id: 'lz-charlie',
    name: 'LZ-Charlie South Apron',
    code: 'LZ-C',
    x: 12,
    z: 48,
    radius: 5.5,
    isPrimary: false,
  },
];

// Deterministic seeded tree coordinates for InstancedMesh rendering
export interface TreeCoord {
  x: number;
  z: number;
  scale: number;
  tint: number;
}

export const TREES: TreeCoord[] = [
  { x: -64, z: -48, scale: 1.1, tint: 0.94 },
  { x: -58, z: -56, scale: 0.92, tint: 1.04 },
  { x: -72, z: -30, scale: 1.15, tint: 0.9 },
  { x: -66, z: -14, scale: 0.95, tint: 1.02 },
  { x: -70, z: 8, scale: 1.08, tint: 0.96 },
  { x: -64, z: 28, scale: 1.02, tint: 1.05 },
  { x: -74, z: 46, scale: 1.12, tint: 0.92 },
  { x: -56, z: 62, scale: 0.9, tint: 1.0 },
  { x: -34, z: 64, scale: 1.05, tint: 0.95 },
  { x: -12, z: 66, scale: 1.14, tint: 1.03 },
  { x: 34, z: 62, scale: 0.98, tint: 0.94 },
  { x: 54, z: 54, scale: 1.1, tint: 1.06 },
  { x: 64, z: 36, scale: 0.94, tint: 0.91 },
  { x: 68, z: 18, scale: 1.06, tint: 1.01 },
  { x: 70, z: -6, scale: 1.12, tint: 0.95 },
  { x: 68, z: -38, scale: 0.9, tint: 1.04 },
  { x: 56, z: -56, scale: 1.08, tint: 0.93 },
  { x: 38, z: -62, scale: 1.0, tint: 1.02 },
  { x: 18, z: -66, scale: 1.15, tint: 0.97 },
  { x: -24, z: -64, scale: 0.96, tint: 1.05 },
  { x: -46, z: -60, scale: 1.04, tint: 0.92 },
  { x: -16, z: -20, scale: 0.88, tint: 1.01 },
  { x: -20, z: -12, scale: 0.92, tint: 0.96 },
  { x: 24, z: 14, scale: 0.9, tint: 1.03 },
  { x: 32, z: 20, scale: 0.96, tint: 0.95 },
  { x: -28, z: 46, scale: 1.0, tint: 0.98 },
  { x: 46, z: 36, scale: 1.06, tint: 0.93 },
  { x: 48, z: -42, scale: 0.94, tint: 1.02 },
  { x: -58, z: -34, scale: 1.09, tint: 0.91 },
  { x: 62, z: -16, scale: 1.03, tint: 1.0 },
  { x: 2, z: 68, scale: 1.07, tint: 0.96 },
  { x: -6, z: -68, scale: 1.01, tint: 1.04 },
];

export const DEFAULT_WAYPOINTS: Waypoint[] = [
  {
    id: 'wp-1',
    label: 'WP-01 Launch Ascent',
    x: 0,
    z: -16,
    altitudeM: 18,
    speedMs: 8,
    action: 'Flythrough',
  },
  {
    id: 'wp-2',
    label: 'WP-02 North Lab Survey',
    x: 12,
    z: -36,
    altitudeM: 28,
    speedMs: 7,
    action: 'Scan',
  },
  {
    id: 'wp-3',
    label: 'WP-03 East Corridor',
    x: 32,
    z: -10,
    altitudeM: 34,
    speedMs: 9,
    action: 'Flythrough',
  },
  {
    id: 'wp-4',
    label: 'WP-04 South Apron Check',
    x: 14,
    z: 26,
    altitudeM: 22,
    speedMs: 7,
    action: 'Hover',
  },
  {
    id: 'wp-5',
    label: 'WP-05 Return LZ-Alpha',
    x: 0,
    z: 0,
    altitudeM: 10,
    speedMs: 5,
    action: 'Land',
  },
];

export const DEFAULT_ENVIRONMENT: EnvironmentState = {
  weather: 'Clear',
  timeOfDay: 'Dusk',
  windSpeedMs: 4.2,
  windDirectionDeg: 245,
  rainIntensity: 0,
  fogDensity: 0.14,
  ambientTempC: 21.5,
  showBuildings: true,
  showTrees: true,
  showObstacles: true,
  showLandingZones: true,
  showWindVectors: true,
};

export const DEFAULT_SETTINGS: UserSettings = {
  drone: {
    airframe: 'Quad-X4',
    maxHorizontalSpeedMs: 16,
    maxAltitudeM: 120,
    batteryCapacityMah: 6200,
    payloadKg: 1.2,
  },
  simulation: {
    timeScale: 1,
    windTurbulence: true,
    autoObstacleAvoidance: true,
    sensorNoise: true,
    telemetryRateHz: 10,
  },
  sensors: {
    gpsMode: 'RTK-Precision',
    kalmanFilter: true,
    lidarRangeM: 35,
  },
  units: 'metric',
  theme: 'dark',
  profile: {
    operatorName: 'Dr. Elena Vance',
    role: 'Autonomous Systems Lead',
    institution: 'Aerospace Robotics Lab',
    callsign: 'SKY-01',
  },
  backend: {
    expressApiUrl: 'http://localhost:3000/api/v1',
    pythonAiUrl: 'http://localhost:8000/ai-inference',
    wsTelemetryUrl: 'ws://localhost:3000/ws/telemetry',
    transportMode: 'Local Simulation Engine',
  },
};

export const INITIAL_MISSION_HISTORY: MissionRecord[] = [
  {
    id: 'msn-1042',
    name: 'Perimeter LiDAR Calibration Run',
    dateIso: '2026-12-10T14:22:00Z',
    durationSec: 412,
    distanceM: 1280,
    maxAltitudeM: 42.5,
    batteryConsumedPct: 28.4,
    avgSpeedMs: 7.4,
    weather: 'Clear',
    status: 'Completed',
    waypointsCount: 6,
    notes: 'Nominal RTK lock throughout full 6-waypoint loop.',
  },
  {
    id: 'msn-1041',
    name: 'Crosswind Stability Stress Test',
    dateIso: '2026-12-09T11:05:00Z',
    durationSec: 295,
    distanceM: 840,
    maxAltitudeM: 35.0,
    batteryConsumedPct: 34.1,
    avgSpeedMs: 6.2,
    weather: 'Windy',
    status: 'Completed',
    waypointsCount: 5,
    notes: 'PID attitude hold maintained under 13.5 m/s gusting.',
  },
  {
    id: 'msn-1040',
    name: 'Obstacle Avoidance Corridor Trial',
    dateIso: '2026-12-08T16:40:00Z',
    durationSec: 238,
    distanceM: 690,
    maxAltitudeM: 29.8,
    batteryConsumedPct: 22.7,
    avgSpeedMs: 5.9,
    weather: 'Fog',
    status: 'Completed',
    waypointsCount: 4,
    notes: 'Simulated AI repulsor steered 7.2 m clear of Telemetry Mast.',
  },
  {
    id: 'msn-1039',
    name: 'Storm Front Battery Margin Study',
    dateIso: '2026-12-07T09:15:00Z',
    durationSec: 184,
    distanceM: 510,
    maxAltitudeM: 24.0,
    batteryConsumedPct: 41.2,
    avgSpeedMs: 4.8,
    weather: 'Storm',
    status: 'Returned Early',
    waypointsCount: 5,
    notes: 'Triggered automated RTL advisory at 32% reserve threshold.',
  },
  {
    id: 'msn-1038',
    name: 'Thermal Structural Roof Inspection',
    dateIso: '2026-12-06T18:10:00Z',
    durationSec: 365,
    distanceM: 1095,
    maxAltitudeM: 38.2,
    batteryConsumedPct: 26.8,
    avgSpeedMs: 6.8,
    weather: 'Rain',
    status: 'Completed',
    waypointsCount: 5,
    notes: 'Completed thermal sweep over Hangar Alpha & Research Lab.',
  },
];

export function worldToGps(x: number, z: number): { lat: number; lon: number } {
  // Approximate conversion: 1 deg lat = 111,111 m; 1 deg lon = 111,111 * cos(lat) m
  const lat = ORIGIN_LAT - z / 111111;
  const lon = ORIGIN_LON + x / (111111 * Math.cos((ORIGIN_LAT * Math.PI) / 180));
  return { lat, lon };
}
