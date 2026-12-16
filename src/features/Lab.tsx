import { useState } from "react";
import {
  ShieldCheck,
  Workflow,
  Flame,
  Heart,
  Palmtree,
  Store,
  CalendarRange,
  ReceiptText,
  ChevronRight,
} from "lucide-react";
import { motion } from "framer-motion";
import { State, date, day, total, MapN, shops } from "../data/seedData";
import {
  Action,
  money as M,
  balance,
  parse,
  rewards,
  active,
  merge,
} from "../engine/walletEngine";
import { monitor, probes } from "../engine/invariants";
import { stats } from "../engine/safeToSpend";
import {
  friends,
  groupShares,
  billShares,
  group,
  proposals,
  predict,
  recurring,
  suggestion,
  sweep,
  streak,
  draw,
  moves,
} from "../engine/lab";
import { Row, Select, Field, Diff } from "../components/ui";
type Props = {
  s: State;
  u: string;
  go: (q: string, fields?: Record<string, string>) => void;
  run: (
    a: Omit<Action, "id" | "u"> & { u?: string },
    done?: (id: string) => void,
  ) => void;
  persona: (u: string, p?: string) => void;
};
const names = [
  "Trust Ledger",
  "Pocket Rules",
  "Daily sweep",
  "Wishlist",
  "Goa trip",
  "Merchant copilot",
  "Time scrubber",
  "Bills",
];
const Icons = [
  ShieldCheck,
  Workflow,
  Flame,
  Heart,
  Palmtree,
  Store,
  CalendarRange,
  ReceiptText,
];
const details = [
  "Check every rupee",
  "Split and round up",
  "Save today’s extra",
  "Wait 24 hours",
  "Settle with friends",
  "Plan a campaign",
  "Explore future days",
  "Find subscriptions",
];
export const labPages = ["Wallet studio", ...names];
export function Proof({ s, u }: { s: State; u: string }) {
  const b = balance(s, u),
    sum = total(b),
    principal = s.log.reduce(
      (a, e) =>
        a +
        (e.u === u ? e.principal : 0) +
        (e.other === u || (e.k === "Batch" && e.name.split(",").includes(u))
          ? total(e.credit!)
          : 0),
      0,
    );
  return (
    <div className="proof">
      <small>
        {u} · {s.log.findLast((e) => e.u === u || e.other === u)?.id}
      </small>
      <Row a="Pocket sum" b={M(sum)} />
      <Row a="Ledger principal" b={M(principal)} />
      <motion.div
        key={s.log.length}
        initial={{ opacity: 0.3 }}
        animate={{ opacity: 1 }}
        className="reconcile"
      >
        {sum === principal ? "✓ Balanced" : "Check balances"} ·{" "}
        {M(Math.abs(sum - principal))} difference
      </motion.div>
      <details>
        <summary>Show pocket arithmetic</summary>
        {Object.entries(b).map(([p, x]) => (
          <Row key={p} a={p} b={M(x)} />
        ))}
        <p>
          {Object.values(b).map(M).join(" + ")} = {M(sum)}
        </p>
      </details>
    </div>
  );
}
export function Copilot({
  s,
  run,
  shop,
}: {
  s: State;
  run: Props["run"];
  shop: string;
}) {
  const [q, ask] = useState(false),
    { count, avg, offer } = suggestion(s, shop);
  const [visits, setVisits] = useState(5),
    [margin, setMargin] = useState(30);
  const incremental =
    Math.floor((offer.min * visits * margin) / 100) - offer.budget;
  const live = s.offers.some(
    (o) => o.title === offer.title && o.end >= date(s.t),
  );
  return (
    <section>
      <div className="flex items-center gap-2">
        <Store size={19} />
        <b>AI Campaign Copilot</b>
      </div>
      <button
        className="alt"
        onClick={() => {
          ask(true);
          run({ k: "Proposal", name: offer.title, x: offer.budget }, () => {});
        }}
      >
        Which campaign should I run this week?
      </button>
      {q && (
        <>
          <h3>{offer.title}</h3>
          <p>
            {count
              ? count +
                " purchases in 7 days averaged " +
                M(avg) +
                ". Set the minimum at the average rounded up to ₹25."
              : "No purchases in the last 7 days. Try a small starter offer to measure demand."}
          </p>
          <Row a="Minimum spend" b={M(offer.min)} />
          <Row a="Reward" b={M(offer.bonus)} />
          <Row a="Budget" b={M(offer.budget)} />
          <p>
            About 6% back, bounded between ₹5 and ₹25. Limited to{" "}
            {offer.budget / offer.bonus} redemptions through {offer.end}.
          </p>
          <h3>Projected unit economics</h3>
          <label>
            Incremental repeat visits · {visits}
            <input
              type="range"
              min="0"
              max={offer.budget / offer.bonus}
              value={visits}
              onChange={(e) => setVisits(+e.target.value)}
            />
          </label>
          <label>
            Gross margin · {margin}%
            <input
              type="range"
              min="0"
              max="100"
              value={margin}
              onChange={(e) => setMargin(+e.target.value)}
            />
          </label>
          <Row
            a="Incentive cost per repeat visit"
            b={
              visits ? M(Math.round(offer.budget / visits)) : "No repeat visits"
            }
          />
          <Row a="Expected incremental margin" b={M(incremental)} />
          <p>
            Assumes the full incentive budget is spent and each incremental
            visit meets the minimum order. Estimates only.
          </p>
          {live ? (
            <b>✓ Campaign live in the demo</b>
          ) : (
            <button
              className="btn"
              onClick={() => run({ k: "Campaign", campaign: offer })}
            >
              Approve &amp; Launch Campaign
            </button>
          )}
        </>
      )}
    </section>
  );
}
export function Timeline({ s, u }: { s: State; u: string }) {
  const today = new Date(date(s.t)),
    monthEnd = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0),
    );
  const max = Math.max(
    1,
    Math.round((monthEnd.getTime() - today.getTime()) / day),
  );
  const [i, set] = useState(max),
    n = Math.min(i, max),
    f = predict(s, u, n),
    b = balance(s, u),
    top = Math.max(total(b), 1);
  return (
    <section>
      <div className="flex gap-2 items-center">
        <CalendarRange size={18} />
        <b>Month-end forecast</b>
      </div>
      <div className="forecastHero">
        <small>{f.date} · projected balance</small>
        <h2>{M(f.wallet)}</h2>
        <div className="spark">
          {Array.from({ length: max + 1 }, (_, j) => (
            <span
              key={j}
              style={{
                height:
                  Math.max(3, (predict(s, u, j).wallet / top) * 100) + "%",
                background: j === n ? "#fff" : j < n ? "#00baf2" : "#4c6996",
              }}
            />
          ))}
        </div>
        <input
          aria-label="Days ahead"
          type="range"
          min="0"
          max={max}
          value={n}
          onChange={(e) => set(+e.target.value)}
        />
        <Row a="Today" b={"+" + n + " days"} />
      </div>
      {Object.entries(f.b)
        .filter(([p]) => b[p] > 0)
        .map(([p, x]) => (
          <div key={p}>
            <Row a={p} b={M(x)} />
            <progress value={x} max={b[p]} />
          </div>
        ))}
      <p>
        Projects {M(f.use)} spent using today’s remaining allowance, then{" "}
        {M(stats(s, u).rate)}/day across open pockets. No additional income or
        future approvals assumed.
      </p>
    </section>
  );
}
export function Lab(props: Props & { page: string }) {
  const { s, u, go, run, persona, page } = props;
  const [choice, set] = useState("Savings"),
    [amount, input] = useState("500"),
    [member, who] = useState(friends[0]),
    [bill, price] = useState("1200"),
    [test, probe] = useState<string[]>([]),
    [preview, view] = useState("");
  const b = balance(s, u),
    rules = proposals(s, u),
    checks = monitor(s),
    ok = Object.values(checks).every(Boolean);
  const btn = (text: string, fn: () => void, alt = false) => (
    <button className={alt ? "alt" : "btn"} onClick={fn}>
      {text}
    </button>
  );
  const all = () => btn("All studio tools", () => go("Wallet studio"), true);
  function amt(v: string) {
    try {
      return parse(v);
    } catch {
      return 0;
    }
  }
  switch (page) {
    case "Wallet studio":
      return (
        <>
          <button className="studioBanner" onClick={() => go(names[0])}>
            <ShieldCheck />
            <div>
              <b>{ok ? "Every rupee accounted for" : "Review wallet"}</b>
              <small>
                {M(total(b))} across {Object.values(b).filter(Boolean).length}{" "}
                funded pockets
              </small>
            </div>
            <ChevronRight />
          </button>
          <div className="studioGrid">
            {names.map((name, i) => {
              const Icon = Icons[i];
              return (
                <button
                  key={name}
                  onClick={() => (i === 5 ? persona("Ramesh", name) : go(name))}
                >
                  <i>
                    <Icon size={21} />
                  </i>
                  <b>{name}</b>
                  <small>{details[i]}</small>
                </button>
              );
            })}
          </div>
        </>
      );
    case "Trust Ledger":
      return (
        <>
          <section>
            <h3>Invariant Monitor</h3>
            <Proof s={s} u={u} />
            {Object.entries(checks).map(([q, z]) => (
              <Row a={q} key={q} b={z ? "✓" : "!"} />
            ))}
            {btn("Try to break it", () => probe(probes()))}
            {test.map((r, i) => (
              <p key={i}>
                <b>
                  {["Double tap", "Replay", "Locked debit", "Double refund"][i]}
                </b>{" "}
                · {r}
              </p>
            ))}
            <small>
              Tests run in an isolated copy with the starting balances.
            </small>
          </section>
          {all()}
        </>
      );
    case "Pocket Rules":
      return (
        <>
          <section>
            {[
              [
                "split",
                "Split incoming allowance",
                "When money is added, suggest the six-pocket plan.",
              ],
              [
                "round",
                "Round up payments",
                "Save the difference to the next ₹100. Exact multiples need no transfer.",
              ],
            ].map(([key, label, body]) => (
              <div key={key}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!s.prefs[u + key]}
                    onChange={(e) =>
                      run({
                        k: "Preference",
                        name: key,
                        flag: e.target.checked,
                      })
                    }
                  />{" "}
                  <b>{label}</b>
                </label>
                <p>{body}</p>
              </div>
            ))}
            <p>
              Each proposal needs your approval. Try Add Money or a ₹250 cafe
              payment.
            </p>
            {btn("Open wallet", () => go("Home"), true)}
          </section>
          <h3>Awaiting approval · {rules.length}</h3>
          {rules.map((z) => (
            <section key={z.ref}>
              <b>{z.name}</b>
              <small>{z.ref}</small>
              <Diff b={b} d={z.parts} />
              {btn("Approve rule", () =>
                run({ k: "Move", ref: z.ref, name: z.name, parts: z.parts }),
              )}
              {btn(
                "Skip this time",
                () => run({ k: "SkipRule", ref: z.ref }),
                true,
              )}
            </section>
          ))}
          {all()}
        </>
      );
    case "Daily sweep": {
      const z = sweep(s, u, choice),
        n = streak(s, u);
      return (
        <>
          <section>
            <div className="forecastHero">
              <Flame />
              <h2>{n} day streak</h2>
              <progress max={3} value={n % 3} />
              <p>
                Bengaluru Cafe funds ₹15 every third consecutive day you sweep a
                positive leftover.
              </p>
            </div>
            <Row a="Unredeemed" b={M(Math.max(0, rewards(s, u).due))} />
            <Select
              title="Save leftover in"
              value={choice}
              set={set}
              list={["Savings", "Emergency", "Goa"]}
            />
            <Row a="Today’s leftover" b={M(stats(s, u).left)} />
            <Diff b={b} d={z.d} />
            <p>
              Close {date(s.t)} and advance the demo clock by one day for all
              profiles. Only unrestricted money can move. Skipping a day breaks
              the streak.
            </p>
            {btn("Sweep " + M(z.x) + " & close day", () =>
              run({ k: "Sweep", x: z.x, name: choice }),
            )}
            {btn("Skip day", () => run({ k: "Time", x: day }), true)}
            {btn("View rewards", () => go("Merchant Circles"), true)}
          </section>
          {all()}
        </>
      );
    }
    case "Wishlist": {
      const items = s.log.filter(
        (e) =>
          e.k === "Wish" &&
          e.u === u &&
          !s.log.some((z) => z.k === "RemoveWish" && z.ref === e.id),
      );
      return (
        <>
          {!items.length && (
            <section>
              Try D-Mart in Scan & Pay and choose Wait 24 hours.
              {btn("Scan & Pay", () => go("Scan & Pay"))}
            </section>
          )}
          {items.map((e) => {
            const due = e.t + day;
            return (
              <section key={e.id}>
                <h3>{e.name}</h3>
                <Row a="Price" b={M(e.amount)} />
                <Row a="Daily rate if bought then" b={M(e.forecast || 0)} />
                <Row a="If bought now" b={M(stats(s, u, e.amount).forecast)} />
                <p>
                  {s.t < due
                    ? "Cooling off until " +
                      date(due) +
                      " · " +
                      Math.ceil((due - s.t) / 3600000) +
                      "h left"
                    : "Ready to reconsider. Nothing has been purchased."}
                </p>
                {s.t < due
                  ? btn("Simulate 24 hours", () => run({ k: "Time", x: day }))
                  : btn("Revisit forecast", () =>
                      props.go("What If", { what: String(e.amount / 100) }),
                    )}
                {btn(
                  "Remove item",
                  () => run({ k: "RemoveWish", ref: e.id }),
                  true,
                )}
              </section>
            );
          })}
          {all()}
        </>
      );
    }
    case "Goa trip": {
      const shares = groupShares(s),
        x = amt(amount),
        y = amt(bill),
        cost = billShares(y),
        funds = moves(s, member),
        enough = x > 0 && x <= total(funds);
      return (
        <>
          <div className="forecastHero">
            <Palmtree />
            <small>Goa · shared pool</small>
            <h2>{M(total(shares))}</h2>
            {friends.map((q) => (
              <Row key={q} a={q} b={M(shares[q])} />
            ))}
          </div>
          <section>
            <Select
              title="Simulate contribution from"
              value={member}
              set={who}
              list={friends}
            />
            <Field title="Contribution ₹" value={amount} set={input} />
            {enough ? (
              <Diff b={balance(s, member)} d={draw(funds, x)} />
            ) : (
              <p>Enter an available amount.</p>
            )}
            {enough &&
              btn("Confirm as " + member, () =>
                run({ k: "Pool", u: member, x, name: group }),
              )}
          </section>
          <section>
            <h3>Split a trip bill</h3>
            <Field title="Bill ₹" value={bill} set={price} />
            {friends.map((q) => (
              <Row
                key={q}
                a={q + " · " + M(cost[q])}
                b={
                  shares[q] >= cost[q]
                    ? "Covered"
                    : "Short " + M(cost[q] - shares[q])
                }
              />
            ))}
            {y >= 3 &&
              btn("Settle " + M(y), () =>
                run({ k: "Settle", u: group, name: "Goa shared bill", x: y }),
              )}
          </section>
          <section>
            <b>Group activity</b>
            {s.log
              .filter((e) => e.k === "Pool" || e.k === "Settle")
              .reverse()
              .map((e) => (
                <Row key={e.id} a={e.u + " · " + e.k} b={M(e.amount)} />
              ))}
          </section>
          {all()}
        </>
      );
    }
    case "Merchant copilot":
      return (
        <>
          <Select
            title="Outlet"
            value={preview || shops[0]}
            set={view}
            list={[shops[0], shops[5]]}
          />
          <Copilot s={s} run={run} shop={preview || shops[0]} />
          {btn(
            "View as Arjun",
            () => persona("Arjun", "Merchant Circles"),
            true,
          )}
          {all()}
        </>
      );
    case "Time scrubber":
      return (
        <>
          <Timeline s={s} u={u} />
          {all()}
        </>
      );
    case "Bills": {
      const bills = recurring(s, u);
      return (
        <>
          <p>
            Repeated amounts and matching intervals in the last 90 days. Confirm
            each reserve. Nothing is paid automatically.
          </p>
          {!bills.length && <section>No matching subscriptions yet.</section>}
          {bills.map((z) => (
            <section key={z.name}>
              <h3>{z.name}</h3>
              <small>{z.dates.join(" · ")}</small>
              <Row a={"Next · " + z.due} b={M(z.amount)} />
              {b[z.pocket] ? (
                <b>{M(b[z.pocket])} reserved · manage under Pockets</b>
              ) : total(moves(s, u)) >= z.amount ? (
                <>
                  <Diff
                    b={b}
                    d={{ ...draw(moves(s, u), z.amount), [z.pocket]: z.amount }}
                  />
                  {btn("Reserve " + M(z.amount), () =>
                    run({ k: "Reserve", name: z.name, x: z.amount }),
                  )}
                </>
              ) : (
                <p>Insufficient available funds</p>
              )}
            </section>
          ))}
          {all()}
        </>
      );
    }
  }
}
