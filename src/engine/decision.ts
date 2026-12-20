import { date, total, type State } from "../data/seedData";
import { balance } from "./walletEngine";
import { stats } from "./safeToSpend";
import { monthKey, shiftMonth, predictExpenses } from "./expensePredictor";

export type Plan = {
  price: number;
  when: string;
  income: number;
  extra: number;
  due: number;
  manual?: { essential: number; flexible: number };
};
export function decisionContext(
  s: State,
  u: string,
  horizon: 1 | 3 | 6 | 12 = 3,
) {
  const today = date(s.t),
    current = monthKey(s.t);
  const lastDay = (key: string) =>
    new Date(Date.parse(shiftMonth(key, 1) + "-01") - 86400000)
      .toISOString()
      .slice(0, 10);
  const pockets = balance(s, u);
  const emergency =
    (pockets.Emergency || 0) + (pockets["Family Emergency"] || 0);
  const savings = pockets.Savings || 0;
  const locked = Object.entries(pockets).reduce(
    (sum, [key, amount]) =>
      sum +
      (s.meta[u]?.[key]?.lock ||
      ["Emergency", "Family Emergency", "Savings"].includes(key)
        ? amount
        : 0),
    0,
  );
  const wallet = total(pockets),
    bills = stats(s, u).bills;
  const forecasts = Array.from({ length: horizon }, (_, i) =>
    predictExpenses(s, u, i + 1),
  );
  return {
    today,
    current,
    end: lastDay(shiftMonth(current, horizon)),
    remaining: Number(lastDay(current).slice(-2)) - Number(today.slice(-2)),
    daysNext: Number(lastDay(shiftMonth(current, 1)).slice(-2)),
    forecasts,
    wallet,
    emergency,
    savings,
    locked,
    bills,
    opening: wallet - locked - bills,
    reserves: Object.fromEntries(
      Object.entries(pockets).filter(
        ([k]) => k.startsWith("Bill · ") && s.meta[u]?.[k]?.lock,
      ),
    ),
  };
}
type Context = ReturnType<typeof decisionContext>;
export function simulate(c: Context, p: Plan) {
  const manual = !c.forecasts[0];
  if (manual && !p.manual) return null;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(p.when) ||
    p.when < c.today ||
    p.when > c.end ||
    !Number.isFinite(Date.parse(p.when)) ||
    new Date(p.when).toISOString().slice(0, 10) !== p.when
  )
    return null;
  const nums = [
    p.price,
    p.income,
    p.extra,
    p.due,
    ...Object.values(p.manual || {}),
  ];
  if (
    !p.price ||
    nums.some(
      (x) =>
        !Number.isSafeInteger(x) || x < 0 || x > Number.MAX_SAFE_INTEGER / 100,
    )
  )
    return null;
  const purchase = p.when.slice(0, 7);
  const periods = projectPeriods(c, p);
  // The only difference between the two paths is one immediate debit.
  let base = c.opening,
    after = c.opening;
  const rows = periods.map((period) => {
    const { income, cost, essential, covered, charge } = period;
    const beforeCosts = after + income - charge;
    const safety = beforeCosts - essential + covered;
    base += income - cost;
    after = beforeCosts - cost;
    return {
      ...period,
      base,
      after,
      safety,
      beforeCosts,
      saved: c.savings + Math.max(0, after - c.opening),
      baseSaved: c.savings + Math.max(0, base - c.opening),
    };
  });
  const low = Math.min(...rows.map((r) => r.after));
  const shortfall = Math.max(0, -low);
  const risk = rows.find((r) => r.safety < 0);
  const baselineGap = Math.max(0, ...rows.map((r) => -r.base));
  const wait = !shortfall
    ? undefined
    : rows.find(
        (r, i) =>
          r.key > purchase &&
          rows.every((other, j) => other.base >= (j < i ? 0 : p.price)),
      );
  const capacity = baselineGap
    ? 0
    : Math.max(
        0,
        Math.min(...rows.filter((r) => r.key >= purchase).map((r) => r.base)),
      );
  return { rows, risk, low, shortfall, baselineGap, wait, capacity, manual };
}

export function projectPeriods(c: Context, p: Plan) {
  const reserved = { ...c.reserves };
  // Bridge the rest of this month before adding the next three pay cycles.
  // Charge a matching reserved bill against its protected pocket once only.
  const periods = Array.from({ length: c.forecasts.length + 1 }, (_, i) => {
    const key = shiftMonth(c.current, i);
    const forecast = c.forecasts[Math.max(0, i - 1)];
    let essential = i ? p.extra : p.due,
      flexible = 0,
      covered = 0;
    if (forecast) {
      for (const part of forecast.predictions) {
        const variable = part.amount - part.committed;
        const amount = i
          ? variable
          : Math.round((variable * c.remaining) / c.daysNext);
        if (["Shopping", "Entertainment"].includes(part.category))
          flexible += amount;
        else essential += amount;
      }
      for (const r of forecast.recurring) {
        if (!i && monthKey(r.t) === c.current) continue;
        const pocket = "Bill · " + r.name;
        const applied = Math.min(reserved[pocket] || 0, r.amount);
        if (applied) reserved[pocket] -= applied;
        covered += applied;
        essential += r.amount;
      }
    } else if (i && p.manual) {
      essential += p.manual.essential;
      flexible = p.manual.flexible;
    }
    return {
      key,
      essential,
      flexible,
      covered,
      cost: essential + flexible - covered,
      income: i ? p.income : 0,
      confidence: forecast?.confidence ?? "Manual",
      charge: key === p.when.slice(0, 7) ? p.price : 0,
    };
  });
  return periods;
}
