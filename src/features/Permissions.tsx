import { useState } from "react";
import {
  ShieldCheck,
  FileClock,
  Users,
  KeyRound,
  Mic,
  ChevronRight,
} from "lucide-react";
import { State, shops, cats, day } from "../data/seedData";
import {
  Action,
  balance,
  parse,
  money as M,
  walletLimits,
} from "../engine/walletEngine";
import {
  permissions,
  usage,
  revoked,
  ist,
  framing,
  pendingRequests,
  receipt,
  commands,
  decision,
  friction,
} from "../engine/mandateEngine";
import { Field, Select, Row } from "../components/ui";
export const safety = [
  "Mandates",
  "AI Action Log",
  "Pocket Circle",
  "Compliance & Consent",
];
type Input = Omit<Action, "id" | "u"> & { u?: string };
type Props = {
  s: State;
  u: string;
  page: string;
  go: (p: string) => void;
  persona: (u: string, p: string) => void;
  run: (a: Input, cb?: (id: string) => void) => void;
  attempt: (a: Input) => void;
};
export function Hub({ go }: { go: Props["go"] }) {
  return (
    <section className="accessList">
      {[KeyRound, FileClock, Users, ShieldCheck].map((I, i) => (
        <button className="link" key={i} onClick={() => go(safety[i])}>
          <I size={18} />
          <span>{safety[i]}</span>
          <ChevronRight size={16} />
        </button>
      ))}
    </section>
  );
}
export function Voice({
  lang,
  hear,
}: {
  lang: number;
  hear: (t: string) => void;
}) {
  const [i, set] = useState(lang);
  return (
    <section>
      <b className="flex gap-2">
        <Mic size={18} />
        Voice to confirm
      </b>
      <p>Simulated command · No microphone access</p>
      <div className="voices">
        {["EN", "हिंदी", "తెలుగు", "ಕನ್ನಡ"].map((q, n) => (
          <button key={q} aria-pressed={n === i} onClick={() => set(n)}>
            {q}
          </button>
        ))}
      </div>
      <button className="alt" onClick={() => hear(commands[i])}>
        {commands[i]}
      </button>
    </section>
  );
}
export function ActivePermissions({
  s,
  u,
  run,
}: {
  s: State;
  u: string;
  run: Props["run"];
}) {
  return (
    <>
      {permissions(s, u)
        .filter((g) => !revoked(s, g.id) && g.permission!.expires > s.t)
        .map((g) => {
          const p = g.permission!;
          return (
            <section className="grantCard" key={g.id}>
              <b>
                {p.member || "Pocket AI"} · {p.pocket}
              </b>
              <p>
                {p.categories.join(", ")} · until{" "}
                {ist(p.expires).replace("T", " ")} IST
              </p>
              <Row a="Used today" b={M(usage(s, g.id)) + " / " + M(p.cap)} />
              <progress max={p.cap} value={usage(s, g.id)} />
            </section>
          );
        })}
    </>
  );
}
export function Permissions({ s, u, page, go, persona, run, attempt }: Props) {
  const circle = page === "Pocket Circle",
    parent = circle && u === "Sunita",
    owner = circle ? "Sunita" : u;
  const [member, who] = useState("Arjun"),
    [categories, allow] = useState(["Food"]),
    [cap, limit] = useState("200"),
    [expires, until] = useState(ist(s.t + day * 3)),
    [pocket, choose] = useState(""),
    [shop, select] = useState(shops[0]),
    [value, amount] = useState("250"),
    [err, error] = useState(""),
    [id, pick] = useState("");
  const funds = balance(s, owner),
    list = Object.keys(funds).filter(
      (q) =>
        funds[q] &&
        !s.meta[owner][q]?.lock &&
        !s.meta[owner][q]?.restrict &&
        q !== "Reward Cash",
    ),
    src = pocket || list[0];
  const grants = permissions(s, owner)
      .filter((g) =>
        circle
          ? g.permission!.member === (parent ? member : u)
          : !g.permission!.member,
      )
      .reverse(),
    grant = grants.find((g) => g.id === id) || grants[0];
  function safe(fn: () => void) {
    try {
      error("");
      fn();
    } catch (e) {
      error((e as Error).message);
    }
  }
  const btn = (name: string, fn: () => void, cls = "btn") => (
    <button className={cls} onClick={() => safe(fn)}>
      {name}
    </button>
  );
  const log = s.log
    .filter(
      (e) =>
        e.audit &&
        (e.u === u ||
          (e.permissionId &&
            permissions(s, "Sunita").some(
              (z) => z.id === e.permissionId && z.permission?.member === u,
            )) ||
          (e.requestId &&
            s.log.some((z) => z.id === e.requestId && z.u === u)) ||
          (u === "Sunita" && e.k === "AskParent")),
    )
    .reverse();
  const timeline = (only = false) => (
    <>
      {log
        .filter((e) => !only || e.k === "Preference")
        .map((e) => (
          <section className="event" key={e.id}>
            <small>
              {ist(e.t).replace("T", " ")} IST · {e.audit!.actor} · {e.u}
            </small>
            <strong>{e.audit!.type}</strong>
            <Row a={e.name || e.k} b={M(e.amount)} />
            <p>
              {e.audit!.pocket} {e.audit!.reason}
            </p>
            <small>{e.id}</small>
          </section>
        ))}
    </>
  );
  const audit = btn("AI Action Log", () => go("AI Action Log"), "alt");
  const label = <p>{framing}</p>;
  if (page === "AI Action Log")
    return (
      <>
        <p>Local, append-only demo history · {log.length} events</p>
        {!log.length && btn("Try a mandate", () => go("Mandates"))}
        {timeline()}
      </>
    );
  if (page === "Compliance & Consent") {
    const w = walletLimits(s, u);
    return (
      <>
        {label}
        <section>
          <h3>{w.small ? "Small PPI" : "Full-KYC PPI"} · simulated</h3>
          <Row a="Stored balance" b={M(w.held) + " / " + M(w.cap)} />
          <progress max={w.cap} value={w.held} />
          {u === "Arjun" &&
            btn(
              w.small ? "Simulate full KYC" : "Simulate small PPI",
              () => run({ k: "Preference", name: "smallPPI", flag: !w.small }),
              "alt",
            )}
          <p>
            Selected safeguards for a hypothetical issuer. No identity checks,
            regulatory approval or live NPCI integration.
          </p>
          <a
            href="https://www.rbi.org.in/scripts/FS_PressRelease.aspx?prid=62602"
            target="_blank"
            rel="noreferrer"
          >
            RBI draft notice · April 2026
          </a>
        </section>
        <section>
          <h3>Data permissions</h3>
          {[
            [
              "forecast",
              "Local savings forecast",
              "Compare up to 90 days of purchase dates, amounts and categories on this device. Turn off to stop forecasting.",
            ],
            [
              "expenseForecast",
              "AI Expense Predictor",
              "Analyse up to six calendar months of purchases locally by date, merchant, amount and category for monthly forecasts.",
            ],
            [
              "categorise",
              "Transaction categorisation",
              "Use purchase history for optional category insights. Merchant codes still enforce checkout rules.",
            ],
            [
              "offers",
              "Merchant offer personalisation",
              "Use past visits to highlight relevant offers.",
            ],
            [
              "share",
              "Family sharing",
              "Share your family allowance balance with the parent.",
            ],
          ].map(([key, title, info]) => (
            <div key={key}>
              <label>
                <input
                  type="checkbox"
                  checked={!!s.prefs[u + key]}
                  onChange={(e) =>
                    run({ k: "Preference", name: key, flag: e.target.checked })
                  }
                />{" "}
                {title}
              </label>
              <p>{info}</p>
            </div>
          ))}
          {btn(
            "Financial Growth preferences",
            () => go("Financial Growth"),
            "alt",
          )}
          <p>
            Turning a purpose off removes its personalised view and retains
            decision records on this device.
          </p>
          <a
            className="btn"
            download="pocket-consent.json"
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(receipt(s, u), null, 2))
            }
          >
            Download consent receipt
          </a>
        </section>
        <ActivePermissions {...{ s, u, run }} />
        {audit}
        <h3>Consent ledger</h3>
        {timeline(true)}
      </>
    );
  }
  return (
    <>
      {label}
      <div className="policyTop">
        <small>{ist(s.t).replace("T", " ")} IST · simulated clock</small>
        <b>
          {circle
            ? "Spend from Sunita’s pocket"
            : "Give Pocket AI a spending limit"}
        </b>
      </div>
      {circle &&
        btn(
          parent ? "Switch to " + member : "Parent view",
          () => persona(parent ? member : "Sunita", page),
          "alt",
        )}
      <ActivePermissions {...{ s, u, run }} />
      {parent &&
        pendingRequests(s).map((e) => (
          <section key={e.id}>
            <b>
              {e.u} asks for {M(e.amount)}
            </b>
            <p>
              {e.name} · {e.audit?.reason}
            </p>
            {btn("Approve once", () =>
              attempt({ k: "ParentPay", ref: e.id, x: e.amount, name: e.name }),
            )}
            {btn(
              "Decline request",
              () => run({ k: "Deny", ref: e.id }),
              "revoke",
            )}
          </section>
        ))}
      {(!circle || parent) && (
        <section>
          <details
            key={grants.length}
            open={
              parent ||
              !grant ||
              revoked(s, grant.id) ||
              grant.permission!.expires <= s.t
            }
          >
            <summary>Written permission</summary>
            {parent && (
              <Select
                title="Member"
                value={member}
                set={who}
                list={["Arjun", "Priya"]}
              />
            )}
            <Select
              title="Allowed pocket"
              list={list}
              value={src}
              set={choose}
            />
            <Field title="Daily cap ₹" value={cap} set={limit} />
            <Field
              type="datetime-local"
              title="Expiry · IST"
              value={expires}
              set={until}
            />
            <small>Allowed merchant categories</small>
            <div className="tags">
              {[...new Set(cats.filter(Boolean))].map((c) => (
                <button
                  key={c}
                  aria-pressed={categories.includes(c)}
                  onClick={() =>
                    allow(
                      categories.includes(c)
                        ? categories.filter((t) => t !== c)
                        : [...categories, c],
                    )
                  }
                >
                  {c}
                </button>
              ))}
            </div>
            <p>
              I authorise {parent ? member : "Pocket AI"} to spend up to ₹{cap}{" "}
              per IST day from {src} for{" "}
              {categories.join(", ") || "no categories"} through{" "}
              {expires.replace("T", " ")} IST. Other payments require fresh
              approval.
            </p>
            {btn(parent ? "Allow delegated spending" : "Grant mandate", () => {
              pick("");
              run({
                k: "Grant",
                name: parent ? member : "Pocket AI",
                permission: {
                  cap: parse(cap),
                  pocket: src,
                  categories,
                  expires: Date.parse(expires + "+05:30"),
                  member: parent ? member : undefined,
                },
              });
            })}
          </details>
        </section>
      )}
      {!parent && grant && (
        <section>
          <h3>{circle ? "Delegated checkout" : "Test Pocket AI"}</h3>
          {grants.length > 1 && (
            <label>
              Permission
              <select value={grant.id} onChange={(e) => pick(e.target.value)}>
                {grants.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.permission!.pocket} · {g.id}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p>
            {grant.permission!.pocket} ·{" "}
            {grant.permission!.categories.join(", ")} ·{" "}
            {M(grant.permission!.cap)} per day ·{" "}
            {revoked(s, grant.id)
              ? "Revoked"
              : s.t >= grant.permission!.expires
                ? "Expired"
                : "Active"}
          </p>
          <Select title="Merchant" value={shop} set={select} list={shops} />
          <Field title="Purchase ₹" value={value} set={amount} />
          <p>
            In-scope simulations debit the selected demo pocket immediately. A
            blocked attempt moves nothing.
          </p>
          {btn(circle ? "Attempt delegated payment" : "Run agent payment", () =>
            attempt({
              k: circle ? "Circle" : "Agent",
              ref: grant.id,
              name: shop,
              x: parse(value),
            }),
          )}
          {circle && pendingRequests(s).some((z) => z.u === u) && (
            <p>Waiting for Sunita’s decision</p>
          )}
        </section>
      )}
      {circle && !parent && !grant && (
        <p>Use Parent view to grant {u} a daily limit first.</p>
      )}
      {err && <p role="alert">{err}</p>}
      {audit}
      {btn(
        "Advance to midnight IST",
        () => run({ k: "Time", x: day - ((s.t + 19800000) % day) }),
        "alt",
      )}
    </>
  );
}
