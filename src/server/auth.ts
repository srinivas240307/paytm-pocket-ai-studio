import {
  createHash,
  randomBytes,
  randomInt,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { atomic, run, one } from "./db";
import { resetUpi } from "./upi";
import { Channel, deliver, simulated } from "./deliver";
import { seed, start, State, total } from "../data/seedData";
import { apply, balance } from "../engine/walletEngine";
import {
  completion,
  goals,
  incomes,
  insights,
  languages,
  occupations,
  Profile,
  rewardPaise,
} from "../lib/profile";

export const OTP_TTL = 120000,
  COOLDOWN = 30000,
  MAX_ATTEMPTS = 3,
  SESSION_TTL = 7 * 86400000;
const FLOW_TTL = 15 * 60000,
  HOUR = 3600000;

export class AuthError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
function need(ok: unknown, message: string, status = 400): asserts ok {
  if (!ok) throw new AuthError(message, status);
}
const sha = (x: string) => createHash("sha256").update(x).digest("hex");
const text = (x: unknown) => (typeof x === "string" ? x.trim() : "");

export async function limit(
  key: string,
  max: number,
  window: number,
  now: number,
) {
  await atomic(async () => {
    await run("DELETE FROM hits WHERE at < ?", now - 86400000);
    need(
      (await count(key, window, now)) < max,
      "Too many requests. Try later.",
      429,
    );
    await hit(key, now);
  });
}
const count = async (key: string, window: number, now: number) =>
  Number(
    (await one(
      "SELECT COUNT(*) AS n FROM hits WHERE key=? AND at>?",
      key,
      now - window,
    ))!.n,
  );
const hit = async (key: string, now: number) =>
  await run("INSERT INTO hits VALUES(?,?)", key, now);

export function contact(value: unknown): { channel: Channel; to: string } {
  const v = text(value).toLowerCase();
  if (simulated() && v.includes("@"))
    need(
      /@example\.(com|org|net|test)$/i.test(v),
      "Use a fictional @example.com email for this local demo.",
    );
  if (v.includes("@")) {
    need(
      v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      "Enter a valid email address",
    );
    return { channel: "email", to: v };
  }
  const m = v.replace(/[\s-]/g, "").replace(/^\+91/, "");
  need(/^[6-9]\d{9}$/.test(m), "Enter a 10-digit Indian mobile number");
  if (simulated())
    need(
      /^[789]000[0-9]{6}$/.test(m),
      "For this local demo use a fictional mobile starting with 9000, 8000 or 7000.",
    );
  return { channel: "mobile", to: m };
}
function checkPassword(p: unknown) {
  need(
    typeof p === "string" &&
      p.length >= 8 &&
      p.length <= 128 &&
      /[a-z]/i.test(p) &&
      /\d/.test(p),
    "Password needs 8 or more characters with a letter and a number",
  );
  return p;
}
const derive = promisify(scrypt) as (
  p: string,
  salt: string,
  n: number,
) => Promise<Buffer>;
export async function hashPassword(p: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await derive(p, salt, 64)).toString("hex");
}
async function matches(p: string, stored: string) {
  const [salt, hex] = stored.split(":");
  return timingSafeEqual(await derive(p, salt, 64), Buffer.from(hex, "hex"));
}

type User = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  password: string;
  profile: string;
  wallet: string;
};
const userBy = async (column: "id" | "email" | "mobile", value: string) =>
  (await one(`SELECT * FROM users WHERE ${column}=?`, value)) as
    User | undefined;
const byContact = async (c: { channel: Channel; to: string }) =>
  await userBy(c.channel, c.to);

type Otp = {
  to: string;
  hash: string;
  expires: number;
  attempts: number;
  sent: number;
  done?: boolean;
};
type Flow = {
  id: string;
  purpose: "signup" | "login" | "reset" | "change";
  user?: string;
  name?: string;
  password?: string;
  otp: Partial<Record<Channel, Otp>>;
};
const saveFlow = async (f: Flow, now: number) =>
  await run(
    `INSERT INTO flows VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data`,
    f.id,
    JSON.stringify(f),
    now + FLOW_TTL,
  );
const dropFlow = async (id: string) =>
  await run("DELETE FROM flows WHERE id=?", id);
async function loadFlow(id: unknown, now: number): Promise<Flow> {
  const row = await one(
    "SELECT data FROM flows WHERE id=? AND expires>?",
    text(id),
    now,
  );
  need(row, "This request expired. Start again.", 410);
  return JSON.parse(row.data as string);
}

// Creates a new code. It is sent only when the request belongs to someone.
async function send(f: Flow, channel: Channel, now: number) {
  if (process.env.OTP_MODE === "simulated" && !simulated())
    throw new AuthError("Local OTP simulation is disabled here.", 503);
  const old = f.otp[channel]!;
  const original = JSON.stringify(f);
  need(!old.done, "Already verified");
  const wait = Math.ceil((old.sent + COOLDOWN - now) / 1000);
  need(wait <= 0, `Wait ${wait}s before asking for another code`, 429);
  await limit("otp:" + old.to, 5, HOUR, now);
  const code = String(randomInt(1000000)).padStart(6, "0");
  f.otp[channel] = {
    to: old.to,
    hash: sha(f.id + channel + code),
    expires: now + OTP_TTL,
    attempts: 0,
    sent: now,
  };
  if (old.hash) {
    // Compare with the snapshot so concurrent resends cannot reopen a consumed flow.
    const changed = await run(
      "UPDATE flows SET data=? WHERE id=? AND data=? AND expires>?",
      JSON.stringify(f),
      f.id,
      original,
      now,
    );
    need(changed.rowsAffected === 1, "Request changed. Start again.", 409);
  } else await saveFlow(f, now);
  const real = f.purpose === "signup" || f.purpose === "change" || !!f.user;
  if (simulated()) return real ? { [channel]: code } : {};
  if (real)
    need(
      await deliver(channel, old.to, code),
      `Could not send the ${channel} code. Check the provider settings.`,
      502,
    );
  return {};
}
async function open(f: Flow, now: number) {
  let codes: Record<string, string> = {};
  for (const channel of Object.keys(f.otp) as Channel[])
    codes = { ...codes, ...(await send(f, channel, now)) };
  return {
    flow: f.id,
    channels: Object.keys(f.otp),
    expiresIn: OTP_TTL / 1000,
    cooldown: COOLDOWN / 1000,
    ...(simulated() ? { simulated: codes } : {}),
  };
}
const blank = (to: string): Otp => ({
  to,
  hash: "",
  expires: 0,
  attempts: 0,
  sent: -COOLDOWN,
});

export async function resend(
  body: { flow?: unknown; channel?: unknown },
  now = Date.now(),
) {
  const f = await loadFlow(body.flow, now),
    channel = body.channel as Channel;
  need(channel === "email" || channel === "mobile", "Unknown channel");
  need(f.otp[channel], "Unknown channel");
  const codes = await send(f, channel, now);
  return { ...(simulated() ? { simulated: codes } : {}) };
}

export async function signup(body: Record<string, unknown>, now = Date.now()) {
  const name = text(body.name),
    e = contact(body.email),
    m = contact(body.mobile);
  need(name.length >= 2 && name.length <= 60, "Enter your name");
  need(e.channel === "email", "Enter a valid email address");
  need(m.channel === "mobile", "Enter a 10-digit Indian mobile number");
  const password = checkPassword(body.password);
  need(
    !(await byContact(e)) && !(await byContact(m)),
    "An account with this email or mobile already exists. Log in instead.",
    409,
  );
  const f: Flow = {
    id: randomUUID(),
    purpose: "signup",
    name,
    password: await hashPassword(password),
    otp: { email: blank(e.to), mobile: blank(m.to) },
  };
  return open(f, now);
}

export async function otpStart(
  purpose: "login" | "reset",
  body: Record<string, unknown>,
  now = Date.now(),
) {
  const c = contact(body.identifier);
  const f: Flow = {
    id: randomUUID(),
    purpose,
    user: (await byContact(c))?.id,
    otp: { [c.channel]: blank(c.to) },
  };
  return open(f, now);
}

export async function passwordLogin(
  body: Record<string, unknown>,
  now = Date.now(),
) {
  const c = contact(body.identifier),
    key = "password:" + c.to;
  need(
    (await count(key, 15 * 60000, now)) < 5,
    "Too many failed logins. Try again in 15 minutes or reset your password.",
    429,
  );
  const user = await byContact(c),
    given = typeof body.password === "string" ? body.password : "";
  // Hash even for unknown accounts so timing does not reveal them.
  const ok = await matches(
    given.slice(0, 128),
    user?.password || "00:" + "0".repeat(128),
  );
  if (!user || !ok) {
    await hit(key, now);
    need(false, "Incorrect login details", 401);
  }
  return atomic(async () => {
    need(
      (await userBy("id", user.id))?.password === user.password,
      "Log in again",
      401,
    );
    await run("DELETE FROM hits WHERE key=?", key);
    return session(user.id, now);
  });
}

export async function session(user: string, now = Date.now()) {
  const token = randomBytes(32).toString("base64url");
  await run(
    "INSERT INTO sessions VALUES(?,?,?)",
    sha(token),
    user,
    now + SESSION_TTL,
  );
  return token;
}
export async function sessionUser(token: string | undefined, now = Date.now()) {
  if (!token) return undefined;
  const row = await one(
    "SELECT user FROM sessions WHERE hash=? AND expires>?",
    sha(token),
    now,
  );
  return row ? await userBy("id", row.user as string) : undefined;
}
export const logout = async (token: string | undefined) =>
  token && (await run("DELETE FROM sessions WHERE hash=?", sha(token)));

export async function verify(
  body: Record<string, unknown>,
  current?: User,
  now = Date.now(),
): Promise<{ token?: string; done: boolean; verified?: Channel }> {
  const result = await atomic(async () => {
    const f = await loadFlow(body.flow, now),
      channel = body.channel as Channel,
      otp = channel === "email" || channel === "mobile" ? f.otp[channel] : null;
    need(otp, "Unknown channel");
    if (f.purpose === "change")
      need(current?.id === f.user, "Log in to continue", 401);
    const password =
      f.purpose === "reset" ? checkPassword(body.password) : undefined;
    if (!otp.done) {
      need(
        otp.attempts < MAX_ATTEMPTS,
        "Too many attempts. Request a new code.",
        429,
      );
      need(now <= otp.expires, "Code expired. Request a new code.", 410);
      otp.attempts++;
      await saveFlow(f, now);
      const given = sha(f.id + channel + text(body.code));
      if (!timingSafeEqual(Buffer.from(given), Buffer.from(otp.hash)))
        return new AuthError(
          otp.attempts < MAX_ATTEMPTS
            ? `Incorrect code. ${MAX_ATTEMPTS - otp.attempts} attempts left.`
            : "Too many attempts. Request a new code.",
        );
      otp.done = true;
      await saveFlow(f, now);
    }
    if (!Object.values(f.otp).every((o) => o!.done))
      return { done: false, verified: channel };
    await dropFlow(f.id);
    if (f.purpose === "signup") {
      const email = f.otp.email!.to,
        mobile = f.otp.mobile!.to;
      need(
        !(await userBy("email", email)) && !(await userBy("mobile", mobile)),
        "An account with this email or mobile already exists.",
        409,
      );
      const id = randomUUID();
      await run(
        "INSERT INTO users VALUES(?,?,?,?,?,?,?)",
        id,
        f.name!,
        email,
        mobile,
        f.password!,
        "{}",
        JSON.stringify(accountWallet()),
      );
      await grant(id);
      return { done: true, token: await session(id, now) };
    }
    need(f.user, "Incorrect code", 401);
    if (f.purpose === "login")
      return { done: true, token: await session(f.user, now) };
    if (f.purpose === "reset") {
      await run(
        "UPDATE users SET password=? WHERE id=?",
        await hashPassword(password!),
        f.user,
      );
      await run("DELETE FROM sessions WHERE user=?", f.user);
      return { done: true };
    }
    need(
      !(await userBy(channel, otp.to)),
      "That contact is already in use",
      409,
    );
    await run(`UPDATE users SET ${channel}=? WHERE id=?`, otp.to, f.user);
    // A new mobile number must bind a device again.
    if (channel === "mobile") await resetUpi(f.user);
    return { done: true };
  });
  if (result instanceof AuthError) throw result;
  return result;
}

// A new account gets the ₹10,000 simulated allowance and no spending history.
export function accountWallet(): State {
  const s = seed();
  s.log = s.log.filter((e) => e.u !== "Arjun" || e.t === start);
  return s;
}
export const wallet = (user: User): State => JSON.parse(user.wallet);
export const saveWallet = async (id: string, s: State) =>
  await run("UPDATE users SET wallet=? WHERE id=?", JSON.stringify(s), id);

// Credits each completion milestone once. The ledger id stops repeats.
export async function grant(id: string) {
  const user = (await userBy("id", id))!;
  const done = completion(JSON.parse(user.profile));
  let s = wallet(user);
  for (const step of Object.keys(rewardPaise)) {
    if (done < Number(step) || s.log.some((e) => e.id === "MS-" + step))
      continue;
    try {
      s = apply(s, {
        k: "Milestone",
        id: "MS-" + step,
        u: "Arjun",
        name: step,
      });
    } catch {
      // Wallet cap reached: it is credited on a later profile save.
    }
  }
  await saveWallet(id, s);
}

export async function resetWallet(id: string) {
  await saveWallet(id, accountWallet());
  await grant(id);
}

export async function updateProfile(user: User, body: Record<string, unknown>) {
  const name = text(body.name),
    p: Profile = {};
  need(name.length >= 2 && name.length <= 60, "Enter your name");
  const dob = text(body.dob),
    city = text(body.city);
  if (dob) {
    need(
      /^\d{4}-\d{2}-\d{2}$/.test(dob) &&
        !isNaN(Date.parse(dob)) &&
        dob >= "1900-01-01" &&
        Date.parse(dob) < Date.now(),
      "Enter a valid date of birth",
    );
    p.dob = dob;
  }
  if (city) {
    need(city.length <= 60, "City is too long");
    p.city = city;
  }
  const choices = {
    occupation: occupations,
    income: Object.keys(incomes),
    goal: goals,
    language: languages,
  };
  for (const [key, list] of Object.entries(choices)) {
    const v = text(body[key]);
    if (!v) continue;
    need(list.includes(v), "Choose a listed " + key);
    p[key as keyof Profile] = v;
  }
  await run(
    "UPDATE users SET name=?, profile=? WHERE id=?",
    name,
    JSON.stringify(p),
    user.id,
  );
  await grant(user.id);
}

// Fresh password check before money is added to a signed-in wallet.
export async function confirmPassword(
  user: User,
  password: unknown,
  now = Date.now(),
) {
  const key = "password:step:" + user.id;
  need(
    (await count(key, 15 * 60000, now)) < 5,
    "Too many attempts. Try later.",
    429,
  );
  if (!(await matches(String(password ?? "").slice(0, 128), user.password))) {
    await hit(key, now);
    need(false, "Incorrect password", 401);
  }
}

export async function changeContact(
  user: User,
  body: Record<string, unknown>,
  now = Date.now(),
) {
  const c = contact(body.value),
    key = "password:change:" + user.id;
  need(
    (await count(key, 15 * 60000, now)) < 5,
    "Too many attempts. Try later.",
    429,
  );
  if (
    !(await matches(String(body.password ?? "").slice(0, 128), user.password))
  ) {
    await hit(key, now);
    need(false, "Current password is incorrect", 401);
  }
  need(!(await byContact(c)), "That contact is already in use", 409);
  return open(
    {
      id: randomUUID(),
      purpose: "change",
      user: user.id,
      otp: { [c.channel]: blank(c.to) },
    },
    now,
  );
}

// What a signed-in user may see about their own account.
export function view(user: User) {
  const profile: Profile = JSON.parse(user.profile),
    s = wallet(user),
    held = balance(s, "Arjun"),
    locked = Object.fromEntries(
      Object.entries(held).filter(([p]) => s.meta.Arjun[p]?.lock),
    );
  return {
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    profile,
    completion: completion(profile),
    milestones: s.log
      .filter((e) => e.u === "Arjun" && e.k === "Milestone")
      .map((e) => e.id.slice(3)),
    insights: insights(profile, total(locked)),
  };
}
