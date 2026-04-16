// Vercel Serverless — GET all data, PUT full roster update
import { Redis } from "@upstash/redis";

function getRedis() {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export default async function handler(req, res) {
  const redis = getRedis();
  if (!redis) return res.status(200).json({ grades: [], roster: null, cloud: false });

  if (req.method === "GET") {
    const [grades, roster] = await Promise.all([
      redis.get("qa:grades"),
      redis.get("qa:roster"),
    ]);
    return res.status(200).json({
      grades: grades || [],
      roster: roster || null,
      cloud: true,
    });
  }

  if (req.method === "PUT") {
    const { roster } = req.body;
    if (roster) await redis.set("qa:roster", roster);
    return res.status(200).json({ ok: true });
  }

  res.status(405).json({ error: "Method not allowed" });
}
