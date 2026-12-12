import React, { useState } from 'react';
import { Download, History, RotateCcw, Save, Search, Trash2 } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { MissionRecord } from '../../types/drone';
import { formatAltitude, formatDistance, formatDuration } from '../../utils/units';

export const MissionHistoryModule: React.FC = () => {
  const {
    missionHistory,
    settings,
    saveCurrentFlightToHistory,
    deleteMissionRecord,
    resetMissionHistory,
  } = useSimulation();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | MissionRecord['status']>('All');
  const [logName, setLogName] = useState('');

  const u = settings.units;

  const filtered = missionHistory.filter((m) => {
    if (statusFilter !== 'All' && m.status !== statusFilter) return false;
    if (query.trim() && !m.name.toLowerCase().includes(query.toLowerCase()) && !m.notes.toLowerCase().includes(query.toLowerCase())) {
      return false;
    }
    return true;
  });

  const totalMissions = missionHistory.length;
  const completedCount = missionHistory.filter((m) => m.status === 'Completed').length;
  const totalDistance = missionHistory.reduce((acc, m) => acc + m.distanceM, 0);
  const totalDuration = missionHistory.reduce((acc, m) => acc + m.durationSec, 0);

  const exportHistoryCsv = () => {
    const header = 'ID,MissionName,Date,DurationSec,DistanceM,MaxAltitudeM,BatteryConsumedPct,Weather,Status';
    const rows = missionHistory.map((m) =>
      [
        m.id,
        `"${m.name.replace(/"/g, '""')}"`,
        m.dateIso,
        m.durationSec,
        m.distanceM,
        m.maxAltitudeM,
        m.batteryConsumedPct,
        m.weather,
        m.status,
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skyverse_mission_history_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
            Local Storage Flight Archive · Persistent Simulation Logs
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Mission History
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={logName}
            onChange={(e) => setLogName(e.target.value)}
            placeholder="Custom log title..."
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1324] text-xs text-slate-900 dark:text-slate-100 w-44 focus:outline-none focus:border-cyan-500"
          />
          <button
            type="button"
            onClick={() => {
              saveCurrentFlightToHistory(logName.trim() || undefined, 'Completed');
              setLogName('');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Current Flight
          </button>
          <button
            type="button"
            onClick={exportHistoryCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-slate-800 dark:text-slate-200 hover:border-cyan-500 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={resetMissionHistory}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-slate-700 dark:text-slate-300 text-xs font-medium whitespace-nowrap cursor-pointer"
            title="Restore Benchmark Dataset"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Aggregate Mission Archive KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Logged Simulations</p>
          <p className="mt-1.5 text-2xl font-mono font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {totalMissions}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Mission Success Rate</p>
          <p className="mt-1.5 text-2xl font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {totalMissions > 0 ? Math.round((completedCount / totalMissions) * 100) : 0}%
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Cumulative Distance</p>
          <p className="mt-1.5 text-2xl font-mono font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {formatDistance(totalDistance, u).value}{' '}
            <span className="text-xs text-slate-400">{formatDistance(totalDistance, u).unit}</span>
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Flight Time</p>
          <p className="mt-1.5 text-2xl font-mono font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {formatDuration(totalDuration)}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search mission name or notes..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1324] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0c1324] border border-slate-200 dark:border-slate-800">
          {(['All', 'Completed', 'Returned Early', 'Aborted'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === st
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Mission Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <History className="w-6 h-6 mx-auto text-slate-400" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No Mission Records Found</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Complete an autonomous flight or click &ldquo;Save Current Flight&rdquo; to archive a simulation record.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d1a] text-slate-500 dark:text-slate-400 font-mono">
                <tr>
                  <th className="px-4 py-3">Mission Name</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Distance</th>
                  <th className="px-4 py-3">Max Altitude</th>
                  <th className="px-4 py-3">Battery Used</th>
                  <th className="px-4 py-3">Weather</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((m) => {
                  const dist = formatDistance(m.distanceM, u);
                  const alt = formatAltitude(m.maxAltitudeM, u);
                  const stColor =
                    m.status === 'Completed'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : m.status === 'Returned Early'
                      ? 'text-amber-500'
                      : 'text-rose-500';
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{m.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {new Date(m.dateIso).toLocaleDateString()} · {m.waypointsCount} WPs · {m.notes}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {formatDuration(m.durationSec)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {dist.value} {dist.unit}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {alt.value} {alt.unit}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {m.batteryConsumedPct.toFixed(1)}%
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{m.weather}</td>
                      <td className={`px-4 py-3 font-mono font-medium whitespace-nowrap ${stColor}`}>{m.status}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteMissionRecord(m.id)}
                          className="p-1.5 rounded hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                          aria-label={`Delete ${m.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
