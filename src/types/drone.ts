export type ModuleId =
  | 'command-center'
  | 'digital-twin'
  | 'ai-control'
  | 'environment'
  | 'path-planning'
  | 'sensors'
  | 'analytics'
  | 'alerts'
  | 'history'
  | 'settings';

export type DroneFlightMode =
  | 'STANDBY'
  | 'TAKING_OFF'
  | 'HOVER'
  | 'MANUAL'
  | 'AUTONOMOUS'
  | 'RTL'
  | 'LANDING'
  | 'EMERGENCY_STOP';

export type WeatherCondition = 'Clear' | 'Windy' | 'Rain' | 'Fog' | 'Storm';
export type TimeOfDay = 'Dawn' | 'Noon' | 'Dusk' | 'Night';
export type CameraPreset = 'orbit' | 'chase' | 'top' | 'fpv';
export type UnitSystem = 'metric' | 'imperial';
export type ThemeMode = 'dark' | 'light';
export type AirframePreset = 'Quad-X4' | 'Hex-H6' | 'Cargo-Heavy';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface MotorTelemetry {
  id: string;
  label: string;
  rpm: number;
  throttlePct: number;
  tempC: number;
  currentA: number;
  status: 'Nominal' | 'Elevated' | 'Warning' | 'Fault';
}

export interface SensorReadings {
  gps: {
    lat: number;
    lon: number;
    altitudeM: number;
    satellites: number;
    hdop: number;
    signalDbm: number;
    status: 'Nominal' | 'Degraded' | 'Lost';
  };
  imu: {
    pitchDeg: number;
    rollDeg: number;
    yawDeg: number;
    status: 'Nominal' | 'Drifting' | 'Fault';
  };
  accelerometer: {
    ax: number;
    ay: number;
    az: number;
    magnitude: number;
    status: 'Nominal' | 'Drifting';
  };
  gyroscope: {
    gx: number;
    gy: number;
    gz: number;
    status: 'Nominal' | 'Drifting';
  };
  barometer: {
    pressureHpa: number;
    altitudeM: number;
    status: 'Nominal' | 'Drifting';
  };
  magnetometer: {
    mx: number;
    my: number;
    mz: number;
    headingDeg: number;
    status: 'Nominal' | 'Interference';
  };
  temperature: {
    ambientC: number;
    avionicsC: number;
    batteryC: number;
    status: 'Nominal' | 'Elevated';
  };
  battery: {
    percentage: number;
    voltageV: number;
    currentA: number;
    powerW: number;
    mahConsumed: number;
    estimatedMinutesLeft: number;
    status: 'Nominal' | 'Low' | 'Critical';
  };
}

export interface TelemetrySample {
  timestamp: number;
  timeLabel: string;
  altitudeM: number;
  horizontalSpeedMs: number;
  verticalSpeedMs: number;
  batteryPct: number;
  voltageV: number;
  powerW: number;
  motorAvgRpm: number;
  stabilityScore: number;
  efficiencyScore: number;
  sensorReliabilityPct: number;
  routeEfficiencyPct: number;
  pitchDeg: number;
  rollDeg: number;
  accelZ: number;
  gyroZ: number;
  baroHpa: number;
  magHeading: number;
  tempC: number;
  windMs: number;
  signalStrengthPct: number;
}

export interface Waypoint {
  id: string;
  label: string;
  x: number;
  z: number;
  altitudeM: number;
  speedMs: number;
  action: 'Flythrough' | 'Hover' | 'Scan' | 'Land';
}

export interface EnvironmentState {
  weather: WeatherCondition;
  timeOfDay: TimeOfDay;
  windSpeedMs: number;
  windDirectionDeg: number;
  rainIntensity: number; // 0 - 1
  fogDensity: number; // 0 - 1
  ambientTempC: number;
  showBuildings: boolean;
  showTrees: boolean;
  showObstacles: boolean;
  showLandingZones: boolean;
  showWindVectors: boolean;
}

export interface BuildingFootprint {
  id: string;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  category: 'Hangar' | 'Tower' | 'Research Lab' | 'Control Complex';
}

export interface ObstacleEntity {
  id: string;
  name: string;
  type: 'Radio Mast' | 'Crane Boom' | 'Power Pylon' | 'Restricted Zone';
  x: number;
  z: number;
  radius: number;
  height: number;
  severity: 'High' | 'Critical';
}

export interface LandingZoneEntity {
  id: string;
  name: string;
  code: string;
  x: number;
  z: number;
  radius: number;
  isPrimary: boolean;
}

export interface AIRecommendation {
  id: string;
  category: 'Battery' | 'Obstacle' | 'Weather' | 'Route' | 'Landing' | 'Autonomous';
  severity: 'info' | 'advisory' | 'warning' | 'critical';
  title: string;
  explanation: string;
  confidencePct: number;
  actionLabel?: string;
  actionType?: 'RTL' | 'CLIMB_SAFE' | 'OPTIMIZE_ROUTE' | 'REDUCE_SPEED' | 'LAND_NEAREST' | 'START_AUTO';
}

export interface AIDecisionSnapshot {
  collisionRiskPct: number;
  nearestObstacleName: string;
  nearestObstacleDistM: number;
  nearestLandingZoneName: string;
  nearestLandingZoneDistM: number;
  batteryRequiredToRtlPct: number;
  batteryMarginPct: number;
  weatherSafetyScore: number;
  recommendedCruiseSpeedMs: number;
  recommendedAltitudeM: number;
  recommendations: AIRecommendation[];
}

export type AlertCategory =
  | 'Low Battery'
  | 'GPS Loss'
  | 'High Wind'
  | 'Obstacle Warning'
  | 'Sensor Abnormality'
  | 'Comm Interruption';

export interface SystemAlert {
  id: string;
  category: AlertCategory;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  timestamp: number;
  acknowledged: boolean;
  active: boolean;
}

export interface FaultInjectionState {
  gpsLoss: boolean;
  commDrop: boolean;
  imuDrift: boolean;
  lowBatteryTest: boolean;
  motorImbalance: boolean;
}

export interface MissionRecord {
  id: string;
  name: string;
  dateIso: string;
  durationSec: number;
  distanceM: number;
  maxAltitudeM: number;
  batteryConsumedPct: number;
  avgSpeedMs: number;
  weather: WeatherCondition;
  status: 'Completed' | 'Returned Early' | 'Aborted';
  waypointsCount: number;
  notes: string;
}

export interface UserSettings {
  drone: {
    airframe: AirframePreset;
    maxHorizontalSpeedMs: number;
    maxAltitudeM: number;
    batteryCapacityMah: number;
    payloadKg: number;
  };
  simulation: {
    timeScale: number;
    windTurbulence: boolean;
    autoObstacleAvoidance: boolean;
    sensorNoise: boolean;
    telemetryRateHz: number;
  };
  sensors: {
    gpsMode: 'RTK-Precision' | 'Standard-GNSS' | 'Dual-Band';
    kalmanFilter: boolean;
    lidarRangeM: number;
  };
  units: UnitSystem;
  theme: ThemeMode;
  profile: {
    operatorName: string;
    role: string;
    institution: string;
    callsign: string;
  };
  backend: {
    expressApiUrl: string;
    pythonAiUrl: string;
    wsTelemetryUrl: string;
    transportMode: 'Local Simulation Engine' | 'WebSocket Ready (Standby)';
  };
}

export interface DroneState {
  mode: DroneFlightMode;
  armed: boolean;
  position: Vec3;
  velocity: Vec3;
  pitchDeg: number;
  rollDeg: number;
  yawDeg: number;
  horizontalSpeedMs: number;
  verticalSpeedMs: number;
  flightDurationSec: number;
  totalDistanceM: number;
  maxAltitudeReachedM: number;
  missionProgressPct: number;
  activeWaypointIndex: number;
  signalStrengthPct: number;
  motors: MotorTelemetry[];
  sensors: SensorReadings;
  trail: Vec3[];
}

export interface FlightControlInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  ascend: boolean;
  descend: boolean;
  yawLeft: boolean;
  yawRight: boolean;
}
