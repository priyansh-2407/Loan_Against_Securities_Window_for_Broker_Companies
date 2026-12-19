/**
 * Small illustrations, drawn with theme colours so they work in light and dark.
 * The plant is "your investment": it keeps growing while it's pledged.
 */
export function PlantArt({ className = "", done = false }: { className?: string; done?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 240 170" className={className}>
      <ellipse cx="120" cy="152" rx="92" ry="11" fill="var(--hero-track)" opacity=".55" />
      <circle cx="120" cy="78" r="66" fill="var(--hero)" />
      {/* umbrella: protected, not sold */}
      <g className="art-sway">
        <path d="M58 70a62 52 0 0 1 124 0c-9-8-22-8-31 0-9-8-22-8-31 0-9-8-22-8-31 0-9-8-22-8-31 0Z" fill="var(--primary)" />
        <path d="M120 18v-7M120 70v34" stroke="var(--primary)" strokeWidth="4" strokeLinecap="round" />
      </g>
      <path d="M120 126V92" stroke="var(--h1)" strokeWidth="5" strokeLinecap="round" />
      <path d="M120 108c-5-16-18-20-31-18 2 14 14 22 31 18Z" fill="var(--h1)" />
      <path d="M120 101c5-16 18-20 31-18-2 14-14 22-31 18Z" fill="var(--h2)" />
      <path d="M96 122h48l-6 30a5 5 0 0 1-5 4h-26a5 5 0 0 1-5-4Z" fill="var(--h5)" />
      <rect x="91" y="117" width="58" height="11" rx="5.5" fill="var(--h5)" />
      <Coin x={48} y={136} />
      <Coin x={192} y={132} />
      <Coin x={204} y={143} />
      {done && (
        <g className="success-pop" style={{ transformOrigin: "172px 100px" }}>
          <circle cx="172" cy="100" r="19" fill="var(--safe)" stroke="var(--bg)" strokeWidth="4" />
          <path d="m163 100 6 7 12-13" fill="none" stroke="var(--bg)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
}

function Coin({ x, y, r = 11 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="var(--card)" stroke="var(--primary)" strokeWidth="2.5" />
      <text x={x} y={y + r * 0.42} textAnchor="middle" fontSize={r * 1.15} fontWeight="600" fill="var(--primary)">
        ₹
      </text>
    </g>
  );
}

/** One looping scene per guide step: check limit, pick holdings, OTP, money in bank. */
export function GuideScene({ step }: { step: number }) {
  return (
    <svg aria-hidden viewBox="0 0 320 210" className="w-full rounded-2xl bg-hero">
      <ellipse cx="160" cy="196" rx="120" ry="8" fill="var(--hero-track)" />
      {step === 3 ? (
        <>
          <Phone x={34} />
          <path d="M58 92h52M58 106h34" stroke="var(--border)" strokeWidth="7" strokeLinecap="round" />
          <rect x="56" y="136" width="56" height="17" rx="8.5" fill="var(--primary)" />
          <path d="M146 112c22-34 42-34 62-8" fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeDasharray="2 8" strokeLinecap="round" />
          <g fill="var(--primary)">
            <path d="m206 104 44-27 44 27Z" />
            <rect x="204" y="160" width="92" height="11" rx="3" />
            <rect x="213" y="112" width="11" height="42" rx="3" />
            <rect x="244" y="112" width="11" height="42" rx="3" />
            <rect x="276" y="112" width="11" height="42" rx="3" />
          </g>
          <g className="scene-coin">
            <Coin x={140} y={112} r={15} />
          </g>
        </>
      ) : (
        <>
          <Phone x={108} />
          {step === 0 && (
            <>
              {[0, 1, 2, 3].map((i) => (
                <rect
                  key={i}
                  x={126 + i * 18}
                  y={150 - (i + 2) * 13}
                  width="12"
                  height={(i + 2) * 13}
                  rx="4"
                  fill={`var(--h${i + 1})`}
                  className="scene-bar"
                  style={{ animationDelay: `${i * 130}ms` }}
                />
              ))}
              <g className="scene-pop" style={{ animationDelay: "700ms" }}>
                <rect x="190" y="38" width="84" height="38" rx="19" fill="var(--card)" stroke="var(--primary)" strokeWidth="2.5" />
                <text x="232" y="63" textAnchor="middle" fontSize="17" fontWeight="600" fill="var(--primary)">
                  ₹2.7L
                </text>
              </g>
            </>
          )}
          {step === 1 &&
            [0, 1, 2].map((i) => (
              <g key={i}>
                <rect x="120" y={56 + i * 36} width="80" height="28" rx="8" fill="var(--surface-muted)" />
                <rect x="126" y={62 + i * 36} width="16" height="16" rx="5" fill={`var(--h${i + 1})`} />
                <path d={`M150 ${70 + i * 36}h20`} stroke="var(--ink-muted)" strokeWidth="5" strokeLinecap="round" opacity=".5" />
                {i < 2 && (
                  <g className="scene-pop" style={{ animationDelay: `${300 + i * 350}ms` }}>
                    <circle cx="188" cy={70 + i * 36} r="9" fill="var(--primary)" />
                    <path d={`m184 ${70 + i * 36} 3 3.5 5.5-6.5`} fill="none" stroke="var(--on-primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </g>
                )}
              </g>
            ))}
          {step === 2 && (
            <>
              <path d="M136 68h48" stroke="var(--border)" strokeWidth="7" strokeLinecap="round" />
              {[1, 2, 3, 4].map((n, i) => (
                <g key={n}>
                  <rect x={120 + i * 20.5} y="86" width="18" height="26" rx="5" fill="var(--surface-muted)" stroke="var(--border)" />
                  <text
                    x={129 + i * 20.5}
                    y="105"
                    textAnchor="middle"
                    fontSize="15"
                    fontWeight="600"
                    fill="var(--ink)"
                    className="scene-pop"
                    style={{ animationDelay: `${200 + i * 200}ms` }}
                  >
                    {n}
                  </text>
                </g>
              ))}
              <rect x="130" y="130" width="60" height="18" rx="9" fill="var(--primary)" />
            </>
          )}
        </>
      )}
    </svg>
  );
}

function Phone({ x }: { x: number }) {
  return (
    <>
      <rect x={x} y="22" width="104" height="172" rx="18" fill="var(--card)" stroke="var(--primary)" strokeWidth="3" />
      <rect x={x + 37} y="31" width="30" height="5" rx="2.5" fill="var(--border)" />
    </>
  );
}
