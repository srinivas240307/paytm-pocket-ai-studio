"use client";
import { useMemo, useState } from "react";
import {
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { type State } from "../data/seedData";
import { money, parse } from "../engine/walletEngine";
import { decisionContext, simulate } from "../engine/decision";
import { Field, Select, Row } from "../components/ui";

const M = (x: number) => (x < 0 ? "−" : "") + money(Math.abs(x));
const month = (key: string, short = false) =>
  new Date(key + "-01").toLocaleString("en-IN", {
    timeZone: "UTC",
    month: short ? "short" : "long",
    year: short ? undefined : "numeric",
  });
const read = (v: string) => {
  if (/^0+(\.0{1,2})?$/.test(v)) return 0;
  try {
    return parse(v);
  } catch {
    return NaN;
  }
};
type Props = {
  s: State;
  u: string;
  allow: () => void;
  go: (page: string) => void;
};
export default function Decision({ s, u, allow, go }: Props) {
  const c = useMemo(() => decisionContext(s, u), [s, u]);
  const [name, setName] = useState(""),
    [amount, setAmount] = useState(""),
    [date, setDate] = useState(c.today),
    [method, setMethod] = useState("Not specified");
  const [fields, setFields] = useState<Record<string, string>>({}),
    [selected, pick] = useState(1);
  const f = c.forecasts[0],
    manual = !f;
  // Separate the manual inputs from costs added to a model forecast.
  const due = manual ? "remaining" : "extraDue";
  const input = (key: string, title: string) => (
    <label>
      {title} (₹)
      <input
        inputMode="decimal"
        placeholder="Enter amount"
        value={fields[key] ?? ""}
        onChange={(e) => setFields({ ...fields, [key]: e.target.value })}
      />
    </label>
  );
  const price = read(amount);
  const plan = simulate(c, {
    price,
    when: date,
    income: read(fields.income),
    extra: manual ? 0 : read(fields.extra),
    due: read(fields[due]),
    manual: manual
      ? { essential: read(fields.essential), flexible: read(fields.flexible) }
      : undefined,
  });
  const row = plan?.rows[selected];
  const item = name.trim() || "this purchase";
  const enabled = s.prefs[u + "expenseForecast"];
  const dates = plan?.rows.map((r) => ({ ...r, label: month(r.key, true) }));
  return (
    <div className="expenses decision">
      <small>
        {u} · Simulated wallet · {c.today} IST
      </small>
      <section className="expenseHero">
        <small>Available for your plan</small>
        <h2>{M(c.opening)}</h2>
        <Row a="Wallet now" b={M(c.wallet)} />
        <Row a="Savings set aside" b={M(c.savings)} />
        <Row a="Emergency reserve" b={M(c.emergency)} />
        <Row
          a="Other locked funds & bills"
          b={M(c.locked - c.savings - c.emergency + c.bills)}
        />
      </section>
      <section>
        <h3>Plan a purchase</h3>
        <Field title="Product or purchase" value={name} set={setName} />
        <label>
          Purchase amount (₹)
          <input
            inputMode="decimal"
            placeholder="Enter price"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        {plan && (
          <div
            role="status"
            className={plan.shortfall ? "expenseWarn" : "expenseOk"}
          >
            {plan.shortfall
              ? M(plan.shortfall) + " projected gap"
              : M(plan.low) + " minimum month-end balance"}
          </div>
        )}
        <label>
          Purchase date
          <input
            type="date"
            min={c.today}
            max={c.end}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              const index = plan?.rows.findIndex(
                (r) => r.key === e.target.value.slice(0, 7),
              );
              if (index !== undefined && index >= 0) pick(index);
            }}
          />
        </label>
        <Select
          title="Payment method (optional)"
          list={["Not specified", "Wallet", "UPI", "Debit card", "Cash"]}
          value={method}
          set={setMethod}
        />
        <small>
          Choose any date through {c.end}. All methods use the same spending
          budget with an immediate debit. No loans or separate account balances.
        </small>
      </section>
      <section>
        <h3>Monthly cash flow</h3>
        {f ? (
          <>
            <p>
              Based on {f.count} purchases, {month(f.target)} expenses could
              reach <b>{M(f.total)}</b> before extra commitments. {f.confidence}{" "}
              confidence.
            </p>
            <details>
              <summary>Why this estimate?</summary>
              <p>
                We fit a spending trend across {f.months.length} calendar months
                and count likely monthly charges once. Partial months use the
                days observed.{" "}
                {f.checks
                  ? "Prior errors adjust the variable spend."
                  : "More completed months are needed for error adjustments."}
              </p>
              {f.predictions.map((p) => (
                <Row key={p.category} a={p.category} b={M(p.amount)} />
              ))}
              <button
                className="text"
                onClick={() => go("AI Expense Predictor")}
              >
                Open detailed predictions
              </button>
            </details>
          </>
        ) : (
          <>
            <p>
              {enabled
                ? "Too little history for a reliable prediction. We need six purchases across three active months and at least 60 days."
                : "Expense predictions are off. Use your own estimates or allow local analysis of up to six months of dates, merchants, amounts and categories."}
            </p>
            {!enabled && (
              <button className="btn" onClick={allow}>
                Enable expense predictions
              </button>
            )}
            <small>Manual mode · No AI estimate</small>
          </>
        )}
        {input("income", "Expected monthly take-home income")}
        <small>
          Use the amount available for this plan. Income starts on the first of
          next month. This month’s income is assumed to be in your wallet.
        </small>
        {manual ? (
          <>
            {input("essential", "Monthly essentials and commitments")}
            {input("flexible", "Monthly discretionary spending")}
          </>
        ) : (
          input("extra", "Extra monthly essentials outside the forecast")
        )}
        {input(
          due,
          manual
            ? "All remaining costs this month"
            : "Extra costs still due this month",
        )}
        <small>
          Include food, rent, utilities, travel, education and other
          commitments. Enter 0 if none. Exclude expenses already covered by{" "}
          {manual
            ? "locked reserves"
            : "the forecast or existing bill commitments"}
          . Current-month extras are treated as essential.
        </small>
      </section>
      {!plan || !row ? (
        <section role="status">
          <h3>Complete your plan</h3>
          <p>
            {date < c.today || date > c.end
              ? "Choose a purchase date within the allowed range."
              : amount && !(price > 0)
                ? "Enter a positive price with up to two decimal places."
                : "Enter the price and all cash flow amounts in rupees, including zeros. Use up to two decimal places."}
          </p>
        </section>
      ) : (
        <>
          <section className="decisionVerdict" aria-live="polite">
            <small>
              {plan.manual
                ? "Manual scenario"
                : "Forecast-based recommendation"}{" "}
              · {method === "Not specified" ? "One-time payment" : method}
            </small>
            <h3>
              {plan.baselineGap
                ? "Your plan already has a shortfall"
                : plan.wait
                  ? "Wait until " + month(plan.wait.key)
                  : plan.shortfall
                    ? "Save " + M(plan.shortfall) + " more"
                    : plan.low === 0
                      ? "This leaves no spare cash"
                      : !c.emergency
                        ? "Build an emergency buffer first"
                        : "This fits your spending plan"}
            </h3>
            <p>
              Buying {item} for {M(price)} on {date}{" "}
              {plan.shortfall
                ? "leaves a projected gap of " + M(plan.shortfall)
                : "leaves at least " + M(plan.low) + " available at month-end"}
              .{" "}
              {plan.baselineGap
                ? "Even without it, expenses exceed available funds by " +
                  M(plan.baselineGap) +
                  "."
                : plan.wait
                  ? "By then, projected income covers the purchase and planned costs."
                  : plan.shortfall
                    ? "Reduce discretionary costs or set aside the gap before buying."
                    : "This assumes income and spending follow the plan."}
            </p>
            {plan.wait && (
              <button
                className="btn"
                onClick={() => {
                  setDate(plan.wait!.key + "-01");
                  pick(plan.rows.indexOf(plan.wait!));
                }}
              >
                Try {month(plan.wait.key)}
              </button>
            )}
            <Row
              a="Estimated spending room on this plan"
              b={M(plan.capacity)}
            />
          </section>
          <section>
            <h3 className={plan.risk ? "expenseWarn" : "expenseOk"}>
              {plan.risk ? <ShieldAlert /> : <ShieldCheck />}
              {plan.risk ? "Essentials at risk" : "Essentials covered"}
            </h3>
            <p>
              {plan.risk
                ? "In " +
                  month(plan.risk.key) +
                  ", you could be " +
                  M(-plan.risk.safety) +
                  " short before discretionary spending."
                : "Expected income and available funds cover the essential costs entered or estimated."}{" "}
              {c.emergency
                ? M(c.emergency) + " in emergency funds stays untouched."
                : "There is no emergency reserve in this wallet."}
            </p>
            <small>
              We treat all recurring charges and all categories except
              non-recurring shopping and entertainment as essential. Negative
              amounts show funding gaps. No money moves.
            </small>
          </section>
          <section>
            <h3>Three-month outlook</h3>
            <small>
              Available funds at month-end ·{" "}
              {plan.manual ? "Your estimates" : "Model and your inputs"}
            </small>
            <div className="decisionKey">
              <b>Without purchase</b>
              <b>With purchase</b>
            </div>
            <div style={{ height: 205, minWidth: 0 }}>
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart
                  data={dates}
                  margin={{ left: 6, right: 17, top: 12, bottom: 0 }}
                  onClick={(e) => {
                    const i = Number(e.activeTooltipIndex);
                    if (Number.isInteger(i) && i >= 0 && i < 4) pick(i);
                  }}
                >
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "var(--sub)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    width={68}
                    tick={{ fill: "var(--sub)", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) =>
                      (v < 0 ? "−" : "") +
                      "₹" +
                      (Math.abs(v) / 100).toLocaleString("en-IN", {
                        notation: "compact",
                        maximumFractionDigits: 1,
                      })
                    }
                  />
                  <Tooltip
                    formatter={(v) => M(Number(v))}
                    contentStyle={{
                      background: "var(--card)",
                      borderRadius: 12,
                    }}
                  />
                  <ReferenceLine
                    y={0}
                    stroke="var(--sub)"
                    strokeDasharray="3 4"
                    ifOverflow="extendDomain"
                  />
                  <ReferenceLine
                    x={month(row.key, true)}
                    stroke="var(--sub)"
                    strokeDasharray="3 4"
                  />
                  <Line
                    dataKey="base"
                    name="Without purchase"
                    stroke="#079ac2"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                  />
                  <Line
                    dataKey="after"
                    name="With purchase"
                    stroke="#9664ed"
                    strokeWidth={3}
                    strokeDasharray="6 3"
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="decisionTabs">
              {plan.rows.map((r, i) => (
                <button
                  key={r.key}
                  aria-pressed={selected === i}
                  onClick={() => pick(i)}
                >
                  {i ? month(r.key, true) : "Now"}
                </button>
              ))}
            </div>
            <h3>
              {month(row.key)}
              {!selected ? " · remaining days" : ""}
            </h3>
            <small>
              {row.confidence === "Manual"
                ? "Manual estimate"
                : row.confidence + " forecast confidence"}
            </small>
            <Row a="Expected income" b={M(row.income)} />
            <Row a="Essential costs" b={M(row.essential)} />
            <Row a="Discretionary costs" b={M(row.flexible)} />
            {row.covered > 0 && (
              <Row a="Paid from bill reserve" b={M(row.covered)} />
            )}
            <Row a="Expenses from available funds" b={M(row.cost)} />
            <Row a="One-time purchase" b={M(row.charge)} />
            <table>
              <thead>
                <tr>
                  <th>Month-end</th>
                  <th>Without</th>
                  <th>With</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>Available</th>
                  <td>{M(row.base)}</td>
                  <td>{M(row.after)}</td>
                </tr>
                <tr>
                  <th>Potential savings</th>
                  <td>{M(row.baseSaved)}</td>
                  <td>{M(row.saved)}</td>
                </tr>
              </tbody>
            </table>
            <Row a="Purchase impact to date" b={M(row.after - row.base)} />
            <small>
              Potential savings include existing savings plus any net growth in
              available funds since today. This is a possible transfer, not
              extra cash.
            </small>
            <details>
              <summary>Timing and assumptions</summary>
              <p>
                Now covers the rest of this month, then three full months.{" "}
                {plan.manual
                  ? "Use your remaining costs for this month."
                  : "We prorate next month’s variable estimate for the days after today and include recurring charges not yet seen this month. A matching bill reserve offsets one charge."}{" "}
                Income arrives before purchases each month. Actual timing, fees,
                wallet restrictions and spending may differ.
              </p>
            </details>
          </section>
        </>
      )}
    </div>
  );
}
