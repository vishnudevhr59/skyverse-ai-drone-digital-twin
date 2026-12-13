import React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSimulation } from '../../context/SimulationContext';
import { formatCoord, formatTemp } from '../../utils/units';
import { NavicSkyplotAndDgcaPanel } from '../indian/NavicSkyplotAndDgcaPanel';

export const SensorMonitoringModule: React.FC = () => {
  const { drone, telemetryHistory, settings } = useSimulation();
  const s = drone.sensors;
  const u = settings.units;

  const statusTone = (st: string) => {
    if (st === 'Lost' || st === 'Spoofed' || st === 'Critical' || st === 'Fault') return 'text-rose-500';
    if (st === 'Drifting' || st === 'Degraded' || st === 'Low' || st === 'Elevated' || st === 'Interference') {
      return 'text-amber-500';
    }
    return 'text-emerald-600 dark:text-emerald-400';
  };

  const statusGlyph = (st: string) => {
    if (st === 'Lost' || st === 'Spoofed' || st === 'Critical' || st === 'Fault') return '✖';
    if (st === 'Drifting' || st === 'Degraded' || st === 'Low' || st === 'Elevated' || st === 'Interference') return '▲';
    return '●';
  };

  const sensorsList = [
    {
      name: 'NavIC / IRNSS + INS',
      status: s.gps.status,
      primary: `${s.gps.satellites} sats`,
      lines: [
        `Mode: ${s.gps.navSource}`,
        `Lat ${formatCoord(s.gps.lat, 'N', 'S')} · Lon ${formatCoord(s.gps.lon, 'E', 'W')}`,
        `HDOP ${s.gps.hdop.toFixed(2)} · EKF χ² ${drone.ekf.nisChiSquare.toFixed(1)}`,
      ],
    },
    {
      name: '6-DOF IMU Attitude Core',
      status: s.imu.status,
      primary: `${s.imu.yawDeg.toFixed(1)}° ψ`,
      lines: [
        `Roll φ ${drone.sixDof.phiDeg.toFixed(2)}° · Pitch θ ${drone.sixDof.thetaDeg.toFixed(2)}°`,
        `Va ${drone.sixDof.airspeedMs.toFixed(1)} m/s · α ${drone.sixDof.alphaDeg.toFixed(1)}°`,
        `EKF Pos Resid ${drone.ekf.posInnovationM.toFixed(2)} m`,
      ],
    },
    {
      name: '3-Axis Accelerometer',
      status: s.accelerometer.status,
      primary: `${s.accelerometer.magnitude.toFixed(2)} m/s²`,
      lines: [
        `Ax ${s.accelerometer.ax.toFixed(2)} m/s²`,
        `Ay ${s.accelerometer.ay.toFixed(2)} m/s²`,
        `Az ${s.accelerometer.az.toFixed(2)} m/s²`,
      ],
    },
    {
      name: 'Body Rates (p, q, r)',
      status: s.gyroscope.status,
      primary: `${drone.sixDof.pDegS.toFixed(1)} °/s`,
      lines: [
        `Roll Rate p: ${drone.sixDof.pDegS.toFixed(2)} °/s`,
        `Pitch Rate q: ${drone.sixDof.qDegS.toFixed(2)} °/s`,
        `Yaw Rate r: ${drone.sixDof.rDegS.toFixed(2)} °/s`,
      ],
    },
    {
      name: 'Precision Barometer',
      status: s.barometer.status,
      primary: `${s.barometer.pressureHpa.toFixed(2)} hPa`,
      lines: [
        `Baro Alt ${s.barometer.altitudeM.toFixed(2)} m`,
        `Sea-Level Ref 1013.25 hPa`,
        `Sampling ${settings.simulation.telemetryRateHz} Hz`,
      ],
    },
    {
      name: '3-Axis Magnetometer',
      status: s.magnetometer.status,
      primary: `${s.magnetometer.headingDeg.toFixed(1)}° MAG`,
      lines: [
        `Mx ${s.magnetometer.mx.toFixed(1)} µT`,
        `My ${s.magnetometer.my.toFixed(1)} µT`,
        `Mz ${s.magnetometer.mz.toFixed(1)} µT`,
      ],
    },
    {
      name: 'Thermal Sensor Array',
      status: s.temperature.status,
      primary: `${formatTemp(s.temperature.avionicsC, u).value} ${formatTemp(s.temperature.avionicsC, u).unit}`,
      lines: [
        `Battery ${formatTemp(s.temperature.batteryC, u).value} ${formatTemp(s.temperature.batteryC, u).unit}`,
        `Ambient ${formatTemp(s.temperature.ambientC, u).value} ${formatTemp(s.temperature.ambientC, u).unit}`,
        `Thermal Ceiling 65.0 °C`,
      ],
    },
    {
      name: 'Battery Voltage Sensor',
      status: s.battery.status,
      primary: `${s.battery.voltageV.toFixed(2)} V`,
      lines: [
        `Current ${s.battery.currentA.toFixed(1)} A · ${s.battery.powerW.toFixed(0)} W`,
        `Charge ${s.battery.percentage.toFixed(1)}% (${s.battery.mahConsumed} mAh used)`,
        `Pack Config 6S LiPo`,
      ],
    },
  ];

  const isDark = settings.theme === 'dark';
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisTick = isDark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0b1222' : '#ffffff',
    borderColor: isDark ? '#1e293b' : '#cbd5e1',
    fontSize: '12px',
    fontFamily: 'JetBrains Mono, monospace',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
            Avionics Bus Diagnostics · {settings.sensors.gpsMode} · {settings.simulation.telemetryRateHz} Hz Stream
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Sensor Monitoring
          </h1>
        </div>
        <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
          Simulated Sensor Fusion Feed · {telemetryHistory.length} buffered frames
        </div>
      </div>

      {/* ISRO NavIC / IRNSS Polar Skyplot & DGCA Digital Sky UTM */}
      <NavicSkyplotAndDgcaPanel />

      {/* 8-Channel Sensor Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {sensorsList.map((item) => (
          <div
            key={item.name}
            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324] flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{item.name}</span>
              <span className={`font-mono font-medium whitespace-nowrap ${statusTone(item.status)}`}>
                {statusGlyph(item.status)} {item.status}
              </span>
            </div>
            <p className="mt-2.5 text-xl font-mono font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
              {item.primary}
            </p>
            <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1 text-xs font-mono text-slate-500 dark:text-slate-400">
              {item.lines.map((line) => (
                <p key={line} className="truncate">
                  {line}
                </p>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* 4 Live Multi-Channel Sensor Graphs */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* IMU Pitch & Roll */}
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              IMU Attitude Dynamics (Pitch &amp; Roll °)
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">Cyan: Pitch · Amber: Roll</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={telemetryHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="timeLabel" tick={{ fill: axisTick, fontSize: 10 }} minTickGap={24} />
                <YAxis tick={{ fill: axisTick, fontSize: 10 }} domain={[-30, 30]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="pitchDeg" name="Pitch (°)" stroke="#06b6d4" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="rollDeg" name="Roll (°)" stroke="#f59e0b" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Accelerometer Z & Gyroscope Rate */}
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Accelerometer (m/s²) &amp; Gyroscope Rate (°/s)
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">Blue: Accel Y · Emerald: Gyro Z</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={telemetryHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="timeLabel" tick={{ fill: axisTick, fontSize: 10 }} minTickGap={24} />
                <YAxis tick={{ fill: axisTick, fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="accelZ" name="Accel Y (m/s²)" stroke="#3b82f6" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="gyroZ" name="Gyro Z (°/s)" stroke="#10b981" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Barometric Pressure & Altitude */}
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Barometric Pressure (hPa) &amp; Altitude Correlation
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">Barometer Bus</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={telemetryHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="timeLabel" tick={{ fill: axisTick, fontSize: 10 }} minTickGap={24} />
                <YAxis yAxisId="left" tick={{ fill: axisTick, fontSize: 10 }} domain={['auto', 'auto']} />
                <YAxis yAxisId="right" orientation="right" tick={{ fill: axisTick, fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line yAxisId="left" type="monotone" dataKey="baroHpa" name="Pressure (hPa)" stroke="#06b6d4" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line yAxisId="right" type="monotone" dataKey="altitudeM" name="Altitude (m)" stroke="#818cf8" strokeWidth={2} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Battery Voltage & Avionics Thermal */}
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1324]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Battery Voltage (V) &amp; Avionics Temperature (°C)
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">Power &amp; Thermal Bus</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={telemetryHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="timeLabel" tick={{ fill: axisTick, fontSize: 10 }} minTickGap={24} />
                <YAxis yAxisId="left" tick={{ fill: axisTick, fontSize: 10 }} domain={[19, 26]} />
                <YAxis yAxisId="right" orientation="right" tick={{ fill: axisTick, fontSize: 10 }} domain={[10, 65]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line yAxisId="left" type="monotone" dataKey="voltageV" name="Voltage (V)" stroke="#10b981" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line yAxisId="right" type="monotone" dataKey="tempC" name="Avionics (°C)" stroke="#f97316" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
