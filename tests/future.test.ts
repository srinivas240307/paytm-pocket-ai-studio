import { test, expect } from "vitest";
import { seed } from "../src/data/seedData";
import { decisionContext } from "../src/engine/decision";
import { future, spendingChanges, repeatId } from "../src/engine/future";
const manual = decisionContext(seed(), "Arjun");
const p = {
  price: 0,
  income: 1000000,
  due: 0,
  when: manual.today,
  extra: 0,
  manual: { essential: 400000, flexible: 200000 },
};
const x = {
  delay: 0,
  loss: 0,
  emergency: 0,
  growth: 0,
  extraSave: 0,
  save: 0,
  budget: 700000,
  cancel: [],
  manualCancel: 0,
};
function model(h: 1 | 3 | 6 | 12 = 3) {
  const s = seed();
  s.prefs.ArjunexpenseForecast = true;
  return decisionContext(s, "Arjun", h);
}
test("all horizons run the shared estimator and baseline equals an unchanged proposal", () => {
  for (const h of [1, 3, 6, 12] as const) {
    const c = model(h),
      r = future(c, p, x)!;
    expect(r.a.length).toBe(h + 1);
    expect(r.a).toEqual(r.b);
    expect(r.b.at(-1)?.key).toBe(c.end.slice(0, 7));
    expect(r.a.slice(1).map((z) => z.expenses)).toEqual(
      c.forecasts.map((z) => z!.total),
    );
  }
});
test("payday delay creates a temporary gap, no missing salary", () => {
  const r = future(manual, { ...p, due: 600000 }, { ...x, delay: 15 })!;
  expect(r.b[1].bridge).toBe(Math.ceil((600000 * 15) / 31) - 100000);
  expect(r.b[1].available).toBe(r.a[1].available);
  expect(r.b[2].bridge).toBe(0);
});
test("one-time shock, reserve use, combined salary, subscriptions, costs and transfers", () => {
  const r = future(manual, p, {
    ...x,
    emergency: 250000,
    loss: 20,
    growth: 15,
    manualCancel: 100000,
    extraSave: 200000,
  })!;
  expect(r.remaining).toBe(0);
  expect(r.b[0].available).toBe(650000);
  expect(r.b[1].income).toBe(800000);
  expect(r.b[1].expenses).toBe(575000);
  expect(r.b[1].available).toBe(675000);
  expect(r.b[3].saved).toBe(700000);
  expect(r.a[1].available).toBe(1100000);
});
test("large purchase affects savings without taking emergency funds, flags goal miss and tests waiting", () => {
  const r = future(
    manual,
    { ...p, price: 1100000 },
    {
      ...x,
      save: 150000,
      goal: {
        u: "Arjun",
        name: "Trip",
        date: "2027-01-30",
        target: 150000,
        saved: 0,
      },
    },
  )!;
  expect(r.b[0].available).toBe(-400000);
  expect(r.remaining).toBe(manual.emergency);
  expect(r.b[1].deposit).toBe(0);
  expect(r.a[1].progress).toBe(150000);
  expect(r.late?.key).toBe("2027-01");
  expect(r.wait?.key).toBe("2027-02");
});
test("recurring expense stops from next month without releasing protected bill", () => {
  const c = model(),
    r = c.forecasts[0]!.recurring.find((z) => z.name === "Mobile plan")!;
  const result = future(
    { ...c, reserves: { "Bill · Mobile plan": r.amount } },
    p,
    { ...x, cancel: [repeatId(r)] },
  )!;
  expect(result.a[1].expenses - result.b[1].expenses).toBe(29900);
  expect(result.b[1].available).toBe(result.a[1].available);
  expect(result.b[2].available - result.a[2].available).toBe(29900);
});
test("grocery comparison measures receipts and frequency, skips partial months", () => {
  const f = model().forecasts[0]!;
  const item = {
    category: "Food",
    name: "Local Kirana Store",
    amount: 250000,
    t: 0,
  };
  const t = spendingChanges({
    ...f,
    months: f.months.map((m, i) => ({
      ...m,
      rows:
        i === 1
          ? [item]
          : [
              { ...item, amount: 155000 },
              { ...item, amount: 155000 },
            ],
    })),
  })!;
  expect(t.rows[0]).toMatchObject({
    category: "Groceries",
    percent: 24,
    a: { count: 1 },
    b: { count: 2, average: 155000 },
  });
  expect(t.current).toBe("2026-11");
});
test("missing estimates and impossible inputs are never simulated", () => {
  expect(future(manual, { ...p, manual: undefined }, x)).toBeNull();
  expect(future(manual, p, { ...x, manualCancel: 220000 })).toBeNull();
  expect(
    future(manual, { ...p, price: 100, when: "2027-04-01" }, x),
  ).toBeNull();
  expect(future(manual, p, { ...x, loss: 101 })).toBeNull();
});
