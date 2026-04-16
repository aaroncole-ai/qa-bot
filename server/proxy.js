/**
 * Minimal Express proxy that sits between the React app and Anthropic's API.
 *
 * The frontend POSTs to /api/score with the prompt body.
 * This server injects the x-api-key header and forwards to Anthropic,
 * so the API key never touches the browser.
 *
 * Usage:
 *   ANTHROPIC_API_KEY=sk-ant-... node server/proxy.js
 *
 * Or create a .env file in project root:
 *   ANTHROPIC_API_KEY=sk-ant-...
 */

import express from "express";
import { createRequire } from "module";

// ── Load .env if dotenv is installed (optional) ──────────────────────
try {
  const require = createRequire(import.meta.url);
  const dotenv = require("dotenv");
  dotenv.config({ override: true });
} catch {
  // dotenv not installed — rely on shell env vars
}

const app = express();
const PORT = process.env.PROXY_PORT || 3001;
const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY;
const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";

if (!ANTHROPIC_KEY) {
  console.error(
    "\n⚠️  ANTHROPIC_API_KEY not set.\n" +
    "   Export it in your shell or add it to a .env file in the project root.\n" +
    "   Example:  ANTHROPIC_API_KEY=sk-ant-api03-... node server/proxy.js\n"
  );
  process.exit(1);
}

app.use(express.json({ limit: "2mb" }));

// ── Health check ─────────────────────────────────────────────────────
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", hasKey: !!ANTHROPIC_KEY });
});

// ── Score endpoint ───────────────────────────────────────────────────
app.post("/api/score", async (req, res) => {
  try {
    const response = await fetch(ANTHROPIC_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(req.body),
    });

    if (!response.ok) {
      const errBody = await response.text();
      console.error(`Anthropic ${response.status}: ${errBody}`);
      return res.status(response.status).json({
        error: `Anthropic API returned ${response.status}`,
        detail: errBody,
      });
    }

    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error("Proxy error:", err.message);
    res.status(502).json({ error: "Proxy failed to reach Anthropic", detail: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`\n🔑 QA Master Bot proxy running on http://localhost:${PORT}`);
  console.log(`   Forwarding /api/score → ${ANTHROPIC_URL}\n`);
});
