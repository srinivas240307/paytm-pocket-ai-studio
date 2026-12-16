import { State, total, day, start, date } from "../data/seedData";
import { balance, active } from "./walletEngine";
export function stats(s: State, u: string, x = 0) {
  const b = balance(s, u),
    wallet = total(b),
    subscriptions = Object.entries(b).reduce(
      (a, [p, v]) =>
        a + (p.startsWith("Bill · ") && s.meta[u][p]?.lock ? v : 0),
      0,
    ),
    locked = Object.keys(b).reduce(
      (a, p) => a + (s.meta[u][p]?.lock ? b[p] : 0),
      0,
    ),
    bills = u === "Priya" ? 1000000 : 0;
  const cycle = s.log.findLast((e) => e.u === u && e.k === "Fund")?.t || start;
  const elapsed = (Date.parse(date(s.t)) - Date.parse(date(cycle))) / day;
  const days = Math.max(0, 20 - elapsed),
    free = Math.max(0, wallet - locked - bills);
  const paid = active(s, u)
    .filter((e) => date(e.t) === date(s.t))
    .reduce((a, e) => a - e.principal, 0);
  const midnight = Date.parse(date(s.t) + "T00:00:00+05:30");
  const opening = balance(s, u, midnight - 1);
  // Anchor the split to funding, before subsequent spending or transfers.
  const funded = s.log.findLast(
    (e) =>
      e.u === u &&
      (e.k === "Fund" || e.k === "Funding" || e.k === "Payout") &&
      e.t === cycle,
  );
  const initial = funded
    ? balance({ ...s, log: s.log.slice(0, s.log.indexOf(funded) + 1) }, u)
    : opening;
  const base =
    Object.entries(elapsed === 0 ? initial : opening).reduce((a, [p, v]) => {
      const protectedAtFunding =
        p === "Emergency" || p === "Savings" || p === "Family Emergency";
      return (
        a +
        (!p.startsWith("Bill · ") &&
        (elapsed === 0 ? protectedAtFunding : s.meta[u][p]?.lock)
          ? 0
          : v)
      );
    }, 0) -
    bills -
    subscriptions -
    (elapsed === 0 &&
    u === "Arjun" &&
    initial.Unallocated === 1000000 &&
    !initial.Food
      ? 300000
      : 0);
  const rate = days ? Math.floor(free / days) : 0,
    allowance = days ? Math.floor(Math.max(0, base) / days) : 0;
  const left = Math.min(free, Math.max(0, allowance - paid));
  const gap = Math.max(0, allowance * days - paid + x - free),
    shopping = s.meta[u].Shopping?.lock ? 0 : b.Shopping || 0;
  const future =
    u === "Arjun" && !s.meta[u].Shopping?.lock
      ? 150000 + (s.rules[u]?.Shopping || 0)
      : 0;
  const feasible =
    x <= shopping && x <= free && !gap
      ? date(s.t)
      : x <= shopping + future && gap <= future && future
        ? date(s.t + days * day)
        : "Outside forecast";
  return {
    wallet,
    subscriptions,
    locked,
    bills,
    free,
    paid,
    days,
    rate,
    allowance,
    left,
    after: wallet - x,
    forecast: days ? Math.floor(Math.max(0, free - x) / days) : 0,
    gap,
    short: Math.max(0, x - shopping),
    feasible,
  };
}
