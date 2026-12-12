import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Box,
  BrainCircuit,
  CloudSun,
  History,
  LayoutDashboard,
  Menu,
  Pause,
  Play,
  Route,
  Settings,
  X,
} from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { ModuleId } from '../../types/drone';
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

interface NavGroup {
  title: string;
  items: { id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Operations',
    items: [
      { id: 'command-center', label: 'Command Center', icon: LayoutDashboard },
      { id: 'digital-twin', label: 'Digital Twin 3D', icon: Box },
      { id: 'ai-control', label: 'AI Flight Control', icon: BrainCircuit },
      { id: 'environment', label: 'Environment Twin', icon: CloudSun },
    ],
  },
  {
    title: 'Planning & Telemetry',
    items: [
      { id: 'path-planning', label: 'Flight Path Planner', icon: Route },
      { id: 'sensors', label: 'Sensor Monitoring', icon: Activity },
      { id: 'analytics', label: 'AI Analytics', icon: BarChart3 },
    ],
  },
  {
    title: 'Governance',
    items: [
      { id: 'alerts', label: 'Alert Management', icon: AlertTriangle },
      { id: 'history', label: 'Mission History', icon: History },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const AppShell: React.FC = () => {
  const {
    activeModule,
    setActiveModule,
    drone,
    alerts,
    settings,
    simulationPaused,
    setSimulationPaused,
    statusBanner,
    clearStatusBanner,
  } = useSimulation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const activeAlertsCount = alerts.filter((a) => a.active && !a.acknowledged).length;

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
      case 'alerts':
        return <AlertManagementModule />;
      case 'history':
        return <MissionHistoryModule />;
      case 'settings':
        return <SettingsModule />;
    }
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#090f1d] border-r border-slate-200 dark:border-slate-800">
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => selectModule('command-center')}
          className="font-display text-base font-bold tracking-wider text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          SKYVERSE <span className="text-cyan-500">AI</span>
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

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Primary Modules">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 text-[11px] font-medium text-slate-400 dark:text-slate-500 tracking-wide">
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
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-cyan-500' : 'text-slate-400'}`} />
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
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs space-y-0.5 shrink-0">
        <p className="font-medium text-slate-800 dark:text-slate-200 truncate">{settings.profile.operatorName}</p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
          {settings.profile.callsign} · {settings.profile.institution}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#060a13] text-slate-900 dark:text-slate-100">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">{SidebarContent}</aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 max-w-[80vw] h-full">{SidebarContent}</div>
          <div
            className="flex-1 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Compact Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#070c17]/95">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Open Navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="lg:hidden font-display text-sm font-bold tracking-wider whitespace-nowrap">
              SKYVERSE <span className="text-cyan-500">AI</span>
            </span>
            <div className="hidden sm:flex items-center gap-3 text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
              <span>MET {formatDuration(drone.flightDurationSec)}</span>
              <span aria-hidden="true">·</span>
              <span>MODE {drone.mode.replace('_', ' ')}</span>
              <span aria-hidden="true">·</span>
              <span>BAT {drone.sensors.battery.percentage.toFixed(1)}%</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSimulationPaused(!simulationPaused)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1527] text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-cyan-500 transition-colors whitespace-nowrap cursor-pointer"
            >
              {simulationPaused ? <Play className="w-3.5 h-3.5 text-cyan-500" /> : <Pause className="w-3.5 h-3.5 text-cyan-500" />}
              {simulationPaused ? 'Resume Sim' : 'Pause Sim'}
            </button>
          </div>
        </header>

        {/* Action Feedback Banner */}
        {statusBanner && (
          <div className="px-4 sm:px-6 pt-3">
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 text-xs text-cyan-800 dark:text-cyan-200">
              <span>{statusBanner}</span>
              <button
                type="button"
                onClick={clearStatusBanner}
                className="text-cyan-600 dark:text-cyan-300 hover:underline whitespace-nowrap cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Active Module Workspace */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">{renderModule()}</main>
      </div>
    </div>
  );
};
