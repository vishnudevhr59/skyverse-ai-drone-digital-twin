import React, { useCallback, useEffect, useState } from 'react';
import { BrainCircuit, Download, FileJson, Loader2, RefreshCw, X } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { getRangeConfig } from '../../data/worldEnvironment';
import { GeminiAnalystReport } from '../../types/drone';

const QUICK_PROMPTS = [
  'Full 6-DOF stability margin & actuator degradation audit',
  'Assess EKF Kalman innovation residuals & NavIC/INS integrity',
  'Evaluate 3-UAV swarm corridor deconfliction & FDIR readiness',
  'Recommend PID/LQR gain margins for current crosswind shear',
];

export const AIMissionAnalystPanel: React.FC = () => {
  const {
    analystOpen,
    setAnalystOpen,
    pendingAnalystPrompt,
    clearPendingAnalystPrompt,
    missionId,
    drone,
    environment,
    faults,
    swarmEnabled,
    swarmFormation,
    plannerAlgorithm,
    plannedRoute,
    telemetryHistory,
    settings,
  } = useSimulation();

  const [operatorQuery, setOperatorQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<GeminiAnalystReport | null>(null);

  const rangeCfg = getRangeConfig(environment.testRange);

  const buildSnapshotPayload = () => ({
    missionId,
    testRange: rangeCfg.name,
    navigationMode:
      drone.sensors.gps.navSource === 'NavIC/IRNSS + INS'
        ? 'NavIC / IRNSS + INS Tightly-Coupled'
        : 'INS Dead-Reckoning (NavIC Rejected)',
    linkProtocol: 'STANAG 4586 / MAVLink 2.0',
    linkSignalPct: drone.signalStrengthPct,
    flightMode: drone.mode,
    armed: drone.armed,
    positionENU_m: {
      x: Number(drone.position.x.toFixed(2)),
      altitudeAGL: Number(drone.position.y.toFixed(2)),
      z: Number(drone.position.z.toFixed(2)),
    },
    sixDofState: drone.sixDof,
    propulsionBus: {
      voltageV: drone.sensors.battery.voltageV,
      currentA: drone.sensors.battery.currentA,
      powerW: drone.sensors.battery.powerW,
      reservePct: drone.sensors.battery.percentage,
      motors: drone.motors.map((m) => ({
        id: m.id,
        rpm: m.rpm,
        throttlePct: m.throttlePct,
        efficiencyPct: m.efficiencyPct,
        tempC: m.tempC,
        status: m.status,
      })),
    },
    fdirAndEkf: {
      ekf: drone.ekf,
      injectedFaults: {
        rotorLossMotor: `M${faults.rotorLossMotorIndex + 1}`,
        rotorEfficiencyLossPct: faults.rotorEfficiencyLossPct,
        navicFaultMode: faults.navicFaultMode,
        crosswindShearMs: faults.crosswindShearMs,
        imuDrift: faults.imuDrift,
        commDrop: faults.commDrop,
      },
    },
    atmosphere: {
      weather: environment.weather,
      windSpeedMs: environment.windSpeedMs,
      windDirectionDeg: environment.windDirectionDeg,
      ambientTempC: environment.ambientTempC,
    },
    autonomy: {
      swarmEnabled,
      swarmFormation,
      swarmAgents: drone.swarmAgents.map((a) => ({
        callsign: a.callsign,
        separationM: a.separationM,
        corridorStatus: a.corridorStatus,
      })),
      plannerAlgorithm,
      plannedWaypointsCount: plannedRoute.waypoints.length,
    },
  });

  const runAnalysis = useCallback(
    async (customPrompt?: string) => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch('/api/ai/mission-analyst', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            telemetrySnapshot: buildSnapshotPayload(),
            operatorQuery: customPrompt ?? operatorQuery.trim(),
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error || `Server returned HTTP ${response.status}`);
        }
        setReport(data as GeminiAnalystReport);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to connect to Gemini AI Mission Analyst.');
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [drone, environment, faults, missionId, operatorQuery, plannedRoute.waypoints.length, plannerAlgorithm, swarmEnabled, swarmFormation]
  );

  useEffect(() => {
    if (analystOpen && pendingAnalystPrompt) {
      const q = pendingAnalystPrompt;
      setOperatorQuery(q);
      clearPendingAnalystPrompt();
      void runAnalysis(q);
    }
  }, [analystOpen, pendingAnalystPrompt, clearPendingAnalystPrompt, runAnalysis]);

  if (!analystOpen) return null;

  const downloadFlightDataJson = () => {
    const payload = {
      missionId,
      agencyAlignment: 'DRDO ADE / DRDO CAIR Digital Twin Flight-Test Log',
      exportedAt: new Date().toISOString(),
      operator: settings.profile,
      telemetrySnapshot: buildSnapshotPayload(),
      geminiDiagnosticReport: report,
      timeSeriesSamples: telemetryHistory,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${missionId}_flight_test_log_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadFlightDataCsv = () => {
    const headers = [
      'Time',
      'Alt_m',
      'Phi_Roll_deg',
      'Theta_Pitch_deg',
      'p_deg_s',
      'q_deg_s',
      'r_deg_s',
      'Va_Airspeed_ms',
      'Vg_Groundspeed_ms',
      'Alpha_AoA_deg',
      'Bus_V',
      'Bus_A',
      'Bus_W',
      'EKF_PosResid_m',
      'EKF_VelResid_ms',
      'EKF_NIS_ChiSq',
      'Stability_pct',
    ];
    const rows = telemetryHistory.map((s) =>
      [
        s.timeLabel,
        s.altitudeM,
        s.rollDeg,
        s.pitchDeg,
        s.pDegS,
        s.qDegS,
        s.rDegS,
        s.airspeedMs,
        s.horizontalSpeedMs,
        s.alphaDeg,
        s.voltageV,
        s.currentA,
        s.powerW,
        s.ekfPosResidualM,
        s.ekfVelResidualMs,
        s.ekfNisChiSq,
        s.stabilityScore,
      ].join(',')
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${missionId}_6dof_fdir_log_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const readinessTone = (level: string) => {
    if (level.includes('ABORT')) return 'text-rose-400';
    if (level.includes('RECOVERY') || level.includes('CAUTION')) return 'text-amber-400';
    return 'text-emerald-400';
  };

  return (
    <aside className="fixed inset-y-0 right-0 z-40 w-full sm:w-[440px] flex flex-col bg-white dark:bg-[#070b14] border-l border-slate-200 dark:border-slate-800 shadow-2xl">
      {/* Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <BrainCircuit className="w-4 h-4 text-cyan-500 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
              AI Mission Analyst
            </h2>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
              Gemini Telemetry Diagnostics · {missionId}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setAnalystOpen(false)}
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
          aria-label="Close AI Mission Analyst"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Live Telemetry Context Strip */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0a101d] text-[11px] font-mono text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <span>
          φ:{drone.sixDof.phiDeg.toFixed(1)}° θ:{drone.sixDof.thetaDeg.toFixed(1)}° α:{drone.sixDof.alphaDeg.toFixed(1)}°
        </span>
        <span>
          EKF χ²:{drone.ekf.nisChiSquare.toFixed(1)} · M{faults.rotorLossMotorIndex + 1}:
          {100 - faults.rotorEfficiencyLossPct}%
        </span>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Query Input & Presets */}
        <div className="space-y-2.5">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Flight-Test Engineering Diagnostic Query
          </label>
          <textarea
            rows={2}
            value={operatorQuery}
            onChange={(e) => setOperatorQuery(e.target.value)}
            placeholder="Optional focus (e.g., Evaluate roll stability margin under 35% M2 loss)..."
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1324] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500 resize-none"
          />

          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setOperatorQuery(q);
                  runAnalysis(q);
                }}
                disabled={loading}
                className="text-left px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b1222] hover:border-cyan-500/60 text-[11px] text-slate-600 dark:text-slate-300 transition-colors cursor-pointer disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => runAnalysis()}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:bg-cyan-800 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            {loading ? 'Ingesting 6-DOF Telemetry & Diagnosing...' : 'Run Gemini Flight-Test Diagnosis'}
          </button>
        </div>

        {/* Error Display */}
        {error && (
          <div className="p-3.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300 space-y-1">
            <p className="font-semibold">Gemini Mission Analyst Error</p>
            <p className="leading-relaxed">{error}</p>
          </div>
        )}

        {/* Structured Diagnostic Output */}
        {report && (
          <div className="space-y-4">
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b1222] space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className={`font-semibold ${readinessTone(report.analysis.readinessLevel)}`}>
                  {report.analysis.readinessLevel}
                </span>
                <span className="text-slate-500">{new Date(report.generatedAt).toLocaleTimeString()}</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                {report.analysis.executiveSummary}
              </p>
            </div>

            {/* Control-Loop Stability Margin */}
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">Control-Loop Stability Margins</span>
                <span className="font-mono text-cyan-600 dark:text-cyan-400">
                  {report.analysis.stabilityMarginAssessment.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                <div className="p-2 rounded bg-slate-50 dark:bg-[#070b14]">
                  <span className="text-slate-400 block text-[10px]">Phase Margin Est.</span>
                  <span className="text-slate-900 dark:text-slate-100 font-semibold">
                    {report.analysis.stabilityMarginAssessment.phaseMarginEstimateDeg.toFixed(1)}°
                  </span>
                </div>
                <div className="p-2 rounded bg-slate-50 dark:bg-[#070b14]">
                  <span className="text-slate-400 block text-[10px]">Gain Margin Est.</span>
                  <span className="text-slate-900 dark:text-slate-100 font-semibold">
                    {report.analysis.stabilityMarginAssessment.gainMarginEstimateDb.toFixed(1)} dB
                  </span>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {report.analysis.stabilityMarginAssessment.analysis}
              </p>
            </div>

            {/* Actuator & Propulsion Bus */}
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">Actuator &amp; Bus Diagnosis</span>
                <span className="font-mono text-amber-500">
                  Sat. Risk {report.analysis.actuatorAndPowerDiagnosis.saturationRiskPct}%
                </span>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {report.analysis.actuatorAndPowerDiagnosis.analysis}
              </p>
            </div>

            {/* FDIR & Kalman Filter */}
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">EKF Residuals &amp; FDIR</span>
                <span className="font-mono text-cyan-600 dark:text-cyan-400">
                  {report.analysis.fdirAndKalmanAssessment.navIntegrity}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {report.analysis.fdirAndKalmanAssessment.ekfInnovationVerdict}
              </p>
              <p className="text-xs font-mono text-slate-700 dark:text-slate-300 pt-1 border-t border-slate-100 dark:border-slate-800">
                Replan Advisory: {report.analysis.fdirAndKalmanAssessment.replanAdvisory}
              </p>
            </div>

            {/* Numbered Recommendations */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Flight-Test Engineering Recommendations
              </h3>
              {report.analysis.recommendations.map((rec, i) => (
                <div
                  key={`${rec.subsystem}-${i}`}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0a101d] space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span
                      className={
                        rec.priority.includes('P1')
                          ? 'text-rose-500 font-semibold'
                          : rec.priority.includes('P2')
                          ? 'text-amber-500 font-semibold'
                          : 'text-cyan-500'
                      }
                    >
                      {rec.priority}
                    </span>
                    <span className="text-slate-400">{rec.subsystem}</span>
                  </div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{rec.action}</p>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{rec.rationale}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {!report && !loading && !error && (
          <div className="p-5 rounded-lg border border-dashed border-slate-300 dark:border-slate-800 text-center space-y-1.5">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">Ready for Telemetry Ingestion</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Click &ldquo;Run Gemini Flight-Test Diagnosis&rdquo; to evaluate current 6-DOF state-space stability
              margins, actuator degradation, EKF innovation residuals, and swarm corridors.
            </p>
          </div>
        )}
      </div>

      {/* Footer Export Controls */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0a101d] grid grid-cols-2 gap-2 shrink-0">
        <button
          type="button"
          onClick={downloadFlightDataJson}
          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-cyan-500 cursor-pointer whitespace-nowrap"
        >
          <FileJson className="w-3.5 h-3.5 text-cyan-500" />
          Export JSON Log
        </button>
        <button
          type="button"
          onClick={downloadFlightDataCsv}
          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1628] text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-cyan-500 cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-cyan-500" />
          Export 6-DOF CSV
        </button>
      </div>
    </aside>
  );
};
