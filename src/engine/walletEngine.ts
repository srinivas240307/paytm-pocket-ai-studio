import {
  decision,
  permissions,
  Permission,
  friction,
  policyEvent,
  pendingRequests,
  revoked,
  consentKeys,
} from "./mandateEngine";
import { rewardPaise } from "../lib/profile";
import { monitor } from "./invariants";
import {
  group,
  friends,
  draw,
  moves,
  groupShares,
  billShares,
  sweep,
  streak,
  recurring,
} from "./lab";
import { stats } from "./safeToSpend";
import {
  State,
  MapN,
  Entry,
  Meta,
  Campaign,
  total,
  shops,
  cats,
  date,
  day,
  plan,
  split,
  family,
  riders,
  start,
  Payee,
} from "../data/seedData";
import { bankBalance } from "./transfer";
export function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg);
}
export function parse(v: string) {
  check(
    /^\d+(\.\d{1,2})?$/.test(v),
    "Enter a positive amount with at most two decimals",
  );
  const [a, b = ""] = v.split(".");
  return positive(Number(a + b.padEnd(2, "0")));
}
export function positive(x: number) {
  check(Number.isSafeInteger(x) && x > 0, "Invalid amount");
  return x;
}
export const money = (x: number) =>
  "₹" +
  (x / 100).toLocaleString("en-IN", {
    minimumFractionDigits: x % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
export function merge(a: MapN, b: MapN, f = 1) {
  const m = { ...a };
  for (const [k, v] of Object.entries(b)) m[k] = (m[k] || 0) + v * f;
  return m;
}
export function balance(s: State, u: string, until = Infinity) {
  let m: MapN = { Unallocated: 0 };
  for (const e of s.log)
    if (e.t <= until) {
      if (e.u === u) m = merge(m, e.d);
      if (
        (e.other === u || (e.k === "Batch" && e.name.split(",").includes(u))) &&
        e.credit
      )
        m = merge(m, e.credit);
    }
  return m;
}
export function active(s: State, u?: string) {
  const reversed = new Set(
    s.log.filter((e) => e.k === "Refund").map((e) => e.ref),
  );
  return s.log.filter(
    (e) => e.k === "Pay" && !reversed.has(e.id) && (!u || e.u === u),
  );
}
export function rewards(s: State, u: string) {
  const payments = active(s, u),
    cafes = payments.filter((e) => e.name === shops[0]),
    earned =
      s.log
        .filter((z) => z.u === u && z.k === "Sweep")
        .reduce((a, z) => a + (z.reward || 0), 0) +
      payments.reduce((a, e) => a + (e.reward || 0), 0);
  const redeemed = s.log
    .filter((e) => e.u === u)
    .reduce(
      (a, e) => a + (e.k === "Redeem" ? e.amount : 0) - (e.offset || 0),
      0,
    );
  return {
    earned:
      earned +
      s.log
        .filter((e) => e.u === u && e.k === "Historical")
        .reduce((a, e) => a + e.principal, 0),
    due: earned - redeemed,
    stamps: cafes.length,
    vouchers: Math.max(
      0,
      Math.floor(cafes.length / 5) - cafes.filter((e) => e.voucher).length,
    ),
    origin: cafes
      .filter((_, i) => i % 5 === 4)
      .find((e) => !cafes.some((z) => z.voucher === e.id))?.id,
  };
}
export function offer(s: State, name: string, x: number) {
  const valid = s.offers.find(
    (o) =>
      o.shop === name &&
      o.min <= x &&
      o.start <= date(s.t) &&
      o.end >= date(s.t) &&
      active(s).filter((e) => e.offer === o.id).length * o.bonus + o.bonus <=
        o.budget,
  );
  return {
    reward:
      valid?.bonus ??
      (name === shops[0] && x >= 10000 && s.t < start + 90 * day ? 1000 : 0),
    offer: valid?.id,
  };
}
export function spent(s: State, u: string, p: string) {
  return active(s, u)
    .filter((e) => date(e.t).slice(0, 7) === date(s.t).slice(0, 7))
    .reduce((a, e) => a - (e.d[p] || 0), 0);
}
export type Action = {
  k:
    | "Pay"
    | "Fail"
    | "Refund"
    | "Redeem"
    | "Move"
    | "Add"
    | "Send"
    | "Edit"
    | "Allocate"
    | "Family"
    | "Ask"
    | "Approve"
    | "Decline"
    | "Split"
    | "Payout"
    | "Batch"
    | "Retry"
    | "Campaign"
    | "Goal"
    | "Reminder"
    | "Cancel"
    | "Time"
    | "Rule"
    | "Fund"
    | "Preference"
    | "Grant"
    | "Revoke"
    | "Agent"
    | "Voice"
    | "Circle"
    | "AskParent"
    | "Deny"
    | "ParentPay"
    | "Proposal"
    | "Explore"
    | "Sweep"
    | "Pool"
    | "Settle"
    | "SkipRule"
    | "Wish"
    | "RemoveWish"
    | "Reserve"
    | "Milestone"
    | "BankSend"
    | "SendFail"
    | "SendPending"
    | "Request";
  id: string;
  u: string;
  name?: string;
  x?: number;
  parts?: MapN;
  ref?: string;
  meta?: Meta;
  when?: string;
  saved?: number;
  campaign?: Campaign;
  flag?: boolean;
  version?: number;
  permission?: Permission;
  reviewed?: boolean;
  urgent?: boolean;
  payee?: Payee;
  note?: string;
  source?: string;
  of?: string;
};
export function apply(s: State, a: Action): State {
  if (a.k === "Agent") {
    const g = permissions(s, a.u).find((g) => g.id === a.ref);
    if (g) {
      s = record(s, {
        k: "Proposal",
        id: a.id + "-proposal",
        u: a.u,
        name: a.name,
        x: a.x,
        ref: g.permission!.pocket,
        version: a.version,
      });
      a = { ...a, version: s.log.length };
    }
  }
  const next = route(s, a);
  check(
    Object.values(monitor(next)).every(Boolean),
    "Ledger invariant failed. Action rolled back.",
  );
  return next;
}
// Copies only the known recipient fields into the ledger.
function checkPayee(a: Action): Payee {
  const p = a.payee;
  check(
    p &&
      ["Mobile", "UPI", "Bank", "Wallet"].includes(p.type) &&
      typeof p.name === "string" &&
      p.name.trim() &&
      p.name.length <= 60 &&
      typeof p.id === "string" &&
      p.id.length <= 80,
    "Check the recipient",
  );
  check(!a.note || a.note.length <= 60, "Note is too long");
  return { type: p.type, id: p.id, name: p.name };
}
// A pending transfer can be completed once.
function pendingRef(s: State, a: Action) {
  if (!a.of) return undefined;
  check(
    s.log.some((z) => z.id === a.of && z.u === a.u && z.k === "SendPending") &&
      !s.log.some((z) => z.of === a.of),
    "This payment is already resolved",
  );
  return a.of;
}
function route(s: State, a: Action): State {
  if (!["Agent", "Circle", "ParentPay"].includes(a.k)) return record(s, a);
  const request =
    a.k === "ParentPay"
      ? pendingRequests(s).find((z) => z.id === a.ref)
      : undefined;
  if (a.k === "ParentPay")
    check(request && a.u === "Sunita", "Request unavailable");
  const g = permissions(s, a.k === "Agent" ? a.u : "Sunita").find(
    (z) => z.id === (request?.ref || a.ref),
  );
  check(g && g.permission, "Unknown permission");
  const p = g.permission,
    actor = a.k === "Agent" ? "Pocket AI" : "User";
  check(
    a.k === "Agent" ? !p.member : p.member === (request?.u || a.u),
    "Permission owner mismatch",
  );
  const x = positive(request?.amount || a.x || 0),
    name = request?.name || a.name || "";
  const reason = decision(s, g, name, x);
  let block = reason;
  if (
    request &&
    !revoked(s, g.id) &&
    s.t < p.expires &&
    !s.meta[g.u][p.pocket]?.lock
  )
    block = "";
  const warnings = friction(s, g.u, name, x, a.urgent);
  if (!block && warnings.length && !(a.reviewed && a.k !== "Agent"))
    block = warnings.join(" · ");
  if (!block) {
    try {
      const next = record(s, {
        u: g.u,
        id: a.id,
        version: a.version,
        k: "Pay",
        name,
        x,
        parts: { [p.pocket]: x },
        reviewed: a.k !== "Agent" && a.reviewed,
        urgent: a.urgent,
      });
      const e = next.log.at(-1)!;
      e.permissionId = g.id;
      e.requestId = request?.id;
      e.audit = {
        actor,
        type: a.k === "Agent" ? "EXECUTED_VIA_MANDATE" : "APPROVED",
        reason: request
          ? "Parent approved one exception for " + request.u
          : a.k === "Circle"
            ? "Delegated payment by " + a.u
            : "Within written permission " + g.id,
        pocket: p.pocket,
      };
      return next;
    } catch (err) {
      block = (err as Error).message;
    }
  }
  const next = record(s, { ...a, k: "Proposal", name, x });
  next.log.at(-1)!.audit = {
    type: "BLOCKED",
    actor,
    pocket: p.pocket,
    reason: block,
  };
  return next;
}
function record(s: State, a: Action): State {
  const { k, id, u, name = "", x = 0, parts = {}, ref = "" } = a;
  check(
    id && !s.log.some((e) => e.id === id),
    "Replay blocked • reference already used",
  );
  check(
    a.version === undefined || a.version === s.log.length,
    "Preview expired. Refresh the plan.",
  );
  check(Object.hasOwn(s.meta, u), "Unknown wallet");
  const b = balance(s, u),
    m = s.meta[u],
    r = rewards(s, u);
  const n = { ...s, meta: { ...s.meta, [u]: { ...m } } };
  const e: Entry = {
    id,
    k,
    u,
    name,
    t: s.t,
    amount: x,
    d: {},
    principal: 0,
    ref,
  };
  const debit = (p: string, v: number, category = "") => {
    positive(v);
    check(!m[p]?.deleted, "Pocket closed");
    check(!m[p]?.lock, "Protected funds are locked");
    check(!m[p]?.restrict || category === m[p].restrict, "Category restricted");
    check((b[p] || 0) >= v, "Insufficient balance in " + p);
    if (m[p]?.limit)
      check(spent(s, u, p) + v <= m[p].limit!, "Monthly limit reached");
  };
  switch (k) {
    case "Grant":
    case "Revoke":
    case "Voice":
    case "Proposal":
    case "Deny":
    case "AskParent":
      policyEvent(s, a, e);
      break;
    case "SkipRule":
      check(
        !s.log.some((z) => z.ref === ref && z.k === "SkipRule"),
        "Already skipped",
      );
      break;
    case "Wish":
      e.forecast = stats(s, u, positive(x)).forecast;
      break;
    case "RemoveWish":
      break;
    case "Reserve": {
      const bill = recurring(s, u).find((z) => z.name === name);
      check(
        bill && bill.amount === x && !b[bill.pocket],
        "Check the bill or existing reserve",
      );
      check(stats(s, u).free >= x, "Insufficient free funds");
      e.d = { ...draw(moves(s, u, bill.pocket), x), [bill.pocket]: x };
      n.meta[u][bill.pocket] = { lock: true };
      break;
    }
    case "Sweep": {
      check(["Savings", "Emergency", "Goa"].includes(name), "Choose a target");
      const z = sweep(s, u, name);
      check(z.x === x, "Refresh preview");
      e.d = z.d;
      if (name === "Goa" && z.x)
        n.meta[u][name] = { ...m[name], deleted: false, lock: true };
      if (z.qualifies && (streak(s, u) + 1) % 3 === 0) e.reward = 1500;
      n.t = s.t + day;
      break;
    }
    case "Pool": {
      check(
        friends.includes(u) && stats(s, u).free >= positive(x),
        "Not enough free balance",
      );
      e.d = draw(moves(s, u), x);
      e.other = group;
      e.credit = { Unallocated: x };
      break;
    }
    case "Settle": {
      check(u === group && positive(x) >= 3, "Enter a valid group bill");
      const shares = billShares(x),
        paid = groupShares(s);
      for (const q of friends)
        check(
          paid[q] >= shares[q],
          q + " needs to contribute " + money(shares[q] - paid[q]) + " more",
        );
      e.shares = shares;
      e.d = { Unallocated: -x };
      break;
    }
    case "Pay":
    case "Fail": {
      positive(x);
      check(shops.includes(name), "Choose a merchant");
      check(
        !s.log.some(
          (z) =>
            z.u === u &&
            z.k === "Pay" &&
            z.amount === x &&
            z.name === name &&
            s.t - z.t < 60000,
        ),
        "Duplicate blocked • wait 60 seconds",
      );
      e.category = cats[shops.indexOf(name)];
      if (a.flag) {
        check(
          name === shops[0] && r.vouchers && x > 5000 && s.t < start + 90 * day,
          "Voucher unavailable",
        );
        e.voucher = r.origin;
      }
      check(
        total(parts) === x - (a.flag ? 5000 : 0),
        "Split must match the exact total",
      );
      for (const [p, v] of Object.entries(parts)) debit(p, v, e.category);
      check(
        a.reviewed || !friction(s, u, name, x, a.urgent).length,
        "Review this payment again before confirming",
      );
      if (k === "Pay") {
        e.d = merge({}, parts, -1);
        Object.assign(e, offer(s, name, x));
        if (s.prefs[u + "round"]) e.ref = "trigger:round";
      }
      break;
    }
    case "Refund": {
      const old = active(s, u).find((z) => z.id === ref);
      check(old, "Already refunded or unavailable");
      e.d = merge({}, old.d, -1);
      e.name = old.name;
      e.amount = old.amount;
      // Follow redeemed credits by source. A later unredeemed lot must not mask a reversal.
      const redemption = s.log.find(
        (z) => z.k === "Redeem" && z.ref?.split(",").includes(old.id),
      );
      const outstanding = redemption ? old.reward || 0 : 0;
      if (outstanding) {
        e.offset = Math.min(
          (b["Reward Cash"] || 0) + (e.d["Reward Cash"] || 0),
          outstanding,
        );
        if (e.offset) e.d["Reward Cash"] = (e.d["Reward Cash"] || 0) - e.offset;
      }
      break;
    }
    case "Redeem":
      check(r.due > 0, "Nothing to redeem");
      e.amount = r.due;
      e.d = { "Reward Cash": r.due };
      e.ref = active(s, u)
        .filter(
          (z) =>
            z.reward &&
            !s.log.some(
              (t) => t.k === "Redeem" && t.ref?.split(",").includes(z.id),
            ),
        )
        .map((z) => z.id)
        .join(",");
      break;
    case "Add":
      e.d = { Unallocated: positive(x) };
      if (s.prefs[u + "split"]) e.ref = "trigger:split";
      break;
    case "BankSend":
    case "SendFail":
    case "SendPending":
    case "Request": {
      const to = checkPayee(a);
      positive(x);
      e.name = to.name;
      e.amount = x;
      Object.assign(e, { payee: to, note: a.note, source: a.source });
      if (k === "BankSend") {
        check(bankBalance(s.log, u) >= x, "Insufficient bank balance");
        e.of = pendingRef(s, a);
      }
      break;
    }
    case "Send":
      if (a.payee && a.payee.type !== "Wallet") {
        const to = checkPayee(a);
        debit(ref, x);
        e.name = to.name;
        e.d = { [ref]: -x };
        Object.assign(e, { payee: to, note: a.note, source: ref });
        e.of = pendingRef(s, a);
        break;
      }
      check(
        name !== u && name !== group && Object.hasOwn(s.meta, name),
        "Choose a recipient",
      );
      debit(ref, x);
      e.d = { [ref]: -x };
      e.other = name;
      e.credit = { Unallocated: x };
      if (a.payee) {
        Object.assign(e, { payee: checkPayee(a), note: a.note, source: ref });
        e.of = pendingRef(s, a);
      }
      break;
    case "Move":
    case "Rule": {
      check(
        total(parts) === 0 && Object.keys(parts).length >= 2,
        "Transfers must balance",
      );
      for (const [p, v] of Object.entries(parts)) {
        check(
          p && !Object.hasOwn(Object.prototype, p) && Number.isSafeInteger(v),
          "Invalid pocket",
        );
        if (v < 0) {
          debit(p, -v);
          check(p !== "Reward Cash", "Spend reward cash directly");
        } else
          check(
            !m[p]?.restrict && !m[p]?.deleted && p !== "Reward Cash",
            "Reserved pocket",
          );
      }
      if (ref)
        check(
          !s.log.some(
            (z) =>
              z.ref === ref && ["Move", "SkipRule", "Refund"].includes(z.k),
          ),
          "Rule already processed",
        );
      if (k === "Move") e.d = parts;
      else n.rules = { ...s.rules, [u]: parts };
      break;
    }
    case "Fund":
      check(
        u === "Arjun" &&
          Date.parse(date(s.t)) - Date.parse(date(start)) >= 20 * day &&
          !s.log.some((z) => z.k === "Fund" && s.t - z.t < 20 * day),
        "Cycle already funded",
      );
      for (const [p, v] of Object.entries(s.rules[u] || {}))
        if (v < 0) check(!m[p]?.lock, "Unlock source or cancel the saved plan");
      e.d = merge(plan, s.rules[u] || {});
      e.amount = 1000000;
      n.rules = { ...s.rules, [u]: {} };
      break;
    case "Edit":
      check(
        !a.meta?.deleted || !active(s, u).some((z) => z.d[name]),
        "Open payments can still be refunded here",
      );
      check(!a.meta?.limit || positive(a.meta.limit), "Invalid limit");
      check(
        name &&
          name !== "Reward Cash" &&
          !Object.hasOwn(Object.prototype, name) &&
          name.length <= 36,
        "Choose another pocket name",
      );
      check(
        !a.meta?.deleted || (!b[name] && name !== "Unallocated"),
        "Empty the pocket first",
      );
      check(
        !m[name]?.restrict && name !== "Family Emergency",
        "Family controls apply",
      );
      n.meta[u][name] = { ...m[name], ...a.meta };
      e.d = { [name]: 0 };
      break;
    case "Allocate":
      check(
        u === "Arjun" &&
          b.Unallocated >= 1000000 &&
          !s.log.some((z) => z.k === k),
        "Allocation unavailable",
      );
      e.d = { Unallocated: -1000000, ...plan };
      break;
    case "Family":
      check(
        !Object.keys(family).some(
          (p) =>
            balance(s, "Arjun")[p] > 0 && s.meta.Arjun[p]?.restrict && !a.flag,
        ),
        "Existing family restrictions must remain",
      );
      check(u === "Sunita", "Parent only");
      debit("Unallocated", 500000);
      e.d = { Unallocated: -500000 };
      e.amount = 500000;
      e.other = "Arjun";
      e.credit = family;
      n.meta.Arjun = { ...s.meta.Arjun };
      for (const p of Object.keys(family))
        n.meta.Arjun[p] = {
          lock: p === "Family Emergency",
          restrict: a.flag ? p.slice(7) : undefined,
          limit: a.saved || undefined,
        };
      break;
    case "Ask":
      positive(x);
      check(u === "Arjun", "Student only");
      n.requests = { ...s.requests, [id]: { amount: x, status: "Pending" } };
      break;
    case "Approve":
    case "Decline": {
      const req = s.requests[ref];
      check(u === "Sunita" && req?.status === "Pending", "Request closed");
      n.requests = { ...s.requests, [ref]: { ...req, status: k } };
      if (k === "Approve") {
        debit("Unallocated", req.amount);
        e.d = { Unallocated: -req.amount };
        e.other = "Arjun";
        e.credit = { Unallocated: req.amount };
        e.amount = req.amount;
      }
      break;
    }
    case "Split":
      check(u === "Ravi" && b.Unallocated >= 125000, "No pending payout");
      e.d = { Unallocated: -125000, ...split };
      break;
    case "Payout":
    case "Retry":
    case "Batch": {
      check(u === "Platform", "Platform only");
      const list =
        k === "Batch"
          ? riders.filter((z) => !a.flag || z !== "Maya")
          : [k === "Retry" ? "Maya" : "Ravi"];
      if (k === "Retry")
        check(s.batches[ref]?.includes("Maya"), "Already settled");
      n.batches = {
        ...s.batches,
        [ref || id]: k === "Batch" && a.flag ? ["Maya"] : [],
      };
      e.amount = list.length * 125000;
      e.d = { Unallocated: -e.amount };
      e.name = list.join(",");
      e.credit = { Unallocated: 125000 };
      e.other = list[0];
      break;
    }
    case "Campaign": {
      const o = a.campaign;
      check(
        u === "Ramesh" &&
          o &&
          [shops[0], shops[5]].includes(o.shop) &&
          o.title.trim() &&
          positive(o.min) &&
          positive(o.bonus) <= o.budget &&
          o.start <= o.end &&
          o.end >= date(s.t),
        "Check campaign terms, budget and dates",
      );
      n.offers = [{ ...o, id }, ...s.offers];
      break;
    }
    case "Goal":
      check(
        name.trim() &&
          positive(x) >= (a.saved || 0) &&
          a.when &&
          a.when >= date(s.t),
        "Check goal details",
      );
      n.goals = [
        ...s.goals,
        { u, name, target: x, saved: a.saved || 0, date: a.when },
      ];
      break;
    case "Reminder":
    case "Cancel":
      n.reminders = { ...s.reminders };
      if (k === "Cancel") delete n.reminders[ref];
      else {
        check(a.when && a.when >= date(s.t), "Select a future date");
        n.reminders[ref || id] = { u, name, date: a.when };
      }
      break;
    case "Time":
      n.t += positive(x);
      e.t = n.t;
      e.amount = 0;
      break;
    case "Preference":
      n.prefs = { ...s.prefs, [u + name]: !!a.flag };
      break;
    case "Explore":
      break;
    case "Milestone": {
      // Profile completion reward. One ledger id per step, so it cannot repeat.
      const paise = rewardPaise[name];
      check(paise && id === "MS-" + name, "Unknown milestone");
      e.name = "Profile " + name + "% reward";
      e.amount = paise;
      e.d = { "Reward Cash": paise };
      break;
    }
    default:
      throw Error("Unknown operation");
  }
  if (k === "Preference")
    e.audit = {
      actor: "User",
      type: a.flag ? "APPROVED" : "REVOKED",
      pocket: "",
      reason: name + (a.flag ? " enabled" : " disabled"),
    };
  if (
    [
      "Pay",
      "Move",
      "Rule",
      "Campaign",
      "Reserve",
      "Allocate",
      "Sweep",
      "Goal",
      "Edit",
      "SkipRule",
      "Fail",
      "Approve",
      "Decline",
    ].includes(k)
  )
    e.audit = {
      actor: "User",
      type: ["SkipRule", "Fail", "Decline"].includes(k)
        ? "BLOCKED"
        : "APPROVED",
      pocket: Object.keys(e.d).join(", "),
      reason:
        k === "Pay"
          ? a.reviewed
            ? "Extra review confirmed"
            : "Confirmed at checkout"
          : k === "Fail"
            ? "Simulated failure"
            : k + " decision confirmed",
    };
  e.principal = total(e.d);
  const next = merge(b, e.d);
  check(
    Object.values(next).every((v) => Number.isSafeInteger(v) && v >= 0) &&
      Number.isSafeInteger(total(next)),
    "Insufficient funds or unsafe amount",
  );
  if (e.other)
    check(
      Number.isSafeInteger(total(balance(s, e.other)) + total(e.credit!)),
      "Recipient overflow",
    );
  enforceLimits(s, e);
  n.log = [...s.log, e];
  return n;
}

// Simulated non-cash PPI. No pre-registered beneficiaries in the fixture.
export function walletLimits(s: State, u: string) {
  const small = !!s.prefs[u + "smallPPI"];
  const today = date(s.t),
    month = today.slice(0, 7),
    fy =
      String(
        Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 4 ? 1 : 0),
      ) + "-04-01";
  let loaded = 0,
    annual = 0,
    sent = 0;
  for (const e of s.log) {
    const d = date(e.t);
    if (d < fy || e.t < start) continue; // Prior-cycle history predates the simulated instrument.
    if (
      e.u === u &&
      ["Send", "Family", "Approve", "Pool"].includes(e.k) &&
      d.startsWith(month)
    )
      sent += e.amount;
    const credit =
      e.u === u && ["Add", "Funding", "Fund", "Payout"].includes(e.k)
        ? e.principal
        : e.other === u && e.credit
          ? total(e.credit)
          : 0;
    annual += credit;
    if (d.startsWith(month)) loaded += credit;
  }
  const held = total(balance(s, u)),
    cap = small ? 1000000 : 20000000;
  return {
    small,
    loaded,
    annual,
    sent,
    held,
    cap,
    room: Math.max(
      0,
      Math.min(
        cap - held,
        ...(small ? [1000000 - loaded, 12000000 - annual] : []),
      ),
    ),
    remaining: small ? 0 : Math.max(0, 1000000 - sent),
  };
}
function enforceLimits(s: State, e: Entry) {
  if (e.k === "Preference" && e.name === "smallPPI") {
    const w = walletLimits(s, e.u);
    if (!w.small)
      check(
        e.u === "Arjun" &&
          w.held <= 1000000 &&
          w.loaded <= 1000000 &&
          w.annual <= 12000000,
        "This profile exceeds the small PPI limits. Use the initial Arjun fixture.",
      );
  }
  if (["Send", "Family", "Approve", "Pool"].includes(e.k)) {
    const w = walletLimits(s, e.u);
    check(
      !w.small,
      "Small PPIs allow purchases only. Sending money is blocked.",
    );
    check(
      e.amount <= w.remaining,
      "Monthly transfer limit reached. Remaining for non-registered recipients: " +
        money(w.remaining),
    );
  }
  if (e.k !== "Refund" && e.principal > 0) {
    const w = walletLimits(s, e.u);
    check(
      e.principal + w.held <= w.cap,
      "Wallet balance cannot exceed " + money(w.cap),
    );
    if (e.k !== "Redeem" && e.k !== "Milestone")
      check(
        e.principal <= w.room,
        "Small PPI load limit. Available this month: " + money(w.room),
      );
  }
  if (e.other && e.credit)
    for (const recipient of e.k === "Batch" ? e.name.split(",") : [e.other]) {
      const w = walletLimits(s, recipient);
      check(
        total(e.credit) <= w.room,
        recipient +
          " can receive only " +
          money(w.room) +
          " within wallet limits.",
      );
    }
}
