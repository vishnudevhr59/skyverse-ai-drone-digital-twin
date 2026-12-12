import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Line,
  LineChart,
} from 'recharts';
import { Download, FileJson } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';

export const AIAnalyticsModule: React.FC = () => {
  const { drone, telemetryHistory, environment, settings, aiSnapshot } = useSimulation();

  const latest = telemetryHistory[telemetryHistory.length - 1];
  const isDark = settings.theme === 'dark';
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisTick = isDark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0b1222' : '#ffffff',
    borderColor: isDark ? '#1e293b' : '#cbd5e1',
    fontSize: '12px',
    fontFamily: 'JetBrains Mono, monospace',
  };

  const radarData = [
    { metric: 'Flight Stability', value: latest?.stabilityScore ?? 96 },
    { metric: 'Flight Efficiency', value: latest?.efficiencyScore ?? 91 },
    { metric: 'Sensor Reliability', value: latest?.sensorReliabilityPct ?? 99 },
    { metric: 'Route Efficiency', value: latest?.routeEfficiencyPct ?? 94 },
    { metric: 'Weather Margin', value: aiSnapshot.weatherSafetyScore },
    { metric: 'Signal Quality', value: drone.signalStrengthPct },
  ];

  const motorChartData = drone.motors.map((m) => ({
    name: m.id,
    rpm: m.rpm,
    throttle: m.throttlePct,
    tempC: m.tempC,
  }));

  const downloadCsvReport = () => {
    const headers = [
      'Timestamp',
      'Altitude_m',
      'HorizSpeed_ms',
      'Battery_pct',
      'Voltage_V',
      'Power_W',
      'MotorAvg_RPM',
      'Stability_pct',
      'Efficiency_pct',
      'SensorReliability_pct',
      'RouteEfficiency_pct',
    ];
    const rows = telemetryHistory.map((row) =>
      [
        row.timeLabel,
        row.altitudeM,
        row.horizontalSpeedMs,
        row.batteryPct,
        row.voltageV,
        row.powerW,
        row.motorAvgRpm,
        row.stabilityScore,
        row.efficiencyScore,
        row.sensorReliabilityPct,
        row.routeEfficiencyPct,
      ].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skyverse_flight_report_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadJsonReport = () => {
    const report = {
      platform: 'SKYVERSE AI Digital Twin Simulator',
      disclaimer: 'Simulated telemetry & heuristic AI analysis — no real aircraft hardware connected.',
      generatedAt: new Date().toISOString(),
      operator: settings.profile,
      airframe: settings.drone,
      environment,
      summaryMetrics: {
        flightStabilityPct: latest?.stabilityScore ?? 0,
        flightEfficiencyPct: latest?.efficiencyScore ?? 0,
        sensorReliabilityPct: latest?.sensorReliabilityPct ?? 0,
        routeEfficiencyPct: latest?.routeEfficiencyPct ?? 0,
        batteryRemainingPct: drone.sensors.battery.percentage,
        totalDistanceM: Number(drone.totalDistanceM.toFixed(1)),
        maxAltitudeM: Number(drone.maxAltitudeReachedM.toFixed(1)),
      },
      motors: drone.motors,
      samples: telemetryHistory,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skyverse_telemetry_export_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
            Performance Diagnostics · Exportable Engineering Flight Telemetry
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            AI Analytics &amp; Flight Reports
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={downloadCsvReport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV Report
          </button>
          <button
            type="button"
            onClick={downloadJsonReport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-slate-800 dark:text-slate-200 hover:border-cyan-500 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5" />
            Export JSON Dataset
          </button>
        </div>
      </div>

      {/* 6 Core Analytical KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          { label: 'Flight Stability', value: `${(latest?.stabilityScore ?? 97.2).toFixed(1)}%` },
          { label: 'Battery Consumption', value: `${drone.sensors.battery.powerW.toFixed(0)} W` },
          { label: 'Motor Avg RPM', value: `${latest?.motorAvgRpm ?? 0}` },
          { label: 'Flight Efficiency', value: `${(latest?.efficiencyScore ?? 92.4).toFixed(1)}%` },
          { label: 'Sensor Reliability', value: `${(latest?.sensorReliabilityPct ?? 99.1).toFixed(1)}%` },
          { label: 'Route Efficiency', value: `${(latest?.routeEfficiencyPct ?? 94.2).toFixed(1)}%` },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</p>
            <p className="mt-2 text-2xl font-mono font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Flight Stability & Efficiency Time-Series */}
        <div className="xl:col-span-7 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Flight Stability, Efficiency &amp; Route Efficiency (%)
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">Live Rolling Window</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={telemetryHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="timeLabel" tick={{ fill: axisTick, fontSize: 10 }} minTickGap={22} />
                <YAxis tick={{ fill: axisTick, fontSize: 10 }} domain={[40, 100]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="stabilityScore" name="Flight Stability %" stroke="#06b6d4" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="efficiencyScore" name="Flight Efficiency %" stroke="#3b82f6" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="routeEfficiencyPct" name="Route Efficiency %" stroke="#10b981" strokeWidth={2} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Multi-Axis Aerospace Radar Calibration */}
        <div className="xl:col-span-5 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              System Performance Envelope
            </h2>
            <span className="text-xs font-mono text-cyan-600 dark:text-cyan-400">6-Axis Index</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke={gridStroke} />
                <PolarAngleAxis dataKey="metric" tick={{ fill: axisTick, fontSize: 10 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: axisTick, fontSize: 9 }} />
                <Radar
                  name="Telemetry Index"
                  dataKey="value"
                  stroke="#06b6d4"
                  fill="#06b6d4"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
                <Tooltip contentStyle={tooltipStyle} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Battery Consumption & Power Curve */}
        <div className="xl:col-span-6 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Battery Consumption &amp; Instantaneous Power Draw (W)
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">6S LiPo Telemetry</span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={telemetryHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="timeLabel" tick={{ fill: axisTick, fontSize: 10 }} minTickGap={22} />
                <YAxis yAxisId="left" tick={{ fill: axisTick, fontSize: 10 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fill: axisTick, fontSize: 10 }} domain={[0, 100]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="powerW"
                  name="Power Draw (W)"
                  stroke="#3b82f6"
                  fill="#3b82f6"
                  fillOpacity={0.18}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="batteryPct"
                  name="Battery (%)"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Motor Performance & Sensor Reliability */}
        <div className="xl:col-span-6 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Motor Performance Distribution (RPM &amp; Temp °C)
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">M1–M4 Balance</span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={motorChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="name" tick={{ fill: axisTick, fontSize: 11 }} />
                <YAxis yAxisId="left" tick={{ fill: axisTick, fontSize: 10 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fill: axisTick, fontSize: 10 }} domain={[0, 90]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar yAxisId="left" dataKey="rpm" name="Motor RPM" fill="#06b6d4" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar yAxisId="right" dataKey="tempC" name="Stator Temp (°C)" fill="#f59e0b" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
