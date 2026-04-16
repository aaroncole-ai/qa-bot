import { C } from "../lib/constants";

export default function Ring({ pct, label }) {
  const sz = 110, sw = 8, isNA = pct === null;
  const dp = isNA ? 0 : pct;
  const r = (sz - sw) / 2;
  const ci = 2 * Math.PI * r;
  const off = ci - (dp / 100) * ci;
  const color = isNA ? C.text3 : dp >= 80 ? C.ringGood : dp >= 50 ? C.ringWarn : C.ringBad;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ position: "relative", width: sz, height: sz }}>
        <svg width={sz} height={sz} style={{ transform: "rotate(-90deg)", position: "absolute", inset: 0 }}>
          <circle cx={sz / 2} cy={sz / 2} r={r} fill="none" stroke={C.ringTrack} strokeWidth={sw} />
          {!isNA && (
            <circle cx={sz / 2} cy={sz / 2} r={r} fill="none" stroke={color} strokeWidth={sw}
              strokeDasharray={ci} strokeDashoffset={off} strokeLinecap="round"
              style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(0.22,1,0.36,1)" }} />
          )}
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          {isNA
            ? <span style={{ fontSize: 18, fontWeight: 700, color: C.text3 }}>N/A</span>
            : <div style={{ textAlign: "center" }}>
                <span style={{ fontSize: 28, fontWeight: 800, color: C.text1, lineHeight: 1 }}>{pct}</span>
                <span style={{ fontFamily: "monospace", fontSize: 10, color: C.text3, marginTop: 2, display: "block" }}>%</span>
              </div>
          }
        </div>
      </div>
      <span style={{ fontSize: 11, color: C.text2, fontWeight: 600, marginTop: 10 }}>{label}</span>
    </div>
  );
}
