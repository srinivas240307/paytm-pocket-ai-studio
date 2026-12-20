import { test, expect } from "vitest";
import * as auth from "../src/server/auth";
import { balance } from "../src/engine/walletEngine";
import { monitor } from "../src/engine/invariants";
import { total } from "../src/data/seedData";

process.env.POCKET_DB = ":memory:";
process.env.OTP_MODE = "simulated";
const t = Date.now();
async function register(n: number) {
  const r = await auth.signup(
    {
      name: "Test User " + n,
      email: `u${n}@example.com`,
      mobile: "900000000" + n,
      password: "passw0rd!",
    },
    t,
  );
  const codes = r.simulated as Record<string, string>;
  const first = await auth.verify(
    { flow: r.flow, channel: "email", code: codes.email },
    undefined,
    t,
  );
  expect(first).toMatchObject({ done: false });
  const second = await auth.verify(
    { flow: r.flow, channel: "mobile", code: codes.mobile },
    undefined,
    t,
  );
  return (await auth.sessionUser(second.token, t))!;
}
const wrong = (code: string) => (code === "000000" ? "111111" : "000000");

test("both codes create a private wallet with a hashed password", async () => {
  const a = await register(1),
    b = await register(2);
  expect(a.password).not.toContain("passw0rd!");
  expect(a.id).not.toBe(b.id);
  const s = auth.wallet(a);
  expect(Object.values(monitor(s)).every(Boolean)).toBe(true);
  // ₹10,000 allowance plus the ₹5 reward for 37% completion.
  expect(total(balance(s, "Arjun"))).toBe(1000500);
  expect(auth.view(a)).toMatchObject({ completion: 37, milestones: ["25"] });
});

test("codes expire, allow 3 attempts and have a resend cooldown", async () => {
  const r = await auth.otpStart("login", { identifier: "u1@example.com" }, t);
  const code = (r.simulated as Record<string, string>).email;
  const check = (c: string, at = t) =>
    auth.verify({ flow: r.flow, channel: "email", code: c }, undefined, at);
  await expect(check(code, t + auth.OTP_TTL + 1)).rejects.toThrow("expired");
  await expect(
    auth.resend({ flow: r.flow, channel: "email" }, t + 1000),
  ).rejects.toThrow("Wait");
  for (let i = 0; i < 3; i++)
    await expect(check(wrong(code))).rejects.toThrow();
  await expect(check(code)).rejects.toThrow("Too many attempts");
  const again = await auth.resend(
    { flow: r.flow, channel: "email" },
    t + auth.COOLDOWN,
  );
  const next = (again.simulated as Record<string, string>).email;
  expect((await check(next, t + auth.COOLDOWN)).token).toBeTruthy();
  await expect(check(next)).rejects.toThrow("expired");
});

test("codes per contact are rate limited", async () => {
  const start = () =>
    auth.otpStart("login", { identifier: "limit@example.com" }, t);
  for (let i = 0; i < 5; i++) await start();
  await expect(start()).rejects.toThrow("Too many requests");
});

test("unknown accounts get no code and cannot verify", async () => {
  const r = await auth.otpStart("reset", { identifier: "no@example.com" }, t);
  expect(r.simulated).toEqual({});
  await expect(
    auth.verify(
      { flow: r.flow, channel: "email", code: "123456", password: "newpass12" },
      undefined,
      t,
    ),
  ).rejects.toThrow("Incorrect code");
});

test("password login locks after 5 failures; reset ends sessions", async () => {
  const good = { identifier: "9000000002", password: "passw0rd!" };
  const token = await auth.passwordLogin(good, t);
  for (let i = 0; i < 5; i++)
    await expect(
      auth.passwordLogin({ ...good, password: "nope1234" }, t),
    ).rejects.toThrow("Incorrect");
  await expect(auth.passwordLogin(good, t)).rejects.toThrow("Too many");
  const r = await auth.otpStart("reset", { identifier: "u2@example.com" }, t);
  await auth.verify(
    {
      flow: r.flow,
      channel: "email",
      code: (r.simulated as Record<string, string>).email,
      password: "changed99",
    },
    undefined,
    t,
  );
  expect(await auth.sessionUser(token, t)).toBeUndefined();
  const later = t + 16 * 60000;
  await expect(auth.passwordLogin(good, later)).rejects.toThrow("Incorrect");
  expect(
    await auth.passwordLogin({ ...good, password: "changed99" }, later),
  ).toBeTruthy();
});

test("profile milestones are credited once", async () => {
  const a = await register(3);
  const full = {
    name: "Test User 3",
    dob: "2000-01-01",
    city: "Bengaluru",
    occupation: "Student",
    income: "Up to ₹15,000",
    goal: "Plan bills",
  };
  await auth.updateProfile(a, full);
  await auth.updateProfile(a, { name: "Test User 3" });
  await auth.updateProfile(a, full);
  const session = (await auth.sessionUser(await auth.session(a.id, t), t))!;
  expect(auth.view(session).milestones).toEqual(["25", "50", "75", "100"]);
  // ₹5 + ₹10 + ₹15 + ₹20
  expect(total(balance(auth.wallet(session), "Arjun"))).toBe(1005000);
  await auth.resetWallet(a.id);
});

test("changing a contact needs the password and a new code", async () => {
  const a = await register(4);
  const value = "new4@example.com";
  await expect(
    auth.changeContact(a, { value, password: "bad" }, t),
  ).rejects.toThrow("password");
  await expect(
    auth.changeContact(
      a,
      { value: "u1@example.com", password: "passw0rd!" },
      t,
    ),
  ).rejects.toThrow("already in use");
  const r = await auth.changeContact(a, { value, password: "passw0rd!" }, t);
  const body = {
    flow: r.flow,
    channel: "email",
    code: (r.simulated as Record<string, string>).email,
  };
  await expect(auth.verify(body, undefined, t)).rejects.toThrow("Log in");
  await auth.verify(body, a, t);
  expect((await auth.sessionUser(await auth.session(a.id, t), t))!.email).toBe(
    value,
  );
});
