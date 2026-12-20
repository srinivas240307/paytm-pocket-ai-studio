import { test, expect } from "vitest";
import { seed } from "../src/data/seedData";
import { decisionContext, simulate } from "../src/engine/decision";
const demo = () => decisionContext(seed(), "Arjun");
const plan = {
  price: 250000,
  when: "2026-12-16",
  income: 1000000,
  extra: 0,
  due: 0,
  manual: { essential: 400000, flexible: 200000 },
};
test("protects reserves, separates current wallet from next income and never gives false wait advice", () => {
  const c = demo(),
    r = simulate(c, plan)!;
  expect(c.opening).toBe(700000);
  expect(c.emergency).toBe(200000);
  expect(c.savings).toBe(100000);
  expect(r.rows.map((x) => x.after)).toEqual([
    450000, 850000, 1250000, 1650000,
  ]);
  expect(r.rows.at(-1)?.saved).toBe(1050000);
  expect(r.wait).toBeUndefined();
  expect(r.risk).toBeUndefined();
});
test("one future payment and no leakage into earlier balances", () => {
  const r = simulate(demo(), { ...plan, when: "2027-02-28" })!;
  expect(r.rows.map((x) => x.base - x.after)).toEqual([0, 0, 250000, 250000]);
  expect(r.rows.map((x) => x.charge)).toEqual([0, 0, 250000, 0]);
});
test("wait only until all following months stay solvent", () => {
  const c = demo(),
    r = simulate(c, { ...plan, price: 850000 })!;
  expect(r.shortfall).toBe(150000);
  expect(r.wait?.key).toBe("2027-01");
  expect(r.risk?.key).toBe("2026-12");
  const loss = simulate(c, { ...plan, income: 0 })!;
  expect(loss.baselineGap).toBe(1100000);
  expect(loss.capacity).toBe(0);
  expect(loss.wait).toBeUndefined();
});
test("rejects invalid dates, fractional paise and missing manual costs", () => {
  const c = demo();
  for (const when of ["2026-12-15", "2027-02-29", "2027-04-01", ""])
    expect(simulate(c, { ...plan, when })).toBeNull();
  for (const price of [0, -5, NaN, 2.3])
    expect(simulate(c, { ...plan, price })).toBeNull();
  expect(simulate(c, { ...plan, manual: undefined })).toBeNull();
});
test("model matches expense forecasts and uses reserved bills only once", () => {
  const s = seed();
  s.prefs.ArjunexpenseForecast = true;
  const c = decisionContext(s, "Arjun"),
    r = simulate(c, plan)!;
  expect(r.manual).toBe(false);
  expect(r.rows.slice(1).map((x) => x.cost)).toEqual(
    c.forecasts.map((f) => f!.total),
  );
  expect(
    c.forecasts[0]?.predictions.some((p) => p.category === "Education"),
  ).toBe(true);
  const reserved = {
    ...c,
    opening: c.opening - 29900,
    reserves: { "Bill · Mobile plan": 29900 },
  };
  const paid = simulate(reserved, plan)!;
  expect(paid.rows.map((x) => x.covered)).toEqual([0, 29900, 0, 0]);
  expect(paid.rows.at(-1)?.after).toBe(r.rows.at(-1)?.after);
  expect(reserved.reserves["Bill · Mobile plan"]).toBe(29900);
});
test("insufficient history requires manual inputs", () => {
  const s = seed();
  s.prefs.ArjunexpenseForecast = true;
  s.log = s.log.filter((e) => e.k !== "History");
  const c = decisionContext(s, "Arjun");
  expect(simulate(c, { ...plan, manual: undefined })).toBeNull();
  expect(simulate(c, plan)?.manual).toBe(true);
});
