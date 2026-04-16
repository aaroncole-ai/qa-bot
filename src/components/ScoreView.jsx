import { useState } from "react";
import { C, STRICT_ITEMS, STRICT_CSR } from "../lib/constants";
import { calcPct, countScored } from "../lib/utils";
import { SentimentTag, PassFailBadge } from "./badges";
import Ring from "./Ring";
import ScoreRow from "./ScoreRow";

export default function ScoreView({ result, expandedRows, toggleRow, prefix }) {
  const [tab, setTab] = useState("act5");
  const a5 = calcPct(result.act5);
  const cs = calcPct(result.csrAI);
  const pass = a5 !== null && a5 >= 85;
  const items = tab === "act5" ? result.act5 : tab === "csrai" ? result.csrAI : [];
  const crd = { background: C.bgSurface, border: "0.5px solid " + C.border, borderRadius: 12, boxShadow: C.shadow };
  const heads = [["#", 44], ["Item", null], ["Score", 76], ["Conf", 54], ["Time", 76], ["", 32]];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
        <SentimentTag sentiment={result.sentiment} />
        <PassFailBadge pass={pass} />
      </div>

      {/* Meta grid */}
      <div style={{ ...crd, padding: "18px 22px", display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "14px 24px" }}>
        {[["OC name", result.ocName], ["Pro name", result.proName], ["Call type", result.callType],
          ["OC start", result.ocStart], ["CSR AI gate", result.csrAIGate], ["Act 5", a5 !== null ? a5 + "%" : "N/A"]
        ].map(([label, val]) => (
          <div key={label}>
            <div style={{ fontFamily: "monospace", fontSize: 10, color: C.text3, letterSpacing: 1, textTransform: "uppercase", marginBottom: 4, fontWeight: 500 }}>{label}</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: val === "Yes" ? C.confHigh : C.text1 }}>{val}</div>
          </div>
        ))}
      </div>

      {/* Rings */}
      <div style={{ ...crd, padding: "26px 20px", display: "flex", justifyContent: "center", gap: 64 }}>
        <Ring pct={a5} label="Act 5" />
        <Ring pct={cs} label="CSR AI" />
      </div>

      {/* Tab bar */}
      <div style={{ display: "flex", borderBottom: "1.5px solid " + C.borderLight }}>
        {[{ k: "act5", l: "Act 5", c: countScored(result.act5) },
          { k: "csrai", l: "CSR AI", c: countScored(result.csrAI) },
          { k: "ver", l: "Verification", c: null },
        ].map(x => {
          const active = tab === x.k;
          return (
            <button key={x.k} onClick={() => setTab(x.k)} style={{ background: "none", border: "none", borderBottom: active ? "2.5px solid " + C.navy : "2.5px solid transparent", marginBottom: -1.5, padding: "9px 18px", cursor: "pointer", display: "flex", alignItems: "center", gap: 7 }}>
              <span style={{ fontSize: 13.5, fontWeight: active ? 700 : 500, color: active ? C.navy : C.text3 }}>{x.l}</span>
              {x.c && <span style={{ fontFamily: "monospace", fontSize: 10, background: active ? C.accentSoft : C.borderLight, color: active ? C.navy : C.text3, borderRadius: 4, padding: "2px 7px", fontWeight: 600 }}>{x.c}</span>}
            </button>
          );
        })}
      </div>

      {/* Score table */}
      {(tab === "act5" || tab === "csrai") && (
        <div style={{ ...crd, padding: 0, overflow: "hidden" }}>
          {items.length === 0
            ? <div style={{ padding: 22, textAlign: "center", fontFamily: "monospace", fontSize: 12, color: C.text3 }}>No items (gate N/A)</div>
            : <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr>{heads.map(([label, w], i) => (
                  <th key={i} style={{ padding: "10px 12px", fontFamily: "monospace", fontSize: 10, color: C.text3, letterSpacing: 1, textTransform: "uppercase", fontWeight: 600, textAlign: i === 1 ? "left" : "center", width: w || undefined, borderBottom: "1.5px solid " + C.borderLight, background: C.bgTh }}>{label}</th>
                ))}</tr></thead>
                {items.map(item => {
                  const k = (prefix || "") + tab + "-" + item.id;
                  const isStrict = tab === "act5"
                    ? STRICT_ITEMS.includes(typeof item.id === "number" ? item.id : parseInt(item.id))
                    : STRICT_CSR.includes(String(item.id));
                  return <ScoreRow key={k} item={item} expanded={!!expandedRows[k]} onToggle={() => toggleRow(k)} isStrict={isStrict} />;
                })}
              </table>
          }
        </div>
      )}

      {/* Verification tab */}
      {tab === "ver" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {[["Verification notes", result.verificationNotes || "Standard scoring."],
            ["Sentiment", result.sentimentReasoning || "No reasoning.", true],
            ["Borderline items", result.borderlineItems || "None."],
          ].map(([label, text, showSent]) => (
            <div key={label} style={{ ...crd, padding: 20 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontFamily: "monospace", fontSize: 10, color: C.text3, letterSpacing: 1, textTransform: "uppercase", fontWeight: 600 }}>{label}</span>
                {showSent && <SentimentTag sentiment={result.sentiment} />}
              </div>
              <div style={{ fontSize: 13, color: C.text2, lineHeight: 1.75 }}>{text}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
