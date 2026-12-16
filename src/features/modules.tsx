import { JudgeBrief } from "./JudgeBrief";
import { Copilot } from "./Lab";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { AudioLines, Check, Sparkles } from "lucide-react";
import { BarChart, Bar, LineChart, Line, XAxis, Tooltip } from "recharts";
import {
  State,
  MapN,
  day,
  date,
  start,
  family,
  split,
  total,
  shops,
  riders,
} from "../data/seedData";
import {
  Action,
  active,
  balance,
  rewards,
  money as M,
  parse,
} from "../engine/walletEngine";
import { chips, intent, translate, advise, history } from "../engine/aiAdvisor";
import { stats } from "../engine/safeToSpend";
import { Row, Diff, Select, Field } from "../components/ui";
type Props = {
  s: State;
  u: string;
  lang: number;
  run: (
    a: Omit<Action, "id" | "u"> & { u?: string; id?: string },
    done?: (id: string) => void,
  ) => void;
  go: (q: string) => void;
  persona: (u: string, page?: string) => void;
};
export function Coach({ s, u, lang, run, go }: Props) {
  const [q, set] = useState(""),
    [busy, wait] = useState(false),
    [live, opt] = useState(false),
    [messages, add] = useState<
      { q: string; tip?: string; result: ReturnType<typeof advise> }[]
    >([]);
  async function ask(q: string) {
    if (busy) return;
    const i = intent(q),
      result = advise(s, u, lang, i);
    run(
      {
        k: "Proposal",
        name: result.answer,
        x: result.action?.parts?.Savings || result.action?.x || 0,
        ref: Object.keys(result.action?.parts || {}).join(", "),
      },
      () => {},
    );
    if (result.action) result.action.version = s.log.length + 1;
    wait(true);
    set("");
    let tip;
    if (live)
      try {
        const r = await (
          await fetch("/api/coach", {
            method: "POST",
            body: JSON.stringify({ index: i, lang, consent: true }),
          })
        ).json();
        if (r.live) tip = r.tip;
      } catch {}
    await new Promise((r) => setTimeout(r, 280));
    add([{ q, tip, result }, ...messages]);
    wait(false);
  }
  return (
    <>
      <section>
        <label>
          <input
            type="checkbox"
            checked={live}
            onChange={(e) => opt(e.target.checked)}
          />{" "}
          Optional Live AI tips · share topic and language only
        </label>
        <div className="flex gap-2">
          <button
            aria-label="Insert budget question"
            onClick={() => set(chips[0][lang])}
          >
            <AudioLines />
          </button>
          <input
            aria-label="Ask coach"
            placeholder="Ask Pocket AI"
            value={q}
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") ask(q);
            }}
          />
          <button onClick={() => ask(q)}>Ask</button>
        </div>
      </section>
      {busy && <p className="animate-pulse">Pocket AI •••</p>}
      {messages.map(({ q, tip, result: { answer, action } }, i) => (
        <section key={i}>
          <p>{q}</p>
          <small>Smart Rule Engine (Demo)</small>
          <h3>{answer}</h3>
          {action?.name === "Goa" && (
            <button className="alt" onClick={() => go("Goa trip")}>
              Pool with friends
            </button>
          )}
          {tip && <p>Live AI · {tip}</p>}
          {action && action.version !== s.log.length && (
            <small>Previous plan · ask again for an updated preview.</small>
          )}
          {action && action.version === s.log.length && (
            <>
              {action.parts && <Diff b={balance(s, u)} d={action.parts} />}
              <button className="btn" onClick={() => run(action)}>
                {translate("Apply Plan", lang)}
              </button>
              {action.k === "Rule" && (
                <button
                  className="alt"
                  onClick={() => {
                    const fresh = advise(s, u, lang, 3);
                    if (fresh.action) fresh.action.k = "Move";
                    fresh.answer = translate("Current cycle", lang);
                    add([{ q, result: fresh }, ...messages]);
                  }}
                >
                  Apply to current cycle
                </button>
              )}
            </>
          )}
        </section>
      ))}
      {chips.map(([key]) => (
        <button
          key={key}
          className="alt"
          onClick={() => ask(translate(key, lang))}
        >
          {translate(key, lang)}
        </button>
      ))}
    </>
  );
}
const growth = [
  "Emergency Fund Booster",
  "Sachet Commute/Accident Cover",
  "Health Cover Explorer",
  "Investment Basics",
  "Credit Builder Habits",
];
export function Ecosystem({
  s,
  u,
  run,
  persona,
  go,
  page,
}: Props & { page: string }) {
  const [v, set] = useState<Record<string, string>>({}),
    [error, warn] = useState("");
  const change = (k: string, x: string) => set({ ...v, [k]: x });
  const f = (k: string, d = "", type = "text") => (
    <Field title={k} value={v[k] ?? d} set={(x) => change(k, x)} type={type} />
  );
  function btn(name: string, fn: () => void, alt = false) {
    return (
      <button
        className={alt ? "alt" : "btn"}
        onClick={() => {
          try {
            warn("");
            fn();
          } catch (e) {
            warn((e as Error).message);
          }
        }}
      >
        {name}
      </button>
    );
  }
  const rows = (m: MapN) =>
    Object.entries(m).map(([p, x]) => <Row key={p} a={p} b={M(x)} />);
  const b = balance(s, u),
    r = rewards(s, u),
    h = history(s, u),
    today = date(s.t),
    outlet = v.outlet || shops[0],
    end = date(s.t + 30 * day);
  if (page === "Financial Growth")
    return (
      <>
        <p>
          Illustrative education only. No underwriting, guaranteed returns or
          automatic investment. Turn each purpose off to stop personalisation.
        </p>
        {growth.map((name, i) => {
          const pref = "growth" + i,
            on = s.prefs[u + pref],
            why = [
              "Reserve balance " + M(b.Emergency || 0),
              h.filter((e) => e.category === "Travel").length +
                " travel payments",
              h.filter((e) => e.category === "Health").length +
                " pharmacy visits",
              "Saved " + M(b.Savings || 0),
              h.length + " payments in 90 days",
            ][i];
          return (
            <section key={name}>
              <h3>{name}</h3>
              <label>
                <input
                  type="checkbox"
                  checked={!!on}
                  onChange={() =>
                    run({ k: "Preference", name: pref, flag: !on })
                  }
                />{" "}
                Use wallet activity to tailor this topic
              </label>
              <b>Why am I seeing this?</b>
              <p>
                {on
                  ? why + ". Turning this off removes the insight."
                  : "General education. Wallet history is not used."}
              </p>
              {btn(
                "Explore",
                () => {
                  run({ k: "Explore", name });
                  change(name, "yes");
                },
                true,
              )}
              {v[name] && (
                <p>
                  {
                    [
                      "Estimate essential monthly costs before choosing a reserve target.",
                      "Compare exclusions and duration for short trips.",
                      "Check waiting periods and network hospitals.",
                      "Learn how recurring contributions work and compare investment risks.",
                      "Review payment dates and outstanding commitments.",
                    ][i]
                  }
                </p>
              )}
            </section>
          );
        })}
      </>
    );
  if (page === "Family Wallet")
    return (
      <>
        {" "}
        {btn("Pocket Circle", () => go("Pocket Circle"), true)}
        {btn(
          u === "Sunita" ? "Student view" : "Parent view",
          () => persona(u === "Sunita" ? "Arjun" : "Sunita", page),
          true,
        )}
        <section>
          <h3>Sunita → Arjun · ₹5,000</h3>
          {rows(family)}
          {u === "Sunita" ? (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={!v.unlock}
                  onChange={(e) =>
                    change("unlock", e.target.checked ? "" : "1")
                  }
                />{" "}
                Category locks
              </label>
              {f("Monthly limit per pocket", "2000")}
              {btn("Confirm allowance", () =>
                run({
                  k: "Family",
                  flag: !v.unlock,
                  saved: parse(v["Monthly limit per pocket"] ?? "2000"),
                }),
              )}
              {s.prefs.Arjunshare ? (
                <p>
                  Shared family balance ·{" "}
                  {M(
                    Object.entries(balance(s, "Arjun"))
                      .filter(([k]) => k.startsWith("Family"))
                      .reduce((a, [, x]) => a + x, 0),
                  )}
                </p>
              ) : (
                <p>Student summary private.</p>
              )}
            </>
          ) : u === "Arjun" ? (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={!!s.prefs.Arjunshare}
                  onChange={(e) =>
                    run({
                      k: "Preference",
                      name: "share",
                      flag: e.target.checked,
                    })
                  }
                />{" "}
                Share family balance with parent
              </label>
              {f("Extra funds", "500")}
              {btn("Request funds", () =>
                run({ k: "Ask", x: parse(v["Extra funds"] ?? "500") }),
              )}
            </>
          ) : (
            <p>Open Parent view to manage the allowance.</p>
          )}
        </section>
        {Object.entries(s.requests).map(([id, q]) => (
          <section key={id}>
            {M(q.amount)} · {q.status}
            {q.status === "Pending" && u === "Sunita" && (
              <>
                {btn("Approve", () => run({ k: "Approve", ref: id }))}
                {btn("Decline", () => run({ k: "Decline", ref: id }), true)}
              </>
            )}
          </section>
        ))}
        {error}
      </>
    );
  if (page === "Platform") {
    const payouts = s.log
        .filter(
          (e) =>
            (e.k === "Payout" && e.u === "Ravi") ||
            (e.other === "Ravi" && e.u === "Platform"),
        )
        .reverse(),
      week = payouts
        .filter((e) => s.t - e.t < 7 * day)
        .map((e) => e.credit?.Unallocated || e.amount),
      sum = week.reduce((a, b) => a + b, 0);
    return (
      <div className="grid2">
        <section>
          <h3>Ravi · Delivery partner</h3>
          <Row
            a="Today"
            b={M(
              payouts
                .filter((e) => date(e.t) === today)
                .reduce((a, e) => a + (e.credit?.Unallocated || e.amount), 0),
            )}
          />
          <Row a="Last 7 days" b={M(sum)} />
          <Row
            a="Payout range"
            b={
              week.length
                ? M(Math.min(...week)) + " – " + M(Math.max(...week))
                : "—"
            }
          />
          <Row
            a="Fuel spending"
            b={M(active(s, "Ravi").reduce((a, e) => a - (e.d.Fuel || 0), 0))}
          />
          <Row
            a="Reserve · yesterday → now"
            b={
              M(balance(s, "Ravi", s.t - day).Emergency || 0) +
              " → " +
              M(balance(s, "Ravi").Emergency || 0)
            }
          />
          <hr />
          {rows(split)}
          {btn("Confirm ₹1,250 split", () => run({ k: "Split", u: "Ravi" }))}
        </section>
        <section>
          <h3>Platform payout console</h3>
          <Row a="Funded source" b={M(balance(s, "Platform").Unallocated)} />
          {btn("Simulate Platform Payout", () =>
            run({ u: "Platform", k: "Payout" }),
          )}
          <h3>Batch · ₹3,750</h3>
          {riders.map((q) => (
            <Row key={q} a={q} b="₹1,250" />
          ))}
          <label>
            <input
              type="checkbox"
              checked={!!v.fail}
              onChange={() => change("fail", v.fail ? "" : "1")}
            />{" "}
            Simulate failed Maya payout
          </label>
          {btn("Confirm batch", () =>
            run({ k: "Batch", flag: !!v.fail, u: "Platform" }),
          )}
          {Object.entries(s.batches)
            .filter(([id]) => s.log.some((e) => e.id === id && e.k === "Batch"))
            .map(([id, z]) => (
              <section key={id}>
                {id}
                {riders.map((q) => (
                  <Row key={q} a={q} b={z.includes(q) ? "Failed" : "Paid"} />
                ))}
                {z.length > 0 &&
                  btn("Retry Maya", () =>
                    run({ k: "Retry", ref: id, u: "Platform" }),
                  )}
              </section>
            ))}
        </section>
        <section>
          <h3>Payout history</h3>
          {payouts.slice(0, 9).map((e) => (
            <Row
              key={e.id}
              a={date(e.t)}
              b={M(e.credit?.Unallocated || e.amount)}
            />
          ))}
        </section>
      </div>
    );
  }
  if (u !== "Ramesh")
    return (
      <>
        <div className="hero">
          <GiftTitle />
          Complete 5 wallet purchases and earn a ₹50 voucher
          <div className="actions my-4">
            {[1, 2, 3, 4, 5].map((n) => (
              <i key={n} style={{ background: "#ffffff22" }}>
                {n <= (r.stamps % 5 || (r.stamps ? 5 : 0)) ? <Check /> : n}
              </i>
            ))}
          </div>
          {r.stamps}/5 stamps · {r.vouchers} vouchers
        </div>
        <section>
          <Row a="Unredeemed rewards" b={M(Math.max(0, r.due))} />
          <Row a="Lifetime earned" b={M(r.earned)} />
          {r.due > 0 &&
            btn("Redeem into Reward Cash", () => run({ k: "Redeem" }))}
          {r.due < 0 && (
            <p>
              Refund adjustment · {M(-r.due)} deducted from future rewards
              because the credit was spent.
            </p>
          )}
          <p>
            Koramangala · ₹10 on cafe orders of ₹100+. Vouchers apply only at
            Bengaluru Cafe on orders above ₹50. Valid through{" "}
            {date(start + 89 * day)}.
          </p>
        </section>
        {s.offers
          .filter((o) => o.start <= today && o.end >= today)
          .map((o) => (
            <section key={o.id}>
              <b>{o.title}</b>
              <p>
                {o.shop} · {M(o.bonus)} on {M(o.min)}+ through {o.end}, while
                funded.
              </p>
            </section>
          ))}
        {btn("Merchant dashboard", () => persona("Ramesh"), true)}
      </>
    );
  const sales = active(s).filter((e) => e.name === outlet),
    buyers = [...new Set(sales.map((e) => e.u))],
    repeat = buyers.filter(
      (q) => sales.filter((e) => e.u === q).length > 1,
    ).length;
  const vol = sales.reduce((a, e) => a - e.principal, 0),
    cost =
      sales.reduce((a, e) => a + (e.reward || 0), 0) +
      (outlet === shops[0]
        ? s.log
            .filter((z) => z.k === "Sweep")
            .reduce((a, z) => a + (z.reward || 0), 0)
        : 0),
    margin = Number(v["Margin %"] ?? 20),
    lift = Number(v["Incremental share %"] ?? 10),
    profit = Math.round((vol * margin * lift) / 10000) - cost;
  return (
    <>
      <Select
        title="Demo outlet"
        list={[shops[0], shops[5]]}
        value={outlet}
        set={(x) => change("outlet", x)}
      />
      <Copilot s={s} run={run} shop={outlet} />
      <div className="grid2">
        <section>
          <h3>{outlet}</h3>
          <Row
            a="Today’s collections"
            b={M(
              sales
                .filter((e) => date(e.t) === today)
                .reduce((a, e) => a - e.principal, 0),
            )}
          />
          <Row a="Wallet volume" b={M(vol)} />
          <Row
            a="Unique / repeat customers"
            b={buyers.length + " / " + repeat}
          />
          <Row
            a="Repeat retention"
            b={
              buyers.length
                ? Math.round((100 * repeat) / buyers.length) + "%"
                : "—"
            }
          />
          <Row a="Stamps" b={outlet === shops[0] ? sales.length : 0} />
          <Row a="Campaign cost" b={M(cost)} />
          <Row
            a="Redeemed lots"
            b={
              sales.filter((e) =>
                s.log.some(
                  (z) => z.k === "Redeem" && z.ref?.split(",").includes(e.id),
                ),
              ).length
            }
          />
          {sales
            .slice()
            .reverse()
            .map((e) => (
              <Row key={e.id} a={e.id + " · " + e.u} b={M(-e.principal)} />
            ))}
          <div className="qr">
            <QRCodeSVG size={104} value={"demo-only:" + outlet} />
          </div>
        </section>
        <section>
          <h3>Create Campaign</h3>
          {f("Offer", "Lunch club")}
          {f("Budget", "500")}
          {f("Minimum spend", "100")}
          {f("Reward", "15")}
          {f("Start", today, "date")}
          {f("End", end, "date")}
          {btn("Create Campaign", () =>
            run({
              k: "Campaign",
              campaign: {
                shop: outlet,
                id: "",
                title: v.Offer ?? "Lunch club",
                budget: parse(v.Budget ?? "500"),
                bonus: parse(v.Reward ?? "15"),
                min: parse(v["Minimum spend"] ?? "100"),
                start: v.Start ?? today,
                end: v.End ?? end,
              },
            }),
          )}
          {error}
          {btn("View as Arjun", () => persona("Arjun", page), true)}
        </section>
        <section>
          <h3>Estimated campaign ROI</h3>
          {f("Margin %", "20", "number")}
          {f("Incremental share %", "10", "number")}
          <Row a="Estimated incremental profit" b={M(profit)} />
          <Row
            a="ROI"
            b={
              cost
                ? Math.round((100 * profit) / cost) + "%"
                : "Insufficient data"
            }
          />
          <p>
            Wallet sales × margin × estimated incremental share less rewards.
          </p>
        </section>
      </div>
    </>
  );
}
function GiftTitle() {
  return <h3>Bengaluru Cafe</h3>;
}
export function Analytics({ s, u }: Props) {
  const h = history(s, u),
    cats: MapN = {};
  h.forEach(
    (e) =>
      (cats[e.category || "Other"] =
        (cats[e.category || "Other"] || 0) - e.principal),
  );
  const daily = Array.from({ length: 90 }, (_, i) => {
    const t = s.t - (89 - i) * day;
    return {
      name: date(t).slice(5),
      x: h
        .filter((e) => date(e.t) === date(t))
        .reduce((a, e) => a - e.principal, 0),
      balance: total(balance(s, u, t)),
    };
  });
  const forecast = daily.map((z, i) => ({
    ...z,
    y:
      i >= 7
        ? Math.floor(daily.slice(i - 7, i).reduce((a, e) => a + e.x, 0) / 7)
        : undefined,
  }));
  const months = [0, 30, 60].map((n, i) => ({
    name: ["First 30", "Next 30", "Last 30"][i],
    x: daily.slice(n, n + 30).reduce((a, z) => a + z.x, 0),
  }));
  function chart(
    title: string,
    data: { name: string; x: number; y?: number }[],
    line = false,
  ) {
    return (
      <section>
        <h3>{title}</h3>
        {!data.length ? (
          "No data"
        ) : (
          <>
            {line ? (
              <LineChart width={274} height={145} data={data}>
                <XAxis dataKey="name" fontSize={10} />
                <Tooltip formatter={(x) => M(Number(x))} />
                <Line dataKey="x" stroke="#00baf2" dot={false} />
                <Line dataKey="y" stroke="#f98a45" dot={false} />
              </LineChart>
            ) : (
              <BarChart width={274} height={145} data={data}>
                <XAxis dataKey="name" fontSize={10} />
                <Tooltip formatter={(x) => M(Number(x))} />
                <Bar dataKey="x" fill="#00a6dc" />
              </BarChart>
            )}
            <details>
              <summary>View amounts</summary>
              {data.map((z) => (
                <Row
                  key={z.name}
                  a={z.name}
                  b={M(z.x) + (z.y !== undefined ? " vs " + M(z.y) : "")}
                />
              ))}
            </details>
          </>
        )}
      </section>
    );
  }
  return (
    <>
      <p>
        {h.length} payments · last 30 days {M(months[2].x)} vs {M(months[1].x)}{" "}
        prior.
      </p>
      {chart("Monthly expenditure", months)}
      {chart(
        "Category breakdown",
        Object.entries(cats).map(([name, x]) => ({ name, x })),
      )}
      {chart(
        "Closing balance",
        daily.map((z) => ({ ...z, x: z.balance })),
        true,
      )}
      {chart("Actual vs forecast", forecast, true)}
      <p>Orange forecast uses the previous seven days only.</p>
      <section>
        <Row
          a="Recurring merchants"
          b={
            new Set(
              h
                .filter((e) => h.filter((z) => z.name === e.name).length > 2)
                .map((e) => e.name),
            ).size
          }
        />
        <Row
          a="Above twice prior forecast"
          b={forecast.filter((z) => z.y && z.x > 2 * z.y).length}
        />
        <Row
          a="Projected cycle close"
          b={M(
            stats(s, u).wallet - (forecast.at(-1)?.y || 0) * stats(s, u).days,
          )}
        />
        {s.goals
          .filter((g) => g.u === u)
          .map((g, i) => (
            <Row key={i} a={g.name} b={M(g.saved) + " / " + M(g.target)} />
          ))}
      </section>
    </>
  );
}
const labels = [
  "Wallet adoption %",
  "Average stored ₹",
  "Payments / month",
  "Merchant participation %",
  "Eligible users",
  "Repeat rate %",
  "Retention %",
  "Merchant base",
  "Subscription ₹",
  "Payout volume",
  "API fee ₹",
  "Referral audience",
  "Opt-in %",
  "Conversion %",
  "Referral fee ₹",
  "Incentive ₹ per payment",
];
const base = [0, 0, 0, 0, 10000, 15, 30, 500, 99, 0, 2, 0, 10, 2, 50, 0],
  scenario = [
    40, 1500, 14, 30, 10000, 35, 50, 500, 99, 2000, 2, 4000, 20, 5, 50, 1,
  ];
function model([a, b, c, d, e, f, g, h, i, j, k, l, m, n, o, p]: number[]) {
  const users = Math.round((e * a) / 100),
    payments = users * c,
    saas = (h * d * i) / 100,
    api = j * k,
    ref = (l * m * n * o) / 10000;
  return [
    users,
    users * b,
    payments,
    (payments * d * f) / 10000,
    (users * g) / 100,
    saas,
    api,
    ref,
    payments * p,
    saas + api + ref - payments * p,
  ].map(Math.round);
}
export function Impact({ tryModel }: { tryModel: () => void }) {
  const [a, A] = useState(base),
    [b, B] = useState(scenario);
  const x = model(a),
    y = model(b);
  return (
    <>
      <JudgeBrief tryModel={tryModel} />
      <b>Hypothetical Hackathon Scenarios</b>
      <p>
        A · Conventional UPI Pass-Through vs B · Paytm Pocket AI.
        Wallet-specific projections only. Stored funds are separate from
        revenue.
      </p>
      <div className="grid2">
        <section>
          {labels.slice(0, 4).map((name, i) => (
            <label key={name}>
              {name} · {b[i]}
              <input
                type="range"
                min={0}
                max={[100, 10000, 60, 100][i]}
                value={b[i]}
                onChange={(e) =>
                  B(b.map((v, j) => (j === i ? +e.target.value : v)))
                }
              />
            </label>
          ))}
        </section>
        <section>
          {[
            "Active wallets = eligible × adoption",
            "Stored ₹ = wallets × balance",
            "Payments = wallets × frequency",
            "Repeat visits = payments × participation × repeat rate",
            "Retained = wallets × retention",
            "SaaS ₹ = merchants × participation × price",
            "API ₹ = payouts × fee",
            "Referral ₹ = audience × opt-in × conversion × fee",
            "Incentives ₹ = payments × incentive",
            "Net ₹ = SaaS + API + referrals − incentives",
          ].map((q, i) => (
            <div key={q}>
              <small>{q}</small>
              <b>
                A {x[i].toLocaleString("en-IN")} → B{" "}
                {y[i].toLocaleString("en-IN")} · Δ {y[i] - x[i]}
              </b>
            </div>
          ))}
        </section>
        <section>
          <h3>Monthly assumptions · A / B</h3>
          {labels.map((name, i) => (
            <div key={name}>
              <small>{name}</small>
              <div className="flex gap-2">
                {[a, b].map((z, j) => (
                  <input
                    key={j}
                    aria-label={name + j}
                    type="number"
                    value={z[i]}
                    onChange={(e) =>
                      (j ? B : A)(
                        z.map((v, k) =>
                          k === i
                            ? Math.min(
                                name.includes("%") ? 100 : 1000000,
                                Math.max(0, Math.round(+e.target.value)),
                              )
                            : v,
                        ),
                      )
                    }
                  />
                ))}
              </div>
            </div>
          ))}
        </section>
      </div>
      <p>
        UPI helps people move money. Paytm Pocket AI helps people plan, protect
        and spend it. Could daily guidance increase repeat wallet payments?
      </p>
    </>
  );
}
