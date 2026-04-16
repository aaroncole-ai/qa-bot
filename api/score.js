// Vercel Serverless Function — proxies /api/score to Anthropic Messages API
// Keeps the API key server-side via ANTHROPIC_API_KEY env var in Vercel dashboard

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    return res.status(500).json({ error: "ANTHROPIC_API_KEY not configured" });
  }

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(req.body),
    });

    if (!response.ok) {
      const errBody = await response.text();
      return res.status(response.status).json({
        error: `Anthropic API returned ${response.status}`,
        detail: errBody,
      });
    }

    const data = await response.json();
    res.status(200).json(data);
  } catch (err) {
    res.status(502).json({ error: "Failed to reach Anthropic", detail: err.message });
  }
}
