import { limit } from "./auth";
import { atomic } from "./db";
import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";

// Charge one request before dispatch, even when a provider times out.
export async function reserveAI(req: NextRequest, now = Date.now()) {
  const address = process.env.VERCEL
    ? req.headers.get("x-vercel-forwarded-for")?.split(",")[0]
    : "local";
  const id = createHash("sha256")
    .update(address || "shared")
    .digest("hex");
  const cap = Number(process.env.AI_DAILY_REQUESTS || 200);
  await atomic(async () => {
    await limit("ai:" + id, 20, 60000, now);
    await limit(
      "ai:global",
      Number.isSafeInteger(cap) && cap >= 0 ? cap : 0,
      86400000,
      now,
    );
  });
}
