import { date, type State, type Entry } from "../data/seedData";

export const monthKey = (t: number) => date(t).slice(0, 7);
export function shiftMonth(key: string, n: number) {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + n, 1)).toISOString().slice(0, 7);
}
const lengthOf = (key: string) =>
  new Date(shiftMonth(key, 1) + "-01T00:00:00Z").getTime() / 86400000 -
  new Date(key + "-01T00:00:00Z").getTime() / 86400000;
const dom = (t: number) => Number(date(t).slice(-2));
type Purchase = { category: string; name: string; amount: number; t: number };
type Month = { key: string; days: number; rows: Purchase[]; partial: boolean };
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const spent = (m: Month, category = "") =>
  sum(
    m.rows
      .filter((r) => !category || r.category === category)
      .map((r) => r.amount),
  );

function purchases(log: Entry[], u: string, through: number) {
  const reversed = new Set(
    log
      .filter((e) => e.k === "Refund" && e.t <= through && e.u === u)
      .map((e) => e.ref),
  );
  return log
    .filter(
      (e) =>
        e.u === u &&
        e.t <= through &&
        (e.k === "History" || e.k === "Pay") &&
        e.principal < 0 &&
        !reversed.has(e.id),
    )
    .map((e) => ({
      category:
        e.name === "Study pass"
          ? "Education"
          : e.name === "Local Kirana Store"
            ? "Food"
            : e.category || "Other",
      amount: -e.principal,
      name: e.name,
      t: e.t,
    }))
    .sort((a, b) => a.t - b.t);
}

// Count only the observed part of the first and current calendar months.
function series(rows: Purchase[], end: string, lastDay: number) {
  const start = monthKey(rows[0].t);
  return Array.from({ length: 6 }, (_, i) => shiftMonth(end, i - 5))
    .filter((k) => k >= start)
    .map((key) => {
      const length = lengthOf(key),
        days =
          (key === end ? lastDay : length) -
          (key === start ? dom(rows[0].t) - 1 : 0);
      return {
        key,
        days,
        partial: days < length,
        rows: rows.filter((e) => monthKey(e.t) === key),
      };
    });
}
const enough = (ms: Month[]) =>
  ms.filter((m) => m.rows.length).length >= 3 &&
  sum(ms.map((m) => m.days)) >= 60 &&
  sum(ms.map((m) => m.rows.length)) >= 6;

function estimate(ms: Month[], target: string) {
  const all = ms.flatMap((m) => m.rows);
  const byMerchant = new Map<string, Purchase[]>();
  for (const r of all) {
    if (!r.name || r.name === "Other") continue;
    const key = JSON.stringify([r.name, r.amount]);
    if (!byMerchant.has(key)) byMerchant.set(key, []);
    byMerchant.get(key)!.push(r);
  }
  const fixed = new Set<Purchase>(),
    recurring: (Purchase & { count: number })[] = [];
  for (const list of byMerchant.values()) {
    const last = list[list.length - 1];
    if (
      list.length < 3 ||
      monthKey(last.t) < shiftMonth(ms[ms.length - 1].key, -1)
    )
      continue;
    if (
      !list.slice(1).every((e, i) => {
        const gap = (e.t - list[i].t) / 86400000;
        return (
          gap >= 26 &&
          gap <= 35 &&
          monthKey(e.t) === shiftMonth(monthKey(list[i].t), 1)
        );
      })
    )
      continue;
    list.forEach((r) => fixed.add(r));
    recurring.push({ ...last, count: list.length });
  }
  const categories = [...new Set(all.map((e) => e.category))];
  const horizon =
    Array.from({ length: 12 }, (_, i) =>
      shiftMonth(ms.at(-1)!.key, i + 1),
    ).indexOf(target) + 1;
  // Weighted least squares on daily variable costs. Shrink the trend for
  // sparse categories and bound extrapolation beyond the next month.
  const days = sum(ms.map((m) => m.days));
  const x = sum(ms.map((m, i) => m.days * i)) / days;
  const variance = sum(ms.map((m, i) => m.days * (i - x) ** 2));
  const values = categories.map((category) => {
    const amounts = ms.map((m) =>
      sum(
        m.rows
          .filter((r) => r.category === category && !fixed.has(r))
          .map((r) => r.amount),
      ),
    );
    const mean = sum(amounts) / days;
    const slope = sum(amounts.map((a, i) => a * (i - x))) / variance;
    const trend = Math.max(
      -mean * 0.25,
      Math.min(mean * 0.25, slope * (ms.length - 1 + horizon - x) * 0.35),
    );
    const variable = Math.round((mean + trend) * lengthOf(target));
    const committed = sum(
      recurring.filter((r) => r.category === category).map((r) => r.amount),
    );
    return { category, variable, committed, base: variable + committed };
  });
  return { values, recurring };
}

export function predictExpenses(s: State, u: string, ahead = 1) {
  if (!s.prefs[u + "expenseForecast"]) return null;
  const end = monthKey(s.t),
    target = shiftMonth(end, ahead);
  const cutoff = Date.parse(shiftMonth(end, -5) + "-01T00:00:00+05:30");
  const log = s.log.filter((e) => e.u === u && e.t >= cutoff && e.t <= s.t);
  const rows = purchases(log, u, s.t);
  const months = rows.length ? series(rows, end, dom(s.t)) : [];
  if (!enough(months)) return null;
  const { values, recurring } = estimate(months, target);
  // Replay earlier one-month forecasts using only records known at each cutoff.
  const checks = months.flatMap((month, i) => {
    if (i < 3 || month.partial) return [];
    const prior = purchases(
      log,
      u,
      Date.parse(month.key + "-01T00:00:00+05:30") - 1,
    ).filter((r) => monthKey(r.t) >= months[0].key);
    if (!prior.length) return [];
    const last = shiftMonth(month.key, -1);
    const training = series(prior, last, lengthOf(last));
    if (!enough(training)) return [];
    return [{ month, forecast: estimate(training, month.key).values }];
  });
  const predictions = values
    .map((v) => {
      const errors = checks.flatMap((c) => {
        const prior = c.forecast.find((z) => z.category === v.category);
        return prior ? [spent(c.month, v.category) - prior.base] : [];
      });
      const bound = Math.floor(v.variable * 0.15);
      const adjustment = Math.max(
        -bound,
        Math.min(bound, Math.round(sum(errors) / (errors.length + 2))),
      );
      return {
        ...v,
        adjustment,
        amount: v.base + adjustment,
        errors: errors.length,
      };
    })
    .sort((a, b) => b.amount - a.amount);
  const full = months.filter((m) => !m.partial && m.rows.length).length;
  const count = sum(months.map((m) => m.rows.length));
  const confidence =
    ahead > 2 || full < 3 || count < 15
      ? "Low"
      : full >= 5 && ahead === 1 && count >= 40
        ? "Higher"
        : "Moderate";
  return {
    months,
    target,
    predictions,
    recurring,
    total: sum(predictions.map((p) => p.amount)),
    confidence,
    count,
    full,
    checks: checks.length,
  };
}
export function scenario(variable: number, percent: number) {
  return Math.round((variable * Math.max(0, Math.min(100, percent))) / 100);
}
