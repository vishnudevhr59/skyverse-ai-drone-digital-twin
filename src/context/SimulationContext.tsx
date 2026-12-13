import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_ENVIRONMENT,
  DEFAULT_SETTINGS,
  getRangeConfig,
  INITIAL_MISSION_HISTORY,
} from '../data/worldEnvironment';
import { DGCA_AIRSPACE_ZONES, GpsFailoverMode } from '../data/indianAerospaceData';
import { computeAIDecisions, optimizeWaypointsAI } from '../engine/aiDecisionEngine';
import {
  createInitialDroneState,
  createSeedTelemetrySeries,
  stepDronePhysics,
} from '../engine/flightPhysics';
import { PlannerOutput, planTacticalRoute } from '../engine/pathPlanner';
import {
  AIDecisionSnapshot,
  AlertCategory,
  CameraPreset,
  DroneState,
  EnvironmentState,
  FaultInjectionState,
  FlightControlInput,
  IndianMissionPreset,
  MissionRecord,
  ModuleId,
  NavicFaultMode,
  PathPlannerAlgorithm,
  SwarmFormation,
  SystemAlert,
  TacticalFlightPreset,
  TelemetrySample,
  TestRangeId,
  UserSettings,
  Waypoint,
  WeatherCondition,
} from '../types/drone';

const STORAGE_KEYS = {
  SETTINGS: 'skyverse_ai_settings_v2',
  HISTORY: 'skyverse_ai_history_v2',
  WAYPOINTS: 'skyverse_ai_waypoints_v2',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const INITIAL_FAULTS: FaultInjectionState = {
  gpsLoss: false,
  navicFaultMode: 'NOMINAL',
  commDrop: false,
  imuDrift: false,
  lowBatteryTest: false,
  motorImbalance: false,
  rotorLossMotorIndex: 1,
  rotorEfficiencyLossPct: 0,
  rotorHealthPct: [100, 100, 100, 100],
  crosswindShearMs: 0,
  payloadMassShiftKg: 0,
};

interface SimulationContextValue {
  activeModule: ModuleId;
  setActiveModule: (id: ModuleId) => void;
  missionId: string;
  setMissionId: (id: string) => void;
  splashVisible: boolean;
  setSplashVisible: (visible: boolean) => void;
  analystOpen: boolean;
  setAnalystOpen: (open: boolean) => void;
  aeroDrawerOpen: boolean;
  setAeroDrawerOpen: (open: boolean) => void;
  spaceResourcesOpen: boolean;
  setSpaceResourcesOpen: (open: boolean) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  pipGimbalVisible: boolean;
  setPipGimbalVisible: (visible: boolean) => void;
  windStreamlinesEnabled: boolean;
  setWindStreamlinesEnabled: (enabled: boolean) => void;
  windStreamlinesEnabledRef: React.MutableRefObject<boolean>;
  dgcaAirspaceEnabled: boolean;
  setDgcaAirspaceEnabled: (enabled: boolean) => void;
  dgcaAirspaceEnabledRef: React.MutableRefObject<boolean>;
  gpsFailoverMode: GpsFailoverMode;
  setGpsFailoverMode: (mode: GpsFailoverMode) => void;
  probeDgcaRedZone: () => void;
  cbfShieldEnabled: boolean;
  setCbfShieldEnabled: (enabled: boolean) => void;
  triggerAggressiveCbfProbe: () => void;
  packetDropRatePct: number;
  setPacketDropRatePct: (pct: number) => void;
  pendingAnalystPrompt: string | null;
  openAnalystWithPrompt: (prompt: string) => void;
  clearPendingAnalystPrompt: () => void;
  activeTacticalPreset: TacticalFlightPreset;
  engageTacticalMode: (preset: TacticalFlightPreset) => void;
  targetAltitudeM: number;
  setTargetAltitudeM: (altM: number) => void;
  airframeMode: 'QUAD_X' | 'FIXED_WING_VTOL';
  setAirframeMode: (mode: 'QUAD_X' | 'FIXED_WING_VTOL') => void;
  airframeModeRef: React.MutableRefObject<'QUAD_X' | 'FIXED_WING_VTOL'>;
  indianMissionPreset: IndianMissionPreset;
  selectIndianMissionPreset: (preset: IndianMissionPreset) => void;
  wireframeTerrain: boolean;
  setWireframeTerrain: (enabled: boolean) => void;
  wireframeTerrainRef: React.MutableRefObject<boolean>;

  drone: DroneState;
  droneRef: React.MutableRefObject<DroneState>;
  environment: EnvironmentState;
  environmentRef: React.MutableRefObject<EnvironmentState>;
  waypoints: Waypoint[];
  waypointsRef: React.MutableRefObject<Waypoint[]>;
  plannedRoute: PlannerOutput;
  plannedWaypointsRef: React.MutableRefObject<Waypoint[]>;

  // Swarm & Path-Planning (CAIR)
  swarmEnabled: boolean;
  setSwarmEnabled: (enabled: boolean) => void;
  swarmEnabledRef: React.MutableRefObject<boolean>;
  swarmFormation: SwarmFormation;
  setSwarmFormation: (formation: SwarmFormation) => void;
  plannerAlgorithm: PathPlannerAlgorithm;
  setPlannerAlgorithm: (algo: PathPlannerAlgorithm) => void;
  geofenceBufferM: number;
  setGeofenceBufferM: (m: number) => void;
  showCorridors: boolean;
  setShowCorridors: (show: boolean) => void;
  showCorridorsRef: React.MutableRefObject<boolean>;

  settings: UserSettings;
  aiSnapshot: AIDecisionSnapshot;
  telemetryHistory: TelemetrySample[];
  alerts: SystemAlert[];
  faults: FaultInjectionState;
  missionHistory: MissionRecord[];
  cameraPreset: CameraPreset;
  setCameraPreset: (preset: CameraPreset) => void;
  simulationPaused: boolean;
  setSimulationPaused: (paused: boolean) => void;
  statusBanner: string | null;
  clearStatusBanner: () => void;

  // Test Range & Mission Control
  selectTestRange: (rangeId: TestRangeId) => void;

  // Drone Flight Commands
  takeoff: () => void;
  land: () => void;
  returnToLaunch: (zoneId?: string) => void;
  emergencyStop: () => void;
  resetSimulation: () => void;
  startAutonomousMission: (missionName?: string) => void;
  setControlInput: (key: keyof FlightControlInput, pressed: boolean) => void;
  nudgeDrone: (direction: keyof FlightControlInput) => void;
  executeAIAction: (actionType: NonNullable<AIDecisionSnapshot['recommendations'][number]['actionType']>) => void;

  // Environment Controls
  updateEnvironment: (partial: Partial<EnvironmentState>) => void;
  applyWeatherPreset: (weather: WeatherCondition) => void;

  // Waypoint Controls
  addWaypoint: (wp: Omit<Waypoint, 'id'>) => void;
  updateWaypoint: (id: string, partial: Partial<Waypoint>) => void;
  deleteWaypoint: (id: string) => void;
  resetWaypoints: () => void;
  optimizeWaypoints: () => void;
  applyPlannedPathToMission: () => void;

  // FDIR & Fault Injection
  toggleFault: (fault: 'gpsLoss' | 'commDrop' | 'imuDrift' | 'lowBatteryTest' | 'motorImbalance') => void;
  setRotorEfficiencyLoss: (motorIdx: number, lossPct: number) => void;
  setIndividualRotorHealth: (motorIdx: number, healthPct: number) => void;
  setNavicFaultMode: (mode: NavicFaultMode) => void;
  setCrosswindShear: (shearMs: number) => void;
  setPayloadMassShift: (kg: number) => void;
  triggerFdirAutonomousReplan: (reason?: string) => void;
  clearAllFaults: () => void;
  acknowledgeAlert: (id: string) => void;
  acknowledgeAllAlerts: () => void;
  clearResolvedAlerts: () => void;

  // History
  saveCurrentFlightToHistory: (customName?: string, status?: MissionRecord['status']) => void;
  deleteMissionRecord: (id: string) => void;
  resetMissionHistory: () => void;

  // Settings
  updateSettings: (updater: (prev: UserSettings) => UserSettings) => void;
  resetSettings: () => void;
}

const SimulationContext = createContext<SimulationContextValue | null>(null);

export function SimulationProvider({ children }: { children: React.ReactNode }) {
  const [activeModule, setActiveModule] = useState<ModuleId>('command-center');
  const [missionId, setMissionId] = useState<string>('ADE-UAV-DT-04');
  const [splashVisible, setSplashVisible] = useState<boolean>(true);
  const [analystOpen, setAnalystOpenState] = useState<boolean>(false);
  const [aeroDrawerOpen, setAeroDrawerOpenState] = useState<boolean>(false);
  const [spaceResourcesOpen, setSpaceResourcesOpenState] = useState<boolean>(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [pipGimbalVisible, setPipGimbalVisible] = useState<boolean>(true);
  const [windStreamlinesEnabled, setWindStreamlinesEnabled] = useState<boolean>(true);
  const [dgcaAirspaceEnabled, setDgcaAirspaceEnabled] = useState<boolean>(true);
  const [gpsFailoverMode, setGpsFailoverModeState] = useState<GpsFailoverMode>('NOMINAL');
  const [cbfShieldEnabled, setCbfShieldEnabled] = useState<boolean>(true);
  const [packetDropRatePct, setPacketDropRatePct] = useState<number>(0);
  const [pendingAnalystPrompt, setPendingAnalystPrompt] = useState<string | null>(null);
  const [activeTacticalPreset, setActiveTacticalPreset] = useState<TacticalFlightPreset>('HOVER');
  const [targetAltitudeM, setTargetAltitudeMState] = useState<number>(16);
  const [airframeMode, setAirframeMode] = useState<'QUAD_X' | 'FIXED_WING_VTOL'>('QUAD_X');
  const [indianMissionPreset, setIndianMissionPreset] = useState<IndianMissionPreset>('MUM_T_SWARM');
  const [wireframeTerrain, setWireframeTerrain] = useState<boolean>(false);

  const setAnalystOpen = useCallback((open: boolean) => {
    setAnalystOpenState(open);
    if (open) {
      setAeroDrawerOpenState(false);
      setSpaceResourcesOpenState(false);
    }
  }, []);

  const setAeroDrawerOpen = useCallback((open: boolean) => {
    setAeroDrawerOpenState(open);
    if (open) {
      setAnalystOpenState(false);
      setSpaceResourcesOpenState(false);
    }
  }, []);

  const setSpaceResourcesOpen = useCallback((open: boolean) => {
    setSpaceResourcesOpenState(open);
    if (open) {
      setAnalystOpenState(false);
      setAeroDrawerOpenState(false);
    }
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for Next-Gen Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const [environment, setEnvironment] = useState<EnvironmentState>(DEFAULT_ENVIRONMENT);
  const [drone, setDrone] = useState<DroneState>(() => createInitialDroneState(DEFAULT_ENVIRONMENT.testRange));
  const [waypoints, setWaypoints] = useState<Waypoint[]>(() =>
    loadJson<Waypoint[]>(STORAGE_KEYS.WAYPOINTS, getRangeConfig(DEFAULT_ENVIRONMENT.testRange).defaultWaypoints)
  );
  const [settings, setSettings] = useState<UserSettings>(() => {
    const saved = loadJson<Partial<UserSettings>>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      drone: { ...DEFAULT_SETTINGS.drone, ...(saved.drone ?? {}) },
      simulation: { ...DEFAULT_SETTINGS.simulation, ...(saved.simulation ?? {}) },
      sensors: { ...DEFAULT_SETTINGS.sensors, ...(saved.sensors ?? {}) },
      profile: { ...DEFAULT_SETTINGS.profile, ...(saved.profile ?? {}) },
      backend: { ...DEFAULT_SETTINGS.backend, ...(saved.backend ?? {}) },
    };
  });
  const [missionHistory, setMissionHistory] = useState<MissionRecord[]>(() =>
    loadJson<MissionRecord[]>(STORAGE_KEYS.HISTORY, INITIAL_MISSION_HISTORY)
  );
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetrySample[]>(() => createSeedTelemetrySeries());
  const [alerts, setAlerts] = useState<SystemAlert[]>([
    {
      id: 'alt-init-1',
      category: 'Obstacle Warning',
      severity: 'info',
      title: 'ADE-UAV-DT-04 Digital Twin Ready',
      message: 'Challakere ATR airspace, NavIC/IRNSS + INS EKF, and STANAG 4586 link initialized.',
      timestamp: Date.now() - 8000,
      acknowledged: true,
      active: false,
    },
  ]);
  const [faults, setFaults] = useState<FaultInjectionState>(INITIAL_FAULTS);
  const [swarmEnabled, setSwarmEnabled] = useState<boolean>(true);
  const [swarmFormation, setSwarmFormation] = useState<SwarmFormation>('V_WEDGE');
  const [plannerAlgorithm, setPlannerAlgorithm] = useState<PathPlannerAlgorithm>('ASTAR');
  const [geofenceBufferM, setGeofenceBufferM] = useState<number>(6);
  const [showCorridors, setShowCorridors] = useState<boolean>(true);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('orbit');
  const [simulationPaused, setSimulationPaused] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const plannedRoute = useMemo(() => {
    const range = getRangeConfig(environment.testRange);
    return planTacticalRoute(
      plannerAlgorithm,
      { x: 0, z: 0 },
      waypoints,
      range.buildings,
      range.obstacles,
      geofenceBufferM
    );
  }, [environment.testRange, geofenceBufferM, plannerAlgorithm, waypoints]);

  // Refs for zero-teardown Three.js canvas & 20Hz physics
  const droneRef = useRef<DroneState>(drone);
  const environmentRef = useRef<EnvironmentState>(environment);
  const waypointsRef = useRef<Waypoint[]>(waypoints);
  const plannedWaypointsRef = useRef<Waypoint[]>(plannedRoute.waypoints);
  const settingsRef = useRef<UserSettings>(settings);
  const faultsRef = useRef<FaultInjectionState>(faults);
  const swarmEnabledRef = useRef<boolean>(swarmEnabled);
  const swarmFormationRef = useRef<SwarmFormation>(swarmFormation);
  const showCorridorsRef = useRef<boolean>(showCorridors);
  const cbfShieldEnabledRef = useRef<boolean>(cbfShieldEnabled);
  const windStreamlinesEnabledRef = useRef<boolean>(windStreamlinesEnabled);
  const dgcaAirspaceEnabledRef = useRef<boolean>(dgcaAirspaceEnabled);
  const targetAltitudeMRef = useRef<number>(targetAltitudeM);
  const airframeModeRef = useRef<'QUAD_X' | 'FIXED_WING_VTOL'>(airframeMode);
  const wireframeTerrainRef = useRef<boolean>(wireframeTerrain);
  const pausedRef = useRef<boolean>(simulationPaused);
  const controlInputRef = useRef<FlightControlInput>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    ascend: false,
    descend: false,
    yawLeft: false,
    yawRight: false,
  });
  const rtlTargetRef = useRef<{ x: number; z: number } | null>(null);
  const activeMissionNameRef = useRef<string>('ADE-UAV-DT-04 Autonomous Sortie');
  const startBatteryRef = useRef<number>(95.0);
  const bannerTimerRef = useRef<number | null>(null);

  droneRef.current = drone;
  environmentRef.current = environment;
  waypointsRef.current = waypoints;
  plannedWaypointsRef.current = plannedRoute.waypoints;
  settingsRef.current = settings;
  faultsRef.current = faults;
  swarmEnabledRef.current = swarmEnabled;
  swarmFormationRef.current = swarmFormation;
  showCorridorsRef.current = showCorridors;
  cbfShieldEnabledRef.current = cbfShieldEnabled;
  windStreamlinesEnabledRef.current = windStreamlinesEnabled;
  dgcaAirspaceEnabledRef.current = dgcaAirspaceEnabled;
  targetAltitudeMRef.current = targetAltitudeM;
  airframeModeRef.current = airframeMode;
  wireframeTerrainRef.current = wireframeTerrain;
  pausedRef.current = simulationPaused;

  const notify = useCallback((msg: string) => {
    setStatusBanner(msg);
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setStatusBanner(null), 4600);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [settings.theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(missionHistory));
    } catch {
      // ignore
    }
  }, [missionHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.WAYPOINTS, JSON.stringify(waypoints));
    } catch {
      // ignore
    }
  }, [waypoints]);

  const upsertAlert = useCallback(
    (category: AlertCategory, severity: SystemAlert['severity'], title: string, message: string, isActive: boolean) => {
      setAlerts((prev) => {
        const existingIdx = prev.findIndex((a) => a.category === category && a.active);
        if (!isActive) {
          if (existingIdx === -1) return prev;
          const next = [...prev];
          next[existingIdx] = { ...next[existingIdx], active: false };
          return next;
        }
        if (existingIdx !== -1) {
          if (prev[existingIdx].message === message && prev[existingIdx].severity === severity) return prev;
          const next = [...prev];
          next[existingIdx] = { ...next[existingIdx], severity, title, message, timestamp: Date.now() };
          return next;
        }
        const newAlert: SystemAlert = {
          id: `alt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          category,
          severity,
          title,
          message,
          timestamp: Date.now(),
          acknowledged: false,
          active: true,
        };
        return [newAlert, ...prev].slice(0, 60);
      });
    },
    []
  );

  const saveCurrentFlightToHistory = useCallback(
    (customName?: string, status: MissionRecord['status'] = 'Completed') => {
      const cur = droneRef.current;
      const range = getRangeConfig(environmentRef.current.testRange);
      const consumed = Math.max(0.5, Number((startBatteryRef.current - cur.sensors.battery.percentage).toFixed(1)));
      const record: MissionRecord = {
        id: `ADE-${Date.now().toString().slice(-4)}`,
        name: customName || activeMissionNameRef.current || `${missionId} Sortie`,
        dateIso: new Date().toISOString(),
        durationSec: Math.max(5, Math.round(cur.flightDurationSec)),
        distanceM: Math.round(cur.totalDistanceM),
        maxAltitudeM: Number(cur.maxAltitudeReachedM.toFixed(1)),
        batteryConsumedPct: consumed,
        avgSpeedMs: cur.flightDurationSec > 1 ? Number((cur.totalDistanceM / cur.flightDurationSec).toFixed(1)) : 0,
        weather: environmentRef.current.weather,
        status,
        waypointsCount: plannedWaypointsRef.current.length,
        notes: `${range.shortName} · EKF χ²=${cur.ekf.nisChiSquare.toFixed(1)} · ${swarmEnabledRef.current ? '3-UAV Swarm' : 'Single UAV'}.`,
      };
      setMissionHistory((prev) => [record, ...prev]);
      notify(`Sortie "${record.name}" archived to Mission History.`);
    },
    [missionId, notify]
  );

  // 20 Hz 6-DOF Physics & EKF Telemetry Loop
  useEffect(() => {
    let lastTime = performance.now();
    let sampleAccum = 0;

    const interval = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      if (pausedRef.current) return;

      const activeWaypoints = plannedWaypointsRef.current.length > 0 ? plannedWaypointsRef.current : waypointsRef.current;
      const { nextState, missionCompleted } = stepDronePhysics(
        droneRef.current,
        dt,
        controlInputRef.current,
        environmentRef.current,
        activeWaypoints,
        settingsRef.current,
        faultsRef.current,
        swarmEnabledRef.current,
        swarmFormationRef.current,
        rtlTargetRef.current,
        cbfShieldEnabledRef.current,
        dgcaAirspaceEnabledRef.current,
        targetAltitudeMRef.current
      );

      droneRef.current = nextState;
      setDrone(nextState);

      if (missionCompleted) {
        saveCurrentFlightToHistory(activeMissionNameRef.current, 'Completed');
      }

      sampleAccum += dt;
      if (sampleAccum >= 0.5) {
        sampleAccum = 0;
        const env = environmentRef.current;
        const flt = faultsRef.current;
        const ai = computeAIDecisions(nextState, env, activeWaypoints, settingsRef.current, flt);

        const avgRpm = Math.round(
          nextState.motors.reduce((sum, m) => sum + m.rpm, 0) / nextState.motors.length
        );
        const attitudeDeviation = Math.abs(nextState.pitchDeg) + Math.abs(nextState.rollDeg);
        const stabilityScore = Math.max(
          38,
          Math.min(
            100,
            Number(
              (
                99 -
                attitudeDeviation * 0.52 -
                (env.windSpeedMs + flt.crosswindShearMs) * 0.48 -
                flt.rotorEfficiencyLossPct * 0.35 -
                (flt.imuDrift ? 20 : 0)
              ).toFixed(1)
            )
          )
        );
        const efficiencyScore = Math.max(
          38,
          Math.min(
            100,
            Number(
              (
                95.5 -
                (env.windSpeedMs + flt.crosswindShearMs) * 1.1 -
                flt.rotorEfficiencyLossPct * 0.45 -
                nextState.sensors.battery.powerW * 0.025
              ).toFixed(1)
            )
          )
        );
        const sensorReliabilityPct = Math.max(
          30,
          Number(
            (
              99.4 -
              (flt.navicFaultMode !== 'NOMINAL' || flt.gpsLoss ? 28 : 0) -
              (flt.imuDrift ? 24 : 0) -
              (flt.commDrop ? 16 : 0)
            ).toFixed(1)
          )
        );
        const routeEfficiencyPct = Math.max(
          55,
          Math.min(99, Number((96.2 - (env.windSpeedMs + flt.crosswindShearMs) * 0.6 - (ai.collisionRiskPct > 50 ? 12 : 0)).toFixed(1)))
        );

        const nowDate = new Date();
        const sample: TelemetrySample = {
          timestamp: nowDate.getTime(),
          timeLabel: nowDate.toTimeString().slice(0, 8),
          altitudeM: Number(nextState.position.y.toFixed(1)),
          horizontalSpeedMs: Number(nextState.horizontalSpeedMs.toFixed(1)),
          airspeedMs: Number(nextState.sixDof.airspeedMs.toFixed(1)),
          verticalSpeedMs: Number(nextState.verticalSpeedMs.toFixed(1)),
          alphaDeg: nextState.sixDof.alphaDeg,
          batteryPct: nextState.sensors.battery.percentage,
          voltageV: nextState.sensors.battery.voltageV,
          currentA: nextState.sensors.battery.currentA,
          powerW: nextState.sensors.battery.powerW,
          motorAvgRpm: avgRpm,
          stabilityScore,
          efficiencyScore,
          sensorReliabilityPct,
          routeEfficiencyPct,
          pitchDeg: nextState.pitchDeg,
          rollDeg: nextState.rollDeg,
          pDegS: nextState.sixDof.pDegS,
          qDegS: nextState.sixDof.qDegS,
          rDegS: nextState.sixDof.rDegS,
          accelZ: nextState.sensors.accelerometer.ay,
          gyroZ: nextState.sensors.gyroscope.gz,
          baroHpa: nextState.sensors.barometer.pressureHpa,
          magHeading: nextState.sensors.magnetometer.headingDeg,
          tempC: nextState.sensors.temperature.avionicsC,
          windMs: Number((env.windSpeedMs + flt.crosswindShearMs).toFixed(1)),
          signalStrengthPct: nextState.signalStrengthPct,
          ekfPosResidualM: nextState.ekf.posInnovationM,
          ekfVelResidualMs: nextState.ekf.velInnovationMs,
          ekfNisChiSq: nextState.ekf.nisChiSquare,
        };

        setTelemetryHistory((prev) => [...prev.slice(-59), sample]);

        // Live FDIR & Watchdog Alerts
        upsertAlert(
          'Low Battery',
          nextState.sensors.battery.percentage <= 18 ? 'critical' : 'warning',
          nextState.sensors.battery.percentage <= 18 ? 'Critical Propulsion Bus Reserve' : 'Low Battery Advisory',
          `Bus reserve ${nextState.sensors.battery.percentage.toFixed(1)}% (${nextState.sensors.battery.voltageV.toFixed(2)} V).`,
          nextState.sensors.battery.percentage <= 30
        );

        upsertAlert(
          'GPS Loss',
          'critical',
          flt.navicFaultMode === 'SPOOFING' ? 'NavIC / IRNSS Spoofing Isolated' : 'NavIC / IRNSS Signal Jammed',
          `EKF innovation χ² = ${nextState.ekf.nisChiSquare.toFixed(1)} > ${nextState.ekf.nisThreshold}. Switched to tightly-coupled INS coasting.`,
          flt.navicFaultMode !== 'NOMINAL' || flt.gpsLoss
        );

        upsertAlert(
          'High Wind',
          env.windSpeedMs + flt.crosswindShearMs >= 15 ? 'critical' : 'warning',
          flt.crosswindShearMs > 0 ? 'Crosswind Shear Gust Detected' : 'High Crosswind Advisory',
          `Effective wind ${(env.windSpeedMs + flt.crosswindShearMs).toFixed(1)} m/s · α = ${nextState.sixDof.alphaDeg.toFixed(1)}° · Va = ${nextState.sixDof.airspeedMs.toFixed(1)} m/s.`,
          env.windSpeedMs + flt.crosswindShearMs >= 12.5
        );

        upsertAlert(
          'Obstacle Warning',
          ai.collisionRiskPct >= 70 ? 'critical' : 'warning',
          `Corridor Proximity: ${ai.nearestObstacleName}`,
          `Clearance ${ai.nearestObstacleDistM.toFixed(1)} m (Collision risk ${ai.collisionRiskPct}%).`,
          nextState.position.y > 0.6 && ai.collisionRiskPct >= 52
        );

        upsertAlert(
          'Sensor Abnormality',
          flt.rotorEfficiencyLossPct >= 30 ? 'critical' : 'warning',
          flt.rotorEfficiencyLossPct >= 10
            ? `FDIR: Rotor M${flt.rotorLossMotorIndex + 1} Efficiency Loss (${flt.rotorEfficiencyLossPct}%)`
            : 'IMU Attitude Residual Anomaly',
          flt.rotorEfficiencyLossPct >= 10
            ? `Control-allocation mixer reconfigured; opposing motors compensating to hold roll/pitch envelope.`
            : 'Gyroscope bias exceeded tolerance; EKF attitude residual elevated.',
          flt.imuDrift || flt.motorImbalance || flt.rotorEfficiencyLossPct >= 10
        );

        upsertAlert(
          'Comm Interruption',
          'critical',
          'STANAG 4586 / MAVLink 2.0 Link Degradation',
          `Datalink margin dropped to ${nextState.signalStrengthPct}%. Autonomous failsafe corridor standing by.`,
          flt.commDrop || nextState.signalStrengthPct < 45
        );
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [saveCurrentFlightToHistory, upsertAlert]);

  // Switch DRDO Test Range Preset
  const selectTestRange = useCallback(
    (rangeId: TestRangeId) => {
      const cfg = getRangeConfig(rangeId);
      setEnvironment((prev) => ({
        ...prev,
        testRange: rangeId,
        ambientTempC: rangeId === 'CHALLAKERE_ATR' ? 28.0 : 24.5,
      }));
      setWaypoints(cfg.defaultWaypoints);
      const fresh = createInitialDroneState(rangeId);
      droneRef.current = fresh;
      setDrone(fresh);
      setMissionId(rangeId === 'CHALLAKERE_ATR' ? 'ADE-UAV-DT-04' : 'CAIR-SWARM-BLR-09');
      notify(`Test Range switched to ${cfg.name} (${cfg.originLat.toFixed(4)}° N, ${cfg.originLon.toFixed(4)}° E).`);
    },
    [notify]
  );

  // FDIR Autonomous Trajectory Replanning
  const triggerFdirAutonomousReplan = useCallback(
    (reason?: string) => {
      const range = getRangeConfig(environmentRef.current.testRange);
      const cur = droneRef.current;
      const safeLz = range.landingZones[0];
      const safeAlt = Math.max(26, Math.round(cur.position.y + 6));
      const replanTarget: Waypoint[] = [
        {
          id: `wp-fdir-1`,
          label: 'FDIR Safe Corridor',
          x: Math.round((cur.position.x + safeLz.x) / 2),
          z: Math.round((cur.position.z + safeLz.z) / 2),
          altitudeM: safeAlt,
          speedMs: 6,
          action: 'Flythrough',
        },
        {
          id: `wp-fdir-2`,
          label: `FDIR Recovery ${safeLz.code}`,
          x: safeLz.x,
          z: safeLz.z,
          altitudeM: 12,
          speedMs: 5,
          action: 'Land',
        },
      ];

      setPlannerAlgorithm('ASTAR');
      setWaypoints(replanTarget);
      const note = reason || 'FDIR isolated anomaly and synthesized collision-free A* recovery corridor.';
      const next: DroneState = {
        ...cur,
        mode: cur.armed ? 'AUTONOMOUS' : cur.mode,
        activeWaypointIndex: 0,
        ekf: {
          ...cur.ekf,
          fdirStatus: 'TRAJECTORY_REPLANNED',
          autonomousReplanCount: cur.ekf.autonomousReplanCount + 1,
          lastReplanNote: note,
        },
      };
      droneRef.current = next;
      setDrone(next);
      notify(`FDIR Autonomous Replan Executed: ${note}`);
    },
    [notify]
  );

  // Flight control actions
  const takeoff = useCallback(() => {
    rtlTargetRef.current = null;
    if (droneRef.current.mode === 'STANDBY' || droneRef.current.mode === 'EMERGENCY_STOP') {
      startBatteryRef.current = droneRef.current.sensors.battery.percentage;
    }
    const next: DroneState = { ...droneRef.current, mode: 'TAKING_OFF', armed: true };
    droneRef.current = next;
    setDrone(next);
    notify('Takeoff commanded — ascending to 16 m AGL hover envelope.');
  }, [notify]);

  const land = useCallback(() => {
    const next: DroneState = { ...droneRef.current, mode: 'LANDING' };
    droneRef.current = next;
    setDrone(next);
    notify('Controlled vertical landing sequence engaged.');
  }, [notify]);

  const returnToLaunch = useCallback(
    (zoneId?: string) => {
      const zones = getRangeConfig(environmentRef.current.testRange).landingZones;
      const targetZone = zoneId ? zones.find((z) => z.id === zoneId) : null;
      rtlTargetRef.current = targetZone ? { x: targetZone.x, z: targetZone.z } : null;
      const next: DroneState = { ...droneRef.current, mode: 'RTL', armed: true };
      droneRef.current = next;
      setDrone(next);
      notify(`RTL engaged → ${targetZone ? targetZone.name : 'Nearest Recovery Pad'}.`);
    },
    [notify]
  );

  const emergencyStop = useCallback(() => {
    const wasAirborne = droneRef.current.position.y > 0.5;
    const next: DroneState = { ...droneRef.current, mode: 'EMERGENCY_STOP', armed: false };
    droneRef.current = next;
    setDrone(next);
    if (wasAirborne) {
      saveCurrentFlightToHistory(`${missionId} Emergency Abort`, 'Aborted');
    }
    notify('EMERGENCY TERMINATION triggered — virtual propulsion bus cut.');
  }, [missionId, notify, saveCurrentFlightToHistory]);

  const setTargetAltitudeM = useCallback((altM: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(altM)));
    setTargetAltitudeMState(clamped);
    targetAltitudeMRef.current = clamped;
    const cur = droneRef.current;
    if (clamped >= 1 && (cur.mode === 'STANDBY' || cur.mode === 'EMERGENCY_STOP')) {
      const next: DroneState = { ...cur, armed: true, mode: 'TAKING_OFF', targetAltitudeM: clamped };
      droneRef.current = next;
      setDrone(next);
    } else if (clamped < 1 && (cur.mode === 'HOVER' || cur.mode === 'TAKING_OFF')) {
      const next: DroneState = { ...cur, mode: 'LANDING', targetAltitudeM: 0 };
      droneRef.current = next;
      setDrone(next);
    }
  }, []);

  const resetSimulation = useCallback(() => {
    rtlTargetRef.current = null;
    setTargetAltitudeMState(16);
    targetAltitudeMRef.current = 16;
    const fresh = createInitialDroneState(environmentRef.current.testRange);
    droneRef.current = fresh;
    startBatteryRef.current = fresh.sensors.battery.percentage;
    setDrone(fresh);
    setFaults(INITIAL_FAULTS);
    notify('Digital Twin reset to primary pad with nominal EKF & FDIR state.');
  }, [notify]);

  const startAutonomousMission = useCallback(
    (missionName?: string) => {
      if (waypointsRef.current.length === 0) {
        notify('Add at least one waypoint in Flight Path Planning first.');
        return;
      }
      rtlTargetRef.current = null;
      activeMissionNameRef.current =
        missionName || `${missionId} ${swarmEnabledRef.current ? 'Swarm' : 'Solo'} (${plannerAlgorithm})`;
      startBatteryRef.current = droneRef.current.sensors.battery.percentage;
      const next: DroneState = {
        ...droneRef.current,
        mode: 'AUTONOMOUS',
        armed: true,
        activeWaypointIndex: 0,
        missionProgressPct: 2,
      };
      droneRef.current = next;
      setDrone(next);
      notify(
        `Autonomous ${swarmEnabledRef.current ? '3-UAV Swarm' : 'UAV'} sortie started via ${plannerAlgorithm} planner.`
      );
    },
    [missionId, notify, plannerAlgorithm]
  );

  const openAnalystWithPrompt = useCallback(
    (prompt: string) => {
      setPendingAnalystPrompt(prompt);
      setAnalystOpen(true);
    },
    [setAnalystOpen]
  );

  const clearPendingAnalystPrompt = useCallback(() => {
    setPendingAnalystPrompt(null);
  }, []);

  const triggerAggressiveCbfProbe = useCallback(() => {
    const range = getRangeConfig(environmentRef.current.testRange);
    const targetObs = range.obstacles.find((o) => o.type === 'Restricted Zone') ?? range.obstacles[0];
    if (!targetObs) return;
    setPlannerAlgorithm('DIRECT');
    setWaypoints([
      {
        id: 'wp-cbf-probe-1',
        label: `Intrusion Probe (${targetObs.name})`,
        x: targetObs.x,
        z: targetObs.z,
        altitudeM: 16,
        speedMs: 14,
        action: 'Hover',
      },
    ]);
    // Position UAV just outside the barrier heading aggressively inward so CBF clamping fires immediately
    const cur = droneRef.current;
    const approachX = targetObs.x - (targetObs.radius + 9.5);
    const approachZ = targetObs.z;
    const next: DroneState = {
      ...cur,
      armed: true,
      mode: 'AUTONOMOUS',
      activeWaypointIndex: 0,
      position: { x: approachX, y: 16, z: approachZ },
      velocity: { x: 8.5, y: 0, z: 0 },
    };
    droneRef.current = next;
    setDrone(next);
    notify(
      cbfShieldEnabledRef.current
        ? `CBF Shield Probe: Commanded aggressive intrusion into ${targetObs.name} — QP safety filter clamping velocity!`
        : `CBF Shield OFF: Commanded aggressive intrusion into ${targetObs.name} without CBF protection.`
    );
  }, [notify]);

  const probeDgcaRedZone = useCallback(() => {
    setDgcaAirspaceEnabled(true);
    setCbfShieldEnabled(true);
    const zones = DGCA_AIRSPACE_ZONES[environmentRef.current.testRange] ?? [];
    const redZone = zones.find((z) => z.zoneClass === 'RED');
    if (!redZone) return;
    setPlannerAlgorithm('DIRECT');
    setWaypoints([
      {
        id: 'wp-dgca-red-probe',
        label: `DGCA Red Zone Probe (${redZone.name})`,
        x: redZone.x,
        z: redZone.z,
        altitudeM: 18,
        speedMs: 13,
        action: 'Hover',
      },
    ]);
    const cur = droneRef.current;
    const approachX = redZone.x + redZone.radius + 7.5;
    const approachZ = redZone.z;
    const next: DroneState = {
      ...cur,
      armed: true,
      mode: 'AUTONOMOUS',
      activeWaypointIndex: 0,
      position: { x: approachX, y: 18, z: approachZ },
      velocity: { x: -8.5, y: 0, z: 0 },
    };
    droneRef.current = next;
    setDrone(next);
    notify(`DGCA Red Zone Probe: Approaching ${redZone.name} — automated CBF repulsion barrier engaged.`);
  }, [notify]);

  const setGpsFailoverMode = useCallback(
    (mode: GpsFailoverMode) => {
      setGpsFailoverModeState(mode);
      if (mode === 'FULL_DENIED_INS') {
        setFaults((prev) => ({ ...prev, navicFaultMode: 'JAMMING', gpsLoss: true }));
        notify('GPS/NavIC Denied — Seamless failover to CAIR Visual-Inertial Odometry (VIO) SLAM + INS.');
      } else if (mode === 'GPS_JAMMED_NAVIC_FAILOVER') {
        setFaults((prev) => ({ ...prev, navicFaultMode: 'NOMINAL', gpsLoss: false }));
        notify('L1/L5 GPS Jammed — ISRO 28nm NavIC S-Band (2492.028 MHz) anti-jam lock engaged.');
      } else {
        setFaults((prev) => ({ ...prev, navicFaultMode: 'NOMINAL', gpsLoss: false }));
        notify('ISRO NVS-03 / NavIC 28nm ASIC L1 + L5 + S-Band triple-frequency RTK nominal.');
      }
    },
    [notify]
  );

  const selectIndianMissionPreset = useCallback(
    (preset: IndianMissionPreset) => {
      setIndianMissionPreset(preset);
      if (preset === 'QUAD_X_ISR') {
        setAirframeMode('QUAD_X');
        setSwarmEnabled(false);
        setMissionId('CAIR-ISR-SLAM-01');
        setSettings((prev) => ({
          ...prev,
          drone: { ...prev.drone, airframe: 'Quad-X4', maxHorizontalSpeedMs: 16, payloadKg: 1.4, batteryCapacityMah: 10000 },
        }));
        notify('Preset Loaded: Quad-X Tactical ISR (DRDO CAIR GPS-Denied VIO SLAM profile).');
      } else if (preset === 'MALE_HALE_RPAS') {
        setAirframeMode('FIXED_WING_VTOL');
        setSwarmEnabled(false);
        setMissionId('ADE-MALE-6T-04');
        setSettings((prev) => ({
          ...prev,
          drone: { ...prev.drone, airframe: 'Fixed-Wing VTOL', maxHorizontalSpeedMs: 22, payloadKg: 4.2, batteryCapacityMah: 22000 },
        }));
        notify('Preset Loaded: MALE/HALE-RPAS (DRDO ADE 6-Ton Strategic Endurance Fixed-Wing VTOL profile).');
      } else {
        setAirframeMode('QUAD_X');
        setSwarmEnabled(true);
        setSwarmFormation('V_WEDGE');
        setMissionId('ADE-MUMT-SWARM-09');
        setSettings((prev) => ({
          ...prev,
          drone: { ...prev.drone, airframe: 'Quad-X4', maxHorizontalSpeedMs: 19, payloadKg: 2.0, batteryCapacityMah: 14000 },
        }));
        notify('Preset Loaded: MUM-T (Manned-Unmanned Teaming) 3-UAV Loyal Wingman Swarm.');
      }
    },
    [notify]
  );

  const engageTacticalMode = useCallback(
    (preset: TacticalFlightPreset) => {
      setActiveTacticalPreset(preset);
      rtlTargetRef.current = null;

      if (preset === 'HOVER') {
        const cur = droneRef.current;
        const next: DroneState = {
          ...cur,
          armed: true,
          mode: cur.position.y < 2.0 ? 'TAKING_OFF' : 'HOVER',
        };
        droneRef.current = next;
        setDrone(next);
        notify('Tactical Mode: HOVER — Stabilized 6-DOF altitude & heading hold active.');
      } else if (preset === 'WAYPOINT_SWARM') {
        setSwarmEnabled(true);
        startAutonomousMission(`${missionId} Waypoint Swarm (${plannerAlgorithm})`);
      } else if (preset === 'TERRAIN_FOLLOW') {
        const cur = droneRef.current;
        const next: DroneState = {
          ...cur,
          armed: true,
          mode: 'TERRAIN_FOLLOW',
          position: { ...cur.position, y: Math.max(cur.position.y, 6) },
        };
        droneRef.current = next;
        setDrone(next);
        notify('Tactical Mode: TERRAIN FOLLOW — LIDAR AGL contour tracking circuit active.');
      } else if (preset === 'FDIR_RECOVERY') {
        // Ensure a realistic degraded actuator scenario if currently fault-free
        setFaults((prev) => {
          if (prev.rotorEfficiencyLossPct >= 15) return prev;
          const nextHealth: [number, number, number, number] = [...prev.rotorHealthPct];
          nextHealth[1] = 70;
          return {
            ...prev,
            rotorLossMotorIndex: 1,
            rotorEfficiencyLossPct: 30,
            rotorHealthPct: nextHealth,
            motorImbalance: true,
          };
        });
        const cur = droneRef.current;
        const next: DroneState = {
          ...cur,
          armed: true,
          mode: 'FDIR_RECOVERY',
          position: { ...cur.position, y: Math.max(cur.position.y, 12) },
          ekf: {
            ...cur.ekf,
            fdirStatus: 'TRAJECTORY_REPLANNED',
            autonomousReplanCount: cur.ekf.autonomousReplanCount + 1,
            lastReplanNote: 'FDIR degraded recovery engaged — mixer reconfigured & routing to primary pad.',
          },
        };
        droneRef.current = next;
        setDrone(next);
        notify('Tactical Mode: FDIR DEGRADED RECOVERY — Control allocation reconfigured for safe pad return.');
      }
    },
    [missionId, notify, plannerAlgorithm, startAutonomousMission]
  );

  const setControlInput = useCallback((key: keyof FlightControlInput, pressed: boolean) => {
    controlInputRef.current[key] = pressed;
    if (pressed && (droneRef.current.mode === 'STANDBY' || droneRef.current.mode === 'EMERGENCY_STOP')) {
      const next: DroneState = {
        ...droneRef.current,
        mode: 'MANUAL',
        armed: true,
        position: { ...droneRef.current.position, y: Math.max(2.5, droneRef.current.position.y) },
      };
      droneRef.current = next;
      setDrone(next);
    }
  }, []);

  const nudgeDrone = useCallback(
    (direction: keyof FlightControlInput) => {
      setControlInput(direction, true);
      window.setTimeout(() => setControlInput(direction, false), 420);
    },
    [setControlInput]
  );

  const updateEnvironment = useCallback((partial: Partial<EnvironmentState>) => {
    setEnvironment((prev) => ({ ...prev, ...partial }));
  }, []);

  const applyWeatherPreset = useCallback(
    (weather: WeatherCondition) => {
      const presets: Record<WeatherCondition, Partial<EnvironmentState>> = {
        Clear: { weather: 'Clear', windSpeedMs: 4.2, rainIntensity: 0, fogDensity: 0.1, ambientTempC: 26.5 },
        Windy: { weather: 'Windy', windSpeedMs: 14.5, rainIntensity: 0, fogDensity: 0.16, ambientTempC: 23.0 },
        Rain: { weather: 'Rain', windSpeedMs: 9.2, rainIntensity: 0.65, fogDensity: 0.34, ambientTempC: 19.5 },
        Fog: { weather: 'Fog', windSpeedMs: 2.8, rainIntensity: 0.1, fogDensity: 0.78, ambientTempC: 17.5 },
        Storm: { weather: 'Storm', windSpeedMs: 19.5, rainIntensity: 1.0, fogDensity: 0.52, ambientTempC: 16.0 },
      };
      setEnvironment((prev) => ({ ...prev, ...presets[weather] }));
      notify(`Test Range atmosphere updated to ${weather} profile.`);
    },
    [notify]
  );

  const addWaypoint = useCallback((wp: Omit<Waypoint, 'id'>) => {
    setWaypoints((prev) => [
      ...prev,
      { ...wp, id: `wp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` },
    ]);
  }, []);

  const updateWaypoint = useCallback((id: string, partial: Partial<Waypoint>) => {
    setWaypoints((prev) => prev.map((w) => (w.id === id ? { ...w, ...partial } : w)));
  }, []);

  const deleteWaypoint = useCallback((id: string) => {
    setWaypoints((prev) => prev.filter((w) => w.id !== id));
  }, []);

  const resetWaypoints = useCallback(() => {
    setWaypoints(getRangeConfig(environmentRef.current.testRange).defaultWaypoints);
    notify('Waypoints reset to active Test Range standard flight corridor.');
  }, [notify]);

  const optimizeWaypoints = useCallback(() => {
    setWaypoints((prev) => optimizeWaypointsAI(prev, environmentRef.current));
    notify('Route re-sequenced and obstacle clearances elevated.');
  }, [notify]);

  const applyPlannedPathToMission = useCallback(() => {
    if (plannedRoute.waypoints.length > 0) {
      setWaypoints(plannedRoute.waypoints);
      notify(`Committed ${plannedRoute.algorithm} collision-free trajectory (${plannedRoute.waypoints.length} nodes).`);
    }
  }, [notify, plannedRoute]);

  const executeAIAction = useCallback(
    (actionType: NonNullable<AIDecisionSnapshot['recommendations'][number]['actionType']>) => {
      switch (actionType) {
        case 'RTL':
          returnToLaunch('lz-alpha');
          break;
        case 'LAND_NEAREST':
          returnToLaunch();
          break;
        case 'CLIMB_SAFE': {
          const next: DroneState = {
            ...droneRef.current,
            armed: true,
            mode: 'HOVER',
            position: {
              ...droneRef.current.position,
              y: Math.min(settingsRef.current.drone.maxAltitudeM, Math.max(droneRef.current.position.y + 12, 34)),
            },
          };
          droneRef.current = next;
          setDrone(next);
          notify(`Elevated to ${next.position.y.toFixed(0)} m AGL clearance layer.`);
          break;
        }
        case 'OPTIMIZE_ROUTE':
          optimizeWaypoints();
          break;
        case 'REDUCE_SPEED':
          setSettings((prev) => ({ ...prev, drone: { ...prev.drone, maxHorizontalSpeedMs: 10 } }));
          notify('Cruise velocity envelope capped at 10 m/s for high-shear stability.');
          break;
        case 'START_AUTO':
          startAutonomousMission(`${missionId} AI-Guided Sortie`);
          break;
      }
    },
    [missionId, notify, optimizeWaypoints, returnToLaunch, startAutonomousMission]
  );

  // Fault Injection Handlers
  const toggleFault = useCallback(
    (fault: 'gpsLoss' | 'commDrop' | 'imuDrift' | 'lowBatteryTest' | 'motorImbalance') => {
      setFaults((prev) => {
        const nextVal = !prev[fault];
        const next = { ...prev, [fault]: nextVal };
        if (fault === 'gpsLoss') {
          next.navicFaultMode = nextVal ? 'JAMMING' : 'NOMINAL';
        }
        if (fault === 'motorImbalance') {
          next.rotorEfficiencyLossPct = nextVal ? 25 : 0;
          next.rotorLossMotorIndex = 1;
          const nextHealth: [number, number, number, number] = [100, nextVal ? 75 : 100, 100, 100];
          next.rotorHealthPct = nextHealth;
        }
        return next;
      });
    },
    []
  );

  const setIndividualRotorHealth = useCallback((motorIdx: number, healthPct: number) => {
    const clampedHealth = Math.max(20, Math.min(100, Math.round(healthPct)));
    setFaults((prev) => {
      const nextHealth: [number, number, number, number] = [...prev.rotorHealthPct];
      nextHealth[motorIdx] = clampedHealth;
      let worstIdx = 0;
      let worstLoss = 0;
      for (let i = 0; i < 4; i++) {
        const loss = 100 - nextHealth[i];
        if (loss > worstLoss) {
          worstLoss = loss;
          worstIdx = i;
        }
      }
      return {
        ...prev,
        rotorHealthPct: nextHealth,
        rotorLossMotorIndex: worstIdx,
        rotorEfficiencyLossPct: worstLoss,
        motorImbalance: worstLoss >= 10,
      };
    });
  }, []);

  const setRotorEfficiencyLoss = useCallback(
    (motorIdx: number, lossPct: number) => {
      const clamped = Math.max(0, Math.min(80, Math.round(lossPct)));
      setFaults((prev) => {
        const nextHealth: [number, number, number, number] = [100, 100, 100, 100];
        nextHealth[motorIdx] = Math.max(20, 100 - clamped);
        return {
          ...prev,
          rotorLossMotorIndex: motorIdx,
          rotorEfficiencyLossPct: clamped,
          rotorHealthPct: nextHealth,
          motorImbalance: clamped >= 10,
        };
      });
      if (clamped >= 35 && droneRef.current.armed) {
        triggerFdirAutonomousReplan(`Rotor M${motorIdx + 1} ${clamped}% loss isolated; A* recovery corridor armed.`);
      }
    },
    [triggerFdirAutonomousReplan]
  );

  const setNavicFaultMode = useCallback(
    (mode: NavicFaultMode) => {
      setFaults((prev) => ({
        ...prev,
        navicFaultMode: mode,
        gpsLoss: mode !== 'NOMINAL',
      }));
      if (mode === 'SPOOFING' && droneRef.current.armed) {
        triggerFdirAutonomousReplan('NavIC/IRNSS spoofing rejected via χ² innovation gate; INS recovery replanned.');
      }
    },
    [triggerFdirAutonomousReplan]
  );

  const setCrosswindShear = useCallback((shearMs: number) => {
    setFaults((prev) => ({ ...prev, crosswindShearMs: Math.max(0, Math.min(25, shearMs)) }));
  }, []);

  const setPayloadMassShift = useCallback((kg: number) => {
    setFaults((prev) => ({
      ...prev,
      payloadMassShiftKg: Number(Math.max(-2.0, Math.min(2.0, kg)).toFixed(1)),
    }));
  }, []);

  const clearAllFaults = useCallback(() => {
    setFaults(INITIAL_FAULTS);
    const cur = droneRef.current;
    droneRef.current = {
      ...cur,
      ekf: {
        ...cur.ekf,
        fdirStatus: 'NOMINAL',
        isolatedSubsystem: 'None',
        controlAllocationReconfigured: false,
        lastReplanNote: 'All FDIR injected faults cleared; NavIC + INS nominal.',
      },
    };
    setDrone(droneRef.current);
    notify('All FDIR fault injections cleared — nominal envelope restored.');
  }, [notify]);

  const acknowledgeAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)));
  }, []);

  const acknowledgeAllAlerts = useCallback(() => {
    setAlerts((prev) => prev.map((a) => ({ ...a, acknowledged: true })));
  }, []);

  const clearResolvedAlerts = useCallback(() => {
    setAlerts((prev) => prev.filter((a) => a.active));
  }, []);

  const deleteMissionRecord = useCallback((id: string) => {
    setMissionHistory((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const resetMissionHistory = useCallback(() => {
    setMissionHistory(INITIAL_MISSION_HISTORY);
    notify('Mission history restored to DRDO ADE/CAIR benchmark dataset.');
  }, [notify]);

  const updateSettings = useCallback((updater: (prev: UserSettings) => UserSettings) => {
    setSettings((prev) => updater(prev));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    notify('All configuration parameters reset to defense aerospace defaults.');
  }, [notify]);

  const aiSnapshot = useMemo(
    () => computeAIDecisions(drone, environment, plannedRoute.waypoints, settings, faults),
    [drone, environment, plannedRoute.waypoints, settings, faults]
  );

  const value = useMemo<SimulationContextValue>(
    () => ({
      activeModule,
      setActiveModule,
      missionId,
      setMissionId,
      splashVisible,
      setSplashVisible,
      analystOpen,
      setAnalystOpen,
      aeroDrawerOpen,
      setAeroDrawerOpen,
      spaceResourcesOpen,
      setSpaceResourcesOpen,
      commandPaletteOpen,
      setCommandPaletteOpen,
      pipGimbalVisible,
      setPipGimbalVisible,
      windStreamlinesEnabled,
      setWindStreamlinesEnabled,
      windStreamlinesEnabledRef,
      dgcaAirspaceEnabled,
      setDgcaAirspaceEnabled,
      dgcaAirspaceEnabledRef,
      gpsFailoverMode,
      setGpsFailoverMode,
      probeDgcaRedZone,
      cbfShieldEnabled,
      setCbfShieldEnabled,
      triggerAggressiveCbfProbe,
      packetDropRatePct,
      setPacketDropRatePct,
      pendingAnalystPrompt,
      openAnalystWithPrompt,
      clearPendingAnalystPrompt,
      activeTacticalPreset,
      engageTacticalMode,
      targetAltitudeM,
      setTargetAltitudeM,
      airframeMode,
      setAirframeMode,
      airframeModeRef,
      indianMissionPreset,
      selectIndianMissionPreset,
      wireframeTerrain,
      setWireframeTerrain,
      wireframeTerrainRef,
      drone,
      droneRef,
      environment,
      environmentRef,
      waypoints,
      waypointsRef,
      plannedRoute,
      plannedWaypointsRef,
      swarmEnabled,
      setSwarmEnabled,
      swarmEnabledRef,
      swarmFormation,
      setSwarmFormation,
      plannerAlgorithm,
      setPlannerAlgorithm,
      geofenceBufferM,
      setGeofenceBufferM,
      showCorridors,
      setShowCorridors,
      showCorridorsRef,
      settings,
      aiSnapshot,
      telemetryHistory,
      alerts,
      faults,
      missionHistory,
      cameraPreset,
      setCameraPreset,
      simulationPaused,
      setSimulationPaused,
      statusBanner,
      clearStatusBanner: () => setStatusBanner(null),
      selectTestRange,
      takeoff,
      land,
      returnToLaunch,
      emergencyStop,
      resetSimulation,
      startAutonomousMission,
      setControlInput,
      nudgeDrone,
      executeAIAction,
      updateEnvironment,
      applyWeatherPreset,
      addWaypoint,
      updateWaypoint,
      deleteWaypoint,
      resetWaypoints,
      optimizeWaypoints,
      applyPlannedPathToMission,
      toggleFault,
      setRotorEfficiencyLoss,
      setIndividualRotorHealth,
      setNavicFaultMode,
      setCrosswindShear,
      setPayloadMassShift,
      triggerFdirAutonomousReplan,
      clearAllFaults,
      acknowledgeAlert,
      acknowledgeAllAlerts,
      clearResolvedAlerts,
      saveCurrentFlightToHistory,
      deleteMissionRecord,
      resetMissionHistory,
      updateSettings,
      resetSettings,
    }),
    [
      activeModule,
      missionId,
      splashVisible,
      analystOpen,
      setAnalystOpen,
      aeroDrawerOpen,
      setAeroDrawerOpen,
      spaceResourcesOpen,
      setSpaceResourcesOpen,
      commandPaletteOpen,
      pipGimbalVisible,
      windStreamlinesEnabled,
      dgcaAirspaceEnabled,
      gpsFailoverMode,
      setGpsFailoverMode,
      probeDgcaRedZone,
      cbfShieldEnabled,
      triggerAggressiveCbfProbe,
      packetDropRatePct,
      pendingAnalystPrompt,
      openAnalystWithPrompt,
      clearPendingAnalystPrompt,
      activeTacticalPreset,
      engageTacticalMode,
      targetAltitudeM,
      setTargetAltitudeM,
      airframeMode,
      indianMissionPreset,
      selectIndianMissionPreset,
      wireframeTerrain,
      drone,
      environment,
      waypoints,
      plannedRoute,
      swarmEnabled,
      swarmFormation,
      plannerAlgorithm,
      geofenceBufferM,
      showCorridors,
      settings,
      aiSnapshot,
      telemetryHistory,
      alerts,
      faults,
      missionHistory,
      cameraPreset,
      simulationPaused,
      statusBanner,
      selectTestRange,
      takeoff,
      land,
      returnToLaunch,
      emergencyStop,
      resetSimulation,
      startAutonomousMission,
      setControlInput,
      nudgeDrone,
      executeAIAction,
      updateEnvironment,
      applyWeatherPreset,
      addWaypoint,
      updateWaypoint,
      deleteWaypoint,
      resetWaypoints,
      optimizeWaypoints,
      applyPlannedPathToMission,
      toggleFault,
      setRotorEfficiencyLoss,
      setIndividualRotorHealth,
      setNavicFaultMode,
      setCrosswindShear,
      setPayloadMassShift,
      triggerFdirAutonomousReplan,
      clearAllFaults,
      acknowledgeAlert,
      acknowledgeAllAlerts,
      clearResolvedAlerts,
      saveCurrentFlightToHistory,
      deleteMissionRecord,
      resetMissionHistory,
      updateSettings,
      resetSettings,
    ]
  );

  return <SimulationContext.Provider value={value}>{children}</SimulationContext.Provider>;
}

export function useSimulation() {
  const ctx = useContext(SimulationContext);
  if (!ctx) throw new Error('useSimulation must be used inside SimulationProvider');
  return ctx;
}
