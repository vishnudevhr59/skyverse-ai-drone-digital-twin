import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_ENVIRONMENT,
  DEFAULT_SETTINGS,
  DEFAULT_WAYPOINTS,
  INITIAL_MISSION_HISTORY,
  LANDING_ZONES,
} from '../data/worldEnvironment';
import { computeAIDecisions, optimizeWaypointsAI } from '../engine/aiDecisionEngine';
import {
  createInitialDroneState,
  createSeedTelemetrySeries,
  stepDronePhysics,
} from '../engine/flightPhysics';
import {
  AIDecisionSnapshot,
  AlertCategory,
  CameraPreset,
  DroneState,
  EnvironmentState,
  FaultInjectionState,
  FlightControlInput,
  MissionRecord,
  ModuleId,
  SystemAlert,
  TelemetrySample,
  UserSettings,
  Waypoint,
  WeatherCondition,
} from '../types/drone';

const STORAGE_KEYS = {
  SETTINGS: 'skyverse_ai_settings_v1',
  HISTORY: 'skyverse_ai_history_v1',
  WAYPOINTS: 'skyverse_ai_waypoints_v1',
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

interface SimulationContextValue {
  activeModule: ModuleId;
  setActiveModule: (id: ModuleId) => void;
  drone: DroneState;
  droneRef: React.MutableRefObject<DroneState>;
  environment: EnvironmentState;
  environmentRef: React.MutableRefObject<EnvironmentState>;
  waypoints: Waypoint[];
  waypointsRef: React.MutableRefObject<Waypoint[]>;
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

  // Alerts & Faults
  toggleFault: (fault: keyof FaultInjectionState) => void;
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
  const [drone, setDrone] = useState<DroneState>(() => createInitialDroneState());
  const [environment, setEnvironment] = useState<EnvironmentState>(DEFAULT_ENVIRONMENT);
  const [waypoints, setWaypoints] = useState<Waypoint[]>(() =>
    loadJson<Waypoint[]>(STORAGE_KEYS.WAYPOINTS, DEFAULT_WAYPOINTS)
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
      title: 'Digital Twin Airspace Initialized',
      message: 'All 7 campus structures, 4 hazards, and 3 landing zones loaded into virtual collision grid.',
      timestamp: Date.now() - 12000,
      acknowledged: true,
      active: false,
    },
  ]);
  const [faults, setFaults] = useState<FaultInjectionState>({
    gpsLoss: false,
    commDrop: false,
    imuDrift: false,
    lowBatteryTest: false,
    motorImbalance: false,
  });
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('orbit');
  const [simulationPaused, setSimulationPaused] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Refs for zero-teardown 3D rendering and high-frequency physics loop
  const droneRef = useRef<DroneState>(drone);
  const environmentRef = useRef<EnvironmentState>(environment);
  const waypointsRef = useRef<Waypoint[]>(waypoints);
  const settingsRef = useRef<UserSettings>(settings);
  const faultsRef = useRef<FaultInjectionState>(faults);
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
  const activeMissionNameRef = useRef<string>('Autonomous Digital Twin Flight');
  const startBatteryRef = useRef<number>(94.0);
  const bannerTimerRef = useRef<number | null>(null);

  droneRef.current = drone;
  environmentRef.current = environment;
  waypointsRef.current = waypoints;
  settingsRef.current = settings;
  faultsRef.current = faults;
  pausedRef.current = simulationPaused;

  const notify = useCallback((msg: string) => {
    setStatusBanner(msg);
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setStatusBanner(null), 4200);
  }, []);

  // Sync theme class on documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Persist settings, mission history, and waypoints to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {
      // ignore quota error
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
      const consumed = Math.max(0.5, Number((startBatteryRef.current - cur.sensors.battery.percentage).toFixed(1)));
      const record: MissionRecord = {
        id: `msn-${Date.now().toString().slice(-4)}`,
        name: customName || activeMissionNameRef.current || 'Virtual Test Flight',
        dateIso: new Date().toISOString(),
        durationSec: Math.max(5, Math.round(cur.flightDurationSec)),
        distanceM: Math.round(cur.totalDistanceM),
        maxAltitudeM: Number(cur.maxAltitudeReachedM.toFixed(1)),
        batteryConsumedPct: consumed,
        avgSpeedMs:
          cur.flightDurationSec > 1 ? Number((cur.totalDistanceM / cur.flightDurationSec).toFixed(1)) : 0,
        weather: environmentRef.current.weather,
        status,
        waypointsCount: waypointsRef.current.length,
        notes: `Recorded in ${environmentRef.current.weather} conditions (${environmentRef.current.windSpeedMs.toFixed(1)} m/s wind).`,
      };
      setMissionHistory((prev) => [record, ...prev]);
      notify(`Mission "${record.name}" logged to Mission History.`);
    },
    [notify]
  );

  // Primary Simulation Physics & Telemetry Loop (20 Hz physics, 2 Hz chart sampling)
  useEffect(() => {
    let lastTime = performance.now();
    let sampleAccum = 0;

    const interval = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      if (pausedRef.current) return;

      const { nextState, missionCompleted } = stepDronePhysics(
        droneRef.current,
        dt,
        controlInputRef.current,
        environmentRef.current,
        waypointsRef.current,
        settingsRef.current,
        faultsRef.current,
        rtlTargetRef.current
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
        const ai = computeAIDecisions(nextState, env, waypointsRef.current, settingsRef.current, flt);

        const avgRpm = Math.round(
          nextState.motors.reduce((sum, m) => sum + m.rpm, 0) / nextState.motors.length
        );
        const attitudeDeviation = Math.abs(nextState.pitchDeg) + Math.abs(nextState.rollDeg);
        const stabilityScore = Math.max(
          42,
          Math.min(100, Number((99 - attitudeDeviation * 0.55 - env.windSpeedMs * 0.5 - (flt.imuDrift ? 22 : 0)).toFixed(1)))
        );
        const efficiencyScore = Math.max(
          40,
          Math.min(100, Number((95 - env.windSpeedMs * 1.2 - nextState.sensors.battery.powerW * 0.03).toFixed(1)))
        );
        const sensorReliabilityPct = Math.max(
          35,
          Number((99.4 - (flt.gpsLoss ? 28 : 0) - (flt.imuDrift ? 24 : 0) - (flt.commDrop ? 16 : 0)).toFixed(1))
        );
        const routeEfficiencyPct = Math.max(
          55,
          Math.min(99, Number((96 - env.windSpeedMs * 0.7 - (ai.collisionRiskPct > 50 ? 12 : 0)).toFixed(1)))
        );

        const nowDate = new Date();
        const sample: TelemetrySample = {
          timestamp: nowDate.getTime(),
          timeLabel: nowDate.toTimeString().slice(0, 8),
          altitudeM: Number(nextState.position.y.toFixed(1)),
          horizontalSpeedMs: Number(nextState.horizontalSpeedMs.toFixed(1)),
          verticalSpeedMs: Number(nextState.verticalSpeedMs.toFixed(1)),
          batteryPct: nextState.sensors.battery.percentage,
          voltageV: nextState.sensors.battery.voltageV,
          powerW: nextState.sensors.battery.powerW,
          motorAvgRpm: avgRpm,
          stabilityScore,
          efficiencyScore,
          sensorReliabilityPct,
          routeEfficiencyPct,
          pitchDeg: nextState.pitchDeg,
          rollDeg: nextState.rollDeg,
          accelZ: nextState.sensors.accelerometer.ay,
          gyroZ: nextState.sensors.gyroscope.gz,
          baroHpa: nextState.sensors.barometer.pressureHpa,
          magHeading: nextState.sensors.magnetometer.headingDeg,
          tempC: nextState.sensors.temperature.avionicsC,
          windMs: Number(env.windSpeedMs.toFixed(1)),
          signalStrengthPct: nextState.signalStrengthPct,
        };

        setTelemetryHistory((prev) => [...prev.slice(-59), sample]);

        // Evaluate live alert rules
        upsertAlert(
          'Low Battery',
          nextState.sensors.battery.percentage <= 18 ? 'critical' : 'warning',
          nextState.sensors.battery.percentage <= 18 ? 'Critical Battery Voltage' : 'Low Battery Advisory',
          `Battery reserve at ${nextState.sensors.battery.percentage.toFixed(1)}% (${nextState.sensors.battery.voltageV.toFixed(2)} V). Return to landing zone advised.`,
          nextState.sensors.battery.percentage <= 30
        );

        upsertAlert(
          'GPS Loss',
          'critical',
          'GNSS / RTK Signal Degraded',
          `Satellite lock dropped to ${nextState.sensors.gps.satellites} sats (HDOP ${nextState.sensors.gps.hdop}). Switching to optical-baro fusion.`,
          flt.gpsLoss
        );

        upsertAlert(
          'High Wind',
          env.windSpeedMs >= 16 ? 'critical' : 'warning',
          'High Crosswind Gust Detected',
          `Sustained wind speed ${env.windSpeedMs.toFixed(1)} m/s from ${env.windDirectionDeg}° exceeds optimal survey envelope.`,
          env.windSpeedMs >= 12.5
        );

        upsertAlert(
          'Obstacle Warning',
          ai.collisionRiskPct >= 70 ? 'critical' : 'warning',
          `Obstacle Proximity: ${ai.nearestObstacleName}`,
          `Slant clearance ${ai.nearestObstacleDistM.toFixed(1)} m (Collision risk ${ai.collisionRiskPct}%).`,
          nextState.position.y > 0.6 && ai.collisionRiskPct >= 52
        );

        upsertAlert(
          'Sensor Abnormality',
          'warning',
          flt.motorImbalance ? 'Motor M2 Thrust / Thermal Anomaly' : 'IMU Attitude Drift Detected',
          flt.motorImbalance
            ? 'Motor M2 Front-Right exhibits 22% throttle deficit and elevated stator temperature.'
            : 'Gyroscope bias exceeded 4.5°/s tolerance; recalibration recommended.',
          flt.imuDrift || flt.motorImbalance
        );

        upsertAlert(
          'Comm Interruption',
          'critical',
          'Telemetry Link Signal Drop',
          `RF link strength fell to ${nextState.signalStrengthPct}%. Failsafe RTL watchdog standing by.`,
          flt.commDrop || nextState.signalStrengthPct < 45
        );
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [saveCurrentFlightToHistory, upsertAlert]);

  // Flight control actions
  const takeoff = useCallback(() => {
    rtlTargetRef.current = null;
    if (droneRef.current.mode === 'STANDBY' || droneRef.current.mode === 'EMERGENCY_STOP') {
      startBatteryRef.current = droneRef.current.sensors.battery.percentage;
    }
    const next: DroneState = { ...droneRef.current, mode: 'TAKING_OFF', armed: true };
    droneRef.current = next;
    setDrone(next);
    notify('Simulated Takeoff initiated — ascending to 14 m AGL hover.');
  }, [notify]);

  const land = useCallback(() => {
    const next: DroneState = { ...droneRef.current, mode: 'LANDING' };
    droneRef.current = next;
    setDrone(next);
    notify('Controlled vertical landing sequence engaged.');
  }, [notify]);

  const returnToLaunch = useCallback(
    (zoneId?: string) => {
      const targetZone = zoneId ? LANDING_ZONES.find((z) => z.id === zoneId) : null;
      rtlTargetRef.current = targetZone ? { x: targetZone.x, z: targetZone.z } : null;
      const next: DroneState = { ...droneRef.current, mode: 'RTL', armed: true };
      droneRef.current = next;
      setDrone(next);
      notify(`Return-to-Launch active${targetZone ? ` → ${targetZone.name}` : ' → Nearest Landing Zone'}.`);
    },
    [notify]
  );

  const emergencyStop = useCallback(() => {
    const wasAirborne = droneRef.current.position.y > 0.5;
    const next: DroneState = { ...droneRef.current, mode: 'EMERGENCY_STOP', armed: false };
    droneRef.current = next;
    setDrone(next);
    if (wasAirborne) {
      saveCurrentFlightToHistory('Emergency Aborted Flight', 'Aborted');
    }
    notify('EMERGENCY STOP triggered — virtual motor power cut immediately.');
  }, [notify, saveCurrentFlightToHistory]);

  const resetSimulation = useCallback(() => {
    rtlTargetRef.current = null;
    const fresh = createInitialDroneState();
    droneRef.current = fresh;
    startBatteryRef.current = fresh.sensors.battery.percentage;
    setDrone(fresh);
    setFaults({
      gpsLoss: false,
      commDrop: false,
      imuDrift: false,
      lowBatteryTest: false,
      motorImbalance: false,
    });
    notify('Digital Twin reset to LZ-Alpha Primary Pad (94% battery).');
  }, [notify]);

  const startAutonomousMission = useCallback(
    (missionName?: string) => {
      if (waypointsRef.current.length === 0) {
        notify('Add at least one waypoint in Flight Path Planning first.');
        return;
      }
      rtlTargetRef.current = null;
      activeMissionNameRef.current = missionName || `Autonomous Survey #${Math.floor(1050 + Math.random() * 900)}`;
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
      notify(`Autonomous Waypoint Mission started (${waypointsRef.current.length} waypoints).`);
    },
    [notify]
  );

  const setControlInput = useCallback((key: keyof FlightControlInput, pressed: boolean) => {
    controlInputRef.current[key] = pressed;
    if (pressed && (droneRef.current.mode === 'STANDBY' || droneRef.current.mode === 'EMERGENCY_STOP')) {
      const next: DroneState = {
        ...droneRef.current,
        mode: 'MANUAL',
        armed: true,
        position: {
          ...droneRef.current.position,
          y: Math.max(2.5, droneRef.current.position.y),
        },
      };
      droneRef.current = next;
      setDrone(next);
    }
  }, []);

  const nudgeDrone = useCallback(
    (direction: keyof FlightControlInput) => {
      setControlInput(direction, true);
      window.setTimeout(() => {
        setControlInput(direction, false);
      }, 420);
    },
    [setControlInput]
  );

  // Environment controls
  const updateEnvironment = useCallback((partial: Partial<EnvironmentState>) => {
    setEnvironment((prev) => ({ ...prev, ...partial }));
  }, []);

  const applyWeatherPreset = useCallback(
    (weather: WeatherCondition) => {
      const presets: Record<WeatherCondition, Partial<EnvironmentState>> = {
        Clear: { weather: 'Clear', windSpeedMs: 3.2, rainIntensity: 0, fogDensity: 0.1, ambientTempC: 22.0 },
        Windy: { weather: 'Windy', windSpeedMs: 14.5, rainIntensity: 0, fogDensity: 0.16, ambientTempC: 18.5 },
        Rain: { weather: 'Rain', windSpeedMs: 9.2, rainIntensity: 0.65, fogDensity: 0.34, ambientTempC: 15.0 },
        Fog: { weather: 'Fog', windSpeedMs: 2.8, rainIntensity: 0.1, fogDensity: 0.78, ambientTempC: 13.5 },
        Storm: { weather: 'Storm', windSpeedMs: 19.5, rainIntensity: 1.0, fogDensity: 0.52, ambientTempC: 11.5 },
      };
      setEnvironment((prev) => ({ ...prev, ...presets[weather] }));
      notify(`Environment updated to ${weather} weather profile.`);
    },
    [notify]
  );

  // Waypoint controls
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
    setWaypoints(DEFAULT_WAYPOINTS);
    notify('Flight path reset to default 5-waypoint inspection corridor.');
  }, [notify]);

  const optimizeWaypoints = useCallback(() => {
    setWaypoints((prev) => optimizeWaypointsAI(prev, environmentRef.current));
    notify('Simulated AI Route Optimizer re-sequenced waypoints and raised obstacle clearances.');
  }, [notify]);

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
          notify(`Elevated aircraft to ${next.position.y.toFixed(0)} m AGL safe clearance layer.`);
          break;
        }
        case 'OPTIMIZE_ROUTE':
          optimizeWaypoints();
          break;
        case 'REDUCE_SPEED':
          setSettings((prev) => ({
            ...prev,
            drone: { ...prev.drone, maxHorizontalSpeedMs: 10 },
          }));
          notify('Cruise velocity envelope capped at 10 m/s for adverse weather stability.');
          break;
        case 'START_AUTO':
          startAutonomousMission('AI-Assisted Autonomous Mission');
          break;
      }
    },
    [notify, optimizeWaypoints, returnToLaunch, startAutonomousMission]
  );

  // Alerts & Faults
  const toggleFault = useCallback((fault: keyof FaultInjectionState) => {
    setFaults((prev) => ({ ...prev, [fault]: !prev[fault] }));
  }, []);

  const clearAllFaults = useCallback(() => {
    setFaults({
      gpsLoss: false,
      commDrop: false,
      imuDrift: false,
      lowBatteryTest: false,
      motorImbalance: false,
    });
    notify('All injected simulation faults cleared.');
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

  // Mission history
  const deleteMissionRecord = useCallback((id: string) => {
    setMissionHistory((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const resetMissionHistory = useCallback(() => {
    setMissionHistory(INITIAL_MISSION_HISTORY);
    notify('Mission history restored to benchmark test dataset.');
  }, [notify]);

  // Settings
  const updateSettings = useCallback((updater: (prev: UserSettings) => UserSettings) => {
    setSettings((prev) => updater(prev));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    notify('All configuration parameters reset to aerospace defaults.');
  }, [notify]);

  const aiSnapshot = useMemo(
    () => computeAIDecisions(drone, environment, waypoints, settings, faults),
    [drone, environment, waypoints, settings, faults]
  );

  const value = useMemo<SimulationContextValue>(
    () => ({
      activeModule,
      setActiveModule,
      drone,
      droneRef,
      environment,
      environmentRef,
      waypoints,
      waypointsRef,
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
      toggleFault,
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
      drone,
      environment,
      waypoints,
      settings,
      aiSnapshot,
      telemetryHistory,
      alerts,
      faults,
      missionHistory,
      cameraPreset,
      simulationPaused,
      statusBanner,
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
      toggleFault,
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
