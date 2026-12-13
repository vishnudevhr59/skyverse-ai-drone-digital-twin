import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  BrainCircuit,
  Camera,
  Command,
  Crosshair,
  Fan,
  FlaskConical,
  Globe2,
  MapPin,
  Navigation,
  OctagonAlert,
  Radio,
  RotateCcw,
  Search,
  ShieldAlert,
  Users,
  Wind,
  X,
} from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';

interface PaletteAction {
  id: string;
  category: 'Flight Ops' | '3D & Tactical HUD' | 'Indian Space & UTM' | 'Avionics & Labs' | 'Faults & Failover';
  title: string;
  subtitle: string;
  shortcut?: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
}

export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setActiveModule,
    setAnalystOpen,
    setAeroDrawerOpen,
    setSpaceResourcesOpen,
    pipGimbalVisible,
    setPipGimbalVisible,
    windStreamlinesEnabled,
    setWindStreamlinesEnabled,
    dgcaAirspaceEnabled,
    setDgcaAirspaceEnabled,
    swarmEnabled,
    setSwarmEnabled,
    cbfShieldEnabled,
    setCbfShieldEnabled,
    gpsFailoverMode,
    setGpsFailoverMode,
    probeDgcaRedZone,
    triggerAggressiveCbfProbe,
    selectTestRange,
    setCameraPreset,
    takeoff,
    land,
    returnToLaunch,
    emergencyStop,
    resetSimulation,
    engageTacticalMode,
    setRotorEfficiencyLoss,
    clearAllFaults,
  } = useSimulation();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const actions: PaletteAction[] = useMemo(
    () => [
      {
        id: 'takeoff',
        category: 'Flight Ops',
        title: 'Takeoff to 16 m AGL Hover Envelope',
        subtitle: 'Arm 6-DOF propulsion bus and initiate vertical climb',
        icon: ArrowUp,
        run: () => takeoff(),
      },
      {
        id: 'swarm-sortie',
        category: 'Flight Ops',
        title: 'Engage 3-UAV Waypoint Swarm Sortie',
        subtitle: 'Launch ADE-LEAD-01 + CAIR-SWARM-02/03 autonomous route',
        icon: Users,
        run: () => engageTacticalMode('WAYPOINT_SWARM'),
      },
      {
        id: 'terrain-follow',
        category: 'Flight Ops',
        title: 'Engage LIDAR Terrain-Following Mode',
        subtitle: 'Track Bhuvan DEM elevation contour using AGL LIDAR',
        icon: Navigation,
        run: () => engageTacticalMode('TERRAIN_FOLLOW'),
      },
      {
        id: 'rtl',
        category: 'Flight Ops',
        title: 'Return to Launch (RTL)',
        subtitle: 'Autonomous return to primary ATR-1 / CAIR-1 recovery pad',
        icon: Navigation,
        run: () => returnToLaunch(),
      },
      {
        id: 'land',
        category: 'Flight Ops',
        title: 'Controlled Vertical Landing',
        subtitle: 'Descend and disarm at current position',
        icon: Navigation,
        run: () => land(),
      },
      {
        id: 'terminate',
        category: 'Flight Ops',
        title: 'Emergency Flight Termination',
        subtitle: 'Cut propulsion bus immediately and archive abort sortie',
        icon: OctagonAlert,
        run: () => emergencyStop(),
      },
      {
        id: 'reset',
        category: 'Flight Ops',
        title: 'Reset Digital Twin & Clear Faults',
        subtitle: 'Restore primary pad state and nominal EKF/FDIR',
        icon: RotateCcw,
        run: () => resetSimulation(),
      },
      {
        id: 'toggle-streamlines',
        category: '3D & Tactical HUD',
        title: `${windStreamlinesEnabled ? 'Hide' : 'Show'} 3D Wind-Field & Rotor Wake Streamlines`,
        subtitle: 'Visualize airflow deflection around buildings and helical rotor downwash',
        icon: Wind,
        run: () => setWindStreamlinesEnabled(!windStreamlinesEnabled),
      },
      {
        id: 'toggle-pip',
        category: '3D & Tactical HUD',
        title: `${pipGimbalVisible ? 'Hide' : 'Show'} PiP EO/IR Thermal Gimbal Camera Feed`,
        subtitle: 'Target lock-on bounding boxes, 1x/4x/10x zoom reticle, and LRF',
        icon: Crosshair,
        run: () => setPipGimbalVisible(!pipGimbalVisible),
      },
      {
        id: 'toggle-dgca',
        category: 'Indian Space & UTM',
        title: `${dgcaAirspaceEnabled ? 'Hide' : 'Show'} DGCA Digital Sky Red/Yellow/Green Airspace`,
        subtitle: 'Toggle UAS Rules 2021 zones, HAL Airport funnel & Challakere ATR corridor',
        icon: ShieldAlert,
        run: () => setDgcaAirspaceEnabled(!dgcaAirspaceEnabled),
      },
      {
        id: 'probe-dgca-red',
        category: 'Indian Space & UTM',
        title: 'Probe DGCA Red Zone CBF Boundary Repulsion',
        subtitle: 'Drive UAV toward HAL Funnel / ATR Red Core to verify CBF repulsion',
        icon: ShieldAlert,
        run: () => {
          setActiveModule('command-center');
          probeDgcaRedZone();
        },
      },
      {
        id: 'open-space-resources',
        category: 'Indian Space & UTM',
        title: 'Open ISRO / DRDO Indian Space Resources Drawer',
        subtitle: 'Inspect NavIC ICD, MOSDAC wind profiles, Bhuvan 3D DEM & DGCA UTM',
        icon: Globe2,
        run: () => setSpaceResourcesOpen(true),
      },
      {
        id: 'range-bengaluru',
        category: 'Indian Space & UTM',
        title: 'Switch Range: Bengaluru Urban Airspace (12.9716° N)',
        subtitle: 'Load CV Raman Nagar CAIR/ADE buildings & HAL Airport Red Funnel',
        icon: MapPin,
        run: () => selectTestRange('BENGALURU_URBAN'),
      },
      {
        id: 'range-challakere',
        category: 'Indian Space & UTM',
        title: 'Switch Range: DRDO Challakere ATR (Chitradurga)',
        subtitle: 'Load ADE Aeronautical Test Range & Tactical Runway Corridor',
        icon: MapPin,
        run: () => selectTestRange('CHALLAKERE_ATR'),
      },
      {
        id: 'failover-sband',
        category: 'Faults & Failover',
        title: 'Engage GPS L1/L5 Jamming → NavIC S-Band Failover',
        subtitle: `Current: ${gpsFailoverMode.replace(/_/g, ' ')} · Preserve lock via 2492 MHz S-Band`,
        icon: Radio,
        run: () => setGpsFailoverMode('GPS_JAMMED_NAVIC_FAILOVER'),
      },
      {
        id: 'failover-nominal',
        category: 'Faults & Failover',
        title: 'Restore Nominal NavIC L5 + S-Band + NVS-01 RTK',
        subtitle: 'Clear GNSS jamming and restore 8-satellite Indian constellation lock',
        icon: Radio,
        run: () => setGpsFailoverMode('NOMINAL'),
      },
      {
        id: 'inject-rotor-fault',
        category: 'Faults & Failover',
        title: 'Inject 35% Rotor M2 Actuator Efficiency Loss',
        subtitle: 'Trigger FDIR control-allocation mixer reconfiguration & A* replan',
        icon: ShieldAlert,
        run: () => setRotorEfficiencyLoss(1, 35),
      },
      {
        id: 'toggle-cbf',
        category: 'Faults & Failover',
        title: `${cbfShieldEnabled ? 'Bypass' : 'Arm'} Control Barrier Function (CBF) Safety Shield`,
        subtitle: 'Toggle QP velocity safety clamping against NFZ & wind shear',
        icon: ShieldAlert,
        run: () => setCbfShieldEnabled(!cbfShieldEnabled),
      },
      {
        id: 'probe-cbf',
        category: 'Faults & Failover',
        title: 'Run Aggressive Obstacle CBF Intrusion Probe',
        subtitle: 'Verify real-time velocity vector clamping in PX4 State Machine',
        icon: ShieldAlert,
        run: () => triggerAggressiveCbfProbe(),
      },
      {
        id: 'clear-faults',
        category: 'Faults & Failover',
        title: 'Clear All Injected Faults & Restore Nominal Bus',
        subtitle: 'Reset rotor loss, NavIC jamming/spoofing, and wind shear gusts',
        icon: RotateCcw,
        run: () => clearAllFaults(),
      },
      {
        id: 'open-aero',
        category: 'Avionics & Labs',
        title: 'Open IIT Ropar / MUSE Lab BEMT & Aero Drawer',
        subtitle: 'Tune RPM, pitch, Ladakh 4,000 m air density & RUFT curves',
        icon: Fan,
        run: () => setAeroDrawerOpen(true),
      },
      {
        id: 'open-analyst',
        category: 'Avionics & Labs',
        title: 'Open DRDO CAIR AI Flight Analyst',
        subtitle: 'Run Gemini 6-DOF stability margin & EKF diagnostic audit',
        icon: BrainCircuit,
        run: () => setAnalystOpen(true),
      },
      {
        id: 'open-vv',
        category: 'Avionics & Labs',
        title: 'Open Engineering V&V & HIL Diagnostics Tab',
        subtitle: 'EKF noise lab, PID/LQR step-response & automated TC-01..03 suite',
        icon: FlaskConical,
        run: () => setActiveModule('vv-diagnostics'),
      },
      {
        id: 'cam-chase',
        category: '3D & Tactical HUD',
        title: 'Camera: Chase Cam',
        subtitle: 'Lock 3D camera behind lead UAV tail',
        icon: Camera,
        run: () => setCameraPreset('chase'),
      },
      {
        id: 'cam-top',
        category: '3D & Tactical HUD',
        title: 'Camera: Top Tactical Map',
        subtitle: 'Overhead orthometric view of DGCA zones & swarm corridors',
        icon: Camera,
        run: () => setCameraPreset('top'),
      },
      {
        id: 'cam-fpv',
        category: '3D & Tactical HUD',
        title: 'Camera: FPV Sensor Pod',
        subtitle: 'Nose-mounted first-person optical viewpoint',
        icon: Camera,
        run: () => setCameraPreset('fpv'),
      },
      {
        id: 'toggle-swarm',
        category: '3D & Tactical HUD',
        title: `${swarmEnabled ? 'Disable' : 'Enable'} 3-UAV Autonomous Swarm`,
        subtitle: 'Toggle CAIR-SWARM-02 & CAIR-SWARM-03 wingmen',
        icon: Users,
        run: () => setSwarmEnabled(!swarmEnabled),
      },
    ],
    [
      cbfShieldEnabled,
      clearAllFaults,
      dgcaAirspaceEnabled,
      emergencyStop,
      engageTacticalMode,
      gpsFailoverMode,
      land,
      pipGimbalVisible,
      probeDgcaRedZone,
      resetSimulation,
      returnToLaunch,
      selectTestRange,
      setActiveModule,
      setAeroDrawerOpen,
      setAnalystOpen,
      setCameraPreset,
      setCbfShieldEnabled,
      setDgcaAirspaceEnabled,
      setGpsFailoverMode,
      setPipGimbalVisible,
      setRotorEfficiencyLoss,
      setSpaceResourcesOpen,
      setSwarmEnabled,
      setWindStreamlinesEnabled,
      swarmEnabled,
      takeoff,
      triggerAggressiveCbfProbe,
      windStreamlinesEnabled,
    ]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.subtitle.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, commandPaletteOpen]);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandPaletteOpen]);

  useEffect(() => {
    if (!commandPaletteOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setCommandPaletteOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        filtered[selectedIndex].run();
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, filtered, selectedIndex, setCommandPaletteOpen]);

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-black/75"
      onClick={() => setCommandPaletteOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Mission Command Palette"
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-slate-700 bg-[#0A1120] text-slate-100 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-800">
          <Search className="w-4 h-4 text-[#38BDF8] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search flight ops, DGCA zones, NavIC failover, EO/IR PiP, wind streamlines..."
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
          />
          <span className="hidden sm:inline text-[11px] font-mono text-slate-500">ESC to close</span>
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
            aria-label="Close Command Palette"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filtered Action List */}
        <div className="max-h-[58vh] overflow-y-auto divide-y divide-slate-800/70">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs font-mono text-slate-500">
              No matching mission commands for &ldquo;{query}&rdquo;
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    item.run();
                    setCommandPaletteOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#38BDF8]/15 text-slate-50' : 'hover:bg-slate-800/50 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#38BDF8]' : 'text-slate-500'}`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{item.title}</p>
                      <p className="text-[11px] font-mono text-slate-400 truncate">{item.subtitle}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 whitespace-nowrap shrink-0">
                    {item.category}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2 border-t border-slate-800 bg-[#070B14] flex items-center justify-between text-[11px] font-mono text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Command className="w-3 h-3 text-[#38BDF8]" />
            SKYVERSE AI Tactical Quick-Launcher
          </span>
          <span>↑↓ Navigate · Enter Execute</span>
        </div>
      </div>
    </div>
  );
};
