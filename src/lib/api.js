import { API_ENDPOINT, API_MODEL } from "./constants";
import { ZOOM_PREFIX, GENESYS_PREFIX, RUBRIC } from "./rubric";
import { extractJSON, normalizeResult } from "./utils";

/**
 * Grade a single transcript via the proxy → Anthropic Messages API.
 * Retries up to 5 times on 429 with exponential backoff.
 * @returns {Promise<object>} Normalized grading result
 */
export async function gradeTranscript(text, ocName, source, signal) {
  const sys = (source === "zoom" ? ZOOM_PREFIX : GENESYS_PREFIX) + RUBRIC;
  const body = JSON.stringify({
    model: API_MODEL,
    max_tokens: 8192,
    temperature: 0,
    system: sys,
    messages: [{
      role: "user",
      content: `OC for this call: ${ocName}\n\nGrade this ${source === "zoom" ? "Zoom" : "Genesys"} transcript. Return ONLY valid JSON.\n\n<transcript>\n${text}\n</transcript>`,
    }],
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
        const t = setTimeout(resolve, Math.min(2000 * 2 ** attempt, 30_000));
        signal?.addEventListener("abort", () => { clearTimeout(t); resolve(); }, { once: true });
      });
      continue;
    }

    if (!resp.ok) {
      const errBody = await resp.text().catch(() => "");
      throw new Error(`API ${resp.status}: ${errBody.slice(0, 200)}`);
    }

    const data = await resp.json();
    const content = data.content?.[0]?.text ?? "";
    if (!content) throw new Error("Empty API response");
    return normalizeResult(JSON.parse(extractJSON(content)));
  }

  // Defensive: should never reach here, but prevents silent undefined return
  throw new Error("Grading failed after all retries");
}
