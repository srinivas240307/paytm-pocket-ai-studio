"use client";
import { useMemo, useState } from "react";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  ReferenceLine,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { type State } from "../data/seedData";
import { decisionContext } from "../engine/decision";
import { future, repeatId, spendingChanges } from "../engine/future";
import { money, parse } from "../engine/walletEngine";
import { Row, Select, Field } from "../components/ui";
const M = (x: number) => (x < 0 ? "−" : "") + money(Math.abs(x));
const label = (key: string) =>
  new Date(key + "-01").toLocaleString("en-IN", {
    timeZone: "UTC",
    month: "short",
    year: "2-digit",
  });
const value = (s: string) => {
  if (/^0(\.0{1,2})?$/.test(s)) return 0;
  try {
    return parse(s);
  } catch {
    return NaN;
  }
};
type Props = { s: State; u: string; limit?: string; allow: () => void };
const metrics = {
  available: "Available balance",
  expenses: "Monthly expenses",
  deposit: "Monthly savings",
  saved: "Total savings",
  progress: "Goal progress",
  income: "Monthly income",
};
type Metric = keyof typeof metrics;

function Spending({ trend }: { trend: ReturnType<typeof spendingChanges> }) {
  const [choice, select] = useState("");
  if (!trend)
    return (
      <p>
        Two complete months of purchase history are needed for this comparison.
      </p>
    );
  const r = trend.rows.find((t) => t.category === choice) ?? trend.rows[0];
  if (!r) return <p>No recorded purchases in the last two complete months.</p>;
  return (
    <>
      <Select
        title="Spending category"
        list={trend.rows.map((r) => r.category)}
        value={r.category}
        set={select}
      />
      <p>
        <b>{r.category}</b> spending{" "}
        {r.delta === 0
          ? "stayed flat"
          : (r.delta > 0 ? "increased" : "decreased") +
            " by " +
            (r.percent === null ? M(r.delta) : Math.abs(r.percent) + "%")}{" "}
        from {label(trend.prior)} to {label(trend.current)}.
      </p>
      <table>
        <thead>
          <tr>
            <th>Recorded</th>
            <th>{label(trend.prior)}</th>
            <th>{label(trend.current)}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Spending</th>
            <td>{M(r.a.sum)}</td>
            <td>{M(r.b.sum)}</td>
          </tr>
          <tr>
            <th>Purchases</th>
            <td>{r.a.count}</td>
            <td>{r.b.count}</td>
          </tr>
          <tr>
            <th>Avg. receipt</th>
            <td>{r.a.count ? M(r.a.average) : "—"}</td>
            <td>{r.b.count ? M(r.b.average) : "—"}</td>
          </tr>
        </tbody>
      </table>
      <p>
        {r.a.count === r.b.count
          ? "Purchase frequency was unchanged."
          : r.b.count > r.a.count
            ? "You made more purchases."
            : "You made fewer purchases."}{" "}
        {!!r.a.count &&
          !!r.b.count &&
          r.b.average !== r.a.average &&
          "Average receipt size " +
            (r.b.average > r.a.average ? "rose" : "fell") +
            " by " +
            M(Math.abs(r.b.average - r.a.average)) +
            "."}{" "}
        {r.newShops.length > 0 &&
          "New to this comparison: " + r.newShops.join(", ") + "."}
      </p>
      <small>
        Personal spending only. Receipts lack unit prices and quantities, so
        they cannot confirm market inflation. Kirana purchases are grouped as
        groceries.
      </small>
    </>
  );
}

export default function Future({ s, u, limit, allow }: Props) {
  const [h, setH] = useState<1 | 3 | 6 | 12>(3),
    [index, setIndex] = useState(-1);
  const c = useMemo(() => decisionContext(s, u, h), [s, u, h]),
    f = c.forecasts[0];
  const [inputs, edit] = useState<Record<string, string>>({ goalDate: c.end });
  const [cancel, toggle] = useState<string[]>([]),
    [metric, setMetric] = useState<Metric>("available");
  const [goalIndex, choose] = useState(0);
  const goals = s.goals.filter((g) => g.u === u && g.saved < g.target);
  const allocation = s.log.find(
    (e) => e.u === u && e.k === "Funding" && e.name === "Cycle funding",
  )?.d;
  const budget = Object.entries(allocation || {}).reduce(
    (a, [k, v]) =>
      a +
      (k === "Unallocated" ||
      k === "Emergency" ||
      k === "Savings" ||
      s.meta[u]?.[k]?.lock
        ? 0
        : v),
    0,
  );
  const defaults: Record<string, string> = {
    when: c.today,
    budget: limit ?? (budget ? String(budget / 100) : ""),
    goalDate: c.end,
  };
  const str = (k: string) => inputs[k] ?? defaults[k] ?? "";
  const set = (k: string, v: string) => edit((t) => ({ ...t, [k]: v }));
  const amount = (k: string, required = false) =>
    value(str(k) || (required ? "" : "0"));
  const field = (k: string, title: string, required = false) => (
    <label>
      {title} (₹)
      <input
        inputMode="decimal"
        value={str(k)}
        placeholder={required ? "Required" : "0"}
        onChange={(e) => set(k, e.target.value)}
      />
    </label>
  );
  const slider = (k: string, title: string, max: number) => (
    <label>
      {title} · {str(k) || 0}
      {k === "delay" ? " days" : "%"}
      <input
        type="range"
        min={0}
        max={max}
        value={str(k) || 0}
        onChange={(e) => set(k, e.target.value)}
      />
    </label>
  );
  const goal =
    goals[goalIndex] ??
    (amount("target") > 0
      ? {
          name: str("goalName") || "Savings goal",
          saved: amount("progress"),
          target: amount("target"),
          date: str("goalDate"),
          u,
        }
      : undefined);
  const invalidGoal =
    !goals[goalIndex] &&
    (!Number.isFinite(amount("target")) ||
      !Number.isFinite(amount("progress")) ||
      amount("progress") > amount("target") ||
      (!!goal && goal.date < c.today));
  const p = {
    price: amount("purchase"),
    when: str("when"),
    income: amount("income", true),
    due: amount(f ? "due" : "manualDue", !f),
    extra: f ? amount("extra") : 0,
    manual: f
      ? undefined
      : {
          essential: amount("essential", true),
          flexible: amount("flexible", true),
        },
  };
  const x = {
    budget: amount("budget", true),
    loss: Number(str("loss")),
    delay: Number(str("delay")),
    growth: Number(str("growth")),
    save: amount("save"),
    extraSave: amount("extraSave"),
    emergency: amount("shock"),
    manualCancel: f ? 0 : amount("cancel"),
    cancel,
    goal,
  };
  const result = invalidGoal ? null : future(c, p, x);
  const trend = f ? spendingChanges(f) : null;
  const i = index < 0 ? h : Math.min(h, index),
    a = result?.a[i],
    b = result?.b[i];
  const risk = result?.b.find((r) => r.essentialGap > 0),
    over = result?.b.find((r) => r.over),
    negative = result?.b.slice(1).find((r) => r.flow < 0);
  const bridge = result?.b[1].bridge;
  const selected = metric === "progress" && !goal ? "available" : metric;
  const rows = result?.a.map((r, j) => ({
    month: label(r.key),
    current: r[selected],
    proposed: result.b[j][selected],
  }));
  const rising = trend?.rows.find((t) => t.delta > 0 && t.a.count > 0);
  return (
    <div className="decision expenses future">
      <small>
        {u} · Simulated wallet · {c.today} IST
      </small>
      <section className="expenseHero">
        <h3>Financial Overview</h3>
        <small>Available after protected funds and bills</small>
        <h2>{M(c.opening)}</h2>
        <Row a="Wallet balance" b={M(c.wallet)} />
        <Row a="Savings" b={M(c.savings)} />
        <Row a="Emergency funds" b={M(c.emergency)} />
        <Row
          a="Other locked funds and bills"
          b={M(c.wallet - c.opening - c.emergency - c.savings)}
        />
      </section>
      <section>
        <h3>Current plan</h3>
        {f ? (
          <>
            <p>
              {f.count} recorded purchases · {f.months.length} months including
              partial months. Next month’s estimated costs are{" "}
              <b>{M(f.total)}</b> before extras.
            </p>
            <details>
              <summary>How expenses are estimated</summary>
              {f.predictions.map((q) => (
                <Row key={q.category} a={q.category} b={M(q.amount)} />
              ))}
              <p>
                We project daily spending trends from up to six months, weight
                by days observed and add recurring charges once. Earlier
                forecast errors adjust estimates when available. Longer
                forecasts are less reliable.
              </p>
            </details>
          </>
        ) : (
          <>
            <p>
              {s.prefs[u + "expenseForecast"]
                ? "Too little history. Six purchases across three active months and 60 days are needed."
                : "Forecasting is off. Allow local analysis of up to six months of purchase dates, merchants, categories and amounts, or enter estimates."}
            </p>
            {!s.prefs[u + "expenseForecast"] && (
              <button className="btn" onClick={allow}>
                Enable expense predictions
              </button>
            )}
            <small>Manual estimates only</small>
          </>
        )}
        {field("income", "Expected monthly take-home income", true)}
        {field("budget", "Monthly spending budget", true)}
        <small>
          Budget starts from your predictor limit or initial spending pockets if
          available. Edit for this simulation. Empty optional fields count as
          zero.
        </small>
        {f ? (
          <>
            {field("extra", "Extra monthly commitments")}
            {field("due", "Extra costs still due this month")}
          </>
        ) : (
          <>
            {field("essential", "Monthly essential expenses", true)}
            {field("flexible", "Monthly discretionary expenses", true)}
            {field("manualDue", "Remaining expenses this month", true)}
          </>
        )}
        <small>
          Include rent, utilities and commitments outside the estimate. Exclude
          costs already covered by locked funds.
        </small>
        {field("save", "Usual monthly savings transfer")}
        <details open={!!goals.length}>
          <summary>
            Financial goal {goal ? "· " + goal.name : "· optional"}
          </summary>
          {goals.length ? (
            <label>
              Goal
              <select
                value={goalIndex}
                onChange={(e) => choose(Number(e.target.value))}
              >
                {goals.map((g, j) => (
                  <option key={j} value={j}>
                    {g.name} · {g.date}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <>
              <Field
                title="Goal name"
                value={str("goalName")}
                set={(v) => set("goalName", v)}
              />
              {field("target", "Goal target")}
              {field("progress", "Already saved for this goal")}
              <Field
                title="Goal deadline"
                type="date"
                value={str("goalDate")}
                set={(v) => set("goalDate", v)}
              />
            </>
          )}
          {goal && (
            <Row
              a={"Saved by today · due " + goal.date}
              b={M(goal.saved) + " / " + M(goal.target)}
            />
          )}
          <small>
            New savings transfers go toward the selected goal first. Progress is
            checked at the end of the deadline month.
          </small>
        </details>
      </section>
      <section>
        <h3>What If I Buy Something?</h3>
        <Field
          title="Purchase name"
          value={str("name")}
          set={(v) => set("name", v)}
        />
        {field("purchase", "Purchase amount")}
        <label>
          Purchase date
          <input
            type="date"
            min={c.today}
            max={c.end}
            value={p.when}
            onChange={(e) => set("when", e.target.value)}
          />
        </label>
        <button
          className="text"
          onClick={() =>
            edit((t) => ({
              ...t,
              purchase: "40000",
              name: "Laptop",
              when: c.today,
            }))
          }
        >
          Try a ₹40,000 laptop
        </button>
        {p.price > 0 && (
          <Row
            a={
              p.when === c.today
                ? "Available after purchase"
                : "Available today before future purchase"
            }
            b={M(c.opening - (p.when === c.today ? p.price : 0))}
          />
        )}
        <small>
          One payment on the selected date. Existing savings stay protected.
        </small>
      </section>
      <section>
        <h3>Personal Inflation Detector</h3>
        {!f && !s.prefs[u + "expenseForecast"] ? (
          <p>Enable expense predictions to compare recorded purchases.</p>
        ) : (
          <Spending trend={trend} />
        )}
      </section>
      <section>
        <h3>What-If Scenario Simulator</h3>
        <small>Combine changes below. Only the proposed plan changes.</small>
        {result && (
          <div
            role="status"
            className={result.min < 0 ? "expenseWarn" : "expenseOk"}
          >
            {label(result.b[h].key)} available · {M(result.b[h].available)} (
            {M(result.b[h].available - result.a[h].available)} vs current)
          </div>
        )}
        {slider("delay", "Delay next salary", 27)}
        {result && x.delay > 0 && (
          <small>
            {!result.b[1].income
              ? "No next salary to delay."
              : bridge
                ? "Projected pre-payday gap of " + M(bridge)
                : "Costs before payday appear covered. Month-end income is unchanged."}
          </small>
        )}
        {slider("loss", "Monthly income decrease", 100)}
        {field("shock", "Emergency expense today")}
        <small>
          The emergency uses the reserve first, then available funds.
        </small>
        {slider("growth", "Monthly expense increase", 100)}
        {field("extraSave", "Extra savings each month")}
        {f ? (
          <>
            <b>Stop recurring payments next month</b>
            {f.recurring.length ? (
              f.recurring.map((r) => {
                const id = repeatId(r);
                return (
                  <label key={id}>
                    <input
                      type="checkbox"
                      checked={cancel.includes(id)}
                      onChange={() =>
                        toggle(
                          cancel.includes(id)
                            ? cancel.filter((k) => k !== id)
                            : [...cancel, id],
                        )
                      }
                    />{" "}
                    {r.name} · {M(r.amount)}
                  </label>
                );
              })
            ) : (
              <p>No consistent monthly charges detected.</p>
            )}
          </>
        ) : (
          field(
            "cancel",
            "Monthly subscriptions to stop from discretionary expenses",
          )
        )}
        <button
          className="alt"
          onClick={() => {
            edit((t) => ({
              ...t,
              delay: "",
              loss: "",
              growth: "",
              extraSave: "",
              shock: "",
              cancel: "",
              purchase: "",
              name: "",
              when: c.today,
            }));
            toggle([]);
          }}
        >
          Reset scenarios
        </button>
      </section>
      <section>
        <h3>Future Financial Forecast</h3>
        <div className="decisionTabs">
          {([1, 3, 6, 12] as const).map((n) => (
            <button
              key={n}
              aria-pressed={h === n}
              onClick={() => {
                setH(n);
                setIndex(-1);
              }}
            >
              {n} mo
            </button>
          ))}
        </div>
        <small>
          Rest of this month plus {h} full {h === 1 ? "month" : "months"}{" "}
          through {c.end}. Projections may change.
        </small>
        {!result ? (
          <p role="status">
            {invalidGoal
              ? "Check the goal amount, progress and date."
              : p.price > 0 && (p.when < c.today || p.when > c.end)
                ? "Select a purchase date within this forecast or extend the time period."
                : !f && x.manualCancel > (p.manual?.flexible ?? 0)
                  ? "Subscriptions cannot exceed your discretionary costs."
                  : "Complete the required amounts in rupees. Enter 0 if none. Use non-negative values with up to two decimals."}
          </p>
        ) : (
          <>
            <Row
              a={"Available in " + label(result.b[h].key)}
              b={M(result.b[h].available)}
            />
            <Row
              a="Total income"
              b={M(result.b.reduce((n, r) => n + r.income, 0))}
            />
            <Row
              a="Total expenses"
              b={M(result.b.reduce((n, r) => n + r.expenses, 0))}
            />
            <Row a="Projected savings" b={M(result.b[h].saved)} />
            <Row a="Emergency reserve left" b={M(result.remaining)} />
            <Row a="Lowest month-end balance" b={M(result.min)} />
            <small>
              {f
                ? result.b[h].confidence + " forecast confidence"
                : "Based on your estimates"}
              . Negative balances represent unmet costs. No funds move.
            </small>
          </>
        )}
      </section>
      {result && a && b && (
        <>
          <section>
            <h3>Current vs Simulated Comparison</h3>
            <label>
              Compare metric
              <select
                value={selected}
                onChange={(e) => setMetric(e.target.value as Metric)}
              >
                {Object.entries(metrics)
                  .filter(([key]) => key !== "progress" || goal)
                  .map(([key, title]) => (
                    <option key={key} value={key}>
                      {title}
                    </option>
                  ))}
              </select>
            </label>
            <div className="decisionKey">
              <b>Current plan</b>
              <b>Proposed plan</b>
            </div>
            <div style={{ height: 225, minWidth: 0 }}>
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart
                  data={rows}
                  margin={{ top: 12, right: 16, bottom: 0, left: 0 }}
                  onClick={(e) => {
                    const n = Number(e.activeTooltipIndex);
                    if (Number.isInteger(n) && n >= 0 && n <= h) setIndex(n);
                  }}
                >
                  <XAxis
                    dataKey="month"
                    tick={{ fill: "var(--sub)", fontSize: 11 }}
                    minTickGap={14}
                    tickLine={false}
                  />
                  <YAxis
                    width={65}
                    tick={{ fill: "var(--sub)", fontSize: 10 }}
                    tickFormatter={(v) =>
                      (v < 0 ? "−" : "") +
                      "₹" +
                      (Math.abs(v) / 100).toLocaleString("en-IN", {
                        notation: "compact",
                        maximumFractionDigits: 1,
                      })
                    }
                  />
                  <ReferenceLine
                    y={0}
                    stroke="var(--sub)"
                    strokeDasharray="3 3"
                    ifOverflow="extendDomain"
                  />
                  <ReferenceLine
                    x={label(a.key)}
                    stroke="var(--sub)"
                    strokeDasharray="4 3"
                  />
                  <Tooltip
                    formatter={(v) => M(Number(v))}
                    contentStyle={{
                      background: "var(--card)",
                      borderRadius: 10,
                    }}
                  />
                  <Line
                    type="linear"
                    dataKey="current"
                    name="Current"
                    strokeWidth={3}
                    stroke="#079ac2"
                  />
                  <Line
                    type="linear"
                    dataKey="proposed"
                    name="Proposed"
                    strokeWidth={3}
                    strokeDasharray="5 3"
                    stroke="#9664ed"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <Select
              title="Inspect month"
              list={result.a.map((r) => label(r.key))}
              value={label(a.key)}
              set={(v) =>
                setIndex(result.a.findIndex((r) => label(r.key) === v))
              }
            />
            <small>
              {!i
                ? "Remaining days only. Current income is already in the wallet."
                : b.confidence === "Manual"
                  ? "Your estimates"
                  : b.confidence + " forecast confidence"}
            </small>
            <table>
              <thead>
                <tr>
                  <th>{label(a.key)}</th>
                  <th>Current</th>
                  <th>Proposed</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(metrics) as Metric[])
                  .filter((k) => goal || k !== "progress")
                  .map((k) => (
                    <tr key={k} className={selected === k ? "futureFocus" : ""}>
                      <th>{metrics[k]}</th>
                      <td>{M(a[k])}</td>
                      <td>{M(b[k])}</td>
                    </tr>
                  ))}
                <tr>
                  <th>Over budget</th>
                  <td>{a.over === null ? "Unknown" : M(a.over)}</td>
                  <td>{b.over === null ? "Unknown" : M(b.over)}</td>
                </tr>
                <tr>
                  <th>Cash flow before saving</th>
                  <td>{M(a.flow)}</td>
                  <td>{M(b.flow)}</td>
                </tr>
              </tbody>
            </table>
            <Row
              a="Change in available funds"
              b={M(b.available - a.available)}
            />
            {b.covered > 0 && (
              <Row a="Covered by bill reserves" b={M(b.covered)} />
            )}
            {b.fromReserve > 0 && (
              <Row a="Emergency funds used" b={M(b.fromReserve)} />
            )}
            {goal && (
              <Row
                a={goal.name + " · proposed progress"}
                b={Math.round((100 * b.progress) / goal.target) + "%"}
              />
            )}
            <details>
              <summary>Calculation details</summary>
              <p>
                Current balance plus income, less uncovered costs and funded
                savings transfers, gives available cash. The purchase is charged
                once. Emergency and bill reserves only pay matching expenses.
                Savings transfers stop when available cash runs out.
              </p>
              <p>
                Current-month budget checks include{" "}
                {result.elapsed === null
                  ? "no prior purchases because the manual plan lacks a full month of data. This budget comparison is unavailable."
                  : M(result.elapsed) +
                    " in recorded purchases plus remaining costs."}{" "}
                {f &&
                  "We prorate variable spending for days after today and include recurring charges not yet seen this month."}
              </p>
              <p>
                Monthly changes start next month. We remove selected charges
                before applying the cost increase. The next salary normally
                arrives on day one. During a delay, we spread ordinary costs
                evenly across the month and count purchases on their selected
                date.
              </p>
            </details>
          </section>
          <section className="decisionVerdict">
            <h3>{f ? "AI Recommendations" : "Scenario guidance"}</h3>
            <div aria-live="polite">
              {result.min < 0 ? (
                <p className="expenseWarn">
                  Projected shortage of {M(-result.min)}.{" "}
                  {result.wait
                    ? "Waiting until " +
                      label(result.wait.key) +
                      " to buy " +
                      (str("name") || "this item") +
                      " would cover planned costs and transfers."
                    : "Reduce planned costs or add funds before taking on this plan."}
                </p>
              ) : (
                <p className="expenseOk">
                  Month-end funds stay nonnegative under these assumptions.
                </p>
              )}
              {result.wait && (
                <button
                  className="btn"
                  onClick={() => set("when", result.wait!.key + "-01")}
                >
                  Try {label(result.wait.key)}
                </button>
              )}
              {risk && (
                <p>
                  Essentials at risk in {label(risk.key)}. The gap before
                  discretionary spending is {M(risk.essentialGap)}.
                </p>
              )}
              {!!bridge && (
                <p className="expenseWarn">
                  Before payday you could be short by {M(bridge)} during the{" "}
                  {x.delay}-day delay. Move purchases past payday or keep that
                  amount available.
                </p>
              )}
              {over && (
                <p>
                  {label(over.key)} spending exceeds your budget by{" "}
                  {M(over.over!)}.{" "}
                  {over.flexible > 0 &&
                    "Trimming flexible costs by " +
                      M(Math.min(over.flexible, over.over!)) +
                      " would help."}
                </p>
              )}
              {negative && (
                <p>
                  Negative cash flow in {label(negative.key)}. Costs from
                  available funds exceed income by {M(-negative.flow)} before
                  savings.
                </p>
              )}
              {result.reserveUse > 0 && (
                <p>
                  Emergency savings fall by {M(result.reserveUse)}. Rebuilding
                  that amount would restore your buffer.
                </p>
              )}
              {result.missed && (
                <p>
                  In {label(result.missed.key)}, only {M(result.missed.deposit)}{" "}
                  of the planned {M(result.missed.planned)} savings transfer
                  fits.
                </p>
              )}
              {goal && result.late && (
                <p>
                  {goal.name} could miss its deadline by{" "}
                  {M(goal.target - result.late.progress)}. Revisit the target
                  date or free up additional cash.
                </p>
              )}
              {goal && goal.date.slice(0, 7) > result.b[h].key && (
                <p>The goal deadline falls beyond this forecast.</p>
              )}
              {rising && (
                <p>
                  {rising.category} spending rose by {M(rising.delta)} in the
                  last complete month. Review your receipts before assuming
                  higher prices.
                </p>
              )}
              {b.cancelled > 0 && (
                <p>
                  Stopping selected payments removes {M(b.cancelled)} per full
                  month before cost increases. Confirm cancellation terms
                  separately.
                </p>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
