import { C } from "../lib/constants";

export default function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: C.bgSurface, border: "0.5px solid " + C.border, borderRadius: 8, padding: "10px 14px", fontSize: 12, color: C.text1, fontFamily: "monospace", boxShadow: C.shadow }}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>{label}</div>
      {payload.map((pt, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: pt.color }} />
          <span style={{ color: C.text2 }}>{pt.name}:</span>
          <span style={{ fontWeight: 700 }}>{pt.value !== null ? pt.value + "%" : "N/A"}</span>
        </div>
      ))}
      {payload[0]?.payload?.oc && (
        <div style={{ fontSize: 10, color: C.text3, marginTop: 4 }}>{payload[0].payload.oc}</div>
      )}
    </div>
  );
}
