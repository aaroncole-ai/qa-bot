import { C, SCORE } from "../lib/constants";

export function SentimentTag({ sentiment }) {
  const pos = sentiment === "Strong Positive" || sentiment === "Positive";
  const neg = sentiment === "Negative" || sentiment === "Strong Negative";
  const bg = pos ? C.passSoft : neg ? C.failSoft : C.naSoft;
  const color = pos ? C.pass : neg ? C.fail : C.na;
  const bc = pos ? C.passBorder : neg ? C.failBorder : C.naBorder;
  const dot = pos ? C.confHigh : neg ? C.fail : C.na;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, background: bg, color, border: "0.5px solid " + bc, borderRadius: 999, padding: "3px 10px 3px 8px", fontSize: 11, fontFamily: "monospace", fontWeight: 600 }}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: dot, flexShrink: 0 }} />
      {sentiment}
    </span>
  );
}

export function PassFailBadge({ pass }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, background: pass ? C.passSoft : C.failSoft, color: pass ? C.pass : C.fail, border: "0.5px solid " + (pass ? C.passBorder : C.failBorder), borderRadius: 6, padding: "4px 12px", fontSize: 12, fontFamily: "monospace", fontWeight: 700 }}>
      {pass ? "\u2713 PASS" : "\u2717 FAIL"}
    </span>
  );
}

export function ScoreBadge({ score }) {
  const pa = score === SCORE.PASS, na = score === SCORE.NA;
  return (
    <span style={{ display: "inline-block", background: pa ? C.passSoft : na ? C.naSoft : C.failSoft, color: pa ? C.pass : na ? C.na : C.fail, border: "0.5px solid " + (pa ? C.passBorder : na ? C.naBorder : C.failBorder), borderRadius: 999, padding: "3px 10px", fontSize: 10, fontFamily: "monospace", fontWeight: 700 }}>
      {score}
    </span>
  );
}

export function ConfBars({ level }) {
  const bars = level === "HIGH" ? 3 : level === "MED" ? 2 : 1;
  const color = level === "HIGH" ? C.confHigh : level === "MED" ? C.confMed : C.confLow;
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 16, justifyContent: "center" }}>
      {[1, 2, 3].map(i => (
        <div key={i} style={{ width: 4, borderRadius: 1.5, height: 4 + i * 4, background: i <= bars ? color : C.text3 + "30" }} />
      ))}
    </div>
  );
}
