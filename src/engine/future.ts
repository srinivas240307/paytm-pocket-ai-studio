import { type State } from "../data/seedData";
import { type decisionContext, projectPeriods, type Plan } from "./decision";
import { shiftMonth, spent } from "./expensePredictor";
type Context = ReturnType<typeof decisionContext>;
type Forecast = NonNullable<Context["forecasts"][number]>;
export type Goal = State["goals"][number];
export type Changes = {
  delay: number;
  loss: number;
  emergency: number;
  growth: number;
  extraSave: number;
  save: number;
  budget: number;
  cancel: string[];
  manualCancel: number;
  goal?: Goal;
};
export function spendingChanges(f: Forecast) {
  const [prior, current] = f.months.filter((m) => !m.partial).slice(-2);
  if (!prior || !current) return null;
  function bucket(r: (typeof prior.rows)[number]) {
    if (r.name === "Local Kirana Store") return "Groceries";
    if (/vegetable|fruit|produce/i.test(r.name)) return "Fruit & vegetables";
    if (/petrol|fuel|diesel/i.test(r.name)) return "Fuel";
    if (/electricity|utility|water bill/i.test(r.name)) return "Utilities";
    if (/household/i.test(r.name)) return "Household essentials";
    return r.category;
  }
  const categories = [...new Set([...prior.rows, ...current.rows].map(bucket))];
  const rows = categories
    .map((category) => {
      const get = (m: typeof prior) => {
        const items = m.rows.filter((r) => bucket(r) === category);
        const sum = items.reduce((n, r) => n + r.amount, 0);
        return {
          sum,
          count: items.length,
          average: items.length ? Math.round(sum / items.length) : 0,
          shops: [...new Set(items.map((r) => r.name))],
        };
      };
      const a = get(prior),
        b = get(current);
      return {
        category,
        a,
        b,
        delta: b.sum - a.sum,
        percent: a.sum
          ? Math.round(((b.sum - a.sum) * 1000) / a.sum) / 10
          : null,
        newShops: b.shops.filter((k) => !a.shops.includes(k)),
      };
    })
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  return { prior: prior.key, current: current.key, rows };
}
export const repeatId = (r: { name: string; amount: number }) =>
  JSON.stringify([r.name, r.amount]);
export function future(c: Context, p: Plan, x: Changes) {
  const f = c.forecasts[0];
  if (!f && !p.manual) return null;
  const values = [
    p.price,
    p.income,
    p.due,
    p.extra,
    ...Object.values(p.manual || {}),
    x.emergency,
    x.extraSave,
    x.save,
    x.budget,
    x.manualCancel,
  ];
  if (
    values.some(
      (v) =>
        !Number.isSafeInteger(v) || v < 0 || v > Number.MAX_SAFE_INTEGER / 1000,
    ) ||
    ![x.delay, x.loss, x.growth].every(Number.isInteger) ||
    x.delay < 0 ||
    x.delay > 27 ||
    x.loss < 0 ||
    x.loss > 100 ||
    x.growth < 0 ||
    x.growth > 100 ||
    (p.price &&
      (p.when < c.today ||
        p.when > c.end ||
        !Number.isFinite(Date.parse(p.when)) ||
        new Date(p.when).toISOString().slice(0, 10) !== p.when)) ||
    (!f && x.manualCancel > (p.manual?.flexible ?? 0))
  )
    return null;
  const periods = projectPeriods(c, p);
  const reserveUse = Math.min(c.emergency, x.emergency);
  const elapsed = f ? spent(f.months.at(-1)!) : null;
  const purchaseMonth = p.when.slice(0, 7);
  const goal = x.goal;
  function run(changed: boolean, buy = purchaseMonth) {
    let available = c.opening,
      saved = c.savings,
      progress = goal?.saved ?? 0;
    return periods.map((r, i) => {
      const modify = i > 0 && changed;
      const forecast = c.forecasts[Math.max(0, i - 1)];
      const stopped =
        modify && forecast
          ? forecast.recurring.filter((q) => x.cancel.includes(repeatId(q)))
          : [];
      const cancelled = modify
        ? forecast
          ? stopped.reduce((n, q) => n + q.amount, 0)
          : x.manualCancel
        : 0;
      // Money locked for a cancelled bill remains protected, never freed implicitly.
      const lostCover =
        i === 1
          ? stopped
              .filter(
                (q) =>
                  new Date(q.t + 19800000).toISOString().slice(0, 7) ===
                  c.current,
              )
              .reduce(
                (n, q) =>
                  n + Math.min(q.amount, c.reserves["Bill · " + q.name] || 0),
                0,
              )
          : 0;
      const covered = Math.max(0, r.covered - lostCover);
      const income = modify
        ? Math.round((r.income * (100 - x.loss)) / 100)
        : r.income;
      const essential = Math.round(
        ((r.essential - (forecast ? cancelled : 0)) *
          (modify ? 100 + x.growth : 100)) /
          100,
      );
      const flexible = Math.round(
        ((r.flexible - (forecast ? 0 : cancelled)) *
          (modify ? 100 + x.growth : 100)) /
          100,
      );
      const purchase = changed && r.key === buy ? p.price : 0;
      const shock = !i && changed ? x.emergency : 0;
      const fromReserve = shock ? reserveUse : 0;
      const expenses = essential + flexible + purchase + shock;
      const cost = expenses - covered - fromReserve;
      const days =
        new Date(shiftMonth(r.key, 1) + "-01").getTime() / 86400000 -
        new Date(r.key + "-01").getTime() / 86400000;
      const delay = modify && i === 1 && income ? x.delay : 0;
      const bridge = delay
        ? Math.max(
            0,
            Math.ceil(((essential + flexible - covered) * delay) / days) +
              (Number(p.when.slice(-2)) <= delay ? purchase : 0) -
              available,
          )
        : 0;
      const essentialGap = Math.max(
        0,
        essential +
          purchase +
          shock -
          covered -
          fromReserve -
          income -
          available,
      );
      available += income - cost;
      const planned = i ? x.save + (modify ? x.extraSave : 0) : 0;
      const deposit = Math.min(planned, Math.max(0, available));
      saved += deposit;
      available -= deposit;
      if (goal) progress = Math.min(goal.target, progress + deposit);
      const over = i
        ? Math.max(0, expenses - x.budget)
        : elapsed === null
          ? null
          : Math.max(0, expenses + elapsed - x.budget);
      return {
        key: r.key,
        available,
        saved,
        deposit,
        progress,
        expenses,
        income,
        over,
        essentialGap,
        bridge,
        planned,
        covered,
        fromReserve,
        flow: income - cost,
        confidence: r.confidence,
        flexible,
        cancelled,
        purchase,
        essential,
      };
    });
  }
  const a = run(false),
    b = run(true);
  const min = Math.min(...b.map((r) => r.available));
  const missed = b.find((r) => r.deposit < r.planned);
  const late = goal
    ? b.find((r) => r.key >= goal.date.slice(0, 7) && r.progress < goal.target)
    : undefined;
  const wait =
    p.price && min < 0 && !x.delay
      ? b.find(
          (r) =>
            r.key > purchaseMonth &&
            run(true, r.key).every(
              (z) => z.available >= 0 && z.planned === z.deposit,
            ),
        )
      : undefined;
  return {
    a,
    b,
    missed,
    late,
    wait,
    min,
    reserveUse,
    elapsed,
    remaining: c.emergency - reserveUse,
  };
}
