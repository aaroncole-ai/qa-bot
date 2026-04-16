# QA Master Bot v4.0

Onboarding call QA scoring tool with team roster management, monthly tracking, and AI-powered grading via Claude.

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Set your Anthropic API key
cp .env.example .env
# Edit .env and paste your key

# 3. Run both the Vite dev server and the API proxy
npm start
```

Open **http://localhost:5173** in your browser.

## Architecture

```
Browser (React)
  │
  ├─ POST /api/score  ──→  Express proxy (localhost:3001)  ──→  Anthropic Messages API
  │                         (injects x-api-key)
  │
  └─ localStorage          (roster, grades, settings)
```

- **Frontend**: Vite + React 18, Recharts for charts, Lucide for icons
- **Proxy**: Lightweight Express server that keeps your API key server-side
- **Storage**: localStorage — all data stays in the browser

## Scripts

| Command | What it does |
|---------|-------------|
| `npm start` | Runs Vite dev server + proxy concurrently |
| `npm run dev` | Vite dev server only (port 5173) |
| `npm run proxy` | API proxy only (port 3001) |
| `npm run build` | Production build to `dist/` |

## Project Structure

```
qa-master-bot/
├── index.html              # Entry HTML
├── package.json
├── vite.config.js          # Dev server + proxy config
├── .env.example            # API key template
├── server/
│   └── proxy.js            # Express proxy → Anthropic
└── src/
    ├── main.jsx            # React entry point
    └── QAMasterBot.jsx     # Main component (1150 lines)
```

## Working in Claude Code

Once you clone or copy this project locally, open it in Claude Code for further optimization:

```bash
cd qa-master-bot
claude
```

Suggested areas for iteration:

- **Split the monolith**: Extract sub-components (ScoreView, TrackerGrid, InsightsPanel) into separate files
- **Add TypeScript**: Convert to .tsx with proper interfaces for Grade, OC, Manager types
- **Test coverage**: Add Vitest + React Testing Library tests
- **Responsive design**: The current layout is desktop-first; add mobile breakpoints
- **Export options**: Add PDF export alongside the current CSV/TSV/clipboard flows
- **Rubric customization**: Make the scoring rubric configurable via a JSON file rather than hardcoded

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `ANTHROPIC_API_KEY` | Yes | — | Your Anthropic API key |
| `PROXY_PORT` | No | `3001` | Port for the Express proxy |
| `VITE_QA_API_ENDPOINT` | No | `/api/score` | Override the scoring endpoint URL |
