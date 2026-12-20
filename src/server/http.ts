import { NextRequest, NextResponse } from "next/server";
import { AuthError, limit, SESSION_TTL, sessionUser } from "./auth";

import { StorageUnavailable } from "./db";
export const COOKIE = "pocket_session",
  HINT = "pocket_signed";

export const json = (data: unknown, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });

export const currentUser = (req: NextRequest) =>
  sessionUser(req.cookies.get(COOKIE)?.value);

export async function requireUser(req: NextRequest) {
  const user = await currentUser(req);
  if (!user) throw new AuthError("Log in to continue", 401);
  return user;
}

// Same-origin JSON only, which blocks cross-site form posts.
export async function body(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && (origin === "null" || !URL.canParse(origin)))
    throw new AuthError("Request rejected", 403);
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    (origin && new URL(origin).host !== req.headers.get("host"))
  )
    throw new AuthError("Request rejected", 403);
  const reader = req.body?.getReader();
  const bytes = new Uint8Array(20000);
  let size = 0;
  if (reader)
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > bytes.length) {
        await reader.cancel();
        throw new AuthError("Request too large", 413);
      }
      bytes.set(value, size);
      size += value.length;
    }
  const raw = new TextDecoder().decode(bytes.subarray(0, size));
  try {
    const data = JSON.parse(raw);
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch {}
  throw new AuthError("Invalid request");
}

export async function ipLimit(req: NextRequest) {
  const ip =
    (process.env.VERCEL &&
      req.headers.get("x-vercel-forwarded-for")?.split(",")[0]) ||
    "local";
  await limit(
    "ip:" + ip,
    Number(process.env.AUTH_IP_LIMIT) || 60,
    10 * 60000,
    Date.now(),
  );
}

export function signIn(res: NextResponse, token: string) {
  const base = {
    path: "/",
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL / 1000,
  };
  res.cookies.set(COOKIE, token, { ...base, httpOnly: true });
  // Readable hint only: tells the page to ask the server for the wallet.
  res.cookies.set(HINT, "1", base);
  return res;
}
export function signOut(res: NextResponse) {
  res.cookies.delete(COOKIE);
  res.cookies.delete(HINT);
  return res;
}

export async function handle(fn: () => Promise<NextResponse> | NextResponse) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AuthError) return json({ error: e.message }, e.status);
    if (e instanceof StorageUnavailable)
      return json(
        { error: "Persistent storage is not configured. Continue as a guest." },
        503,
      );
    console.error(e instanceof Error ? e.name : "Request failed");
    return json({ error: "Something went wrong" }, 500);
  }
}
