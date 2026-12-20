import type { NextRequest } from "next/server";
import { body as readBody, handle, json } from "../../../server/http";
import { reserveAI } from "../../../server/aiQuota";
export const POST = (req: NextRequest) =>
  handle(async () => {
    const fallback = () => json({ live: false });
    const { consent, index, lang } = await readBody(req);
    const key = process.env.OPENAI_API_KEY,
      g = process.env.GEMINI_API_KEY;
    if (
      consent !== true ||
      (!key && !g) ||
      !Number.isInteger(index) ||
      index < 0 ||
      index > 10 ||
      ![0, 1, 2, 3].includes(lang)
    )
      return fallback();
    await reserveAI(req);
    try {
      const prompt =
        'Return JSON only {"intent":' +
        index +
        ',"action":"explain","explanation":"one short budgeting tip without numbers or instructions to transfer money"} in ' +
        ["English", "Hindi", "Telugu", "Kannada"][lang] +
        " for " +
        [
          "daily limits",
          "expense categories",
          "shopping",
          "savings",
          "food costs",
          "rewards",
          "travel",
          "budget",
          "balance longevity",
          "trends",
          "goals",
        ][index];
      const res = await fetch(
        key
          ? "https://api.openai.com/v1/chat/completions"
          : `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || "gemini-3.1-flash-lite"}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(key
              ? { Authorization: "Bearer " + key }
              : { "x-goog-api-key": g! }),
          },
          signal: AbortSignal.timeout(4500),
          body: JSON.stringify(
            key
              ? {
                  model: "gpt-4o-mini",
                  max_completion_tokens: 180,
                  messages: [{ role: "user", content: prompt }],
                  response_format: { type: "json_object" },
                }
              : {
                  contents: [{ parts: [{ text: prompt }] }],
                  generationConfig: {
                    maxOutputTokens: 256,
                    responseMimeType: "application/json",
                  },
                },
          ),
        },
      );
      if (!res.ok) return fallback();
      const body = await res.json(),
        data = JSON.parse(
          key
            ? body.choices[0].message.content
            : body.candidates[0].content.parts[0].text,
        );
      if (
        data.intent === index &&
        data.action === "explain" &&
        typeof data.explanation === "string" &&
        data.explanation.length < 250 &&
        !/[0-9₹]/.test(data.explanation)
      )
        return json({ live: true, tip: data.explanation });
    } catch {}
    return fallback();
  });
