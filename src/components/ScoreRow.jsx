import { useState } from "react";
import { C } from "../lib/constants";
import { ScoreBadge, ConfBars } from "./badges";

export default function ScoreRow({ item, expanded, onToggle, isStrict }) {
  const [hov, setHov] = useState(false);
  const bb = "0.5px solid " + C.borderLight;

  return (
    <tbody>
      <tr onClick={onToggle} style={{ cursor: "pointer", background: hov ? C.hoverRow : "transparent", transition: "background 0.12s" }}
        onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}>
        <td style={{ padding: "10px 12px", textAlign: "center", width: 44, fontFamily: "monospace", fontSize: 11, color: C.text3, borderBottom: bb }}>
          {item.id}{isStrict && <span style={{ color: C.fail, marginLeft: 2 }}>{"\u26A0"}</span>}
        </td>
        <td style={{ padding: "10px 12px", fontSize: 13, fontWeight: 550, color: C.text1, borderBottom: bb }}>{item.item}</td>
        <td style={{ padding: "10px 12px", textAlign: "center", width: 76, borderBottom: bb }}><ScoreBadge score={item.score} /></td>
        <td style={{ padding: "10px 12px", textAlign: "center", width: 54, borderBottom: bb }}><ConfBars level={item.conf} /></td>
        <td style={{ padding: "10px 12px", textAlign: "center", width: 76, fontFamily: "monospace", fontSize: 11, color: C.text3, borderBottom: bb }}>{item.time}</td>
        <td style={{ padding: "10px 12px", textAlign: "center", width: 32, borderBottom: bb }}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ transform: expanded ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s", opacity: 0.4 }}>
            <path d="M3.5 5.25l3.5 3.5 3.5-3.5" stroke={C.text2} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </td>
      </tr>
      {expanded && (
        <tr><td colSpan={6} style={{ padding: "0 12px 14px", borderBottom: bb }}>
          <div style={{ background: C.accentSoft, border: "0.5px solid " + C.accentBorder, borderLeft: "3px solid " + C.accent, borderRadius: 8, padding: "14px 16px", marginTop: 4 }}>
            <div style={{ fontFamily: "monospace", fontSize: 9, color: C.accent, letterSpacing: 1, textTransform: "uppercase", fontWeight: 600, marginBottom: 6 }}>Evidence</div>
            <div style={{ fontSize: 12, color: C.text1, lineHeight: 1.75, fontStyle: "italic", paddingLeft: 12, borderLeft: "2px solid " + C.accentBorder, marginBottom: 14 }}>{item.evidence}</div>
            <div style={{ fontFamily: "monospace", fontSize: 9, color: C.text3, letterSpacing: 1, textTransform: "uppercase", fontWeight: 600, marginBottom: 5 }}>Reasoning</div>
            <div style={{ fontSize: 12, color: C.text2, lineHeight: 1.7 }}>{item.reasoning}</div>
          </div>
        </td></tr>
      )}
    </tbody>
  );
}
