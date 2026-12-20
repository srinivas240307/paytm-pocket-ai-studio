import { State, Entry, shops, cats, date, day } from "../data/seedData";
import { Action, check, money, positive, balance } from "./walletEngine";
export const framing =
  "Concept inspired by reported industry direction & RBI Draft PPI Guidelines (2026)";
export type Permission = {
  pocket: string;
  categories: string[];
  cap: number;
  expires: number;
  member?: string;
};
export type Audit = {
  actor: "Pocket AI" | "User";
  type:
    | "PROPOSED"
    | "APPROVED"
    | "EXECUTED_VIA_MANDATE"
    | "BLOCKED"
    | "EXECUTED"
    | "REVOKED";
  reason: string;
  pocket: string;
};
export const commands = [
  "Pay ₹250 to Bengaluru Cafe",
  "Bengaluru Cafe ko ₹250 pay karo",
  "బెంగళూరు కేఫ్‌కు ₹250 చెల్లించండి",
  "ಬೆಂಗಳೂರು ಕೆಫೆಗೆ ₹250 ಪಾವತಿಸಿ",
];
export function voiceIntent(text: string) {
  check(commands.includes(text), "Select a supported demo command");
  return { name: shops[0], x: 25000, pocket: "Food" };
}
export const ist = (t: number) =>
  new Date(t + 19800000).toISOString().slice(0, 16);
export const revoked = (s: State, id: string) =>
  s.log.some((e) => e.k === "Revoke" && e.ref === id);
export function usage(s: State, id: string) {
  return s.log
    .filter(
      (e) => e.k === "Pay" && e.permissionId === id && date(e.t) === date(s.t),
    )
    .reduce((v, e) => v + e.amount, 0);
}
export function friction(
  s: State,
  u: string,
  name: string,
  x: number,
  urgent = false,
) {
  const prior = s.log.filter(
    (e) =>
      e.u === u && ["History", "Pay"].includes(e.k) && s.t - e.t <= 90 * day,
  );
  const reasons: string[] = [];
  if (name === "Other" || !prior.some((e) => e.name === name))
    reasons.push("New or unknown payee");
  if (
    prior.length &&
    BigInt(x) * BigInt(2 * prior.length) >
      5n * prior.reduce((a, e) => a + BigInt(e.amount), 0n)
  )
    reasons.push("More than 2.5× your average payment");
  if (urgent) reasons.push("Urgent or high-pressure QR flag");
  return reasons;
}
export const permissions = (s: State, u: string) =>
  s.log.filter((e) => e.k === "Grant" && e.u === u && e.permission);
export const pendingRequests = (s: State) =>
  s.log.filter(
    (e) => e.k === "AskParent" && !s.log.some((z) => z.requestId === e.id),
  );
export function decision(s: State, g: Entry, name: string, x: number) {
  const p = g.permission!;
  if (revoked(s, g.id)) return "Permission revoked";
  if (s.t >= p.expires) return "Permission expired";
  if (s.meta[g.u][p.pocket]?.lock || s.meta[g.u][p.pocket]?.deleted)
    return "Pocket locked or closed";
  if (!p.categories.includes(cats[shops.indexOf(name)]))
    return "Merchant category outside permission";
  if (x > p.cap - usage(s, g.id))
    return "Exceeds " + money(p.cap) + " daily " + p.pocket + " cap";
  return "";
}
export function personalised(s: State, u: string) {
  return !!s.prefs[u + "offers"];
}
export const consentKeys = [
  "forecast",
  "expenseForecast",
  "categorise",
  "offers",
  "share",
  ...Array.from({ length: 5 }, (_, i) => "growth" + i),
];
export function receipt(s: State, u: string) {
  return {
    profile: u,
    generatedIST: ist(s.t),
    simulation: true,
    policy: framing,
    tier: s.prefs[u + "smallPPI"] ? "Small PPI" : "Full KYC",
    consent: Object.fromEntries(consentKeys.map((k) => [k, !!s.prefs[u + k]])),
    permissions: permissions(s, u).map((g) => ({
      id: g.id,
      ...g.permission,
      expiryIST: ist(g.permission!.expires),
      revoked: revoked(s, g.id),
      usedTodayPaise: usage(s, g.id),
    })),
    history: s.log
      .filter((e) => e.u === u && e.k === "Preference" && e.audit)
      .map((e) => ({
        id: e.id,
        at: ist(e.t),
        name: e.name,
        decision: e.audit?.reason,
      })),
  };
}
export function policyEvent(s: State, a: Action, e: Entry) {
  const { u, k, ref = "", name = "", x = 0 } = a;
  const audit = (
    type: Audit["type"],
    reason: string,
    pocket = "",
    actor: Audit["actor"] = "User",
  ) => {
    e.audit = { type, reason, pocket, actor };
  };
  if (k === "Grant") {
    const p = a.permission;
    check(
      p &&
        positive(p.cap) &&
        Number.isSafeInteger(p.expires) &&
        p.expires > s.t,
      "Set a positive cap and future IST expiry",
    );
    check(
      p.categories.length && p.categories.every((c) => c && cats.includes(c)),
      "Select allowed categories",
    );
    check(
      balance(s, u)[p.pocket] > 0 &&
        !s.meta[u][p.pocket]?.lock &&
        !s.meta[u][p.pocket]?.restrict &&
        !s.meta[u][p.pocket]?.deleted,
      "Choose an unlocked, unrestricted pocket",
    );
    if (p.member)
      check(
        u === "Sunita" && ["Arjun", "Priya"].includes(p.member),
        "Parent must grant access",
      );
    check(
      !permissions(s, u).some(
        (z) =>
          z.permission?.member === p.member &&
          (p.member || z.permission?.pocket === p.pocket) &&
          !revoked(s, z.id) &&
          z.permission!.expires > s.t,
      ),
      "Revoke the existing permission first",
    );
    e.permission = { ...p, categories: [...p.categories] };
    e.amount = p.cap;
    audit(
      "APPROVED",
      "Daily cap for " +
        (p.member || "Pocket AI") +
        " · " +
        p.categories.join(", ") +
        " · until " +
        ist(p.expires),
      p.pocket,
    );
  } else if (k === "Revoke") {
    const g = permissions(s, u).find((z) => z.id === ref);
    check(g && !revoked(s, ref), "Permission unavailable");
    audit("REVOKED", "Permission cancelled immediately", g.permission!.pocket);
  } else if (k === "Voice") {
    const v = voiceIntent(name);
    e.amount = v.x;
    audit(
      "PROPOSED",
      "Voice parsed only. Awaiting tap.",
      v.pocket,
      "Pocket AI",
    );
  } else if (k === "Proposal") audit("PROPOSED", name, ref, "Pocket AI");
  else if (k === "Deny") {
    const request = pendingRequests(s).find((z) => z.id === ref);
    check(u === "Sunita" && request, "Request closed");
    e.requestId = ref;
    e.amount = request.amount;
    e.name = request.name;
    audit(
      "BLOCKED",
      "Parent declined " + request.u + "’s request",
      request.audit!.pocket,
    );
  } else if (k === "AskParent") {
    const g = s.log.find(
      (z) => z.k === "Grant" && z.id === ref && z.permission?.member === u,
    );
    check(
      g && g.u === "Sunita" && !revoked(s, ref) && s.t < g.permission!.expires,
      "No active delegation",
    );
    positive(x);
    check(shops.includes(name), "Invalid merchant");
    check(
      !pendingRequests(s).some(
        (z) => z.u === u && z.name === name && z.amount === x,
      ),
      "Already awaiting parent",
    );
    audit(
      "PROPOSED",
      decision(s, g, name, x) || "Parent review requested",
      g.permission!.pocket,
    );
  }
}
