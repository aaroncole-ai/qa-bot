// Vercel Serverless — grade CRUD
import { Redis } from "@upstash/redis";

function getRedis() {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export default async function handler(req, res) {
  const redis = getRedis();
  if (!redis) return res.status(503).json({ error: "Cloud storage not configured" });

  // POST — add one or more grades
  if (req.method === "POST") {
    const { grades: newGrades } = req.body;
    if (!Array.isArray(newGrades) || newGrades.length === 0) {
      return res.status(400).json({ error: "grades array required" });
    }
    const existing = (await redis.get("qa:grades")) || [];
    const updated = [...newGrades, ...existing];
    await redis.set("qa:grades", updated);
    return res.status(200).json({ ok: true, count: updated.length });
  }

  // DELETE — delete by id or clear all
  if (req.method === "DELETE") {
    const { id, all } = req.query;
    if (all === "true") {
      await redis.set("qa:grades", []);
      return res.status(200).json({ ok: true, count: 0 });
    }
    if (id) {
      const existing = (await redis.get("qa:grades")) || [];
      const updated = existing.filter(g => g.id !== id);
      await redis.set("qa:grades", updated);
      return res.status(200).json({ ok: true, count: updated.length });
    }
    return res.status(400).json({ error: "Provide ?id=xxx or ?all=true" });
  }

  res.status(405).json({ error: "Method not allowed" });
}
