import { expect, test } from "vitest";
import { seed, day } from "../src/data/seedData";
import {
  predictExpenses,
  monthKey,
  scenario,
  spent,
} from "../src/engine/expensePredictor";
const u = "Arjun";
function wallet() {
  const s = seed();
  s.prefs[u + "expenseForecast"] = true;
  return s;
}
test("consent and data sufficiency are personal", () => {
  const s = wallet();
  expect(predictExpenses(seed(), u)).toBeNull();
  expect(predictExpenses(s, "Priya")).toBeNull();
  s.log = s.log.filter((e) => e.u !== u || e.t > s.t - 50 * day);
  expect(predictExpenses(s, u)).toBeNull();
});
test("uses IST dates, partial months, real recurring amounts and integer paise", () => {
  const s = wallet(),
    p = predictExpenses(s, u)!;
  expect(monthKey(Date.parse("2026-12-31T19:00:00Z"))).toBe("2027-01");
  expect(p.target).toBe("2027-01");
  expect(p.months.at(-1)?.days).toBe(16);
  expect(p.count).toBe(90);
  expect(p.recurring.map((r) => r.name)).toEqual(
    expect.arrayContaining(["Music Plus", "Mobile plan", "Study pass"]),
  );
  expect(p.predictions.find((r) => r.category === "Bills")?.amount).toBe(29900);
  expect(p.total).toBe(p.predictions.reduce((a, r) => a + r.amount, 0));
  expect(
    p.predictions.every(
      (r) => Number.isSafeInteger(r.amount) && r.amount >= r.committed,
    ),
  ).toBe(true);
  expect(predictExpenses(s, u, 2)!.total).not.toBe(p.total);
  expect(scenario(12345, 50)).toBe(6173);
});
test("payments refresh the estimate, failed, refunded, future and other wallets don't", () => {
  const s = wallet(),
    before = predictExpenses(s, u)!;
  const purchase = {
    ...s.log[0],
    u,
    t: s.t,
    k: "Pay",
    id: "paid",
    category: "Food",
    principal: -25000,
    amount: 25000,
    name: "Cafe",
  };
  s.log.push(purchase);
  const after = predictExpenses(s, u)!;
  expect(after.total).toBeGreaterThan(before.total);
  expect(spent(after.months.at(-1)!) - spent(before.months.at(-1)!)).toBe(
    25000,
  );
  s.log.push(
    { ...purchase, id: "back", k: "Refund", ref: "paid" },
    { ...purchase, id: "fail", k: "Fail" },
    { ...purchase, id: "future", t: s.t + day },
    { ...purchase, id: "other", u: "Priya" },
  );
  expect(predictExpenses(s, u)).toEqual(before);
});
test("replays only earlier history and bounds category corrections", () => {
  const s = wallet();
  s.log = Array.from({ length: 210 }, (_, i) => ({
    ...s.log[0],
    id: String(i),
    name: "Other",
    category: "Food",
    u,
    t: s.t - i * day,
    k: "Pay",
    principal: i < 46 ? -20000 : -10000,
  }));
  const p = predictExpenses(s, u)!;
  expect(p.months).toHaveLength(6);
  expect(p.checks).toBe(2);
  expect(p.predictions[0].adjustment).toBeGreaterThan(0);
  expect(p.predictions[0].adjustment).toBeLessThanOrEqual(
    p.predictions[0].variable * 0.15,
  );
});
