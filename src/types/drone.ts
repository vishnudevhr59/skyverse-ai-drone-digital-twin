export type ModuleId =
  | 'command-center'
  | 'digital-twin'
  | 'ai-control'
  | 'environment'
  | 'path-planning'
  | 'sensors'
  | 'analytics'
  | 'alerts'
  | 'vv-diagnostics'
  | 'history'
  | 'settings';

export type TestRangeId = 'CHALLAKERE_ATR' | 'BENGALURU_URBAN';
export type NavicFaultMode = 'NOMINAL' | 'JAMMING' | 'SPOOFING';
export type SwarmFormation = 'V_WEDGE' | 'ECHELON' | 'DIAMOND';
export type PathPlannerAlgorithm = 'DIRECT' | 'ASTAR' | 'RRT_STAR';

export type DroneFlightMode =
  | 'STANDBY'
  | 'TAKING_OFF'
  | 'HOVER'
  | 'MANUAL'
  | 'AUTONOMOUS'
  | 'TERRAIN_FOLLOW'
  | 'FDIR_RECOVERY'
  | 'RTL'
  | 'LANDING'
  | 'EMERGENCY_STOP';

export type TacticalFlightPreset =
  | 'HOVER'
  | 'WAYPOINT_SWARM'
  | 'TERRAIN_FOLLOW'
  | 'FDIR_RECOVERY';

export type WeatherCondition = 'Clear' | 'Windy' | 'Rain' | 'Fog' | 'Storm';
export type TimeOfDay = 'Dawn' | 'Noon' | 'Dusk' | 'Night';
export type CameraPreset = 'orbit' | 'chase' | 'top' | 'fpv';
export type UnitSystem = 'metric' | 'imperial';
export type ThemeMode = 'dark' | 'light';
export type AirframePreset = 'Quad-X4' | 'Fixed-Wing VTOL' | 'Hex-H6' | 'Cargo-Heavy';
export type IndianMissionPreset = 'QUAD_X_ISR' | 'MALE_HALE_RPAS' | 'MUM_T_SWARM';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SixDofState {
  phiDeg: number; // Roll φ
  thetaDeg: number; // Pitch θ
  psiDeg: number; // Yaw ψ
  pDegS: number; // Roll body rate p
  qDegS: number; // Pitch body rate q
  rDegS: number; // Yaw body rate r
  airspeedMs: number; // Va
  groundspeedMs: number; // Vg
  alphaDeg: number; // Angle of attack α
  betaDeg: number; // Sideslip β
}

export interface EKFInnovationState {
  posInnovationM: number; // Position residual norm (NavIC vs INS)
  velInnovationMs: number; // Velocity residual norm
  attInnovationDeg: number; // Attitude residual norm
  nisChiSquare: number; // Normalized Innovation Squared χ²
  nisThreshold: number; // Chi-square fault gate (9.21)
  fdirStatus: 'NOMINAL' | 'DETECTED' | 'ISOLATED_RECONFIGURED' | 'TRAJECTORY_REPLANNED';
  isolatedSubsystem: string;
  controlAllocationReconfigured: boolean;
  autonomousReplanCount: number;
  lastReplanNote: string;
}

export interface CbfSafetyState {
  shieldEnabled: boolean;
  activeOverride: boolean;
  barrierValueH: number; // h(x) = dist^2 - R_safe^2 (normalized m)
  gammaGain: number;
  nominalSpeedMs: number;
  clampedSpeedMs: number;
  clampedDeltaMs: number;
  nominalVec: { vx: number; vz: number };
  safeVec: { vx: number; vz: number };
  activeConstraint: string;
  interventionsCount: number;
}

export interface SwarmAgentState {
  id: string;
  callsign: string;
  role: 'Wingman-Port' | 'Wingman-Stbd';
  position: Vec3;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  separationM: number;
  corridorStatus: 'Clear' | 'Deconflicting';
  batteryPct: number;
}

export interface MotorTelemetry {
  id: string;
  label: string;
  rpm: number;
  pwmUs: number;
  throttlePct: number;
  efficiencyPct: number;
  allocatorBoostPct: number;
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
    navSource: 'NavIC NVS-03 + INS' | 'NavIC/IRNSS + INS' | 'CAIR VIO SLAM + INS' | 'INS Dead-Reckoning';
    status: 'Nominal' | 'Degraded' | 'Lost' | 'Spoofed';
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
  airspeedMs: number;
  verticalSpeedMs: number;
  alphaDeg: number;
  batteryPct: number;
  voltageV: number;
  currentA: number;
  powerW: number;
  motorAvgRpm: number;
  stabilityScore: number;
  efficiencyScore: number;
  sensorReliabilityPct: number;
  routeEfficiencyPct: number;
  pitchDeg: number;
  rollDeg: number;
  pDegS: number;
  qDegS: number;
  rDegS: number;
  accelZ: number;
  gyroZ: number;
  baroHpa: number;
  magHeading: number;
  tempC: number;
  windMs: number;
  signalStrengthPct: number;
  ekfPosResidualM: number;
  ekfVelResidualMs: number;
  ekfNisChiSq: number;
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
  testRange: TestRangeId;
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
  showWindStreamlines?: boolean;
  showDgcaAirspace?: boolean;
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

export interface TestRangeConfig {
  id: TestRangeId;
  name: string;
  shortName: string;
  agencyTag: string;
  originLat: number;
  originLon: number;
  elevationMsl: number;
  buildings: BuildingFootprint[];
  obstacles: ObstacleEntity[];
  landingZones: LandingZoneEntity[];
  defaultWaypoints: Waypoint[];
}

export interface AIRecommendation {
  id: string;
  category: 'Battery' | 'Obstacle' | 'Weather' | 'Route' | 'Landing' | 'Autonomous' | 'FDIR';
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
  navicFaultMode: NavicFaultMode;
  commDrop: boolean;
  imuDrift: boolean;
  lowBatteryTest: boolean;
  motorImbalance: boolean;
  rotorLossMotorIndex: number; // 0..3
  rotorEfficiencyLossPct: number; // 0..80
  rotorHealthPct: [number, number, number, number]; // Independent M1..M4 health (20..100%)
  crosswindShearMs: number; // 0..25
  payloadMassShiftKg: number; // -2.0..+2.0 kg longitudinal/lateral CG mass shift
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
    gpsMode: 'NavIC-RTK' | 'Dual-Band' | 'Standard-GNSS';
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
    transportMode: 'Local Simulation Engine' | 'STANAG 4586 / MAVLink 2.0 Ready';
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
  sixDof: SixDofState;
  ekf: EKFInnovationState;
  cbf: CbfSafetyState;
  swarmAgents: SwarmAgentState[];
  horizontalSpeedMs: number;
  verticalSpeedMs: number;
  flightDurationSec: number;
  totalDistanceM: number;
  maxAltitudeReachedM: number;
  missionProgressPct: number;
  activeWaypointIndex: number;
  signalStrengthPct: number;
  targetAltitudeM: number;
  allocatorConditionNumber: number;
  bemt: {
    advanceRatioJ: number;
    thrustCoeffCt: number;
    powerCoeffCp: number;
    propellerEfficiencyPct: number;
  };
  vioSlam: {
    active: boolean;
    trackedFeatures: number;
    driftRatePct: number;
    confidencePct: number;
  };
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

export interface GeminiAnalystReport {
  model: string;
  generatedAt: string;
  analysis: {
    readinessLevel: string;
    executiveSummary: string;
    stabilityMarginAssessment: {
      status: string;
      phaseMarginEstimateDeg: number;
      gainMarginEstimateDb: number;
      analysis: string;
    };
    actuatorAndPowerDiagnosis: {
      status: string;
      saturationRiskPct: number;
      analysis: string;
    };
    fdirAndKalmanAssessment: {
      navIntegrity: string;
      ekfInnovationVerdict: string;
      replanAdvisory: string;
    };
    recommendations: {
      priority: string;
      subsystem: string;
      action: string;
      rationale: string;
    }[];
  };
}
