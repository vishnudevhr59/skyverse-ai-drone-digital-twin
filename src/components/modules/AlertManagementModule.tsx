import React, { useState } from 'react';
import { CheckCheck, ShieldAlert, Trash2, Zap } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { AlertCategory } from '../../types/drone';
import { FDIRControlPanel } from '../fdir/FDIRControlPanel';

const CATEGORIES: ('All' | AlertCategory)[] = [
  'All',
  'Low Battery',
  'GPS Loss',
  'High Wind',
  'Obstacle Warning',
  'Sensor Abnormality',
  'Comm Interruption',
];

type ToggleableFaultKey = 'gpsLoss' | 'commDrop' | 'imuDrift' | 'lowBatteryTest' | 'motorImbalance';

export const AlertManagementModule: React.FC = () => {
  const {
    alerts,
    faults,
    environment,
    toggleFault,
    clearAllFaults,
    applyWeatherPreset,
    acknowledgeAlert,
    acknowledgeAllAlerts,
    clearResolvedAlerts,
  } = useSimulation();

  const [categoryFilter, setCategoryFilter] = useState<'All' | AlertCategory>('All');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'warning' | 'info'>('all');

  const filtered = alerts.filter((a) => {
    if (categoryFilter !== 'All' && a.category !== categoryFilter) return false;
    if (severityFilter !== 'all' && a.severity !== severityFilter) return false;
    return true;
  });

  const activeCount = alerts.filter((a) => a.active).length;
  const unackCount = alerts.filter((a) => !a.acknowledged).length;

  const faultControls: { key: ToggleableFaultKey; label: string; desc: string }[] = [
    { key: 'lowBatteryTest', label: 'Low Battery Drop (15.8%)', desc: 'Triggers critical battery & RTL advisory' },
    { key: 'gpsLoss', label: 'NavIC / GNSS Signal Loss', desc: 'Drops GNSS satellites to 3 & HDOP 5.2' },
    { key: 'commDrop', label: 'STANAG RF Link Drop', desc: 'Degrades telemetry signal link below 30%' },
    { key: 'imuDrift', label: 'IMU Sensor Abnormality', desc: 'Injects gyroscope bias & attitude drift' },
    { key: 'motorImbalance', label: 'Motor M2 Thrust Fault', desc: 'Simulates 25% ESC throttle deficit on M2' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
            FDIR Safety Watchdog · {activeCount} Active · {unackCount} Unacknowledged
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            FDIR &amp; Alert Management
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={acknowledgeAllAlerts}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-slate-800 dark:text-slate-200 hover:border-cyan-500 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Acknowledge All
          </button>
          <button
            type="button"
            onClick={clearResolvedAlerts}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-slate-700 dark:text-slate-300 hover:text-rose-400 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Resolved
          </button>
        </div>
      </div>

      {/* Full Interactive FDIR & EKF Residual Panel */}
      <FDIRControlPanel />

      {/* Quick Discrete Watchdog Fault Triggers */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Discrete Avionics Fault Toggles
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => applyWeatherPreset(environment.windSpeedMs >= 14 ? 'Clear' : 'Storm')}
              className="px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-medium cursor-pointer"
            >
              {environment.windSpeedMs >= 14 ? 'Clear High Wind' : 'Trigger High Wind Alert'}
            </button>
            <button
              type="button"
              onClick={clearAllFaults}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-cyan-500 cursor-pointer"
            >
              Reset All Faults
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
          {faultControls.map((fc) => {
            const enabled = faults[fc.key];
            return (
              <button
                key={fc.key}
                type="button"
                onClick={() => toggleFault(fc.key)}
                className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  enabled
                    ? 'border-rose-500/70 bg-rose-500/10 text-slate-900 dark:text-slate-50'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d1a] text-slate-700 dark:text-slate-300 hover:border-cyan-500/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className={enabled ? 'text-rose-500 font-semibold' : 'text-slate-400'}>
                    {enabled ? 'INJECTED' : 'NOMINAL'}
                  </span>
                </div>
                <p className="mt-1.5 text-xs font-semibold">{fc.label}</p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">{fc.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0c1324] border border-slate-200 dark:border-slate-800">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0c1324] border border-slate-200 dark:border-slate-800">
          {(['all', 'critical', 'warning', 'info'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                severityFilter === sev
                  ? 'bg-slate-900 dark:bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>
      </div>

      {/* Alert Log List */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ShieldAlert className="w-6 h-6 mx-auto text-slate-400" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No Matching Alerts</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All monitored drone telemetry channels are nominal under current filters. Use the fault injection bench
              above to simulate failure scenarios.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((a) => {
              const sevColor =
                a.severity === 'critical'
                  ? 'text-rose-500'
                  : a.severity === 'warning'
                  ? 'text-amber-500'
                  : 'text-cyan-600 dark:text-cyan-400';

              return (
                <div
                  key={a.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className={`font-semibold uppercase ${sevColor}`}>{a.severity}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-600 dark:text-slate-300">{a.category}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {new Date(a.timestamp).toLocaleTimeString()}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className={a.active ? 'text-rose-500 font-medium' : 'text-emerald-600 dark:text-emerald-400'}>
                        {a.active ? 'Active' : 'Cleared'}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{a.title}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{a.message}</p>
                  </div>

                  <div className="shrink-0">
                    {a.acknowledged ? (
                      <span className="text-xs font-mono text-slate-400">Acknowledged</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => acknowledgeAlert(a.id)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-cyan-500 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        Acknowledge
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
