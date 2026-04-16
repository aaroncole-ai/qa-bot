// ── Config ───────────────────────────────────────────────────────
export const API_ENDPOINT =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_QA_API_ENDPOINT) ||
  "/api/score";
export const API_MODEL = "claude-sonnet-4-20250514";
export const API_TIMEOUT_MS = 120_000;

// ── Colors (light only) ─────────────────────────────────────────
export const C = {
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
export const OC_STATUS = { RAMPED: "Ramped", RAMPING: "Ramping", ON_LEAVE: "On Leave" };
export const CSR_GATE = { YES: "Yes", NO: "No", NA: "N/A" };
export const SCORE = { PASS: "PASS", FAIL: "FAIL", NA: "N/A" };

// ── Labels & Constants ──────────────────────────────────────────
export const TABS = ["GRADE", "SCORES", "LOG", "TRACKER", "INSIGHTS"];
export const ACT5_LABELS = ["Congratulate","Gym analogy","30-day goal","Goal meaning","Commitment","Onb. plan","Tasks+dates","Training","Schedule call","Calendar inv.","Expect next","Confirm+save#"];
export const CSR_LABELS = ["Notes-only","Text alert","Urgency","Carrier+walk","Fwd number","Timing commit","Demo+unlimited"];
export const STRICT_ITEMS = [4, 5, 10, 12];
export const STRICT_CSR = ["C7", "C8"];
export const PHASES = ["Reading", "Pass 1", "Pass 2", "Verifying"];
export const STORE_GRADES = "qa-bot-v4-grades";
export const STORE_ROSTER = "qa-bot-v4-roster";
export const BATCH_DELIMITER = /\n-{3,}\n/;

// ── Roster defaults ─────────────────────────────────────────────
export const DEFAULT_MANAGERS = ["Kurtis Frerichs", "Mya Pearson", "Courtney Dukes", "Joey Wangsness"];
export const DEFAULT_OCS = [
  ...["John Mapp","Kris Cook","Shiloh Ortiz","Aaron Cole","Chase Halverson","Bri Vasquez","Claire Brooks","Dylan Murufas","Tim Urban"].map(n => ({ name: n, mgr: "Kurtis Frerichs", status: OC_STATUS.RAMPED })),
  ...["Satty Blackwood","Rebecca Perez","Jekeithra Cokley","Jen Winterbauer","Taylor Clark","Ann Patton","Haley Slay"].map(n => ({ name: n, mgr: "Mya Pearson", status: OC_STATUS.RAMPED })),
  ...["Mary Bauer","Larry Smith","Amber Klepper-Batnini","Danielle Murrell","Hunter Brower","Calvin Verdun"].map(n => ({ name: n, mgr: "Courtney Dukes", status: OC_STATUS.RAMPED })),
  ...["Nicole Briggs","Ryan McManus","Annemarie LaTulip","Frederick Monroe","Adam Wheeler"].map(n => ({ name: n, mgr: "Joey Wangsness", status: OC_STATUS.RAMPED })),
];
