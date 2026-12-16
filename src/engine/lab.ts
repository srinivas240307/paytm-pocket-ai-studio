import {
  State,
  day,
  date,
  MapN,
  plan,
  Entry,
  total,
  shops,
} from "../data/seedData";
import { stats } from "./safeToSpend";
import { balance, active, spent, check, merge } from "./walletEngine";
export const friends = ["Arjun", "Priya", "Sunita"];
export const group = "Goa trip";
export const moves = (s: State, u: string, exclude = "") => {
  const b = balance(s, u),
    free: MapN = {};
  for (const [p, x] of Object.entries(b)) {
    const m = s.meta[u][p];
    if (
      p === exclude ||
      p === "Reward Cash" ||
      m?.lock ||
      m?.restrict ||
      m?.deleted
    )
      continue;
    const v = Math.min(x, m?.limit ? m.limit - spent(s, u, p) : x);
    if (v > 0) free[p] = v;
  }
  return free;
};
export function draw(funds: MapN, x: number) {
  const d: MapN = {};
  for (const [p, v] of Object.entries(funds).sort((a, b) => b[1] - a[1])) {
    if (x <= 0) break;
    const debit = Math.min(x, v);
    d[p] = -debit;
    x -= debit;
  }
  check(!x, "Insufficient unrestricted funds");
  return d;
}
export function sweep(s: State, u: string, dest: string) {
  const spend = stats(s, u),
    funds = moves(s, u, dest);
  const x = Math.min(spend.left, total(funds));
  return {
    x,
    d: x ? { ...draw(funds, x), [dest]: x } : {},
    qualifies: spend.left > 0 && x > 0,
  };
}
export function streak(s: State, u: string) {
  const days = s.log.filter((e) => e.u === u && e.k === "Sweep").reverse();
  let n = 0;
  for (const e of days) {
    if (!e.amount || date(e.t) !== date(s.t - (n + 1) * day)) break;
    n++;
  }
  return n;
}
export function proposals(s: State, u: string) {
  const settled = new Set(
    s.log
      .filter((e) => ["Move", "SkipRule", "Refund"].includes(e.k))
      .map((e) => e.ref),
  );
  const list: { ref: string; name: string; parts: MapN }[] = [];
  for (const e of s.log) {
    if (e.u !== u || !e.ref?.startsWith("trigger:") || settled.has(e.id))
      continue;
    if (e.k === "Add") {
      let rest = e.amount;
      const parts: MapN = { Unallocated: -rest };
      for (const [k, v] of Object.entries(plan)) {
        const x = Math.floor((e.amount / 1000000) * v);
        if (x > 0) parts[k] = x;
        rest -= x;
      }
      parts.Savings = (parts.Savings || 0) + rest;
      list.push({ ref: e.id, name: "Allowance split", parts });
    }
    if (e.k === "Pay") {
      const x = (10000 - (-e.principal % 10000)) % 10000;
      if (!x) continue;
      const funds = moves(s, u, "Savings");
      const src =
        Object.keys(e.d).find((p) => funds[p] >= x) ||
        Object.keys(funds).find((p) => funds[p] >= x);
      if (src)
        list.push({
          ref: e.id,
          name: e.name + " round-up",
          parts: { [src]: -x, Savings: x },
        });
    }
  }
  return list.reverse();
}
export function groupShares(s: State) {
  const res: MapN = {};
  for (const q of friends)
    res[q] = s.log
      .filter((e) => e.k === "Pool" && e.u === q)
      .reduce((a, e) => a + e.amount, 0);
  for (const e of s.log.filter((e) => e.k === "Settle"))
    for (const q of friends) res[q] -= e.shares?.[q] || 0;
  return res;
}
export function billShares(x: number) {
  return Object.fromEntries(
    friends.map((q, i) => [q, Math.floor(x / 3) + (i < x % 3 ? 1 : 0)]),
  );
}
export function recurring(s: State, u: string) {
  const entries = [
    ...s.log.filter((e) => e.k === "History" && e.u === u),
    ...active(s, u),
  ].filter((e) => e.t >= s.t - day * 90);
  return [...new Set(entries.map((e) => e.name))].flatMap((name) => {
    const a = entries.filter((e) => e.name === name).slice(-3);
    if (a.length < 3 || a.some((e) => e.amount !== a[0].amount)) return [];
    const interval = Math.round((a[2].t - a[1].t) / day);
    if (
      ![7, 14, 28, 29, 30, 31].includes(interval) ||
      Math.abs(a[1].t - a[0].t - interval * day) > day * 2
    )
      return [];
    const due = a[2].t + interval * day;
    return [
      {
        name,
        dates: a.map((e) => date(e.t)),
        amount: a[0].amount,
        due: date(due),
        pocket: "Bill · " + name,
      },
    ];
  });
}
export function predict(s: State, u: string, n: number) {
  const st = stats(s, u),
    funds = moves(s, u);
  const use = Math.min(
    total(funds),
    st.free,
    n ? st.left + (n - 1) * st.rate : 0,
  );
  let rest = use;
  const d: MapN = {};
  const pool = total(funds);
  for (const [p, v] of Object.entries(funds)) {
    const x = Math.floor((use / pool) * v);
    rest -= x;
    d[p] = -x;
  }
  for (const [p, v] of Object.entries(funds)) {
    const x = Math.min(rest, v + d[p]);
    d[p] -= x;
    rest -= x;
  }
  return {
    b: merge(balance(s, u), d),
    wallet: st.wallet - use,
    date: date(s.t + n * day),
    use,
  };
}
export function suggestion(s: State, shop: string) {
  const sales = active(s).filter(
    (e) => e.name === shop && s.t - e.t <= day * 7,
  );
  const avg = sales.length
    ? Math.floor(sales.reduce((a, e) => a - e.principal, 0) / sales.length)
    : 0;
  const min = avg ? Math.ceil(avg / 2500) * 2500 : 10000;
  const bonus = Math.max(
    500,
    Math.min(2500, Math.round((min * 0.06) / 100) * 100),
  );
  return {
    count: sales.length,
    avg,
    offer: {
      id: "",
      shop,
      title: shop + " · Come back this week",
      min,
      bonus,
      budget: bonus * Math.max(10, sales.length * 2),
      start: date(s.t),
      end: date(s.t + day * 6),
    },
  };
}
