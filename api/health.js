// Vercel Serverless Function — health check

export default function handler(_req, res) {
  res.status(200).json({ status: "ok", hasKey: !!process.env.ANTHROPIC_API_KEY });
}
