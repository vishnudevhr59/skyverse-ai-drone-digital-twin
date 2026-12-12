import React from 'react';

interface FlightInstrumentsHUDProps {
  rollDeg: number; // φ
  pitchDeg: number; // θ
  yawDeg: number; // ψ (0..359)
  altitudeM: number;
  airspeedMs: number;
}

const CARDINAL_MAP: Record<number, string> = {
  0: 'N',
  45: 'NE',
  90: 'E',
  135: 'SE',
  180: 'S',
  225: 'SW',
  270: 'W',
  315: 'NW',
};

export const FlightInstrumentsHUD: React.FC<FlightInstrumentsHUDProps> = ({
  rollDeg,
  pitchDeg,
  yawDeg,
  altitudeM,
  airspeedMs,
}) => {
  const normalizedHeading = ((yawDeg % 360) + 360) % 360;
  // Clamp pitch shift for clean visual containment inside the ADI ball
  const clampedPitch = Math.max(-35, Math.min(35, pitchDeg));
  const pitchOffsetPx = clampedPitch * 2.1;

  // Generate compass tape ticks spanning +/- 65° around current heading
  const centerDeg = Math.round(normalizedHeading / 5) * 5;
  const headingTicks: number[] = [];
  for (let offset = -70; offset <= 70; offset += 5) {
    headingTicks.push(centerDeg + offset);
  }

  return (
    <div className="space-y-3">
      {/* Horizontal Compass Tape */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-950 p-2.5">
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1.5 px-1">
          <span>COMPASS TAPE · HDG ψ</span>
          <span className="text-[#38BDF8] font-semibold tabular-nums">
            {normalizedHeading.toFixed(0).padStart(3, '0')}°
          </span>
        </div>

        <svg viewBox="0 0 280 42" className="w-full h-10 block" role="img" aria-label={`Heading ${normalizedHeading.toFixed(0)} degrees`}>
          <defs>
            <linearGradient id="compassFade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#020617" stopOpacity="1" />
              <stop offset="16%" stopColor="#020617" stopOpacity="0" />
              <stop offset="84%" stopColor="#020617" stopOpacity="0" />
              <stop offset="100%" stopColor="#020617" stopOpacity="1" />
            </linearGradient>
          </defs>

          <rect x="0" y="4" width="280" height="34" rx="4" fill="#070B14" stroke="#1E293B" strokeWidth="1" />

          {headingTicks.map((deg) => {
            const diff = deg - normalizedHeading;
            const x = 140 + diff * 2.3;
            if (x < 6 || x > 274) return null;
            const norm = ((deg % 360) + 360) % 360;
            const isMajor = norm % 15 === 0;
            const cardinal = CARDINAL_MAP[norm];
            return (
              <g key={deg}>
                <line
                  x1={x}
                  y1={isMajor ? 24 : 29}
                  x2={x}
                  y2={37}
                  stroke={cardinal ? '#38BDF8' : isMajor ? '#94A3B8' : '#475569'}
                  strokeWidth={cardinal ? 1.6 : 1}
                />
                {cardinal ? (
                  <text
                    x={x}
                    y={19}
                    textAnchor="middle"
                    fill="#38BDF8"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    {cardinal}
                  </text>
                ) : isMajor ? (
                  <text
                    x={x}
                    y={19}
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {String(norm).padStart(3, '0')}
                  </text>
                ) : null}
              </g>
            );
          })}

          {/* Edge fade vignette */}
          <rect x="1" y="5" width="278" height="32" fill="url(#compassFade)" pointerEvents="none" />

          {/* Center Amber Lubber Marker */}
          <polygon points="140,8 135,1 145,1" fill="#F59E0B" />
          <line x1="140" y1="7" x2="140" y2="38" stroke="#F59E0B" strokeWidth="1.2" strokeOpacity="0.8" />
        </svg>
      </div>

      {/* Artificial Horizon (Attitude Director Indicator) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-950 p-3">
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-2 px-0.5">
          <span>ARTIFICIAL HORIZON (ADI)</span>
          <span className="tabular-nums text-slate-300">
            φ {rollDeg >= 0 ? '+' : ''}
            {rollDeg.toFixed(1)}° · θ {pitchDeg >= 0 ? '+' : ''}
            {pitchDeg.toFixed(1)}°
          </span>
        </div>

        <div className="relative flex items-center justify-center">
          <svg
            viewBox="0 0 260 176"
            className="w-full max-w-[260px] h-auto block"
            role="img"
            aria-label={`Attitude indicator roll ${rollDeg.toFixed(1)} degrees pitch ${pitchDeg.toFixed(1)} degrees`}
          >
            <defs>
              <clipPath id="adiCircleClip">
                <circle cx="130" cy="88" r="72" />
              </clipPath>
              <linearGradient id="adiSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#08243E" />
                <stop offset="100%" stopColor="#0E4A6F" />
              </linearGradient>
              <linearGradient id="adiGround" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3B2514" />
                <stop offset="100%" stopColor="#1B120C" />
              </linearGradient>
            </defs>

            {/* Outer Bezel Ring */}
            <circle cx="130" cy="88" r="76" fill="#070B14" stroke="#1E293B" strokeWidth="2" />

            {/* Moving Sky/Ground Horizon Ball */}
            <g clipPath="url(#adiCircleClip)">
              <g transform={`translate(130, 88) rotate(${-rollDeg}) translate(0, ${pitchOffsetPx})`}>
                {/* Sky half */}
                <rect x="-160" y="-180" width="320" height="180" fill="url(#adiSky)" />
                {/* Ground half */}
                <rect x="-160" y="0" width="320" height="180" fill="url(#adiGround)" />
                {/* Artificial Horizon Line */}
                <line x1="-150" y1="0" x2="150" y2="0" stroke="#38BDF8" strokeWidth="1.8" />

                {/* Pitch Ladder (-20 to +20 deg) */}
                {[-20, -10, 10, 20].map((p) => {
                  const y = -p * 2.1;
                  const halfW = Math.abs(p) === 20 ? 22 : 14;
                  return (
                    <g key={p} stroke="#E2E8F0" strokeWidth="1.2" strokeOpacity="0.85">
                      <line x1={-halfW} y1={y} x2={halfW} y2={y} strokeDasharray={p < 0 ? '3 2' : undefined} />
                      <text
                        x={halfW + 4}
                        y={y + 3}
                        fill="#CBD5E1"
                        fontSize="7.5"
                        fontFamily="JetBrains Mono, monospace"
                        stroke="none"
                      >
                        {p > 0 ? `+${p}` : p}
                      </text>
                    </g>
                  );
                })}
              </g>
            </g>

            {/* Roll Bank Angle Arc & Ticks */}
            <path
              d="M 68 52 A 72 72 0 0 1 192 52"
              fill="none"
              stroke="#38BDF8"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            {[-45, -30, -15, 0, 15, 30, 45].map((ang) => {
              const rad = ((ang - 90) * Math.PI) / 180;
              const x1 = 130 + Math.cos(rad) * 72;
              const y1 = 88 + Math.sin(rad) * 72;
              const x2 = 130 + Math.cos(rad) * (ang === 0 ? 63 : 66);
              const y2 = 88 + Math.sin(rad) * (ang === 0 ? 63 : 66);
              return (
                <line
                  key={ang}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={ang === 0 ? '#F59E0B' : '#94A3B8'}
                  strokeWidth={ang === 0 ? 2 : 1.1}
                />
              );
            })}

            {/* Fixed Center Aircraft Datum Reticle */}
            <g stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" fill="none">
              <path d="M 96 88 L 116 88 L 120 93" />
              <path d="M 164 88 L 144 88 L 140 93" />
              <circle cx="130" cy="88" r="2.2" fill="#F59E0B" stroke="none" />
            </g>

            {/* Left Airspeed Tape Pill Readout */}
            <g>
              <rect x="4" y="74" width="44" height="28" rx="4" fill="#070B14" stroke="#38BDF8" strokeOpacity="0.55" />
              <text x="26" y="84" textAnchor="middle" fill="#64748B" fontSize="6.5" fontFamily="JetBrains Mono, monospace">
                Va m/s
              </text>
              <text
                x="26"
                y="96"
                textAnchor="middle"
                fill="#38BDF8"
                fontSize="10"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {airspeedMs.toFixed(1)}
              </text>
            </g>

            {/* Right Altitude Tape Pill Readout */}
            <g>
              <rect x="212" y="74" width="44" height="28" rx="4" fill="#070B14" stroke="#10B981" strokeOpacity="0.55" />
              <text x="234" y="84" textAnchor="middle" fill="#64748B" fontSize="6.5" fontFamily="JetBrains Mono, monospace">
                AGL m
              </text>
              <text
                x="234"
                y="96"
                textAnchor="middle"
                fill="#10B981"
                fontSize="10"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {altitudeM.toFixed(1)}
              </text>
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
};
