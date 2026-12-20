"use client";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  ReferenceLine,
} from "recharts";
import { type State, total } from "../data/seedData";
import { money as M, parse } from "../engine/walletEngine";
import {
  monthKey,
  shiftMonth,
  spent,
  predictExpenses,
  scenario,
} from "../engine/expensePredictor";
import { Row, Select, Field } from "../components/ui";

type Budget = { limit?: string; updateLimit: (value: string) => void };
type Props = Budget & { s: State; u: string; allow: (value: boolean) => void };
const label = (key: string, short = false) =>
  new Date(key + "-01T00:00:00Z").toLocaleString("en-IN", {
    month: short ? "short" : "long",
    year: short ? undefined : "numeric",
    timeZone: "UTC",
  });
const change = (diff: number) =>
  diff === 0 ? "Unchanged" : (diff > 0 ? "Up " : "Down ") + M(Math.abs(diff));
function budgetValue(input: string) {
  if (input === "0") return 0;
  try {
    return parse(input);
  } catch {
    return null;
  }
}
export default function ExpensePredictor({
  s,
  u,
  allow,
  limit,
  updateLimit,
}: Props) {
  const [ahead, setAhead] = useState(1);
  const data = useMemo(() => predictExpenses(s, u, ahead), [s, u, ahead]);
  const enabled = s.prefs[u + "expenseForecast"];
  return (
    <div className="expenses">
      <small>
        {u} · Simulated wallet · {label(monthKey(s.t))} · IST
      </small>
      {!enabled ? (
        <section>
          <h3>What might you spend next month?</h3>
          <p>
            Allow this device to analyse up to six calendar months of wallet
            purchases, including dates, categories, merchants and amounts? You
            can turn this off in Compliance &amp; Consent.
          </p>
          <button className="btn" onClick={() => allow(true)}>
            Enable expense predictions
          </button>
        </section>
      ) : (
        <>
          {!data ? (
            <section>
              <h3>More purchase history needed</h3>
              <p>
                We need at least six purchases across three active months
                spanning 60 observed days in the last six calendar months.
                Failed payments, transfers and refunded purchases don’t count.
              </p>
              <p>Forecasts will appear as your wallet history grows.</p>
            </section>
          ) : (
            <Results
              data={data}
              s={s}
              u={u}
              ahead={ahead}
              setAhead={setAhead}
              limit={limit}
              updateLimit={updateLimit}
            />
          )}
          <button className="text" onClick={() => allow(false)}>
            Turn off expense predictions
          </button>
        </>
      )}
    </div>
  );
}
type Forecast = NonNullable<ReturnType<typeof predictExpenses>>;
function Results({
  data,
  s,
  u,
  ahead,
  setAhead,
  limit,
  updateLimit,
}: Budget & {
  data: Forecast;
  s: State;
  u: string;
  ahead: number;
  setAhead: (n: number) => void;
}) {
  const { months, predictions, target, recurring } = data;
  const allocation = s.log.find(
    (e) => e.u === u && e.k === "Funding" && e.name === "Cycle funding",
  )?.d;
  const initial = total(
    Object.fromEntries(
      Object.entries(allocation || {}).filter(
        ([k]) =>
          k !== "Unallocated" &&
          !s.meta[u]?.[k]?.lock &&
          k !== "Emergency" &&
          k !== "Savings",
      ),
    ),
  );
  const input = limit ?? (initial ? String(initial / 100) : "");
  const [filter, select] = useState(""),
    [choice, choose] = useState(""),
    [percent, reduce] = useState(10);
  const category = predictions.find((p) => p.category === filter);
  const value = category?.amount ?? data.total;
  const options = predictions
    .filter((p) => p.variable + p.adjustment > 0)
    .sort((a, b) => b.variable + b.adjustment - (a.variable + a.adjustment));
  const focus = options.find((p) => p.category === choice) ?? options[0];
  const saving = focus
    ? scenario(focus.variable + focus.adjustment, percent)
    : 0;
  const budget = budgetValue(input);
  const keys = Array.from({ length: 6 }, (_, i) =>
    shiftMonth(monthKey(s.t), i + 1),
  );
  const complete = months.filter((m) => !m.partial),
    last = complete.at(-1),
    before = complete.at(-2);
  const bars = [
    ...months.map((m) => ({
      name: label(m.key, true) + (m.partial ? "*" : ""),
      actual: spent(m, category?.category),
      estimate: undefined,
    })),
    { name: label(target, true) + " ↗", estimate: value, actual: undefined },
  ];
  const gap = budget === null ? 0 : data.total - budget;
  const top = options[0],
    flex = top ? top.variable + top.adjustment : 0;
  const cut = Math.min(flex, gap > 0 ? gap : Math.round(flex * 0.1));
  const status = (x: number) =>
    budget === null
      ? ""
      : x === budget
        ? "On budget"
        : M(Math.abs(x - budget)) +
          (x > budget ? " over budget" : " under budget");
  return (
    <>
      <Select
        title="Prediction month"
        value={label(target)}
        list={keys.map((k) => label(k))}
        set={(v) => setAhead(keys.findIndex((k) => label(k) === v) + 1)}
      />
      <section className="expenseHero">
        <small>Estimated expenses · {label(target)}</small>
        <h2>{M(data.total)}</h2>
        {last && (
          <p>
            You spent {M(spent(last))} in {label(last.key)}. The{" "}
            {label(target, true)} estimate includes{" "}
            {M(recurring.reduce((amount, r) => amount + r.amount, 0))} in likely
            recurring payments.
          </p>
        )}
        <strong>{data.confidence} confidence</strong>
        <p>
          {data.count} purchases · {data.full} complete active months.{" "}
          {ahead > 2 ? "Longer horizons are less reliable. " : ""}Estimates can
          change. Confidence reflects coverage and lead time, not a probability.
        </p>
      </section>
      <section>
        <h3>Monthly budget</h3>
        <Field title="Spending limit (₹)" value={input} set={updateLimit} />
        <small>
          {initial
            ? "Starts with the cycle’s spending pockets, excluding locked funds. "
            : ""}
          Applies to all forecast months until reload or reset. No money moves.
        </small>
        <div role="status" className={gap > 0 ? "expenseWarn" : "expenseOk"}>
          {budget === null
            ? "Enter a valid monthly amount in rupees."
            : status(data.total)}
        </div>
        {top && cut > 0 && (
          <p>
            {gap > 0 ? "To narrow the gap, try" : "You could save by"} cutting{" "}
            {top.category} by {M(cut)}. It has the largest predicted spend
            outside recurring charges.{" "}
            {gap > cut &&
              "You’d still need to trim " + M(gap - cut) + " elsewhere."}
          </p>
        )}
      </section>
      <section>
        <h3>Spending over time</h3>
        <Select
          title="Compare category"
          list={["All categories", ...predictions.map((p) => p.category)]}
          value={category?.category ?? "All categories"}
          set={(v) => select(v === "All categories" ? "" : v)}
        />
        <Row a={category?.category ?? "All categories"} b={M(value)} />
        <div style={{ height: 184, width: "100%" }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart
              data={bars}
              margin={{ top: 18, left: 0, right: 0, bottom: 0 }}
              barCategoryGap="18%"
            >
              <XAxis
                dataKey="name"
                interval={0}
                fontSize={11}
                tick={{ fill: "var(--sub)" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "var(--tint)" }}
                contentStyle={{ background: "var(--card)", borderRadius: 12 }}
                formatter={(v) => M(Number(v))}
              />
              <Bar
                dataKey="actual"
                name="Recorded"
                fill="#038fbd"
                stackId="month"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="estimate"
                name="Estimate"
                fill="#9565ea"
                stackId="month"
                radius={[6, 6, 0, 0]}
              />
              {!category && budget !== null && (
                <ReferenceLine
                  y={budget}
                  ifOverflow="extendDomain"
                  stroke="var(--ink)"
                  strokeDasharray="4 4"
                  label={{
                    value: "Budget",
                    position: "insideTopLeft",
                    fill: "var(--ink)",
                    fontSize: 11,
                  }}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <small>
          Blue shows purchases. Purple shows the estimate. * Partial month.
        </small>
        {last && before && (
          <p>
            {label(last.key)} ·{" "}
            {change(
              spent(last, category?.category) -
                spent(before, category?.category),
            )}{" "}
            from {label(before.key)}.
          </p>
        )}
        {last && (
          <p>
            {label(target)} estimate ·{" "}
            {change(value - spent(last, category?.category))} from{" "}
            {label(last.key)}.
          </p>
        )}
        <details>
          <summary>Monthly amounts</summary>
          {months.map((m) => (
            <Row
              key={m.key}
              a={label(m.key) + (m.partial ? " *" : "")}
              b={M(spent(m, category?.category))}
            />
          ))}
        </details>
      </section>
      <section>
        <h3>Where the money may go</h3>
        <small>
          Choose a category to see its forecast and compare months above.
        </small>
        {predictions.map((p) => (
          <div key={p.category}>
            <button
              className="expenseBar"
              aria-expanded={filter === p.category}
              onClick={() => select(filter === p.category ? "" : p.category)}
            >
              <Row a={p.category} b={M(p.amount)} />
              <span>
                <i
                  style={{
                    width: (100 * p.amount) / Math.max(1, data.total) + "%",
                  }}
                />
              </span>
            </button>
            {filter === p.category && (
              <p>
                {M(p.committed)} in likely repeats plus {M(p.variable)} from
                your daily spending trend.{" "}
                {p.errors
                  ? "Past forecast correction " +
                    (p.adjustment < 0 ? "−" : "+") +
                    M(Math.abs(p.adjustment)) +
                    "."
                  : "No prior error adjustment yet."}{" "}
                {last &&
                  change(p.amount - spent(last, p.category)) +
                    " from " +
                    label(last.key) +
                    "."}
              </p>
            )}
          </div>
        ))}
      </section>
      <section>
        <h3>Likely monthly payments</h3>
        {recurring.length ? (
          recurring.map((r) => (
            <Row
              key={r.name + ":" + r.amount}
              a={r.name + " · " + r.count + " times"}
              b={M(r.amount)}
            />
          ))
        ) : (
          <p>No consistent monthly charge found.</p>
        )}
        <small>
          Same merchant and amount at least three times, 26–35 days apart.
          Counted once per forecast month.
        </small>
      </section>
      {focus && (
        <section>
          <h3>What if I spent less?</h3>
          <Select
            title="Reduce spending in"
            value={focus.category}
            set={choose}
            list={options.map((p) => p.category)}
          />
          <label>
            Cut variable spending by {percent}%
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={percent}
              onChange={(e) => reduce(Number(e.target.value))}
            />
          </label>
          <Row a="Potential savings" b={M(saving)} />
          <Row a="New monthly estimate" b={M(data.total - saving)} />
          <strong aria-live="polite">{status(data.total - saving)}</strong>
          <small>Recurring payments stay unchanged.</small>
          <button className="text" onClick={() => reduce(0)}>
            Reset reduction
          </button>
        </section>
      )}
      <section>
        <details>
          <summary>How the model learns</summary>
          <p>
            We use the last six calendar months where available. We separate
            regular payments, then fit a line to daily spending by category,
            weighting each month by days observed. The trend can change the
            average by up to 25%. We scale it to the days in {label(target)}.
          </p>
          <p>
            {data.checks
              ? "We replayed " +
                data.checks +
                " completed month(s) using only earlier purchases. Part of each category’s average forecast error adjusts the estimate, capped at 15% of its variable spend."
              : "Once a later month closes after enough history, we’ll replay the forecast and use the errors to adjust future estimates."}
          </p>
          <p>
            Only recorded purchases in this wallet count. Missing months after
            the first purchase count as no recorded spend. Unrecorded expenses
            and new subscriptions can change the outcome.
          </p>
        </details>
      </section>
    </>
  );
}
