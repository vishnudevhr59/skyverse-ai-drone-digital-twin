import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Pause, Play, Radio, Terminal, Users } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';

type MavMessageName = 'HEARTBEAT' | 'ATTITUDE_QUATERNION' | 'EKF_STATUS_REPORT' | 'ESC_TELEMETRY';

interface MavlinkPacket {
  id: string;
  seq: number;
  sysId: number;
  callsign: string;
  msgId: number;
  msgName: MavMessageName;
  hexFrame: string;
  decodedSummary: string;
  dropped: boolean;
  timestamp: string;
}

const MSG_META: Record<MavMessageName, { id: number; len: number }> = {
  HEARTBEAT: { id: 0, len: 9 },
  ATTITUDE_QUATERNION: { id: 31, len: 16 },
  EKF_STATUS_REPORT: { id: 193, len: 14 },
  ESC_TELEMETRY: { id: 291, len: 16 },
};

function toHex(byte: number): string {
  return (byte & 0xff).toString(16).toUpperCase().padStart(2, '0');
}

function buildMavlink2Hex(seq: number, sysId: number, msgId: number, payloadBytes: number[]): string {
  const len = payloadBytes.length;
  const header = [
    0xfd, // MAVLink v2.0 STX
    len,
    0x00, // incompat_flags
    0x00, // compat_flags
    seq & 0xff,
    sysId & 0xff,
    0x01, // compid = MAV_COMP_ID_AUTOPILOT1
    msgId & 0xff,
    (msgId >> 8) & 0xff,
    (msgId >> 16) & 0xff,
  ];
  // Deterministic X.25/MCRF4XX-style CRC-16 over header[1..] + payload
  let crc = 0xffff;
  for (const b of [...header.slice(1), ...payloadBytes]) {
    let tmp = (b ^ (crc & 0xff)) & 0xff;
    tmp ^= (tmp << 4) & 0xff;
    crc = ((crc >> 8) ^ (tmp << 8) ^ (tmp << 3) ^ (tmp >> 4)) & 0xffff;
  }
  const full = [...header, ...payloadBytes, crc & 0xff, (crc >> 8) & 0xff];
  return full.map(toHex).join(' ');
}

export const MavlinkBusStrip: React.FC = () => {
  const { drone, droneRef, swarmEnabled, packetDropRatePct, setPacketDropRatePct } = useSimulation();
  const [expanded, setExpanded] = useState(false);
  const [paused, setPaused] = useState(false);
  const [filter, setFilter] = useState<'ALL' | MavMessageName>('ALL');
  const [packets, setPackets] = useState<MavlinkPacket[]>([]);
  const [stats, setStats] = useState({ total: 0, dropped: 0, syncSkewMs: 4 });

  const seqRef = useRef(0);
  const pausedRef = useRef(paused);
  const dropRef = useRef(packetDropRatePct);
  pausedRef.current = paused;
  dropRef.current = packetDropRatePct;

  useEffect(() => {
    const msgCycle: MavMessageName[] = [
      'HEARTBEAT',
      'ATTITUDE_QUATERNION',
      'EKF_STATUS_REPORT',
      'ESC_TELEMETRY',
    ];

    const timer = window.setInterval(() => {
      if (pausedRef.current) return;
      const d = droneRef.current;
      const seq = seqRef.current % 256;
      seqRef.current += 1;

      const msgName = msgCycle[seq % msgCycle.length];
      const meta = MSG_META[msgName];
      const sysId = swarmEnabled ? (seq % 3) + 1 : 1;
      const callsign = sysId === 1 ? 'ADE-LEAD-01' : sysId === 2 ? 'CAIR-SWARM-02' : 'CAIR-SWARM-03';
      const dropped = Math.random() * 100 < dropRef.current;

      let payloadBytes: number[] = [];
      let decodedSummary = '';

      if (msgName === 'HEARTBEAT') {
        const armedByte = d.armed ? 0x81 : 0x01;
        payloadBytes = [0x02, 0x0c, armedByte, d.mode.length, 0x04, 0x03];
        decodedSummary = `type=QUADROTOR autopilot=PX4 mode=${d.mode} armed=${d.armed ? '1' : '0'}`;
      } else if (msgName === 'ATTITUDE_QUATERNION') {
        const r = Math.round((d.sixDof.phiDeg + 180) * 0.7);
        const p = Math.round((d.sixDof.thetaDeg + 180) * 0.7);
        const y = Math.round(d.sixDof.psiDeg * 0.7);
        payloadBytes = [0x3f, 0x80, r & 0xff, p & 0xff, y & 0xff, Math.round(Math.abs(d.sixDof.pDegS)) & 0xff];
        decodedSummary = `φ=${d.sixDof.phiDeg.toFixed(1)}° θ=${d.sixDof.thetaDeg.toFixed(1)}° ψ=${d.sixDof.psiDeg.toFixed(0)}° p=${d.sixDof.pDegS.toFixed(1)}°/s`;
      } else if (msgName === 'EKF_STATUS_REPORT') {
        const posB = Math.min(255, Math.round(d.ekf.posInnovationM * 10));
        const nisB = Math.min(255, Math.round(d.ekf.nisChiSquare * 4));
        payloadBytes = [0x03, 0x1f, posB, nisB, d.cbf.activeOverride ? 0xff : 0x00, d.sensors.gps.satellites & 0xff];
        decodedSummary = `pos_var=${d.ekf.posInnovationM.toFixed(2)}m nis_χ²=${d.ekf.nisChiSquare.toFixed(1)} sats=${d.sensors.gps.satellites} fdir=${d.ekf.fdirStatus}`;
      } else {
        const mEff = d.motors.map((m) => m.efficiencyPct & 0xff);
        const avgRpmByte = Math.round(d.motors[0].rpm / 40) & 0xff;
        payloadBytes = [avgRpmByte, Math.round(d.sensors.battery.voltageV * 10) & 0xff, ...mEff];
        decodedSummary = `rpm=[${d.motors.map((m) => m.rpm).join(',')}] eff=[${d.motors.map((m) => `${m.efficiencyPct}%`).join(',')}] bus=${d.sensors.battery.voltageV.toFixed(1)}V`;
      }

      const pkt: MavlinkPacket = {
        id: `${Date.now()}-${seq}`,
        seq,
        sysId,
        callsign,
        msgId: meta.id,
        msgName,
        hexFrame: buildMavlink2Hex(seq, sysId, meta.id, payloadBytes),
        decodedSummary,
        dropped,
        timestamp: new Date().toTimeString().slice(0, 8),
      };

      setPackets((prev) => [pkt, ...prev].slice(0, 28));
      setStats((prev) => ({
        total: prev.total + 1,
        dropped: prev.dropped + (dropped ? 1 : 0),
        syncSkewMs: Math.round(3 + dropRef.current * 2.4 + Math.random() * 4),
      }));
    }, 360);

    return () => window.clearInterval(timer);
  }, [droneRef, swarmEnabled]);

  const pdrPct = stats.total > 0 ? (((stats.total - stats.dropped) / stats.total) * 100).toFixed(1) : '100.0';
  const latest = packets[0];
  const visiblePackets = filter === 'ALL' ? packets : packets.filter((p) => p.msgName === filter);

  const swarmNodes = [
    {
      sysId: 'SYS:01',
      callsign: 'ADE-LEAD-01',
      syncStatus: packetDropRatePct > 18 ? 'RESYNC' : 'LOCKED',
      skewMs: Math.max(2, Math.round(stats.syncSkewMs * 0.4)),
      sep: 'Lead',
    },
    ...drone.swarmAgents.map((a, idx) => ({
      sysId: `SYS:0${idx + 2}`,
      callsign: a.callsign,
      syncStatus:
        packetDropRatePct > 16
          ? 'EXTRAPOLATING'
          : packetDropRatePct > 8
          ? 'DEGRADED'
          : 'LOCKED',
      skewMs: stats.syncSkewMs + idx * 3,
      sep: `${a.separationM}m`,
    })),
  ];

  return (
    <div className="sticky bottom-0 z-30 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#060A13]/95 backdrop-blur-md">
      {/* Compact Always-Visible Telemetry Bus Ribbon */}
      <div className="px-4 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono">
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-2 text-left cursor-pointer group"
        >
          <Terminal className="w-3.5 h-3.5 text-[#38BDF8]" />
          <span className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#38BDF8] transition-colors whitespace-nowrap">
            MAVLink 2.0 / STANAG 4586
          </span>
          <span className="hidden md:inline text-slate-500">·</span>
          {latest ? (
            <span className="hidden md:inline-flex items-center gap-2 truncate max-w-[520px] xl:max-w-[660px]">
              <span className="text-[#F59E0B] shrink-0">
                {latest.hexFrame.slice(0, 26)}…
              </span>
              <span className="text-[#38BDF8] font-semibold shrink-0">{latest.msgName}</span>
              <span className="text-slate-500 dark:text-slate-400 truncate">
                {latest.decodedSummary}
              </span>
            </span>
          ) : (
            <span className="hidden md:inline text-slate-500 dark:text-slate-400">
              Listening on 0xFD...
            </span>
          )}
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
          )}
        </button>

        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Drop Sim:</span>
            <input
              type="range"
              min={0}
              max={25}
              step={1}
              value={packetDropRatePct}
              onChange={(e) => setPacketDropRatePct(Number(e.target.value))}
              className="w-20 sm:w-24 accent-[#F59E0B] cursor-pointer"
              aria-label="MAVLink Packet Drop Rate Percent"
            />
            <span
              className={`font-semibold tabular-nums w-8 ${
                packetDropRatePct >= 15
                  ? 'text-rose-400'
                  : packetDropRatePct > 0
                  ? 'text-[#F59E0B]'
                  : 'text-[#10B981]'
              }`}
            >
              {packetDropRatePct}%
            </span>
          </div>

          <span className="hidden sm:inline text-slate-500 dark:text-slate-400 tabular-nums">
            PDR <strong className={Number(pdrPct) < 88 ? 'text-[#F59E0B]' : 'text-[#10B981]'}>{pdrPct}%</strong>
          </span>
          <span className="hidden lg:inline text-slate-500 dark:text-slate-400 tabular-nums">
            Swarm Skew <strong className="text-[#38BDF8]">{stats.syncSkewMs} ms</strong>
          </span>

          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="px-2.5 py-1 rounded border border-[#38BDF8]/45 bg-[#38BDF8]/10 text-sky-700 dark:text-[#38BDF8] hover:bg-[#38BDF8]/20 cursor-pointer whitespace-nowrap"
          >
            {expanded ? 'Collapse Bus' : 'Inspect Hex Frames'}
          </button>
        </div>
      </div>

      {/* Expanded Live Hex Frame Stream + Multi-Drone Swarm Sync Monitor (ISL Sub-Project 3a) */}
      {expanded && (
        <div className="border-t border-slate-200 dark:border-slate-800 px-4 sm:px-5 py-3 grid grid-cols-1 xl:grid-cols-12 gap-4 bg-slate-50 dark:bg-[#050810]">
          {/* Left 8 cols: Live MAVLink 2.0 Hex & Decoded Stream */}
          <div className="xl:col-span-8 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
              <div className="flex flex-wrap items-center gap-1">
                {(['ALL', 'HEARTBEAT', 'ATTITUDE_QUATERNION', 'EKF_STATUS_REPORT', 'ESC_TELEMETRY'] as const).map(
                  (m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFilter(m)}
                      className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                        filter === m
                          ? 'bg-[#38BDF8] text-[#070B14] font-semibold'
                          : 'bg-slate-200/70 dark:bg-[#0D1526] text-slate-600 dark:text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  )
                )}
              </div>

              <button
                type="button"
                onClick={() => setPaused(!paused)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {paused ? <Play className="w-3 h-3 text-[#38BDF8]" /> : <Pause className="w-3 h-3 text-[#38BDF8]" />}
                {paused ? 'Resume' : 'Freeze'}
              </button>
            </div>

            <div className="h-44 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070B14] divide-y divide-slate-100 dark:divide-slate-800/80 font-mono text-[10.5px]">
              {visiblePackets.map((p) => (
                <div
                  key={p.id}
                  className={`px-2.5 py-1.5 flex flex-col gap-0.5 ${
                    p.dropped ? 'bg-rose-500/10 text-rose-400' : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <span className="text-slate-500">{p.timestamp}</span>
                      <span className="text-[#38BDF8] font-semibold">
                        {p.msgName} (ID:{p.msgId})
                      </span>
                      <span className="text-slate-400">
                        {p.callsign} · SEQ:{p.seq}
                      </span>
                    </span>
                    <span className={p.dropped ? 'text-rose-400 font-semibold' : 'text-[#10B981]'}>
                      {p.dropped ? 'DROPPED / RETX' : 'CRC OK'}
                    </span>
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 truncate">
                    <span className="text-[#F59E0B]">HEX:</span> {p.hexFrame}
                  </div>
                  <div className="text-slate-800 dark:text-slate-200 truncate">{p.decodedSummary}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right 4 cols: Distributed Multi-Drone Swarm State Sync Monitor (ISL 3a) */}
          <div className="xl:col-span-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070B14] p-3 flex flex-col justify-between space-y-2.5 font-mono text-[11px]">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                <Users className="w-3.5 h-3.5 text-[#38BDF8]" />
                MUM-T Swarm Sync (STANAG 4586)
              </span>
              <span className="text-slate-400">{swarmEnabled ? '3 Nodes' : '1 Node'}</span>
            </div>

            <div className="space-y-2">
              {swarmNodes.map((n) => (
                <div
                  key={n.sysId}
                  className="p-2 rounded border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1222] flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {n.callsign} <span className="text-slate-500 font-normal">({n.sysId})</span>
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Sep: {n.sep} · Clock Δ: {n.skewMs} ms
                    </p>
                  </div>
                  <span
                    className={`font-semibold text-[10px] ${
                      n.syncStatus === 'LOCKED'
                        ? 'text-[#10B981]'
                        : n.syncStatus === 'DEGRADED'
                        ? 'text-[#F59E0B]'
                        : 'text-rose-400'
                    }`}
                  >
                    {n.syncStatus}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Radio className="w-3 h-3 text-[#10B981]" />
                TDMA Mesh 20 Hz
              </span>
              <span>Drops: {stats.dropped}/{stats.total}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
