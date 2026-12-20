// Demo UPI onboarding. No bank, NPCI or payment provider is contacted, and no
// PIN, card or banking password is ever accepted.
import { createHash, randomBytes } from "node:crypto";
import { sql } from "./db";
import { AuthError } from "./auth";

export const demoBanks = [
  { id: "sbi", name: "Demo State Bank", supported: true },
  { id: "hdfc", name: "Demo HD Bank", supported: true },
  { id: "coop", name: "Demo Co-operative Bank", supported: false },
];
type Account = { id: string; label: string };
export type Upi = {
  device?: string; // hash of the bound browser's token
  accounts: Account[];
  primary?: string;
  vpa?: string;
  pin?: boolean;
};
type User = { id: string; mobile: string; profile: string };

function need(ok: unknown, message: string, status = 400): asserts ok {
  if (!ok) throw new AuthError(message, status);
}
const sha = (x: string) => createHash("sha256").update(x).digest("hex");
const table = () => {
  sql().exec(
    "CREATE TABLE IF NOT EXISTS upi(user TEXT PRIMARY KEY, vpa TEXT UNIQUE, data TEXT NOT NULL)",
  );
  return sql();
};
function load(id: string): Upi {
  const row = table().prepare("SELECT data FROM upi WHERE user=?").get(id);
  return row ? JSON.parse(row.data as string) : { accounts: [] };
}
const save = (id: string, u: Upi) =>
  table()
    .prepare(
      "INSERT INTO upi VALUES(?,?,?) ON CONFLICT(user) DO UPDATE SET vpa=excluded.vpa, data=excluded.data",
    )
    .run(id, u.vpa ?? null, JSON.stringify(u));
export const resetUpi = (id: string) =>
  table().prepare("DELETE FROM upi WHERE user=?").run(id);

export function upiView(user: User, deviceToken?: string) {
  const u = load(user.id),
    p = JSON.parse(user.profile);
  return {
    details: !!(p.dob && p.city),
    bound: !!u.device,
    thisDevice: !!u.device && !!deviceToken && sha(deviceToken) === u.device,
    accounts: u.accounts,
    primary: u.primary,
    vpa: u.vpa,
    pin: !!u.pin,
    ready: !!(u.device && u.primary && u.vpa && u.pin),
  };
}

export function upiStep(
  user: User,
  body: Record<string, unknown>,
  deviceToken?: string,
): { token?: string } {
  const u = load(user.id),
    step = String(body.step);
  if (step === "device") {
    const p = JSON.parse(user.profile);
    need(p.dob && p.city, "Add your date of birth and city first", 409);
    need(body.consent === true, "Consent is needed to bind this device");
    const token = randomBytes(24).toString("base64url");
    u.device = sha(token);
    save(user.id, u);
    return { token };
  }
  need(u.device, "Verify this device first", 409);
  need(
    deviceToken && sha(deviceToken) === u.device,
    "UPI is bound to another device. Verify this device first.",
    403,
  );
  if (step === "link") {
    const bank = demoBanks.find((b) => b.id === body.bank);
    need(bank, "Choose a bank");
    need(bank.supported, bank.name + " is not supported for UPI", 409);
    // A made-up account number, derived so it stays the same for this user.
    const last4 = String(
      parseInt(sha(user.mobile + bank.id).slice(0, 6), 16) % 10000,
    ).padStart(4, "0");
    if (!u.accounts.some((a) => a.id === bank.id))
      u.accounts.push({ id: bank.id, label: bank.name + " ••" + last4 });
    u.primary ||= bank.id;
  } else if (step === "primary" || step === "unlink") {
    need(
      u.accounts.some((a) => a.id === body.bank),
      "Account not linked",
    );
    if (step === "primary") u.primary = String(body.bank);
    else {
      u.accounts = u.accounts.filter((a) => a.id !== body.bank);
      if (u.primary === body.bank) u.primary = u.accounts[0]?.id;
      if (!u.accounts.length) u.pin = false;
    }
  } else if (step === "vpa") {
    need(u.primary, "Link a bank account first", 409);
    const name = String(body.name ?? "")
      .trim()
      .toLowerCase();
    need(
      /^[a-z0-9][a-z0-9.]{2,29}$/.test(name),
      "Use 3 to 30 letters, numbers or dots",
    );
    const vpa = name + "@demoupi";
    need(
      !table()
        .prepare("SELECT 1 FROM upi WHERE vpa=? AND user<>?")
        .get(vpa, user.id),
      "That UPI ID is taken",
      409,
    );
    u.vpa = vpa;
  } else if (step === "pin") {
    need(u.vpa, "Create your UPI ID first", 409);
    // Real PIN setup happens inside the provider's screen, never here.
    u.pin = true;
  } else need(false, "Unknown step", 404);
  save(user.id, u);
  return {};
}
