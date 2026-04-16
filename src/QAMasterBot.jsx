import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Cell } from "recharts";

// ═══════════════════════════════════════════════════════════════════
//  QA MASTER BOT v4.0 — Merged + Fixed
//  v2 roster/tracker/team management + v3 rubric/batch/scoring UI
//  Fixes: proxy API, localStorage, OC rename migration, moveOC
//  scoping, stale closures, abort cleanup, clipboard fallback,
//  interval cleanup, readable names, constants
// ═══════════════════════════════════════════════════════════════════

// ── Config ───────────────────────────────────────────────────────
const API_ENDPOINT =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_QA_API_ENDPOINT) ||
  (typeof process !== "undefined" && process.env?.REACT_APP_QA_API_ENDPOINT) ||
  "/api/score";
const API_MODEL = "claude-sonnet-4-20250514";
const API_TIMEOUT_MS = 120000;

// ── Colors (light only) ─────────────────────────────────────────
const C = {
  bgPage: "#F5F7FA", bgSurface: "#FFFFFF", bgRaised: "#F5F7FA", bgTh: "#FAFBFC",
  text1: "#002942", text2: "#4A5568", text3: "#718096",
  border: "#E2E8F0", borderLight: "#EDF2F7",
  navy: "#002942", gold: "#FEB705",
  pass: "#0F766E", passSoft: "rgba(13,148,136,0.08)", passBorder: "rgba(13,148,136,0.2)",
  fail: "#C2410C", failSoft: "rgba(194,65,12,0.07)", failBorder: "rgba(194,65,12,0.18)",
  na: "#92400E", naSoft: "rgba(217,119,6,0.07)", naBorder: "rgba(217,119,6,0.15)",
  confHigh: "#0D9488", confMed: "#D97706", confLow: "#C2410C",
  ringTrack: "#E2E8F0", ringGood: "#0D9488", ringWarn: "#D97706", ringBad: "#C2410C",
  hoverRow: "#F8FAFC", chartGrid: "#E2E8F040", chartAct5: "#0D9488", chartCSR: "#D97706",
  barHigh: "#C2410C", barMed: "#D97706", barLow: "#0D9488",
  accent: "#002942", accentSoft: "rgba(0,41,66,0.05)", accentBorder: "rgba(0,41,66,0.12)",
  danger: "#C2410C", dangerSoft: "rgba(194,65,12,0.06)", dangerBorder: "rgba(194,65,12,0.12)",
  topBar: "linear-gradient(90deg,#002942,#0A4A6E,#FEB705)",
  btnGrad: "linear-gradient(135deg,#002942,#0A4A6E)",
  shadow: "0 2px 8px rgba(0,41,66,0.06),0 1px 3px rgba(0,41,66,0.04)",
};

// ── Enums ────────────────────────────────────────────────────────
const OC_STATUS = { RAMPED: "Ramped", RAMPING: "Ramping", ON_LEAVE: "On Leave" };
const CSR_GATE = { YES: "Yes", NO: "No", NA: "N/A" };
const SCORE = { PASS: "PASS", FAIL: "FAIL", NA: "N/A" };

// ── Rubric (v3 — detailed, Genesys/Zoom aware) ──────────────────
const ZOOM_PREFIX = `CRITICAL — TRANSCRIPT SOURCE: ZOOM (not Genesys). Apply these overrides:
- NO Enrollment Specialist handoff in Zoom. OC joins the Pro directly. Do NOT search for ES-to-OC transition. Score from OC introduction or call start.
- Zoom uses display names, not Genesys metadata. Match OC by name against known OC list.
- Apply GENEROUS ASR tolerance for Zoom speech-to-text. Speaker turns may be merged/split incorrectly — search across adjacent blocks.
- Timestamps may be MM:SS, HH:MM:SS, elapsed, or absent. Adapt. Use "N/A" if none.
- ALL rubric items and scoring remain IDENTICAL. Only format handling changes.
`;
const GENESYS_PREFIX = `TRANSCRIPT SOURCE: GENESYS. Apply default multi-party call identification. Look for ES-to-OC handoff.
`;
const RUBRIC = `You are a QA grading specialist for HouseCall Pro's SMB Post-Enrollment onboarding team. You score Act 5 onboarding calls.
MANDATORY TWO-PASS SCORING: Pass 1: Read entire OC section, build mental map. Pass 2: For EACH rubric item, search ENTIRE OC section. Pass 3: Self-verify every score.
CALL CLASSIFICATION: STANDARD / COMPRESSED / RECONNECT / MULTI-STAKEHOLDER / PRO-DRIVEN RESCHEDULE / TECHNICAL DIFFICULTY
IDENTIFYING OC SECTION: Find where OC introduces themselves ("My name is [name], I'll be your onboarding coach"). Score from OC introduction forward. Known OCs: Frederick Monroe, Rebecca Perez, Amber Klepper-Batnini, Ryan McManus, Larry Smith, Shiloh Ortiz, Satty Blackwood, John Mapp, Dani Murrell, Annemarie LaTulip, Jen Winterbauer, Bri Vasquez, Kris Cook, Aaron Cole, Chase Halverson, Joshua Carson, Walter Brown Jr, Nicole Briggs, Mary Bauer, Joey Wangsness, Haley Slay, Ann Patton, LaNee Bridewell, Jekeithra Cokley, Claire Brooks, Dylan Murufas, Tim Urban, Taylor Clark, Hunter Brower, Calvin Verdun, Adam Wheeler, Satty Blackwood.
ASR TOLERANCE: "except" near calendar = "accept". "Jim/gem" = "gym". "four wording" = "forwarding". Fragmented delivery = combine fragments.
SCORING: PASS, FAIL, or N/A. Percentage = PASS / (PASS + FAIL) x 100. Pass >= 85%. Sentiment: Strong Positive / Positive / Negative / Strong Negative. Confidence: HIGH / MED / LOW.
ACT 5 RUBRIC — 12 ITEMS:
1. CONGRATULATE: Any congrats/welcome for joining HCP. Zone: OC start + 2 min before.
2. GYM ANALOGY: BOTH gym metaphor AND effort concept.
3. 30-DAY GOAL: QUESTION asking Pro's goal within 30 days.
4. WHAT IT MEANS [STRICT]: ALL THREE: (a) open-ended Q probing business IMPACT (b) distinguishable from Item 3 (c) Pro articulates answer.
5. COMMITMENT [STRICT]: Question/choice requiring Pro response + Pro confirms. Declarative = FAIL.
6. ONBOARDING PLAN: Shares document AND explains structure (2+ elements).
7. ASSIGN TASKS: Tasks with target dates.
8. TRAINING: Solo = acknowledge + resources. Teams = office + field.
9. SCHEDULE NEXT CALL: Specific date AND time + invite sent.
10. ACCEPT INVITE [35% miss rate]: EXACT action verb: "accept"/"click yes"/"hit yes". No verb found = FAIL.
11. WHAT TO EXPECT: Mentions follow-up email, resources, next call content.
12. DATE/TIME + NUMBER: A: Date AND time restatement. B: OC's OWN phone number. Both = PASS. Part B ALSO passes if OC verbally directs Pro to a phone number displayed on a shared document or screen. The digits do NOT need to appear in the transcript if the OC clearly communicated their number visually and directed the Pro to save or use it.
CSR AI RUBRIC — 8 ITEMS:
C1 GATE: Does Pro have CSR AI? Yes = score C2-C8. No = all N/A.
C2 NOTES-ONLY: Recommend notes-only AND explain why.
C3 TEXT ALERT: Word "text" must appear. No "text" = FAIL.
C4 BUILD URGENCY: Ties CSR AI to not missing customers.
C5 CARRIER + WALKTHROUGH: BOTH ask carrier AND commit to walkthrough.
C6 FORWARDING NUMBER: Provides number in forwarding context.
C7 COMMITMENT TIMING [STRICT]: OC asks QUESTION + Pro confirms. Suggestion = FAIL.
C8 DEMO + UNLIMITED [50%+ miss]: BOTH demo AND unlimited. One without other = FAIL.
CRITICAL REMINDERS: 1. Item 10: "accept" found? If not = FAIL. If YES = PASS. Do NOT score FAIL when your own evidence contains the required action verb — this is a self-contradiction. 2. Item 12: Search ENTIRE call for phone number — including verbal references to a number shared on screen/document. 3. Item 4: Separate from Item 3? Pro answer? 4. C7: Question or suggestion? 5. C8: Both "demo" AND "unlimited"?
SCORE CONSISTENCY RULE: Before finalizing each item, verify your score matches your evidence and reasoning. If your evidence contains language that meets the rubric requirement AND your reasoning confirms it meets the requirement, the score MUST be PASS.
OUTPUT FORMAT — ONLY valid JSON, no backticks:
{"callType":"STANDARD","ocName":"Name","proName":"Name","ocStart":"HH:MM:SS","csrAIGate":"Yes/No/N/A","sentiment":"Positive","sentimentReasoning":"sentence","act5":[{"id":1,"item":"Congratulate","evidence":"quote","reasoning":"sentence","score":"PASS","conf":"HIGH","time":"HH:MM:SS"}],"csrAI":[{"id":"C2","item":"Notes-Only Mode","evidence":"quote","reasoning":"sentence","score":"PASS","conf":"HIGH","time":"HH:MM:SS"}],"verificationNotes":"text","borderlineItems":"text"}`;

// ── Roster defaults ──────────────────────────────────────────────
const DEFAULT_MANAGERS = ["Kurtis Frerichs", "Mya Pearson", "Courtney Dukes", "Joey Wangsness"];
const DEFAULT_OCS = [
  ...["John Mapp","Kris Cook","Shiloh Ortiz","Aaron Cole","Chase Halverson","Bri Vasquez","Claire Brooks","Dylan Murufas","Tim Urban"].map(n => ({ name: n, mgr: "Kurtis Frerichs", status: OC_STATUS.RAMPED })),
  ...["Satty Blackwood","Rebecca Perez","Jekeithra Cokley","Jen Winterbauer","Taylor Clark","Ann Patton","Haley Slay"].map(n => ({ name: n, mgr: "Mya Pearson", status: OC_STATUS.RAMPED })),
  ...["Mary Bauer","Larry Smith","Amber Klepper-Batnini","Danielle Murrell","Hunter Brower","Calvin Verdun"].map(n => ({ name: n, mgr: "Courtney Dukes", status: OC_STATUS.RAMPED })),
  ...["Nicole Briggs","Ryan McManus","Annemarie LaTulip","Frederick Monroe","Adam Wheeler"].map(n => ({ name: n, mgr: "Joey Wangsness", status: OC_STATUS.RAMPED })),
];

// ── Labels & Constants ───────────────────────────────────────────
const TABS = ["GRADE", "SCORES", "LOG", "TRACKER", "INSIGHTS"];
const ACT5_LABELS = ["Congratulate","Gym analogy","30-day goal","Goal meaning","Commitment","Onb. plan","Tasks+dates","Training","Schedule call","Calendar inv.","Expect next","Confirm+save#"];
const CSR_LABELS = ["Notes-only","Text alert","Urgency","Carrier+walk","Fwd number","Timing commit","Demo+unlimited"];
const STRICT_ITEMS = [4, 5, 10, 12];
const STRICT_CSR = ["C7", "C8"];
const PHASES = ["Reading", "Pass 1", "Pass 2", "Verifying"];
const STORE_GRADES = "qa-bot-v4-grades";
const STORE_ROSTER = "qa-bot-v4-roster";
const BATCH_DELIMITER = /\n-{3,}\n/;

// ── Pure Utilities ───────────────────────────────────────────────
const makeId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => new Date().toISOString().slice(0, 10);
const sanitizeTSV = (s) => (s || "").replace(/[\t\r\n]/g, " ").trim();

function fmtDate(d) {
  if (!d) return "";
  try { return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
  catch { return d; }
}

function mondayOf(dateStr) {
  const d = new Date(dateStr || Date.now());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

function getMonthWeeks(year, month) {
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

function calcPct(items) {
  let p = 0, t = 0;
  (items || []).forEach(i => { if (i.score === SCORE.PASS) { p++; t++; } else if (i.score === SCORE.FAIL) t++; });
  return t === 0 ? null : Math.round((p / t) * 100);
}

function countScored(items) {
  let p = 0, t = 0;
  (items || []).forEach(i => { if (i.score === SCORE.PASS) { p++; t++; } else if (i.score === SCORE.FAIL) t++; });
  return `${p}/${t}`;
}

// ── JSON extraction & repair ─────────────────────────────────────
function extractJSON(raw) {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  const s = raw.indexOf("{"), e = raw.lastIndexOf("}");
  if (s !== -1 && e > s) return raw.substring(s, e + 1);
  return raw.trim();
}

// ── Normalize API response (defensive) ───────────────────────────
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

function normalizeResult(raw) {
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

// ── Storage (localStorage) ───────────────────────────────────────
function storageGet(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw === null ? fallback : JSON.parse(raw); }
  catch { return fallback; }
}
function storageSet(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)); return true; }
  catch { return false; }
}

// ── API Call (proxy, with retry on 429) ──────────────────────────
async function gradeTranscript(text, ocName, source, signal) {
  const sys = (source === "zoom" ? ZOOM_PREFIX : GENESYS_PREFIX) + RUBRIC;
  const body = JSON.stringify({
    model: API_MODEL,
    max_tokens: 8192,
    system: sys,
    messages: [{ role: "user", content: `OC for this call: ${ocName}\n\nGrade this ${source === "zoom" ? "Zoom" : "Genesys"} transcript. Return ONLY valid JSON.\n\n<transcript>\n${text}\n</transcript>` }],
  });

  for (let attempt = 0; attempt <= 4; attempt++) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const resp = await fetch(API_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "anthropic-version": "2023-06-01" },
      signal,
      body,
    });
    if (resp.status === 429) {
      if (attempt === 4) throw new Error("Rate limited after 5 attempts. Wait a moment and retry.");
      await new Promise(resolve => {
        const t = setTimeout(resolve, Math.min(2000 * Math.pow(2, attempt), 30000));
        signal?.addEventListener("abort", () => { clearTimeout(t); resolve(); }, { once: true });
      });
      continue;
    }
    if (!resp.ok) {
      const errBody = await resp.text().catch(() => "");
      throw new Error(`API ${resp.status}: ${errBody.slice(0, 200)}`);
    }
    const data = await resp.json();
    const text2 = data.content?.[0]?.text ?? "";
    if (!text2) throw new Error("Empty API response");
    return normalizeResult(JSON.parse(extractJSON(text2)));
  }
}

// ── Build QA Tracker Row (TSV for Sheets paste) ──────────────────
function buildTrackerRow(grade) {
  const pct = calcPct(grade.result?.act5 ?? grade.act5 ?? []);
  const pass = pct !== null && pct >= 85 ? "Pass" : "Fail";
  const hasCSR = (grade.result?.csrAIGate ?? grade.csrAIGate) === CSR_GATE.YES;
  const qaType = hasCSR ? "CSR AI / Act 5" : "Act 5";
  return [
    sanitizeTSV(grade.oc), grade.week || mondayOf(grade.date), grade.qaNum || "",
    pct !== null ? pct + "%" : "", pass, qaType, sanitizeTSV(grade.callLink),
    fmtDate(grade.date), sanitizeTSV(grade.orgId), sanitizeTSV(grade.notes), "1",
  ].join("\t");
}

// ── Batch queue item builder ─────────────────────────────────────
let _queueId = 0;
function makeQueueItem(text) {
  _queueId++;
  const preview = text.slice(0, 140).replace(/\n+/g, " ").trim();
  const ocMatch = text.match(/[Mm]y name is ([A-Z][a-zA-Z-]+ [A-Z][a-zA-Z-]+(?:\s+[A-Z][a-zA-Z-]+)?)/);
  return { id: _queueId, text, preview: preview + (text.length > 140 ? "..." : ""), chars: text.length, detectedOC: ocMatch ? ocMatch[1] : null };
}

// ── Trend/miss data builders ─────────────────────────────────────
function buildTrend(grades) {
  return grades.map((g, i) => ({
    name: "Call " + (i + 1),
    oc: g.result?.ocName ?? g.oc,
    pro: g.result?.proName ?? g.orgId,
    act5: calcPct(g.result?.act5 ?? []),
    csrAI: calcPct(g.result?.csrAI ?? []),
  }));
}

function buildMissRates(grades) {
  const m = {};
  grades.forEach(g => {
    [...(g.result?.act5 ?? []), ...(g.result?.csrAI ?? [])].forEach(it => {
      if (it.score === SCORE.PASS || it.score === SCORE.FAIL) {
        if (!m[it.item]) m[it.item] = { item: it.item, fails: 0, total: 0 };
        m[it.item].total++;
        if (it.score === SCORE.FAIL) m[it.item].fails++;
      }
    });
  });
  return Object.values(m)
    .map(x => ({ ...x, rate: Math.round((x.fails / x.total) * 100) }))
    .sort((a, b) => b.rate - a.rate);
}

function avgPct(grades, key) {
  const vals = grades.map(g => calcPct(g.result?.[key] ?? [])).filter(x => x !== null);
  return vals.length === 0 ? null : Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

// ═════════════════════════════════════════════════════════════════
//  SUB-COMPONENTS
// ═════════════════════════════════════════════════════════════════

function SentimentTag({ sentiment }) {
  const pos = sentiment === "Strong Positive" || sentiment === "Positive";
  const neg = sentiment === "Negative" || sentiment === "Strong Negative";
  const bg = pos ? C.passSoft : neg ? C.failSoft : C.naSoft;
  const color = pos ? C.pass : neg ? C.fail : C.na;
  const bc = pos ? C.passBorder : neg ? C.failBorder : C.naBorder;
  const dot = pos ? C.confHigh : neg ? C.fail : C.na;
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 5, background: bg, color, border: "0.5px solid " + bc, borderRadius: 999, padding: "3px 10px 3px 8px", fontSize: 11, fontFamily: "monospace", fontWeight: 600 }}><span style={{ width: 6, height: 6, borderRadius: "50%", background: dot, flexShrink: 0 }} />{sentiment}</span>;
}

function PassFailBadge({ pass }) {
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 4, background: pass ? C.passSoft : C.failSoft, color: pass ? C.pass : C.fail, border: "0.5px solid " + (pass ? C.passBorder : C.failBorder), borderRadius: 6, padding: "4px 12px", fontSize: 12, fontFamily: "monospace", fontWeight: 700 }}>{pass ? "✓ PASS" : "✗ FAIL"}</span>;
}

function ScoreBadge({ score }) {
  const pa = score === SCORE.PASS, na = score === SCORE.NA;
  return <span style={{ display: "inline-block", background: pa ? C.passSoft : na ? C.naSoft : C.failSoft, color: pa ? C.pass : na ? C.na : C.fail, border: "0.5px solid " + (pa ? C.passBorder : na ? C.naBorder : C.failBorder), borderRadius: 999, padding: "3px 10px", fontSize: 10, fontFamily: "monospace", fontWeight: 700 }}>{score}</span>;
}

function ConfBars({ level }) {
  const bars = level === "HIGH" ? 3 : level === "MED" ? 2 : 1;
  const color = level === "HIGH" ? C.confHigh : level === "MED" ? C.confMed : C.confLow;
  return <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 16, justifyContent: "center" }}>{[1, 2, 3].map(i => <div key={i} style={{ width: 4, borderRadius: 1.5, height: 4 + i * 4, background: i <= bars ? color : C.text3 + "30" }} />)}</div>;
}

function Ring({ pct, label }) {
  const sz = 110, sw = 8, isNA = pct === null;
  const dp = isNA ? 0 : pct;
  const r = (sz - sw) / 2, ci = 2 * Math.PI * r, off = ci - (dp / 100) * ci;
  const color = isNA ? C.text3 : dp >= 80 ? C.ringGood : dp >= 50 ? C.ringWarn : C.ringBad;
  return <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
    <div style={{ position: "relative", width: sz, height: sz }}>
      <svg width={sz} height={sz} style={{ transform: "rotate(-90deg)", position: "absolute", inset: 0 }}>
        <circle cx={sz / 2} cy={sz / 2} r={r} fill="none" stroke={C.ringTrack} strokeWidth={sw} />
        {!isNA && <circle cx={sz / 2} cy={sz / 2} r={r} fill="none" stroke={color} strokeWidth={sw} strokeDasharray={ci} strokeDashoffset={off} strokeLinecap="round" style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(0.22,1,0.36,1)" }} />}
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        {isNA ? <span style={{ fontSize: 18, fontWeight: 700, color: C.text3 }}>N/A</span>
          : <div style={{ textAlign: "center" }}><span style={{ fontSize: 28, fontWeight: 800, color: C.text1, lineHeight: 1 }}>{pct}</span><span style={{ fontFamily: "monospace", fontSize: 10, color: C.text3, marginTop: 2, display: "block" }}>%</span></div>}
      </div>
    </div>
    <span style={{ fontSize: 11, color: C.text2, fontWeight: 600, marginTop: 10 }}>{label}</span>
  </div>;
}

function ScoreRow({ item, expanded, onToggle, isStrict }) {
  const [hov, setHov] = useState(false);
  const bb = "0.5px solid " + C.borderLight;
  return <tbody>
    <tr onClick={onToggle} style={{ cursor: "pointer", background: hov ? C.hoverRow : "transparent", transition: "background 0.12s" }} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}>
      <td style={{ padding: "10px 12px", textAlign: "center", width: 44, fontFamily: "monospace", fontSize: 11, color: C.text3, borderBottom: bb }}>{item.id}{isStrict && <span style={{ color: C.fail, marginLeft: 2 }}>⚠</span>}</td>
      <td style={{ padding: "10px 12px", fontSize: 13, fontWeight: 550, color: C.text1, borderBottom: bb }}>{item.item}</td>
      <td style={{ padding: "10px 12px", textAlign: "center", width: 76, borderBottom: bb }}><ScoreBadge score={item.score} /></td>
      <td style={{ padding: "10px 12px", textAlign: "center", width: 54, borderBottom: bb }}><ConfBars level={item.conf} /></td>
      <td style={{ padding: "10px 12px", textAlign: "center", width: 76, fontFamily: "monospace", fontSize: 11, color: C.text3, borderBottom: bb }}>{item.time}</td>
      <td style={{ padding: "10px 12px", textAlign: "center", width: 32, borderBottom: bb }}><svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ transform: expanded ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s", opacity: 0.4 }}><path d="M3.5 5.25l3.5 3.5 3.5-3.5" stroke={C.text2} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg></td>
    </tr>
    {expanded && <tr><td colSpan={6} style={{ padding: "0 12px 14px", borderBottom: bb }}>
      <div style={{ background: C.accentSoft, border: "0.5px solid " + C.accentBorder, borderLeft: "3px solid " + C.accent, borderRadius: 8, padding: "14px 16px", marginTop: 4 }}>
        <div style={{ fontFamily: "monospace", fontSize: 9, color: C.accent, letterSpacing: 1, textTransform: "uppercase", fontWeight: 600, marginBottom: 6 }}>Evidence</div>
        <div style={{ fontSize: 12, color: C.text1, lineHeight: 1.75, fontStyle: "italic", paddingLeft: 12, borderLeft: "2px solid " + C.accentBorder, marginBottom: 14 }}>{item.evidence}</div>
        <div style={{ fontFamily: "monospace", fontSize: 9, color: C.text3, letterSpacing: 1, textTransform: "uppercase", fontWeight: 600, marginBottom: 5 }}>Reasoning</div>
        <div style={{ fontSize: 12, color: C.text2, lineHeight: 1.7 }}>{item.reasoning}</div>
      </div>
    </td></tr>}
  </tbody>;
}

function ScoreView({ result, expandedRows, toggleRow, prefix }) {
  const [tab, setTab] = useState("act5");
  const a5 = calcPct(result.act5), cs = calcPct(result.csrAI);
  const pass = a5 !== null && a5 >= 85;
  const items = tab === "act5" ? result.act5 : tab === "csrai" ? result.csrAI : [];
  const crd = { background: C.bgSurface, border: "0.5px solid " + C.border, borderRadius: 12, boxShadow: C.shadow };
  const heads = [["#", 44], ["Item", null], ["Score", 76], ["Conf", 54], ["Time", 76], ["", 32]];

  return <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
      <SentimentTag sentiment={result.sentiment} />
      <PassFailBadge pass={pass} />
    </div>

    <div style={{ ...crd, padding: "18px 22px", display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "14px 24px" }}>
      {[["OC name", result.ocName], ["Pro name", result.proName], ["Call type", result.callType], ["OC start", result.ocStart], ["CSR AI gate", result.csrAIGate], ["Act 5", a5 !== null ? a5 + "%" : "N/A"]].map(([label, val]) =>
        <div key={label}><div style={{ fontFamily: "monospace", fontSize: 10, color: C.text3, letterSpacing: 1, textTransform: "uppercase", marginBottom: 4, fontWeight: 500 }}>{label}</div><div style={{ fontSize: 14, fontWeight: 700, color: val === "Yes" ? C.confHigh : C.text1 }}>{val}</div></div>
      )}
    </div>

    <div style={{ ...crd, padding: "26px 20px", display: "flex", justifyContent: "center", gap: 64 }}>
      <Ring pct={a5} label="Act 5" />
      <Ring pct={cs} label="CSR AI" />
    </div>

    <div style={{ display: "flex", borderBottom: "1.5px solid " + C.borderLight }}>
      {[{ k: "act5", l: "Act 5", c: countScored(result.act5) }, { k: "csrai", l: "CSR AI", c: countScored(result.csrAI) }, { k: "ver", l: "Verification", c: null }].map(x => {
        const active = tab === x.k;
        return <button key={x.k} onClick={() => setTab(x.k)} style={{ background: "none", border: "none", borderBottom: active ? "2.5px solid " + C.navy : "2.5px solid transparent", marginBottom: -1.5, padding: "9px 18px", cursor: "pointer", display: "flex", alignItems: "center", gap: 7 }}>
          <span style={{ fontSize: 13.5, fontWeight: active ? 700 : 500, color: active ? C.navy : C.text3 }}>{x.l}</span>
          {x.c && <span style={{ fontFamily: "monospace", fontSize: 10, background: active ? C.accentSoft : C.borderLight, color: active ? C.navy : C.text3, borderRadius: 4, padding: "2px 7px", fontWeight: 600 }}>{x.c}</span>}
        </button>;
      })}
    </div>

    {(tab === "act5" || tab === "csrai") && <div style={{ ...crd, padding: 0, overflow: "hidden" }}>
      {items.length === 0 ? <div style={{ padding: 22, textAlign: "center", fontFamily: "monospace", fontSize: 12, color: C.text3 }}>No items (gate N/A)</div>
        : <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{heads.map(([label, w], i) => <th key={i} style={{ padding: "10px 12px", fontFamily: "monospace", fontSize: 10, color: C.text3, letterSpacing: 1, textTransform: "uppercase", fontWeight: 600, textAlign: i === 1 ? "left" : "center", width: w || undefined, borderBottom: "1.5px solid " + C.borderLight, background: C.bgTh }}>{label}</th>)}</tr></thead>
          {items.map(item => {
            const k = (prefix || "") + tab + "-" + item.id;
            const isStrict = tab === "act5" ? STRICT_ITEMS.includes(typeof item.id === "number" ? item.id : parseInt(item.id)) : STRICT_CSR.includes(String(item.id));
            return <ScoreRow key={k} item={item} expanded={!!expandedRows[k]} onToggle={() => toggleRow(k)} isStrict={isStrict} />;
          })}
        </table>}
    </div>}

    {tab === "ver" && <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {[["Verification notes", result.verificationNotes || "Standard scoring."], ["Sentiment", result.sentimentReasoning || "No reasoning.", true], ["Borderline items", result.borderlineItems || "None."]].map(([label, text, showSent]) =>
        <div key={label} style={{ ...crd, padding: 20 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
            <span style={{ fontFamily: "monospace", fontSize: 10, color: C.text3, letterSpacing: 1, textTransform: "uppercase", fontWeight: 600 }}>{label}</span>
            {showSent && <SentimentTag sentiment={result.sentiment} />}
          </div>
          <div style={{ fontSize: 13, color: C.text2, lineHeight: 1.75 }}>{text}</div>
        </div>
      )}
    </div>}
  </div>;
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return <div style={{ background: C.bgSurface, border: "0.5px solid " + C.border, borderRadius: 8, padding: "10px 14px", fontSize: 12, color: C.text1, fontFamily: "monospace", boxShadow: C.shadow }}>
    <div style={{ fontWeight: 700, marginBottom: 6 }}>{label}</div>
    {payload.map((pt, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: pt.color }} /><span style={{ color: C.text2 }}>{pt.name}:</span><span style={{ fontWeight: 700 }}>{pt.value !== null ? pt.value + "%" : "N/A"}</span></div>)}
    {payload[0]?.payload?.oc && <div style={{ fontSize: 10, color: C.text3, marginTop: 4 }}>{payload[0].payload.oc}</div>}
  </div>;
}

// ═════════════════════════════════════════════════════════════════
//  MAIN COMPONENT
// ═════════════════════════════════════════════════════════════════
export default function QAMasterBot() {
  // ── Core state ───────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState("GRADE");
  const [managers, setManagers] = useState([...DEFAULT_MANAGERS]);
  const [ocs, setOcs] = useState([...DEFAULT_OCS]);
  const [grades, setGrades] = useState([]);

  // Form state
  const [formMgr, setFormMgr] = useState(DEFAULT_MANAGERS[0]);
  const [formOC, setFormOC] = useState("");
  const [formOrgId, setFormOrgId] = useState("");
  const [formLink, setFormLink] = useState("");
  const [formQaNum, setFormQaNum] = useState("1");
  const [formSelfPct, setFormSelfPct] = useState(85);
  const [formPartial, setFormPartial] = useState(false);
  const [formNotes, setFormNotes] = useState("");
  const [formSource, setFormSource] = useState("genesys");
  const [formTranscript, setFormTranscript] = useState("");
  const [formMode, setFormMode] = useState("single");
  const [calMode, setCalMode] = useState(false);
  const [calScores, setCalScores] = useState("");

  // Queue (batch mode)
  const [queue, setQueue] = useState([]);

  // Grading progress
  const [scoring, setScoring] = useState(false);
  const [progress, setProgress] = useState(0);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [batchIdx, setBatchIdx] = useState(0);
  const [batchTotal, setBatchTotal] = useState(0);

  // UI state
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [expandedRows, setExpandedRows] = useState({});
  const [toast, setToast] = useState("");
  const [teamFilter, setTeamFilter] = useState("All");
  const [trackerYear, setTrackerYear] = useState(new Date().getFullYear());
  const [trackerMonth, setTrackerMonth] = useState(new Date().getMonth());
  const [rosterOpen, setRosterOpen] = useState(false);
  const [insightTab, setInsightTab] = useState("trend");
  const [newMgrName, setNewMgrName] = useState("");
  const [newOCName, setNewOCName] = useState("");
  const [newOCMgr, setNewOCMgr] = useState(DEFAULT_MANAGERS[0]);
  const [editingOC, setEditingOC] = useState(null);

  const abortRef = useRef(null);
  const intervalsRef = useRef([]);

  // ── Load from localStorage ─────────────────────────────────
  useEffect(() => {
    const savedRoster = storageGet(STORE_ROSTER, null);
    const savedGrades = storageGet(STORE_GRADES, []);
    if (savedRoster?.managers && savedRoster?.ocs) {
      setManagers(savedRoster.managers);
      setOcs(savedRoster.ocs);
    }
    if (Array.isArray(savedGrades)) setGrades(savedGrades);
  }, []);

  // ── Cleanup on unmount ─────────────────────────────────────
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      intervalsRef.current.forEach(clearInterval);
    };
  }, []);

  // ── Persist helpers ────────────────────────────────────────
  const persistRoster = useCallback((mgrs, ocsList) => {
    setManagers(mgrs);
    setOcs(ocsList);
    storageSet(STORE_ROSTER, { managers: mgrs, ocs: ocsList });
  }, []);

  const persistGrades = useCallback((newGrades) => {
    setGrades(newGrades);
    storageSet(STORE_GRADES, newGrades);
  }, []);

  // ── Clipboard ──────────────────────────────────────────────
  const copyText = useCallback((text, msg) => {
    const showToast = (m) => { setToast(m); setTimeout(() => setToast(""), 2200); };
    const fallback = () => {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.cssText = "position:fixed;left:-9999px;top:-9999px;opacity:0";
        document.body.appendChild(ta);
        ta.focus(); ta.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(ta);
        showToast(ok ? msg : "Copy failed — select text manually");
      } catch { showToast("Copy failed"); }
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(msg)).catch(fallback);
    } else { fallback(); }
  }, []);

  // ── Toggle evidence row ────────────────────────────────────
  const toggleRow = useCallback((k) => {
    setExpandedRows(prev => ({ ...prev, [k]: !prev[k] }));
  }, []);

  // ── Computed ───────────────────────────────────────────────
  const filteredOCs = useMemo(() => ocs.filter(o => o.mgr === formMgr).sort((a, b) => a.name.localeCompare(b.name)), [ocs, formMgr]);

  const filteredGrades = useMemo(() => {
    if (teamFilter === "All") return grades;
    return grades.filter(g => (g.mgr || "").split(" ")[0] === teamFilter);
  }, [grades, teamFilter]);

  const monthWeeks = useMemo(() => getMonthWeeks(trackerYear, trackerMonth), [trackerYear, trackerMonth]);

  const monthGrades = useMemo(() => {
    const weekSet = new Set(monthWeeks);
    return grades.filter(g => weekSet.has(g.week || mondayOf(g.date)));
  }, [grades, monthWeeks]);

  const trackerOCList = useMemo(() => {
    let list = ocs.filter(o => o.status !== OC_STATUS.ON_LEAVE);
    if (teamFilter !== "All") list = list.filter(o => (o.mgr || "").split(" ")[0] === teamFilter);
    return list;
  }, [ocs, teamFilter]);

  const trendData = useMemo(() => buildTrend(filteredGrades), [filteredGrades]);
  const missData = useMemo(() => buildMissRates(filteredGrades), [filteredGrades]);
  const weakItems = useMemo(() => missData.filter(m => m.rate >= 30), [missData]);

  // ── Grade single transcript ────────────────────────────────
  const handleGradeSingle = useCallback(async () => {
    if (!formOC) { setError("Select an OC"); return; }
    if (!formTranscript.trim() || formTranscript.trim().split(/\s+/).length < 50) { setError("Transcript too short (50+ words)"); return; }

    // Duplicate check
    const dup = grades.find(g => {
      if (g.oc !== formOC || g.qaNum !== parseInt(formQaNum)) return false;
      return formOrgId ? g.orgId === formOrgId : g.date === today();
    });
    if (dup && !window.confirm(`Duplicate: ${formOC} / ${formOrgId ? "Org " + formOrgId : "today"} / QA#${formQaNum}\n\nGrade anyway?`)) return;

    setScoring(true); setProgress(0); setPhaseIdx(0); setError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
    let p = 0;
    const iv = setInterval(() => { p += Math.random() * 2.5 + 0.8; if (p >= 92) p = 92; setProgress(p); setPhaseIdx(p < 28 ? 0 : p < 55 ? 1 : p < 82 ? 2 : 3); }, 200);
    intervalsRef.current.push(iv);

    try {
      const result = await gradeTranscript(formTranscript, formOC, formSource, controller.signal);
      clearInterval(iv); clearTimeout(timeout);
      setProgress(100); setPhaseIdx(3);

      const grade = {
        id: makeId(), oc: formOC, mgr: formMgr, orgId: formOrgId, callLink: formLink,
        qaNum: parseInt(formQaNum) || 1, selfPct: parseFloat(formSelfPct) || 0,
        partial: formPartial, source: formSource, date: today(), week: mondayOf(today()),
        notes: formNotes, transcript: formTranscript, result,
      };

      // Calibration
      if (calMode && calScores.trim()) {
        const known = calScores.split(",").map(x => x.trim());
        const diffs = [];
        result.act5.forEach((item, i) => {
          if (known[i] !== undefined) {
            const ks = known[i] === "1" ? SCORE.PASS : known[i] === "0" ? SCORE.FAIL : SCORE.NA;
            if (item.score !== ks) diffs.push({ item: "Item " + item.id, bot: item.score, known: ks, evidence: item.evidence });
          }
        });
        grade.calibration = { diffs, matches: result.act5.length - diffs.length, total: result.act5.length };
      }

      setGrades(prev => { const updated = [grade, ...prev]; storageSet(STORE_GRADES, updated); return updated; });
      setSelected(grade);
      setTimeout(() => { setActiveTab("SCORES"); setExpandedRows({}); }, 400);
      setFormOrgId(""); setFormLink(""); setFormTranscript(""); setFormNotes(""); setFormPartial(false);
    } catch (e) {
      clearInterval(iv); clearTimeout(timeout);
      setError(e.name === "AbortError" ? "Timed out or cancelled." : (e.message || "Scoring failed"));
    } finally {
      setScoring(false); abortRef.current = null;
      intervalsRef.current = intervalsRef.current.filter(x => x !== iv);
    }
  }, [formOC, formMgr, formOrgId, formLink, formQaNum, formSelfPct, formPartial, formSource, formTranscript, formNotes, calMode, calScores, grades]);

  // ── Add to batch queue ─────────────────────────────────────
  const addToQueue = useCallback(() => {
    if (!formTranscript.trim()) return;
    const chunks = formTranscript.split(BATCH_DELIMITER).map(s => s.trim()).filter(Boolean);
    if (!chunks.length) return;
    setQueue(prev => [...prev, ...chunks.map(makeQueueItem)]);
    setTranscriptAndClearError("");
  }, [formTranscript]);

  const setTranscriptAndClearError = useCallback((val) => {
    setFormTranscript(val); setError(null);
  }, []);

  // ── Grade batch ────────────────────────────────────────────
  const handleGradeBatch = useCallback(async () => {
    if (!formOC) { setError("Select an OC"); return; }
    let finalQ = [...queue];
    if (formTranscript.trim()) {
      formTranscript.split(BATCH_DELIMITER).map(s => s.trim()).filter(Boolean).forEach(t => finalQ.push(makeQueueItem(t)));
      setFormTranscript("");
    }
    if (finalQ.length === 0) { setError("Add transcripts to queue"); return; }

    setScoring(true); setBatchIdx(0); setBatchTotal(finalQ.length); setError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    const results = [];

    for (let i = 0; i < finalQ.length; i++) {
      if (controller.signal.aborted) break;
      if (i > 0) await new Promise(r => setTimeout(r, 1500));
      setBatchIdx(i + 1);
      try {
        const result = await gradeTranscript(finalQ[i].text, formOC, formSource, controller.signal);
        const grade = {
          id: makeId(), oc: formOC, mgr: formMgr, orgId: formOrgId, callLink: formLink,
          qaNum: parseInt(formQaNum) || 1, selfPct: 0, partial: false, source: formSource,
          date: today(), week: mondayOf(today()), notes: `Batch ${i + 1}/${finalQ.length}`,
          transcript: finalQ[i].text, result,
        };
        results.push(grade);
      } catch (e) {
        if (e.name === "AbortError") break;
        // Continue batch on individual failure
      }
    }

    setScoring(false); abortRef.current = null;
    if (results.length > 0) {
      setGrades(prev => { const updated = [...results.reverse(), ...prev]; storageSet(STORE_GRADES, updated); return updated; });
      setQueue([]);
      setActiveTab("LOG");
    } else {
      setError("All transcripts failed to grade.");
    }
  }, [formOC, formMgr, formOrgId, formLink, formQaNum, formSource, formTranscript, queue]);

  // ── Re-grade ───────────────────────────────────────────────
  const handleRegrade = useCallback((grade) => {
    setFormMgr(grade.mgr || managers[0]);
    setFormOC(grade.oc || "");
    setFormOrgId(grade.orgId || "");
    setFormLink(grade.callLink || "");
    setFormQaNum(String(grade.qaNum || 1));
    setFormSelfPct(grade.selfPct || 85);
    setFormPartial(grade.partial || false);
    setFormSource(grade.source || "genesys");
    setFormTranscript(grade.transcript || "");
    setFormNotes(grade.notes || "");
    setActiveTab("GRADE");
  }, [managers]);

  // ── Delete ─────────────────────────────────────────────────
  const handleDelete = useCallback((id) => {
    if (!window.confirm("Delete this grade?")) return;
    const updated = grades.filter(g => g.id !== id);
    persistGrades(updated);
    if (selected?.id === id) setSelected(null);
  }, [grades, selected, persistGrades]);

  // ── Roster CRUD ────────────────────────────────────────────
  const addManager = useCallback(() => {
    const name = newMgrName.trim();
    if (!name || managers.includes(name)) return;
    persistRoster([...managers, name], ocs);
    setNewMgrName("");
  }, [newMgrName, managers, ocs, persistRoster]);

  const removeManager = useCallback((name) => {
    if (!window.confirm(`Remove ${name} and all their OCs?`)) return;
    persistRoster(managers.filter(m => m !== name), ocs.filter(o => o.mgr !== name));
  }, [managers, ocs, persistRoster]);

  const renameManager = useCallback((oldName, newName) => {
    const trimmed = newName.trim();
    if (!trimmed || trimmed === oldName) return;
    persistRoster(managers.map(m => m === oldName ? trimmed : m), ocs.map(o => o.mgr === oldName ? { ...o, mgr: trimmed } : o));
    setGrades(prev => { const updated = prev.map(g => g.mgr === oldName ? { ...g, mgr: trimmed } : g); storageSet(STORE_GRADES, updated); return updated; });
  }, [managers, ocs, persistRoster]);

  const addOC = useCallback(() => {
    const name = newOCName.trim();
    if (!name || ocs.some(o => o.name === name)) return;
    persistRoster(managers, [...ocs, { name, mgr: newOCMgr, status: OC_STATUS.RAMPED }]);
    setNewOCName("");
  }, [newOCName, newOCMgr, managers, ocs, persistRoster]);

  const removeOC = useCallback((name) => {
    if (!window.confirm(`Remove ${name}?`)) return;
    persistRoster(managers, ocs.filter(o => o.name !== name));
  }, [managers, ocs, persistRoster]);

  const updateOCField = useCallback((ocName, field, value) => {
    persistRoster(managers, ocs.map(o => o.name === ocName ? { ...o, [field]: value } : o));
    if (field === "name" && value !== ocName) {
      setGrades(prev => { const updated = prev.map(g => g.oc === ocName ? { ...g, oc: value } : g); storageSet(STORE_GRADES, updated); return updated; });
    }
    if (field === "mgr") {
      setGrades(prev => { const updated = prev.map(g => g.oc === ocName ? { ...g, mgr: value } : g); storageSet(STORE_GRADES, updated); return updated; });
    }
  }, [managers, ocs, persistRoster]);

  const moveOC = useCallback((name, direction) => {
    const oc = ocs.find(o => o.name === name);
    if (!oc) return;
    const group = ocs.map((o, idx) => ({ ...o, _idx: idx })).filter(o => o.mgr === oc.mgr);
    const pos = group.findIndex(o => o.name === name);
    const newPos = pos + direction;
    if (newPos < 0 || newPos >= group.length) return;
    const newOcs = [...ocs];
    const [a, b] = [group[pos]._idx, group[newPos]._idx];
    [newOcs[a], newOcs[b]] = [newOcs[b], newOcs[a]];
    persistRoster(managers, newOcs);
  }, [managers, ocs, persistRoster]);

  // ── Scorecard text builder ─────────────────────────────────
  const buildTextScorecard = useCallback((g) => {
    if (!g?.result) return "";
    const r = g.result;
    const a5 = calcPct(r.act5);
    let out = `=== QA SCORECARD ===\nOC: ${g.oc}\nPro: ${r.proName || g.orgId || "?"}\nDate: ${g.date}\nSource: ${g.source}\nBot: ${a5 !== null ? a5 + "%" : "N/A"}\n`;
    if (g.selfPct) out += `Self: ${g.selfPct}% | Delta: ${a5 !== null ? (a5 - g.selfPct) : "?"}%\n`;
    out += "\n-- Act 5 --\n";
    r.act5.forEach(i => { out += `${i.score} ${i.id}. ${i.item}\n  Evidence: "${i.evidence}"\n  ${i.reasoning}\n`; });
    if (r.csrAIGate !== CSR_GATE.NO) {
      out += `\n-- CSR AI (Gate: ${r.csrAIGate}) --\n`;
      r.csrAI.forEach(i => { out += `${i.score} ${i.id}. ${i.item}\n  ${i.reasoning}\n`; });
    }
    return out;
  }, []);

  // ── Team filter buttons ────────────────────────────────────
  const renderTeamFilter = () => {
    const teams = ["All", ...managers.map(m => m.split(" ")[0])];
    return <div style={{ display: "flex", gap: 5, marginBottom: 12, flexWrap: "wrap" }}>
      {teams.map(t => <button key={t} onClick={() => setTeamFilter(t)} style={{ padding: "5px 14px", borderRadius: 20, fontSize: 12, fontWeight: 600, border: "1.5px solid " + (teamFilter === t ? C.navy : C.border), background: teamFilter === t ? C.accentSoft : C.bgSurface, color: teamFilter === t ? C.navy : C.text3, cursor: "pointer" }}>{t === "All" ? "All Teams" : t}</button>)}
    </div>;
  };

  // ── Shared styles ──────────────────────────────────────────
  const card = { background: C.bgSurface, border: "0.5px solid " + C.border, borderRadius: 12, boxShadow: C.shadow };
  const inp = { padding: "9px 12px", borderRadius: 7, border: "1px solid " + C.border, fontSize: 14, width: "100%", boxSizing: "border-box", background: C.bgSurface, color: C.text1 };
  const lbl = { fontSize: 11, fontWeight: 700, color: C.text3, letterSpacing: "0.04em", marginBottom: 4, display: "block" };
  const mBtn = (active) => ({ background: active ? C.accentSoft : "transparent", color: active ? C.navy : C.text3, border: "0.5px solid " + (active ? C.accentBorder : C.border), borderRadius: 6, padding: "5px 14px", fontSize: 11.5, fontWeight: 600, cursor: "pointer", fontFamily: "monospace" });
  const smallBtn = (label, onClick, bg, color) => <button onClick={onClick} style={{ padding: "5px 12px", borderRadius: 5, fontSize: 12, fontWeight: 600, border: "1px solid " + C.border, background: bg || C.bgRaised, color: color || C.text2, cursor: "pointer" }}>{label}</button>;

  // ════════════════════════════════════════════════════════════
  //  RENDER
  // ════════════════════════════════════════════════════════════
  return (
    <div style={{ fontFamily: "'DM Sans', system-ui, sans-serif", background: C.bgPage, minHeight: "100vh", color: C.text1, fontSize: 14 }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
        *{box-sizing:border-box}
        input:focus,select:focus,textarea:focus{outline:none;border-color:${C.navy}!important;box-shadow:0 0 0 3px rgba(0,41,66,0.06)}
        button:active{transform:scale(.98)}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.35}}`}</style>

      {/* Top bar */}
      <div style={{ height: 3, background: C.topBar }} />

      {/* Header */}
      <div style={{ maxWidth: 960, margin: "0 auto", padding: "16px 16px 0" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, flexWrap: "wrap", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ background: C.btnGrad, borderRadius: 8, padding: "6px 12px", fontFamily: "monospace", fontSize: 14, fontWeight: 700, color: C.gold, letterSpacing: 1.5 }}>QA</div>
            <div><div style={{ fontSize: 17, fontWeight: 800, color: C.text1 }}>QA Master Bot</div><div style={{ fontFamily: "monospace", fontSize: 10, color: C.text3, marginTop: 2 }}>v4.0 — HOUSECALL PRO</div></div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontFamily: "monospace", fontSize: 11, color: C.text3 }}>{grades.length} graded</span>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}><div style={{ width: 7, height: 7, borderRadius: "50%", background: C.confHigh }} /><span style={{ fontFamily: "monospace", fontSize: 11, color: C.confHigh, fontWeight: 600 }}>Calibrated</span></div>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div style={{ display: "flex", borderBottom: "2px solid " + C.borderLight, background: C.bgSurface, position: "sticky", top: 0, zIndex: 20, maxWidth: 960, margin: "0 auto" }}>
        {TABS.map(t => <button key={t} onClick={() => { setActiveTab(t); setExpandedRows({}); }} style={{ flex: 1, padding: "12px 0", textAlign: "center", fontSize: 12, fontWeight: 600, letterSpacing: ".05em", cursor: "pointer", background: C.bgSurface, border: "none", borderBottom: `3px solid ${activeTab === t ? C.navy : "transparent"}`, color: activeTab === t ? C.text1 : C.text3, marginBottom: -2 }}>{t}</button>)}
      </div>

      {/* Toast */}
      {toast && <div style={{ position: "fixed", top: 80, right: 20, zIndex: 100, background: C.navy, color: "#fff", padding: "8px 18px", borderRadius: 8, fontSize: 13, fontWeight: 500, boxShadow: "0 4px 12px rgba(0,0,0,.15)" }}>{toast}</div>}

      <div style={{ maxWidth: 960, margin: "0 auto", padding: "16px 16px 52px" }}>

        {/* ══════════ GRADE TAB ══════════ */}
        {activeTab === "GRADE" && !scoring && (
          <div>
            <div style={{ ...card, padding: 24 }}>
              {/* Manager + OC row */}
              <div style={{ display: "flex", gap: 12, marginBottom: 14 }}>
                <div style={{ flex: 1 }}><label style={lbl}>MANAGER</label><select value={formMgr} onChange={e => { setFormMgr(e.target.value); setFormOC(""); }} style={inp}>{managers.map(m => <option key={m} value={m}>{m}</option>)}</select></div>
                <div style={{ flex: 1 }}><label style={lbl}>OC (REP)</label><select value={formOC} onChange={e => setFormOC(e.target.value)} style={inp}><option value="">Select...</option>{filteredOCs.map(o => <option key={o.name} value={o.name}>{o.name}</option>)}</select></div>
              </div>
              {/* Metadata row */}
              <div style={{ display: "flex", gap: 12, marginBottom: 14 }}>
                <div style={{ flex: 2 }}><label style={lbl}>ORG ID</label><input value={formOrgId} onChange={e => setFormOrgId(e.target.value)} placeholder="860446" style={inp} /></div>
                <div style={{ flex: 3 }}><label style={lbl}>CALL LINK</label><input value={formLink} onChange={e => setFormLink(e.target.value)} placeholder="URL" style={inp} /></div>
                <div style={{ flex: 1 }}><label style={lbl}>QA #</label><select value={formQaNum} onChange={e => setFormQaNum(e.target.value)} style={inp}><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></div>
                <div style={{ flex: 1 }}><label style={lbl}>SELF %</label><input type="number" min={0} max={100} value={formSelfPct} onChange={e => setFormSelfPct(parseFloat(e.target.value) || 0)} style={inp} /></div>
              </div>
              {/* Mode + Source + Options */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ display: "flex", gap: 4 }}><button onClick={() => { setFormMode("single"); setError(null); }} style={mBtn(formMode === "single")}>Single</button><button onClick={() => { setFormMode("batch"); setError(null); }} style={mBtn(formMode === "batch")}>Batch</button></div>
                  <div style={{ display: "flex", gap: 4 }}><button onClick={() => setFormSource("genesys")} style={mBtn(formSource === "genesys")}>Genesys</button><button onClick={() => setFormSource("zoom")} style={mBtn(formSource === "zoom")}>Zoom</button></div>
                </div>
                <div style={{ display: "flex", gap: 12 }}>
                  <label style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}><input type="checkbox" checked={formPartial} onChange={e => setFormPartial(e.target.checked)} /> Partial</label>
                  <label style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 5, cursor: "pointer", color: calMode ? C.navy : C.text3 }}><input type="checkbox" checked={calMode} onChange={e => setCalMode(e.target.checked)} /> Calibration</label>
                </div>
              </div>
              {calMode && <div style={{ marginBottom: 14, padding: 12, background: C.passSoft, borderRadius: 8, border: "1px solid " + C.passBorder }}><label style={lbl}>KNOWN SCORES (1/0 comma-separated, Items 1-12)</label><input value={calScores} onChange={e => setCalScores(e.target.value)} placeholder="1,1,1,0,1,1,1,1,1,0,1,0" style={inp} /></div>}
              {/* Transcript */}
              {error && <div style={{ background: C.dangerSoft, border: "0.5px solid " + C.dangerBorder, borderRadius: 8, padding: "10px 14px", marginBottom: 14, fontSize: 12, color: C.danger, fontFamily: "monospace" }}>{error}</div>}
              <label style={lbl}>TRANSCRIPT</label>
              <textarea value={formTranscript} onChange={e => setTranscriptAndClearError(e.target.value)} placeholder={formMode === "single" ? `Paste the full ${formSource === "zoom" ? "Zoom" : "Genesys"} transcript...` : "Paste one or more transcripts. Separate with --- on its own line."} rows={formMode === "single" ? 10 : 7} style={{ ...inp, resize: "vertical", fontFamily: "monospace", fontSize: 12, lineHeight: 1.8 }} />
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                <span style={{ fontFamily: "monospace", fontSize: 11, color: C.text3 }}>{formTranscript.length.toLocaleString()} chars</span>
                <input value={formNotes} onChange={e => setFormNotes(e.target.value)} placeholder="Notes (optional)" style={{ ...inp, width: 220, fontSize: 12, padding: "4px 10px" }} />
              </div>
              {/* Actions */}
              {formMode === "single" && <button onClick={handleGradeSingle} disabled={!formTranscript.trim() || !formOC} style={{ marginTop: 16, width: "100%", padding: "12px 0", background: formTranscript.trim() && formOC ? C.btnGrad : C.borderLight, border: "none", borderRadius: 8, color: formTranscript.trim() && formOC ? C.gold : C.text3, fontSize: 14, fontWeight: 700, cursor: formTranscript.trim() && formOC ? "pointer" : "not-allowed" }}>Grade Transcript</button>}
              {formMode === "batch" && <div>
                <button onClick={addToQueue} disabled={!formTranscript.trim()} style={{ marginTop: 12, width: "100%", padding: "10px 0", background: formTranscript.trim() ? C.bgRaised : C.borderLight, border: "0.5px solid " + C.border, borderRadius: 8, color: formTranscript.trim() ? C.text2 : C.text3, fontSize: 13, fontWeight: 600, cursor: formTranscript.trim() ? "pointer" : "not-allowed" }}>+ Add to queue</button>
                {queue.length > 0 && <div style={{ marginTop: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}><span style={{ fontFamily: "monospace", fontSize: 10, color: C.text3, letterSpacing: 1, fontWeight: 600 }}>QUEUE — {queue.length}</span><button onClick={() => setQueue([])} style={{ background: "none", border: "none", color: C.text3, cursor: "pointer", fontSize: 11, fontFamily: "monospace", textDecoration: "underline" }}>Clear</button></div>
                  {queue.map((q, idx) => <div key={q.id} style={{ display: "flex", alignItems: "center", gap: 10, background: C.bgRaised, border: "0.5px solid " + C.border, borderRadius: 8, padding: "8px 12px", marginBottom: 5 }}>
                    <div style={{ width: 24, height: 24, borderRadius: 5, background: C.borderLight, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "monospace", fontSize: 11, fontWeight: 700, color: C.text3, flexShrink: 0 }}>{idx + 1}</div>
                    <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 11, color: C.text3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{q.detectedOC && <span style={{ color: C.pass, fontWeight: 700, marginRight: 6 }}>{q.detectedOC}</span>}{q.chars.toLocaleString()} chars · {q.preview}</div></div>
                    <button onClick={() => setQueue(prev => prev.filter(x => x.id !== q.id))} style={{ background: C.dangerSoft, border: "none", borderRadius: 5, width: 24, height: 24, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M3 3l6 6M9 3l-6 6" stroke={C.danger} strokeWidth="1.5" strokeLinecap="round" /></svg></button>
                  </div>)}
                </div>}
                {(queue.length > 0 || formTranscript.trim()) && <button onClick={handleGradeBatch} disabled={!formOC} style={{ marginTop: 12, width: "100%", padding: "12px 0", background: formOC ? C.btnGrad : C.borderLight, border: "none", borderRadius: 8, color: formOC ? C.gold : C.text3, fontSize: 14, fontWeight: 700, cursor: formOC ? "pointer" : "not-allowed" }}>Grade All ({queue.length + (formTranscript.trim() ? formTranscript.split(BATCH_DELIMITER).filter(s => s.trim()).length : 0)})</button>}
              </div>}
            </div>
            <div style={{ marginTop: 12, textAlign: "center" }}><button onClick={() => setRosterOpen(true)} style={{ background: "none", border: "none", color: C.text3, fontSize: 12, cursor: "pointer", textDecoration: "underline" }}>⚙ Manage Roster ({ocs.length} reps)</button></div>
          </div>
        )}

        {/* ══════════ GRADING PROGRESS ══════════ */}
        {activeTab === "GRADE" && scoring && (
          <div style={{ ...card, padding: "32px 28px", textAlign: "center" }}>
            <div style={{ fontFamily: "monospace", fontSize: 12, color: C.text2, marginBottom: formMode === "batch" ? 8 : 22 }}>
              {formMode === "batch" ? "BATCH GRADING" : "GRADING"}
              <span style={{ animation: "pulse 1.2s ease-in-out infinite" }}> ...</span>
            </div>
            {formMode === "batch" && <div style={{ fontSize: 28, fontWeight: 800, color: C.text1, marginBottom: 6 }}>{batchIdx} <span style={{ fontSize: 16, fontWeight: 500, color: C.text3 }}>of</span> {batchTotal}</div>}
            <div style={{ position: "relative", height: 8, background: C.borderLight, borderRadius: 99, overflow: "hidden", marginBottom: 20 }}>
              <div style={{ height: "100%", borderRadius: 99, background: C.topBar, width: (formMode === "batch" ? Math.round((batchIdx / batchTotal) * 100) : progress) + "%", transition: "width 0.3s ease" }} />
            </div>
            {formMode === "single" && <div style={{ display: "flex", justifyContent: "space-between", gap: 4 }}>{PHASES.map((ph, i) => <div key={ph} style={{ flex: 1, textAlign: "center", fontFamily: "monospace", fontSize: 10.5, color: i === phaseIdx ? C.navy : i < phaseIdx ? C.confHigh : C.text3, fontWeight: i === phaseIdx ? 700 : 500, animation: i === phaseIdx ? "pulse 1s ease-in-out infinite" : "none" }}>{i < phaseIdx ? "✓ " : ""}{ph}</div>)}</div>}
            <button onClick={() => abortRef.current?.abort()} style={{ marginTop: 16, background: "none", border: "0.5px solid " + C.border, borderRadius: 6, padding: "6px 16px", fontSize: 12, color: C.text3, cursor: "pointer" }}>Cancel</button>
          </div>
        )}

        {/* ══════════ SCORES TAB ══════════ */}
        {activeTab === "SCORES" && (
          <div>
            {!selected ? <div style={{ ...card, textAlign: "center", color: C.text3, padding: 40 }}>Grade a call to see scores</div> : (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {/* Meta header */}
                <div style={{ ...card, padding: "16px 22px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 700 }}>{selected.oc}</div>
                      <div style={{ fontSize: 13, color: C.text2 }}>{selected.mgr} · {selected.result?.proName || "Org " + (selected.orgId || "?")} · QA#{selected.qaNum} · {selected.date} · {selected.source}</div>
                    </div>
                    <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                      {selected.selfPct > 0 && (() => {
                        const a5 = calcPct(selected.result?.act5 ?? []);
                        const delta = a5 !== null ? a5 - selected.selfPct : null;
                        return <>
                          <div style={{ textAlign: "center" }}><div style={{ fontFamily: "monospace", fontSize: 10, color: C.text3 }}>Self</div><div style={{ fontSize: 18, fontWeight: 700, color: C.text2 }}>{selected.selfPct}%</div></div>
                          {delta !== null && <div style={{ textAlign: "center" }}><div style={{ fontFamily: "monospace", fontSize: 10, color: C.text3 }}>Δ</div><div style={{ fontSize: 18, fontWeight: 700, color: Math.abs(delta) <= 5 ? C.pass : C.fail }}>{delta > 0 ? "+" : ""}{delta}</div></div>}
                        </>;
                      })()}
                    </div>
                  </div>
                </div>

                {selected.result && <ScoreView result={selected.result} expandedRows={expandedRows} toggleRow={toggleRow} prefix="s-" />}

                {/* Calibration */}
                {selected.calibration && <div style={{ ...card, padding: 16, background: C.passSoft, border: "1px solid " + C.passBorder }}>
                  <div style={{ fontWeight: 700, marginBottom: 8, color: C.pass }}>Calibration: {selected.calibration.matches}/{selected.calibration.total} matches</div>
                  {selected.calibration.diffs?.length > 0 ? selected.calibration.diffs.map((d, i) => <div key={i} style={{ fontSize: 13, padding: "4px 0", borderBottom: "1px solid " + C.passBorder }}><b>{d.item}:</b> Bot={d.bot}, Known={d.known}</div>) : <div style={{ fontSize: 13, color: C.pass }}>Perfect match ✓</div>}
                </div>}

                {/* Actions */}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <button onClick={() => copyText(buildTrackerRow(selected), "QA Tracker row copied ✓")} style={{ padding: "10px 20px", borderRadius: 7, fontSize: 14, fontWeight: 600, border: "none", background: C.btnGrad, color: C.gold, cursor: "pointer" }}>📋 Copy to QA Tracker</button>
                  {smallBtn("Scorecard", () => copyText(buildTextScorecard(selected), "Copied ✓"))}
                  {smallBtn("JSON", () => copyText(JSON.stringify(selected, null, 2), "JSON copied ✓"))}
                  {smallBtn("↻ Re-grade", () => handleRegrade(selected), C.naSoft, C.na)}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══════════ LOG TAB ══════════ */}
        {activeTab === "LOG" && (
          <div>
            {renderTeamFilter()}
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              <button onClick={() => copyText(filteredGrades.map(buildTrackerRow).join("\n"), "Batch rows copied ✓")} style={{ flex: 1, padding: "10px", borderRadius: 7, fontSize: 13, fontWeight: 600, border: "none", background: C.btnGrad, color: C.gold, cursor: "pointer" }}>📋 Batch Export</button>
              <button onClick={() => {
                const csv = "OC,Manager,Org,QA#,Date,Source,Act5%,CSR%,Result\n" + filteredGrades.map(g => {
                  const a5 = calcPct(g.result?.act5 ?? []); const cs = calcPct(g.result?.csrAI ?? []);
                  return [g.oc, g.mgr, g.orgId, g.qaNum, g.date, g.source, a5 !== null ? a5 : "N/A", cs !== null ? cs : "N/A", a5 !== null && a5 >= 85 ? "Pass" : "Fail"].join(",");
                }).join("\n");
                copyText(csv, "CSV copied ✓");
              }} style={{ flex: 1, padding: "10px", borderRadius: 7, fontSize: 13, fontWeight: 600, border: "0.5px solid " + C.border, background: C.bgSurface, color: C.text2, cursor: "pointer" }}>CSV</button>
              <button onClick={() => { if (window.confirm("Clear ALL grades?")) persistGrades([]); }} style={{ padding: "10px 16px", borderRadius: 7, fontSize: 13, fontWeight: 600, border: "0.5px solid " + C.dangerBorder, background: C.dangerSoft, color: C.danger, cursor: "pointer" }}>Clear All</button>
            </div>
            {filteredGrades.length === 0 ? <div style={{ ...card, textAlign: "center", color: C.text3, padding: 40 }}>No graded calls</div>
              : filteredGrades.map(g => {
                const a5 = calcPct(g.result?.act5 ?? []);
                return <div key={g.id} style={{ ...card, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 18px", marginBottom: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{g.oc}</div>
                    <div style={{ fontSize: 12, color: C.text2 }}>{(g.mgr || "").split(" ")[0]} · QA#{g.qaNum}{g.orgId ? ` · Org ${g.orgId}` : ""}{g.notes ? ` · ${g.notes}` : ""} · {g.date} · {g.source}</div>
                    <div style={{ display: "flex", gap: 4, marginTop: 6 }}>
                      {smallBtn("📋", () => { setSelected(g); setActiveTab("SCORES"); setExpandedRows({}); })}
                      {smallBtn("📎", () => copyText(buildTrackerRow(g), "Row copied ✓"))}
                      {smallBtn("↻", () => handleRegrade(g), C.naSoft, C.na)}
                      {smallBtn("✕", () => handleDelete(g.id), C.dangerSoft, C.danger)}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 22, fontWeight: 700, fontFamily: "monospace", color: a5 !== null && a5 >= 85 ? C.pass : C.fail }}>{a5 !== null ? a5 + "%" : "?"}</div>
                    <div style={{ fontSize: 11, color: C.text3 }}>Act 5 · {a5 !== null && a5 >= 85 ? "Pass" : "Fail"}</div>
                  </div>
                </div>;
              })}
          </div>
        )}

        {/* ══════════ TRACKER TAB ══════════ */}
        {activeTab === "TRACKER" && (
          <div>
            {renderTeamFilter()}
            <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 10, flexWrap: "wrap" }}>
              <select value={`${trackerYear}-${trackerMonth}`} onChange={e => { const [y, m] = e.target.value.split("-"); setTrackerYear(parseInt(y)); setTrackerMonth(parseInt(m)); }} style={{ ...inp, width: 180 }}>
                {Array.from({ length: 12 }, (_, i) => { const d = new Date(); d.setMonth(d.getMonth() - i); return { y: d.getFullYear(), m: d.getMonth() }; }).map(({ y, m }) => <option key={`${y}-${m}`} value={`${y}-${m}`}>{new Date(y, m).toLocaleDateString("en-US", { month: "long", year: "numeric" })}</option>)}
              </select>
              {smallBtn("📋 Export Month", () => { const rows = trackerOCList.flatMap(oc => monthGrades.filter(g => g.oc === oc.name).map(buildTrackerRow)); copyText(rows.join("\n"), "Month exported ✓"); })}
            </div>
            <div style={{ fontSize: 11, display: "flex", gap: 12, marginBottom: 8 }}><span>🟢 Pass</span><span>🔴 Fail</span><span style={{ color: C.text3 }}>⬜ Empty</span></div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead><tr style={{ borderBottom: "2px solid " + C.borderLight }}>
                  <th style={{ textAlign: "left", padding: "6px 8px", fontWeight: 700, color: C.text3, minWidth: 130 }}>REP</th>
                  {monthWeeks.map(wk => <th key={wk} colSpan={3} style={{ textAlign: "center", padding: "4px", fontWeight: 700, color: C.text1, borderLeft: "1px solid " + C.borderLight }}>WK {parseInt(wk.slice(5, 7))}/{parseInt(wk.slice(8, 10))}<div style={{ display: "flex", justifyContent: "center", fontSize: 9, color: C.text3, fontWeight: 400 }}><span style={{ width: 18 }}>Q1</span><span style={{ width: 18 }}>Q2</span><span style={{ width: 18 }}>Q3</span></div></th>)}
                  <th style={{ textAlign: "center", padding: "6px", fontWeight: 700, color: C.text3, minWidth: 45 }}>MTH</th>
                </tr></thead>
                <tbody>{trackerOCList.map(oc => {
                  const ocGrades = monthGrades.filter(g => g.oc === oc.name);
                  return <tr key={oc.name} style={{ borderBottom: "1px solid " + C.borderLight }}>
                    <td style={{ padding: "5px 8px", fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 130 }}>{oc.name}</td>
                    {monthWeeks.map(wk => {
                      const wkGrades = ocGrades.filter(g => (g.week || mondayOf(g.date)) === wk);
                      return <td key={wk} colSpan={3} style={{ borderLeft: "1px solid " + C.borderLight, padding: "3px 2px" }}>
                        <div style={{ display: "flex", justifyContent: "center", gap: 1 }}>
                          {[1, 2, 3].map(q => {
                            const g = wkGrades.find(x => x.qaNum === q);
                            const a5 = g ? calcPct(g.result?.act5 ?? []) : null;
                            let bg = C.borderLight;
                            if (a5 !== null) bg = a5 >= 85 ? "#22c55e" : "#fca5a5";
                            return <div key={q} style={{ width: 16, height: 16, borderRadius: 3, background: bg }} />;
                          })}
                        </div>
                      </td>;
                    })}
                    <td style={{ textAlign: "center", fontWeight: 600, fontFamily: "monospace", fontSize: 11, color: C.text3 }}>{ocGrades.length}/{monthWeeks.length * 3}</td>
                  </tr>;
                })}</tbody>
              </table>
            </div>
            {/* Stats row */}
            <div style={{ display: "flex", marginTop: 16, background: C.bgSurface, borderRadius: 8, border: "0.5px solid " + C.border, overflow: "hidden" }}>
              {[
                { l: "REPS", v: trackerOCList.length },
                { l: "TOTAL QAS", v: monthGrades.length },
                { l: "PASS RATE", v: monthGrades.length > 0 ? Math.round((monthGrades.filter(g => { const a = calcPct(g.result?.act5 ?? []); return a !== null && a >= 85; }).length / monthGrades.length) * 100) + "%" : "—" },
                { l: "3+ QAS", v: `${trackerOCList.filter(o => monthGrades.filter(g => g.oc === o.name).length >= 3).length}/${trackerOCList.length}` },
              ].map(s => <div key={s.l} style={{ flex: 1, textAlign: "center", padding: "12px 6px", borderRight: "0.5px solid " + C.border }}><div style={{ fontSize: 10, fontWeight: 700, color: C.text3, letterSpacing: ".05em" }}>{s.l}</div><div style={{ fontSize: 17, fontWeight: 700, color: C.text1, fontFamily: "monospace" }}>{s.v}</div></div>)}
            </div>
          </div>
        )}

        {/* ══════════ INSIGHTS TAB ══════════ */}
        {activeTab === "INSIGHTS" && (
          <div>
            {renderTeamFilter()}
            {/* Metrics */}
            <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
              {[
                { l: "Avg Act 5", v: avgPct(filteredGrades, "act5"), fmt: v => v !== null ? v + "%" : "N/A" },
                { l: "Avg CSR AI", v: avgPct(filteredGrades, "csrAI"), fmt: v => v !== null ? v + "%" : "N/A" },
                { l: "Calls", v: filteredGrades.length, fmt: v => v },
                { l: "Most missed", v: missData[0] || null, fmt: v => v ? v.item : "—" },
              ].map(m => <div key={m.l} style={{ background: C.bgRaised, borderRadius: 8, padding: "14px 16px", flex: 1, minWidth: 120 }}><div style={{ fontFamily: "monospace", fontSize: 10, color: C.text3, letterSpacing: 1, textTransform: "uppercase", fontWeight: 600, marginBottom: 6 }}>{m.l}</div><div style={{ fontSize: 20, fontWeight: 800, color: C.text1 }}>{m.fmt(m.v)}</div>{m.v?.rate !== undefined && <div style={{ fontSize: 11, color: C.text3 }}>{m.v.rate}% miss rate</div>}</div>)}
            </div>
            {/* Sub-tabs */}
            <div style={{ display: "flex", borderBottom: "1.5px solid " + C.borderLight, marginBottom: 16 }}>
              {[{ k: "trend", l: "Score Trend" }, { k: "items", l: "Item Analysis" }, { k: "team", l: "Team Averages" }].map(x => {
                const active = insightTab === x.k;
                return <button key={x.k} onClick={() => setInsightTab(x.k)} style={{ background: "none", border: "none", borderBottom: active ? "2.5px solid " + C.navy : "2.5px solid transparent", marginBottom: -1.5, padding: "9px 18px", cursor: "pointer", fontSize: 13, fontWeight: active ? 700 : 500, color: active ? C.navy : C.text3 }}>{x.l}</button>;
              })}
            </div>
            {insightTab === "trend" && <div style={{ ...card, padding: "20px 16px 12px" }}>
              <div style={{ display: "flex", gap: 16, marginBottom: 12 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: C.text2 }}><span style={{ width: 10, height: 10, borderRadius: 2, background: C.chartAct5 }} /> Act 5</span>
                <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: C.text2 }}><span style={{ width: 10, height: 10, borderRadius: 2, background: C.chartCSR }} /> CSR AI</span>
              </div>
              {filteredGrades.length < 2 ? <div style={{ padding: 40, textAlign: "center", fontSize: 12, color: C.text3 }}>Need 2+ grades for trend chart</div>
                : <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={trendData} margin={{ top: 5, right: 16, left: -10, bottom: 5 }}>
                    <defs><linearGradient id="gA" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={C.chartAct5} stopOpacity={0.2} /><stop offset="100%" stopColor={C.chartAct5} stopOpacity={0.02} /></linearGradient><linearGradient id="gC" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={C.chartCSR} stopOpacity={0.15} /><stop offset="100%" stopColor={C.chartCSR} stopOpacity={0.02} /></linearGradient></defs>
                    <CartesianGrid stroke={C.chartGrid} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: C.text3 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: C.text3 }} axisLine={false} tickLine={false} tickFormatter={v => v + "%"} />
                    <ReferenceLine y={85} stroke={C.text3} strokeDasharray="6 4" strokeWidth={1.5} />
                    <Tooltip content={props => <ChartTooltip {...props} />} />
                    <Area type="monotone" dataKey="act5" name="Act 5" stroke={C.chartAct5} strokeWidth={2.5} fill="url(#gA)" dot={{ r: 4, fill: C.bgSurface, stroke: C.chartAct5, strokeWidth: 2 }} connectNulls />
                    <Area type="monotone" dataKey="csrAI" name="CSR AI" stroke={C.chartCSR} strokeWidth={2.5} fill="url(#gC)" dot={{ r: 4, fill: C.bgSurface, stroke: C.chartCSR, strokeWidth: 2 }} connectNulls />
                  </AreaChart>
                </ResponsiveContainer>}
            </div>}
            {insightTab === "items" && <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {weakItems.length > 0 && <div style={{ background: C.dangerSoft, border: "0.5px solid " + C.dangerBorder, borderRadius: 12, padding: "16px 20px" }}>
                <div style={{ fontFamily: "monospace", fontSize: 10, color: C.danger, letterSpacing: 1, textTransform: "uppercase", fontWeight: 600, marginBottom: 10 }}>Weak areas — 30%+ miss rate</div>
                {weakItems.map(w => <div key={w.item} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "0.5px solid " + C.dangerBorder }}><span style={{ fontSize: 13, fontWeight: 600 }}>{w.item}</span><span style={{ fontFamily: "monospace", fontSize: 12, fontWeight: 700, color: C.danger }}>{w.rate}% ({w.fails}/{w.total})</span></div>)}
              </div>}
              <div style={{ ...card, padding: "20px 16px 12px" }}>
                {missData.length === 0 ? <div style={{ padding: 20, textAlign: "center", fontSize: 12, color: C.text3 }}>No data</div>
                  : <ResponsiveContainer width="100%" height={Math.max(200, missData.length * 34 + 40)}>
                    <BarChart data={missData} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                      <CartesianGrid stroke={C.chartGrid} strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: C.text3 }} axisLine={false} tickLine={false} tickFormatter={v => v + "%"} />
                      <YAxis type="category" dataKey="item" width={130} tick={{ fontSize: 11, fill: C.text2 }} axisLine={false} tickLine={false} />
                      <Tooltip content={({ active, payload }) => { if (!active || !payload?.length) return null; const d = payload[0].payload; return <div style={{ background: C.bgSurface, border: "0.5px solid " + C.border, borderRadius: 8, padding: "8px 12px", fontFamily: "monospace", fontSize: 12, boxShadow: C.shadow }}><div style={{ fontWeight: 700 }}>{d.item}</div><div style={{ color: C.text2 }}>{d.fails}/{d.total} ({d.rate}%)</div></div>; }} />
                      <Bar dataKey="rate" radius={[0, 4, 4, 0]} barSize={16}>{missData.map((m, i) => <Cell key={i} fill={m.rate >= 50 ? C.barHigh : m.rate >= 30 ? C.barMed : C.barLow} />)}</Bar>
                    </BarChart>
                  </ResponsiveContainer>}
              </div>
            </div>}
            {insightTab === "team" && <div style={{ ...card, padding: "20px" }}>
              {(() => {
                const names = [...new Set(filteredGrades.map(g => g.oc))];
                if (!names.length) return <div style={{ textAlign: "center", color: C.text3, fontSize: 13 }}>No data</div>;
                const avgs = names.map(name => { const rg = filteredGrades.filter(g => g.oc === name); const avg = rg.reduce((sum, g) => sum + (calcPct(g.result?.act5 ?? []) || 0), 0) / rg.length; return { name, avg, count: rg.length }; }).sort((a, b) => a.avg - b.avg);
                return avgs.map(r => <div key={r.name} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <div style={{ width: 120, fontSize: 12, fontWeight: 500, textAlign: "right", flexShrink: 0 }}>{r.name}</div>
                  <div style={{ flex: 1, height: 18, background: C.borderLight, borderRadius: 4, overflow: "hidden" }}><div style={{ width: `${r.avg}%`, height: "100%", background: r.avg >= 85 ? C.pass : C.fail, borderRadius: 4, transition: "width 0.5s" }} /></div>
                  <div style={{ width: 65, fontSize: 12, fontWeight: 700, color: r.avg >= 85 ? C.pass : C.fail, textAlign: "right" }}>{r.avg.toFixed(0)}% <span style={{ fontWeight: 400, color: C.text3 }}>({r.count})</span></div>
                </div>);
              })()}
            </div>}
          </div>
        )}
      </div>

      {/* ══════════ ROSTER MODAL ══════════ */}
      {rosterOpen && (
        <div style={{ position: "fixed", inset: 0, zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,.35)" }} onClick={() => setRosterOpen(false)}>
          <div onClick={e => e.stopPropagation()} style={{ background: C.bgSurface, borderRadius: 14, padding: 24, width: "92%", maxWidth: 640, maxHeight: "88vh", overflow: "auto", boxShadow: "0 20px 60px rgba(0,0,0,.15)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 16 }}><h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Manage Roster</h2><button onClick={() => setRosterOpen(false)} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: C.text3 }}>✕</button></div>
            {/* Managers */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.navy, marginBottom: 8 }}>Managers ({managers.length})</div>
              {managers.map(m => <div key={m} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", borderRadius: 6, marginBottom: 4, background: C.bgRaised, border: "0.5px solid " + C.border }}>
                <input defaultValue={m} onBlur={e => renameManager(m, e.target.value)} style={{ ...inp, border: "none", background: "transparent", padding: "2px 4px", fontWeight: 500, flex: 1 }} />
                <span style={{ fontSize: 11, color: C.text3, whiteSpace: "nowrap" }}>{ocs.filter(o => o.mgr === m).length} reps</span>
                <button onClick={() => removeManager(m)} style={{ background: "none", border: "none", color: C.danger, cursor: "pointer", fontSize: 14 }}>✕</button>
              </div>)}
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}><input value={newMgrName} onChange={e => setNewMgrName(e.target.value)} placeholder="New manager name" style={{ ...inp, flex: 1 }} onKeyDown={e => { if (e.key === "Enter") addManager(); }} /><button onClick={addManager} style={{ padding: "8px 16px", borderRadius: 7, fontSize: 13, fontWeight: 600, border: "none", background: C.btnGrad, color: C.gold, cursor: "pointer" }}>Add</button></div>
            </div>
            {/* OCs */}
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.navy, marginBottom: 8 }}>OCs ({ocs.length})</div>
              {managers.map(m => <div key={m} style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: C.text3, marginBottom: 4, borderBottom: "1px solid " + C.borderLight, paddingBottom: 4 }}>{m}</div>
                {ocs.filter(o => o.mgr === m).map(o => <div key={o.name} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 8px", marginBottom: 2, borderRadius: 5, background: editingOC === o.name ? C.passSoft : C.bgRaised }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                    <button onClick={() => moveOC(o.name, -1)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 8, color: C.text3, padding: 0 }}>▲</button>
                    <button onClick={() => moveOC(o.name, 1)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 8, color: C.text3, padding: 0 }}>▼</button>
                  </div>
                  {editingOC === o.name
                    ? <input defaultValue={o.name} autoFocus onBlur={e => { if (e.target.value.trim() && e.target.value !== o.name) updateOCField(o.name, "name", e.target.value.trim()); setEditingOC(null); }} onKeyDown={e => { if (e.key === "Enter") e.target.blur(); }} style={{ ...inp, padding: "2px 6px", fontSize: 13, flex: 1 }} />
                    : <span onClick={() => setEditingOC(o.name)} style={{ flex: 1, fontSize: 13, cursor: "pointer" }} title="Click to rename">{o.name}</span>}
                  <select value={o.status || OC_STATUS.RAMPED} onChange={e => updateOCField(o.name, "status", e.target.value)} style={{ padding: "2px 4px", borderRadius: 4, border: "1px solid " + C.border, fontSize: 11, background: o.status === OC_STATUS.RAMPED ? C.passSoft : o.status === OC_STATUS.RAMPING ? C.naSoft : C.failSoft, color: o.status === OC_STATUS.RAMPED ? C.pass : o.status === OC_STATUS.RAMPING ? C.na : C.fail, cursor: "pointer" }}>
                    <option>{OC_STATUS.RAMPED}</option><option>{OC_STATUS.RAMPING}</option><option>{OC_STATUS.ON_LEAVE}</option>
                  </select>
                  <select value={o.mgr} onChange={e => updateOCField(o.name, "mgr", e.target.value)} style={{ padding: "2px 4px", borderRadius: 4, border: "1px solid " + C.border, fontSize: 11, maxWidth: 100, cursor: "pointer" }}>{managers.map(mg => <option key={mg} value={mg}>{mg}</option>)}</select>
                  <button onClick={() => removeOC(o.name)} style={{ background: "none", border: "none", color: C.danger, cursor: "pointer", fontSize: 13 }}>✕</button>
                </div>)}
              </div>)}
              <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center" }}>
                <input value={newOCName} onChange={e => setNewOCName(e.target.value)} placeholder="New OC name" style={{ ...inp, flex: 2 }} onKeyDown={e => { if (e.key === "Enter") addOC(); }} />
                <select value={newOCMgr} onChange={e => setNewOCMgr(e.target.value)} style={{ ...inp, flex: 1 }}>{managers.map(m => <option key={m} value={m}>{m}</option>)}</select>
                <button onClick={addOC} style={{ padding: "8px 16px", borderRadius: 7, fontSize: 13, fontWeight: 600, border: "none", background: C.btnGrad, color: C.gold, cursor: "pointer" }}>Add</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
