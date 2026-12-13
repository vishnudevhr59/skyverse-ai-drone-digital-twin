import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Box,
  BrainCircuit,
  CloudSun,
  Command,
  Fan,
  FlaskConical,
  Globe2,
  History,
  LayoutDashboard,
  Menu,
  Pause,
  Play,
  RotateCcw,
  Route,
  Settings,
  X,
} from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { ModuleId, TestRangeId } from '../../types/drone';
import { formatDuration } from '../../utils/units';
import { CommandCenterModule } from '../modules/CommandCenterModule';
import { DigitalTwinSimulatorModule } from '../modules/DigitalTwinSimulatorModule';
import { AIFlightControlModule } from '../modules/AIFlightControlModule';
import { EnvironmentTwinModule } from '../modules/EnvironmentTwinModule';
import { FlightPathPlanningModule } from '../modules/FlightPathPlanningModule';
import { SensorMonitoringModule } from '../modules/SensorMonitoringModule';
import { AIAnalyticsModule } from '../modules/AIAnalyticsModule';
import { AlertManagementModule } from '../modules/AlertManagementModule';
import { MissionHistoryModule } from '../modules/MissionHistoryModule';
import { SettingsModule } from '../modules/SettingsModule';
import { VVDiagnosticsModule } from '../modules/VVDiagnosticsModule';
import { AIMissionAnalystPanel } from '../analyst/AIMissionAnalystPanel';
import { PropellerAeroDrawer } from '../aero/PropellerAeroDrawer';
import { IndianSpaceResourcesDrawer } from '../indian/IndianSpaceResourcesDrawer';
import { CommandPalette } from '../hud/CommandPalette';
import { MavlinkBusStrip } from '../telemetry/MavlinkBusStrip';
import { AerospaceSplashScreen } from '../splash/AerospaceSplashScreen';

interface NavGroup {
  title: string;
  items: { id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Mission Operations',
    items: [
      { id: 'command-center', label: 'Command Center', icon: LayoutDashboard },
      { id: 'digital-twin', label: '6-DOF Digital Twin', icon: Box },
      { id: 'ai-control', label: 'CAIR AI & Swarm', icon: BrainCircuit },
      { id: 'environment', label: 'Test Range Twin', icon: CloudSun },
    ],
  },
  {
    title: 'Guidance & Telemetry',
    items: [
      { id: 'path-planning', label: 'A* / RRT* Planner', icon: Route },
      { id: 'sensors', label: 'NavIC / INS & Bus', icon: Activity },
      { id: 'analytics', label: 'Flight Analytics', icon: BarChart3 },
    ],
  },
  {
    title: 'V&V, FDIR & Governance',
    items: [
      { id: 'vv-diagnostics', label: 'V&V & HIL Diagnostics', icon: FlaskConical },
      { id: 'alerts', label: 'FDIR & Alerts', icon: AlertTriangle },
      { id: 'history', label: 'Sortie History', icon: History },
      { id: 'settings', label: 'System Config', icon: Settings },
    ],
  },
];

export const AppShell: React.FC = () => {
  const {
    activeModule,
    setActiveModule,
    missionId,
    splashVisible,
    setSplashVisible,
    analystOpen,
    setAnalystOpen,
    aeroDrawerOpen,
    setAeroDrawerOpen,
    spaceResourcesOpen,
    setSpaceResourcesOpen,
    setCommandPaletteOpen,
    drone,
    environment,
    alerts,
    settings,
    simulationPaused,
    setSimulationPaused,
    selectTestRange,
    statusBanner,
    clearStatusBanner,
  } = useSimulation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const activeAlertsCount = alerts.filter((a) => a.active && !a.acknowledged).length;

  const navHealthy = drone.sensors.gps.status === 'Nominal';
  const linkHealthy = drone.signalStrengthPct >= 50;

  const selectModule = (id: ModuleId) => {
    setActiveModule(id);
    setMobileMenuOpen(false);
  };

  const renderModule = () => {
    switch (activeModule) {
      case 'command-center':
        return <CommandCenterModule />;
      case 'digital-twin':
        return <DigitalTwinSimulatorModule />;
      case 'ai-control':
        return <AIFlightControlModule />;
      case 'environment':
        return <EnvironmentTwinModule />;
      case 'path-planning':
        return <FlightPathPlanningModule />;
      case 'sensors':
        return <SensorMonitoringModule />;
      case 'analytics':
        return <AIAnalyticsModule />;
      case 'vv-diagnostics':
        return <VVDiagnosticsModule />;
      case 'alerts':
        return <AlertManagementModule />;
      case 'history':
        return <MissionHistoryModule />;
      case 'settings':
        return <SettingsModule />;
    }
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#060A13] border-r border-slate-200 dark:border-slate-800/90">
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setSplashVisible(true);
          }}
          title="Replay Mission Boot Splash Screen"
          className="text-left group cursor-pointer"
        >
          <span className="font-display text-sm font-bold tracking-wider text-slate-900 dark:text-slate-50 block leading-none group-hover:text-[#38BDF8] transition-colors">
            SKYVERSE <span className="text-[#38BDF8]">AI</span>
          </span>
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
            DRDO CAIR / ADE · Replay Intro
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
          aria-label="Close Navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3.5 space-y-5" aria-label="Primary Modules">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-0.5">
            <p className="px-2.5 pb-1 text-[10px] font-mono text-slate-400 dark:text-slate-500 tracking-wider">
              {group.title}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectModule(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#38BDF8]/15 text-sky-700 dark:text-[#38BDF8] border border-[#38BDF8]/30'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#38BDF8]' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'alerts' && activeAlertsCount > 0 && (
                    <span className="font-mono text-[11px] font-semibold text-rose-500">{activeAlertsCount}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Operator Footer */}
      <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 text-xs space-y-0.5 shrink-0">
        <p className="font-medium text-slate-800 dark:text-slate-200 truncate">{settings.profile.operatorName}</p>
        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
          {settings.profile.institution}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#060A13] text-slate-900 dark:text-slate-100">
      {/* Cinematic Aerospace Splash Screen (Auto-boot & Replayable via Top Logo) */}
      <AerospaceSplashScreen visible={splashVisible} onLaunch={() => setSplashVisible(false)} />

      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:block w-56 shrink-0 sticky top-0 h-screen">{SidebarContent}</aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-60 max-w-[80vw] h-full">{SidebarContent}</div>
          <div className="flex-1 bg-black/70" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Defense-Grade Mission Header Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800/90 bg-white/95 dark:bg-[#090F1D]/95 backdrop-blur-md px-4 sm:px-5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Zone 1: Mission ID + Test Range Selector */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-1.5 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Open Navigation"
              >
                <Menu className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => setSplashVisible(true)}
                className="lg:hidden font-display text-sm font-bold tracking-wider text-slate-900 dark:text-slate-50 whitespace-nowrap cursor-pointer"
                title="Replay Mission Boot Splash Screen"
              >
                SKYVERSE <span className="text-[#38BDF8]">AI</span>
              </button>

              <div className="flex items-center gap-2.5 text-xs font-mono">
                <span className="font-semibold text-sky-600 dark:text-[#38BDF8] whitespace-nowrap">{missionId}</span>
                <span className="text-slate-400 dark:text-slate-600">|</span>
                <select
                  aria-label="Test Range Preset"
                  value={environment.testRange}
                  onChange={(e) => selectTestRange(e.target.value as TestRangeId)}
                  className="bg-slate-100 dark:bg-[#0E1729] border border-slate-300 dark:border-slate-700 rounded-md px-2.5 py-1 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#38BDF8] cursor-pointer max-w-[240px]"
                >
                  <option value="CHALLAKERE_ATR">DRDO Challakere ATR (14.31°N, 76.65°E)</option>
                  <option value="BENGALURU_URBAN">HAL Bengaluru Airspace (12.95°N, 77.66°E)</option>
                </select>
              </div>
            </div>

            {/* Zone 2: Navigation Mode & STANAG 4586 / MAVLink 2.0 Link Status (Static LEDs) */}
            <div className="hidden xl:flex items-center gap-5 text-[11px] font-mono text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className={`inline-block w-2 h-2 rounded-full ${navHealthy ? 'bg-[#10B981]' : 'bg-rose-500'}`}
                  aria-hidden="true"
                />
                <span className="text-slate-400">NAV</span>
                <span className={navHealthy ? 'text-slate-900 dark:text-slate-100' : 'text-[#F59E0B] font-semibold'}>
                  {navHealthy ? 'NavIC NVS-03 (L1+L5+S) + INS' : 'CAIR VIO SLAM + INS (GPS-Denied)'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className={`inline-block w-2 h-2 rounded-full ${linkHealthy ? 'bg-[#38BDF8]' : 'bg-[#F59E0B]'}`}
                  aria-hidden="true"
                />
                <span className="text-slate-400">LINK</span>
                <span className="text-slate-900 dark:text-slate-100">
                  STANAG 4586 / MAVLink 2.0 ({drone.signalStrengthPct}%)
                </span>
              </div>

              <div className="text-slate-400 whitespace-nowrap tabular-nums">
                MET {formatDuration(drone.flightDurationSec)}
              </div>
            </div>

            {/* Zone 3: Ctrl+K Command Palette + Quick Labs + AI Analyst + Sim Pause */}
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSplashVisible(true)}
                title="Replay Cinematic Boot Splash Screen"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-[#0E1729] text-xs font-mono text-slate-700 dark:text-slate-300 hover:border-[#38BDF8] hover:text-[#38BDF8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Replay Boot</span>
              </button>

              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                title="Open Command Palette (Ctrl+K)"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-[#0E1729] text-xs font-mono text-slate-700 dark:text-slate-300 hover:border-[#38BDF8] hover:text-[#38BDF8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Command className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Ctrl+K</span>
              </button>

              <button
                type="button"
                onClick={() => setSpaceResourcesOpen(!spaceResourcesOpen)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  spaceResourcesOpen
                    ? 'bg-[#38BDF8] text-[#060A13] font-semibold'
                    : 'border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-[#38BDF8] hover:bg-sky-500/20'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5" />
                ISRO / DRDO Resources
              </button>

              <button
                type="button"
                onClick={() => selectModule(activeModule === 'vv-diagnostics' ? 'command-center' : 'vv-diagnostics')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeModule === 'vv-diagnostics'
                    ? 'bg-[#10B981] text-[#070B14] font-semibold'
                    : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-[#10B981] hover:bg-emerald-500/20'
                }`}
              >
                <FlaskConical className="w-3.5 h-3.5" />
                V&amp;V &amp; HIL
              </button>

              <button
                type="button"
                onClick={() => setAeroDrawerOpen(!aeroDrawerOpen)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  aeroDrawerOpen
                    ? 'bg-[#F59E0B] text-[#070B14] font-semibold'
                    : 'border border-amber-500/45 bg-amber-500/10 text-amber-700 dark:text-[#F59E0B] hover:bg-amber-500/20'
                }`}
              >
                <Fan className="w-3.5 h-3.5" />
                Aero &amp; BEMT
              </button>

              <button
                type="button"
                onClick={() => setAnalystOpen(!analystOpen)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  analystOpen
                    ? 'bg-[#38BDF8] text-[#070B14] font-semibold'
                    : 'border border-[#38BDF8]/50 bg-[#38BDF8]/10 text-sky-700 dark:text-[#38BDF8] hover:bg-[#38BDF8]/20'
                }`}
              >
                <BrainCircuit className="w-3.5 h-3.5" />
                CAIR AI Analyst
              </button>

              <button
                type="button"
                onClick={() => setSimulationPaused(!simulationPaused)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1729] text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-[#38BDF8] transition-colors whitespace-nowrap cursor-pointer"
              >
                {simulationPaused ? (
                  <Play className="w-3.5 h-3.5 text-[#38BDF8]" />
                ) : (
                  <Pause className="w-3.5 h-3.5 text-[#38BDF8]" />
                )}
                {simulationPaused ? 'Resume' : 'Pause'}
              </button>
            </div>
          </div>

          {/* Compact Secondary Nav/Link Readout on Smaller Viewports */}
          <div className="xl:hidden mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span className={navHealthy ? 'text-[#10B981]' : 'text-[#F59E0B]'}>
              ● {navHealthy ? 'NavIC NVS-03 (L1+L5+S) + INS' : 'CAIR VIO SLAM (GPS-Denied)'}
            </span>
            <span>● STANAG 4586 / MAVLink 2.0 ({drone.signalStrengthPct}%)</span>
            <span>MET {formatDuration(drone.flightDurationSec)}</span>
          </div>
        </header>

        {/* Action Feedback Banner */}
        {statusBanner && (
          <div className="px-4 sm:px-6 pt-3">
            <div className="flex items-center justify-between gap-3 px-4 py-2 rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/10 text-xs font-mono text-sky-900 dark:text-sky-200">
              <span>{statusBanner}</span>
              <button
                type="button"
                onClick={clearStatusBanner}
                className="text-sky-700 dark:text-[#38BDF8] hover:underline whitespace-nowrap cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Active Module Workspace */}
        <main className="flex-1 p-4 sm:p-5 max-w-[1720px] w-full mx-auto">{renderModule()}</main>

        {/* Live MAVLink 2.0 / STANAG 4586 Telemetry Bus & Multi-Drone Swarm Sync Strip */}
        <MavlinkBusStrip />
      </div>

      {/* Collapsible Drawers & Ctrl+K Command Palette */}
      <AIMissionAnalystPanel />
      <PropellerAeroDrawer />
      <IndianSpaceResourcesDrawer />
      <CommandPalette />
    </div>
  );
};
