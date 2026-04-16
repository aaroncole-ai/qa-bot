import { SCORE, CSR_GATE } from "./constants";

export const makeId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const today = () => new Date().toISOString().slice(0, 10);
export const sanitizeTSV = (s) => (s || "").replace(/[\t\r\n]/g, " ").trim();

export function fmtDate(d) {
  if (!d) return "";
  try {
    return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return d;
  }
}

export function mondayOf(dateStr) {
  const d = new Date(dateStr || Date.now());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function getMonthWeeks(year, month) {
  const lastDay = new Date(year, month + 1, 0);
  const startMon = new Date(year, month, 1);
  startMon.setDate(startMon.getDate() - ((startMon.getDay() + 6) % 7));
  const weeks = [];
  const cursor = new Date(startMon);
  while (cursor <= lastDay) {
    weeks.push(cursor.toISOString().slice(0, 10));
    cursor.setDate(cursor.getDate() + 7);
  }
  return weeks;
}

export function calcPct(items) {
  let p = 0, t = 0;
  for (const i of items || []) {
    if (i.score === SCORE.PASS) { p++; t++; }
    else if (i.score === SCORE.FAIL) t++;
  }
  return t === 0 ? null : Math.round((p / t) * 100);
}

export function countScored(items) {
  let p = 0, t = 0;
  for (const i of items || []) {
    if (i.score === SCORE.PASS) { p++; t++; }
    else if (i.score === SCORE.FAIL) t++;
  }
  return `${p}/${t}`;
}

// ── JSON extraction & repair ────────────────────────────────────
export function extractJSON(raw) {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  const s = raw.indexOf("{"), e = raw.lastIndexOf("}");
  if (s !== -1 && e > s) return raw.substring(s, e + 1);
  return raw.trim();
}

// ── Normalize API response ──────────────────────────────────────
function normalizeItem(raw, fallbackId) {
  return {
    id: raw?.id ?? fallbackId,
    item: raw?.item ?? "Unknown",
    score: raw?.score ?? SCORE.NA,
    conf: raw?.conf ?? "LOW",
    time: raw?.time ?? "--:--:--",
    evidence: raw?.evidence ?? "No evidence",
    reasoning: raw?.reasoning ?? "No reasoning",
  };
}

export function normalizeResult(raw) {
  return {
    callType: raw?.callType ?? "Unknown",
    ocName: raw?.ocName ?? "Unknown",
    proName: raw?.proName ?? "Unknown",
    ocStart: raw?.ocStart ?? "--:--:--",
    csrAIGate: raw?.csrAIGate ?? CSR_GATE.NA,
    sentiment: raw?.sentiment ?? "Neutral",
    sentimentReasoning: raw?.sentimentReasoning ?? "",
    act5: Array.isArray(raw?.act5) ? raw.act5.map((i, x) => normalizeItem(i, x + 1)) : [],
    csrAI: Array.isArray(raw?.csrAI) ? raw.csrAI.map((i, x) => normalizeItem(i, "C" + (x + 2))) : [],
    verificationNotes: raw?.verificationNotes ?? "",
    borderlineItems: raw?.borderlineItems ?? "",
  };
}

// ── localStorage helpers ────────────────────────────────────────
export function storageGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function storageSet(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

// ── Trend/miss data builders ────────────────────────────────────
export function buildTrend(grades) {
  return grades.map((g, i) => ({
    name: "Call " + (i + 1),
    oc: g.result?.ocName ?? g.oc,
    pro: g.result?.proName ?? g.orgId,
    act5: calcPct(g.result?.act5 ?? []),
    csrAI: calcPct(g.result?.csrAI ?? []),
  }));
}

export function buildMissRates(grades) {
  const m = {};
  for (const g of grades) {
    for (const it of [...(g.result?.act5 ?? []), ...(g.result?.csrAI ?? [])]) {
      if (it.score === SCORE.PASS || it.score === SCORE.FAIL) {
        if (!m[it.item]) m[it.item] = { item: it.item, fails: 0, total: 0 };
        m[it.item].total++;
        if (it.score === SCORE.FAIL) m[it.item].fails++;
      }
    }
  }
  return Object.values(m)
    .map(x => ({ ...x, rate: Math.round((x.fails / x.total) * 100) }))
    .sort((a, b) => b.rate - a.rate);
}

export function avgPct(grades, key) {
  const vals = grades.map(g => calcPct(g.result?.[key] ?? [])).filter(x => x !== null);
  return vals.length === 0 ? null : Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

// ── Build QA Tracker Row (TSV for Sheets paste) ─────────────────
export function buildTrackerRow(grade) {
  const items = grade.result?.act5 ?? [];
  const pct = calcPct(items);
  const pass = pct !== null && pct >= 85 ? "Pass" : "Fail";
  const hasCSR = (grade.result?.csrAIGate ?? CSR_GATE.NA) === CSR_GATE.YES;
  const qaType = hasCSR ? "CSR AI / Act 5" : "Act 5";
  return [
    sanitizeTSV(grade.oc), grade.week || mondayOf(grade.date), grade.qaNum || "",
    pct !== null ? pct + "%" : "", pass, qaType, sanitizeTSV(grade.callLink),
    fmtDate(grade.date), sanitizeTSV(grade.orgId), sanitizeTSV(grade.notes), "1",
  ].join("\t");
}

// ── Batch queue item builder ────────────────────────────────────
let _queueId = 0;
export function makeQueueItem(text) {
  _queueId++;
  const preview = text.slice(0, 140).replace(/\n+/g, " ").trim();
  const ocMatch = text.match(/[Mm]y name is ([A-Z][a-zA-Z-]+ [A-Z][a-zA-Z-]+(?:\s+[A-Z][a-zA-Z-]+)?)/);
  return {
    id: _queueId,
    text,
    preview: preview + (text.length > 140 ? "..." : ""),
    chars: text.length,
    detectedOC: ocMatch ? ocMatch[1] : null,
  };
}
