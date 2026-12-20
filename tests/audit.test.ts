import { NextRequest } from "next/server";
import { test, expect, vi, afterEach } from "vitest";
import {
  databaseConfig,
  StorageUnavailable,
  atomic,
  run,
  one,
} from "../src/server/db";
import { simulated } from "../src/server/deliver";
import { contact, signup, verify, sessionUser } from "../src/server/auth";
import { POST as coach } from "../src/app/api/coach/route";
import { POST as guide } from "../src/app/api/guide/route";
import { model } from "../src/features/modules";

process.env.POCKET_DB = ":memory:";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
const request = (obj: unknown) =>
  new NextRequest("https://demo.test/api/coach", {
    method: "POST",
    body: JSON.stringify(obj),
    headers: {
      "content-type": "application/json",
      host: "demo.test",
      origin: "https://demo.test",
    },
  });

test("Vercel requires a complete hosted configuration", () => {
  const env = {
    NODE_ENV: "production",
    VERCEL: "1",
    POCKET_DB: "/tmp/wallet",
  } as const;
  expect(() => databaseConfig(env)).toThrow(StorageUnavailable);
  expect(() =>
    databaseConfig({
      ...env,
      TURSO_DATABASE_URL: "file:local",
      TURSO_AUTH_TOKEN: "fixture",
    }),
  ).toThrow(StorageUnavailable);
  expect(
    databaseConfig({
      ...env,
      TURSO_DATABASE_URL: "libsql://example.test",
      TURSO_AUTH_TOKEN: "fixture",
    }).url,
  ).toBe("libsql://example.test");
});
test("write transactions roll back on a rejected update", async () => {
  await expect(
    atomic(async () => {
      await run("INSERT INTO hits VALUES('rollback',1)");
      throw Error("rejected");
    }),
  ).rejects.toThrow("rejected");
  expect(await one("SELECT * FROM hits WHERE key='rollback'")).toBeUndefined();
});
test("simulation requires local test mode and fictional details", () => {
  vi.stubEnv("OTP_MODE", "simulated");
  vi.stubEnv("NODE_ENV", "production");
  expect(simulated()).toBe(false);
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("VERCEL", "1");
  expect(simulated()).toBe(false);
  vi.stubEnv("VERCEL", "");
  expect(simulated()).toBe(true);
  expect(() => contact("name@domain.invalid")).toThrow(/fictional/);
  expect(() => contact("9999999999")).toThrow(/fictional/);
});
test("a verification flow can finish only once", async () => {
  vi.stubEnv("OTP_MODE", "simulated");
  const r = await signup({
    name: "Test Only",
    email: "concurrency@example.com",
    mobile: "9000000123",
    password: "demoPass9",
  });
  const codes = r.simulated!;
  await verify({ flow: r.flow, channel: "email", code: codes.email });
  const verifyLast = () =>
    verify({ flow: r.flow, channel: "mobile", code: codes.mobile });
  const results = await Promise.allSettled([verifyLast(), verifyLast()]);
  const good = results.filter((r) => r.status === "fulfilled");
  expect(good).toHaveLength(1);
  expect((await sessionUser(good[0].value.token))?.name).toBe("Test Only");
});
test("guide and tips enforce consent and one shared daily cap before network calls", async () => {
  vi.stubEnv("OPENAI_API_KEY", "");
  vi.stubEnv("GEMINI_API_KEY", "fixture");
  vi.stubEnv("AI_DAILY_REQUESTS", "2");
  const send = vi.fn(
    async (_url: string, _init: RequestInit) =>
      new Response("offline", { status: 503 }),
  );
  vi.stubGlobal("fetch", send);
  expect((await guide(request({ question: "test" }))).status).toBe(403);
  expect(
    (await guide(request({ question: "test@example.com", consent: true })))
      .status,
  ).toBe(400);
  expect(
    (await coach(request({ index: 1, lang: 0, consent: false }))).status,
  ).toBe(200);
  expect((await coach(request({ text: "x".repeat(20001) }))).status).toBe(413);
  expect(send).not.toHaveBeenCalled();
  await guide(
    request({
      question: "Explain this page",
      consent: true,
      history: [{ text: "secret-history" }],
      summary: "secret-balance",
    }),
  );
  expect(String(send.mock.calls[0][1].body)).not.toContain("secret-");
  const tip = () =>
    coach(
      request({
        index: 1,
        lang: 0,
        consent: true,
        question: "secret-question",
      }),
    );
  const res = await Promise.all([tip(), tip()]);
  expect(res.map((x) => x.status).sort()).toEqual([200, 429]);
  expect(String(send.mock.calls[1][1].body)).not.toContain("secret-question");
  expect(send).toHaveBeenCalledTimes(2);
});
test("pilot excludes commercial income and expenses reduce net one for one", () => {
  const b = [
    40, 1500, 14, 30, 10000, 35, 50, 500, 99, 2000, 2, 4000, 20, 5, 50, 1,
    10000, 5000, 0,
  ];
  expect(model(b).slice(5)).toEqual([0, 0, 0, 56000, 15000, -71000]);
  expect(model(b, true).at(-1)).toBe(-50150);
  b[15] = 2;
  expect(model(b, true).at(-1)).toBe(-106150);
});
