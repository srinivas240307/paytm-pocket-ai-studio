"use client";
import dynamicPredictor from "next/dynamic";
import { ChartNoAxesCombined, Calculator as DecisionIcon } from "lucide-react";
const Future = dynamicPredictor(() => import("../features/Future"), {
  loading: () => <p>Loading financial simulator…</p>,
});
const Decision = dynamicPredictor(() => import("../features/Decision"), {
  loading: () => <p>Loading purchase simulator…</p>,
});
const ExpensePredictor = dynamicPredictor(() => import("../features/ExpensePredictor"), {loading: () => <p>Loading expense predictor…</p>});
import { forecast as savingsForecast } from "../engine/forecast";
import {
  Permissions,
  Hub,
  Voice,
  ActivePermissions,
  safety,
} from "../features/Permissions";
import {
  friction,
  voiceIntent,
  framing,
  personalised,
  permissions,
  revoked,
} from "../engine/mandateEngine";
import { Lab, Proof, labPages } from "../features/Lab";
import { proposals } from "../engine/lab";
import { LimitGraph, LimitSummary } from "../components/Limits";
import { useState, useEffect, useRef, ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Tide,
  SpendWave,
  Burst,
  PocketWheel,
} from "../components/WalletMotion";
import {
  Home,
  Layers,
  ScanLine,
  Sparkles,
  History,
  Eye,
  EyeOff,
  Plus,
  ArrowUpRight,
  Bell,
  Menu,
  X,
  ChevronRight,
  CheckCircle2,
  ShieldCheck,
  Play,
  Pause,
  PanelRight,
  Lock,
  Gift,
  Moon,
  Sun,
  AudioLines,
  Check,
  ArrowRight,
  Activity,
  Clock3,
} from "lucide-react";
import dynamic from "next/dynamic";
import { menuIcons } from "../components/menuIcons";
import {
  State,
  seed,
  people,
  roles,
  shops,
  cats,
  MapN,
  date,
  day,
  start,
  total,
  plan,
} from "../data/seedData";
import {
  Action,
  apply,
  walletLimits,
  balance,
  merge,
  active,
  parse,
  check,
  offer,
  rewards,
  spent,
  money as M,
} from "../engine/walletEngine";
import { stats } from "../engine/safeToSpend";
import { monitor, probes } from "../engine/invariants";
import type { Upi } from "../engine/upi";
import { useGuide } from "../lib/guide";
import { usePocketStore, storageKey } from "../store/usePocketStore";
import {
  Row,
  Diff,
  Icon,
  colors,
  keys,
  Field,
  Select,
  label,
} from "../components/ui";
import { Ecosystem, Coach, Impact } from "../features/modules";
import { translate } from "../engine/aiAdvisor";
// Charts load separately so the wallet paints without the chart library.
const loadDonut = () => import("../components/Donut");
const loadAnalytics = () => import("../features/Analytics");
// If a chunk cannot load, leave the chart out; its amounts are listed anyway.
const Donut = dynamic(
  () => loadDonut().catch(() => ({ default: () => null })),
  {
    ssr: false,
  },
);
const Analytics = dynamic(
  () => loadAnalytics().catch(() => ({ default: () => null })),
  { ssr: false },
);
const loadScanner = () => import("../features/UpiScanner");
const UpiScanner = dynamic(loadScanner, { ssr: false });
const SendMoney = dynamic(() => import("../features/SendMoney"), {
  ssr: false,
});
const scenes = [
  "Why keep ₹10,000 here?",
  "Approve your pocket plan",
  "Scan Bengaluru Cafe • ₹250",
  "Pay from Food",
  "See the reward and stamp",
  "Try ₹2,500 at D-Mart",
  "Review options, then cancel",
  "Match the merchant reference",
  "Family & Financial Growth",
  "Explore business impact",
];
const tabs = ["Home", "Pockets", "Scan & Pay", "Ramya AI", "Activity"],
  extras = [
    "Send Money",
    "Wallet studio",
    ...safety,
    "What If",
    "Merchant Circles",
    "Family Wallet",
    "Platform",
    "Financial Growth",
    "Analytics",
    "AI Expense Predictor",
    "Can I Afford This?",
    "AI Financial Future Simulator",
    "Business Impact",
  ];
const times = [0, 7, 17, 25, 36, 43, 50, 61, 70, 80, 90];
const uid = () => "PA-" + crypto.randomUUID().slice(0, 12).toUpperCase();
type Input = Omit<Action, "id" | "u"> & { u?: string; id?: string };
export default function Page() {
  const {
    s,
    save,
    load,
    reset: resetWallet,
    ready,
    account,
    problem,
    addMoney,
  } = usePocketStore();
  const [u, user] = useState("Arjun"),
    [page, show] = useState("Home"),
    [expenseLimits, setExpenseLimits] = useState<Record<string, string>>({}),
    [modal, sheet] = useState(""),
    [err, error] = useState(""),
    [notice, note] = useState(""),
    [paused, pause] = useState(false),
    [dark, theme] = useState(false),
    [simple, easy] = useState(false),
    [hide, privacy] = useState(false),
    [lang, language] = useState(0),
    [panel, toggle] = useState(true),
    [sound, chime] = useState(false);
  const [v, values] = useState<Record<string, string>>({}),
    [pending, preview] = useState<Action>(),
    [fail, failure] = useState(false),
    [scene, step] = useState(-1),
    [result, results] = useState<string[]>([]),
    [epoch, resetKey] = useState(0);
  const [seen, setSeen] = useState<string[]>([]);
  const [secret, typeSecret] = useState("");
  const [scanned, setScanned] = useState<Upi>();
  const current = useRef(s),
    snap = useRef<State[]>([]),
    backup = useRef({ u, page }),
    timer = useRef(0);
  useEffect(() => {
    load();
    if (location.hash === "#judges") show("Business Impact");
    if (location.hash === "#studio") show("Wallet studio");
    if (location.hash === "#mandates") show("Mandates");
    pause(localStorage.getItem("pause-motion") === "true");
    theme(localStorage.getItem("pocket-theme") === "dark");
  }, [load]);
  function switchTheme() {
    localStorage.setItem("pocket-theme", dark ? "light" : "dark");
    theme(!dark);
  }
  current.current = s;
  // Signed-in users see their own name on the main wallet.
  const you = account?.name.split(" ")[0],
    shown = (q: string) => (q === "Arjun" && you ? you : q);
  useEffect(() => {
    if (problem) error(problem);
  }, [problem]);
  useEffect(() => {
    const i = ["English", "हिंदी", "తెలుగు", "ಕನ್ನಡ"].indexOf(
      account?.language || "",
    );
    if (i >= 0) language(i);
  }, [account?.language]);
  const limits = walletLimits(s, u);
  const demo = scene >= 0,
    T = (x: string) => translate(x, lang),
    b = balance(s, u),
    st = stats(s, u),
    r = rewards(s, u),
    meta = s.meta[u],
    idx = people.indexOf(u);
  const pockets = Object.keys(b).filter(
      (p) => !meta[p]?.deleted && (p !== "Unallocated" || b[p] > 0),
    ),
    available = pockets.filter((p) => !meta[p]?.lock && b[p] > 0),
    movable = available.filter(
      (p) => !meta[p]?.restrict && p !== "Reward Cash",
    );
  // Another tab changed the wallet: reload it instead of overwriting it.
  useEffect(() => {
    if (demo) return;
    const sync = (e: StorageEvent) => {
      if (e.key === storageKey || e.key === null) load();
    };
    addEventListener("storage", sync);
    return () => removeEventListener("storage", sync);
  }, [demo, load]);
  // Warm the chart chunks so they still open if the network drops.
  useEffect(() => {
    const t = setTimeout(() => {
      if (!navigator.onLine) return;
      loadDonut().catch(() => {});
      loadAnalytics().catch(() => {});
      loadScanner().catch(() => {});
    }, 1000);
    return () => clearTimeout(t);
  }, []);
  const log = s.log
    .filter(
      (e) =>
        e.u === u || e.other === u || (e.k === "Batch" && e.name.includes(u)),
    )
    .reverse();
  // Things that arrived for this profile and have not been opened yet.
  const owner = (account?.name || "") + "|" + u + "|";
  const unread = [
    ...Object.entries(s.reminders)
      .filter(([, z]) => z.u === u)
      .map(([id]) => "reminder:" + id),
    ...Object.entries(s.requests)
      .filter(([, q]) =>
        u === "Sunita"
          ? q.status === "Pending"
          : u === "Arjun" && q.status === "Decline",
      )
      .map(([id]) => "request:" + id),
    ...log
      .filter((e) => e.u !== u || e.k === "Milestone")
      .map((e) => "entry:" + e.id),
  ]
    .map((id) => owner + id)
    .filter((id) => !seen.includes(id));
  const unreadKey = unread.join();
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("pocket-read") || "[]");
      if (Array.isArray(saved)) setSeen(saved);
    } catch {}
  }, []);
  useEffect(() => {
    if (modal !== "Notifications" || !unreadKey) return;
    setSeen((old) => {
      const next = [...old, ...unreadKey.split(",")].slice(-500);
      localStorage.setItem("pocket-read", JSON.stringify(next));
      return next;
    });
  }, [modal, unreadKey]);
  // Tell the guide which screen is open.
  const guideSummary = `Balance ${M(st.wallet)}, safe to spend today ${M(st.left)}, ${st.days} days left.`;
  useEffect(() => {
    useGuide.setState({ view: page, summary: guideSummary, touring: demo });
  }, [page, guideSummary, demo]);
  const guideOff = useGuide((g) => g.hidden);
  const tx = s.log.find((e) => e.id === v.tx),
    pay = active(s, u),
    latest = active(s).at(-1),
    shop = v.shop || shops[0],
    cat = cats[shops.indexOf(shop)],
    amt = Math.round(Number(v.amount) * 100),
    source = v.source || cat;
  function set(k: string, x: string) {
    values((z) => ({ ...z, [k]: x }));
    error("");
  }
  function field(title: string, k: string, initial = "", type = "text") {
    return (
      <Field
        title={T(title)}
        value={v[k] ?? initial}
        set={(x) => set(k, x)}
        type={type}
      />
    );
  }
  function select(title: string, k: string, list: string[], initial = list[0]) {
    return (
      <Select
        title={T(title)}
        value={v[k] ?? initial}
        set={(x) => set(k, x)}
        list={list}
      />
    );
  }
  function safe(fn: () => void) {
    try {
      error("");
      fn();
    } catch (e) {
      error((e as Error).message);
    }
  }
  function toast(t: string) {
    note(t);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => note(""), 2400);
  }
  function open(name: string, fields?: Record<string, string>) {
    error("");
    note("");
    sheet(name);
    if (fields) values(fields);
  }
  function go(name: string, fields: Record<string, string> = {}) {
    show(name);
    open("", fields);
    preview(undefined);
    document.querySelector(".scroll")?.scrollTo(0, 0);
  }
  function persona(
    name: string,
    target = name === "Ramesh"
      ? "Merchant Circles"
      : name === "Ravi"
        ? "Platform"
        : name === "Sunita"
          ? "Family Wallet"
          : "Home",
  ) {
    user(name);
    go(target);
    failure(false);
  }
  function run(input: Input, done?: (id: string) => void) {
    safe(() => {
      const a = {
          id: uid(),
          u,
          version: current.current.log.length,
          ...input,
        },
        next = apply(current.current, a);
      if (demo) snap.current.length = scene + 1;
      save(next, demo, a);
      current.current = next;
      error("");
      if (done) done(a.id);
      else {
        open("");
        toast("Saved · " + a.id);
      }
    });
  }
  // Guests have no password, so they retype a one-time demo code.
  const demoCode = String(
    parseInt((pending?.id || "0").replace(/[^0-9a-f]/gi, "").slice(-7), 16) %
      1000000,
  ).padStart(6, "0");
  async function addFunds() {
    if (!pending) return;
    if (!account) {
      if (secret !== demoCode)
        return error("Enter the confirmation code shown");
      run(pending, s.prefs[u + "split"] ? () => go("Pocket Rules") : undefined);
      return;
    }
    try {
      await addMoney(pending as Action, secret);
      open("");
      toast("Money added · " + pending.id);
    } catch (e) {
      error((e as Error).message);
    }
  }
  // Money leaves a signed-in wallet only after the server checks the password.
  async function transfer(input: Input, secret: string) {
    const needsPassword = ["Send", "BankSend"].includes(input.k);
    if (account && needsPassword) {
      const a = { id: uid(), u, version: s.log.length, ...input } as Action;
      try {
        await addMoney(a, secret);
        return a.id;
      } catch (e) {
        error((e as Error).message);
        return undefined;
      }
    }
    let done: string | undefined;
    run(input, (id) => (done = id));
    return done;
  }
  function confirmAction(input: Input) {
    typeSecret("");
    preview({ u, id: uid(), version: s.log.length, ...input });
    open("Confirm");
  }
  function scan(i: number) {
    open("Enter amount", {
      shop: shops[i],
      amount: i === 4 ? "2500" : i === 0 ? "250" : "",
      source: cats[i] || "",
      key: uid(),
    });
  }
  function review() {
    safe(() => {
      const x = parse(v.amount);
      check(source && (!cat ? v.source : true), "Choose a pocket");
      const charge = x - (v.voucher ? 5000 : 0);
      check(charge > 0, "Voucher requires a larger purchase");
      if (!meta[source]?.lock && charge > (b[source] || 0)) {
        open("Alert");
        return;
      }
      check(!meta[source]?.lock, "Protected funds are locked");
      preview({
        id: v.key || uid(),
        k: "Pay",
        u,
        x,
        name: shop,
        parts: { [source]: charge },
        flag: !!v.voucher,
        version: s.log.length,
      });
      open("Payment");
    });
  }
  function hear(text: string) {
    const v = voiceIntent(text);
    run({ k: "Voice", name: text }, () => {
      const key = uid();
      preview({
        k: "Pay",
        u,
        id: key,
        x: v.x,
        name: v.name,
        parts: { Food: v.x },
        version: current.current.log.length,
      });
      open("Payment", {
        shop: v.name,
        amount: String(v.x / 100),
        source: "Food",
        voice: text,
        key,
      });
    });
  }
  function attempt(a: Input) {
    if (
      a.k !== "Agent" &&
      !a.reviewed &&
      friction(s, "Sunita", a.name!, a.x!).length
    ) {
      preview({ ...a, id: uid(), u, version: s.log.length });
      open("Extra review");
      return;
    }
    run(a, (id) => {
      const e = current.current.log.at(-1)!;
      if (e.audit?.type === "BLOCKED") {
        const p = e.audit.pocket;
        open("Blocked", {
          reason: e.audit.reason,
          shop: e.name,
          source: p,
          amount: String(e.amount / 100),
          kind: a.k,
          ref: a.ref || "",
        });
      } else if (e.u === u) open("Success", { tx: id });
      else open("Delegated payment", { tx: id });
    });
  }
  function settle(reviewed = false) {
    if (!pending) return;
    const reasons = friction(s, u, pending.name!, pending.x!, !!v.urgent);
    if (!reviewed && reasons.length) {
      run(
        {
          k: "Proposal",
          name: "Extra review · " + reasons.join(" · "),
          x: pending.x,
          ref: source,
        },
        () => {
          preview({
            ...pending,
            version: current.current.log.length,
            urgent: !!v.urgent,
          });
          open("Extra review");
        },
      );
      return;
    }

    run(
      { ...pending, reviewed, urgent: !!v.urgent, k: fail ? "Fail" : "Pay" },
      (id) => {
        if (fail) {
          failure(false);
          preview({ ...pending, id: uid(), version: s.log.length + 1 });
          open("Failed");
          return;
        }
        open("Success", { tx: id });
        if (sound)
          try {
            const ctx = new AudioContext();
            [660, 990].forEach((f, i) => {
              const osc = ctx.createOscillator(),
                gain = ctx.createGain();
              osc.frequency.value = f;
              gain.gain.value = 0.06;
              osc.connect(gain).connect(ctx.destination);
              osc.start(ctx.currentTime + i * 0.12);
              osc.stop(ctx.currentTime + i * 0.12 + 0.16);
            });
          } catch {}
      },
    );
  }
  function reset() {
    setExpenseLimits({});
    clearTimeout(timer.current);
    note("");
    step(-1);
    snap.current = [];
    resetWallet();
    setSeen([]);
    localStorage.removeItem("pocket-read");
    persona("Arjun");
    language(0);
    privacy(false);
    easy(false);

    chime(false);
    results([]);
    resetKey(epoch + 1);
  }
  function tour(i: number, restart = false) {
    if (i < 0 || i > 9) {
      load();
      persona(backup.current.u, backup.current.page);
      step(-1);
      return;
    }
    if (!demo || restart) {
      language(0);
      easy(false);
      privacy(false);
      if (!demo) backup.current = { u, page };
      snap.current = [seed(true)];
    } else snap.current[scene] = s;
    if (i === 2 && i > scene && !s.log.some((e) => e.k === "Allocate"))
      return toast("Approve the six pockets first");
    if (
      i === 4 &&
      i > scene &&
      !active(s, "Arjun").some((e) => e.name === shops[0] && e.amount === 25000)
    )
      return toast("Confirm the cafe payment first");
    const z = snap.current[i] || s;
    save(z, true);
    step(i);
    persona(
      i === 7 ? "Ramesh" : "Arjun",
      [
        "Home",
        "Pockets",
        "Scan & Pay",
        "Scan & Pay",
        "Merchant Circles",
        "Scan & Pay",
        "Scan & Pay",
        "Merchant Circles",
        "Family Wallet",
        "Business Impact",
      ][i],
    );
    if (i === 2 || i === 5) scan(i === 2 ? 0 : 4);
    if (
      i === 3 &&
      !active(z, "Arjun").some((e) => e.name === shops[0] && e.amount === 25000)
    ) {
      scan(0);
      preview({
        id: uid(),
        u: "Arjun",
        k: "Pay",
        name: shops[0],
        parts: { Food: 25000 },
        x: 25000,
        version: z.log.length,
      });
      sheet("Payment");
    }
    if (i === 6) {
      scan(4);
      sheet("Alert");
    }
  }
  const button = (t: string, fn: () => void, c = "btn") => (
    <button className={c} onClick={() => fn()}>
      {T(t)}
    </button>
  );
  const row = (t: string, fn: () => void) => {
    const Icon = menuIcons[t] || ArrowRight;
    return link(t, fn, <Icon size={24} strokeWidth={1.8} />);
  };
  const link = (
    t: string,
    fn: () => void,
    icon: ReactNode = <ArrowRight size={17} />,
  ) => (
    <button key={t} className="link" onClick={() => fn()}>
      {icon}
      <span>{T(t)}</span>
      <ChevronRight size={15} />
    </button>
  );
  const clock = new Date(s.t + 19800000).toISOString().slice(11, 19);
  const amounts = (d: MapN) =>
    Object.entries(d).map(([p, x]) => <Row key={p} a={p} b={M(x)} />);
  const why = (
    <>
      <Row a="Wallet" b={M(st.wallet)} />
      <Row a="Protected excluding bills" b={M(st.locked - st.subscriptions)} />
      <Row a="Committed Subscriptions" b={M(st.subscriptions)} />
      {button("Manage subscriptions", () => go("Bills"), "text")}
      <Row a="Committed bills" b={M(st.bills)} />
      <Row a="Discretionary" b={M(st.free)} />
      <Row a="Days remaining" b={st.days} />
      <hr />
      <Row a="Daily planning rate" b={M(st.rate)} />
      <p>Discretionary funds divided by remaining days, rounded down.</p>
      <Row a="Opening allowance" b={M(st.allowance)} />
      <Row a="Spent today" b={M(st.paid)} />
      <Row a={T("Left today")} b={M(st.left)} />
      <p>
        Opening allowance less today’s net payments, capped by available funds.
      </p>
      <Row a="Lifetime rewards" b={M(r.earned)} />
      {button("What If", () => go("What If"))}
    </>
  );
  function activity(rows: typeof log) {
    return rows.length ? (
      rows.map((e) => (
        <button
          className="link"
          key={e.id}
          onClick={() => open("Receipt", { ...v, tx: e.id })}
        >
          <Icon p={e.category || e.k} />
          <span>
            {e.name || e.k}
            <small>
              {date(e.t)} · {e.k}
              {e.k === "Pay" && !pay.includes(e) ? " · Refunded" : ""}
            </small>
          </span>
          {M(
            e.other === u || e.k === "Batch"
              ? total(e.credit!)
              : e.payee && !e.principal
                ? e.amount
                : e.principal,
          )}
        </button>
      ))
    ) : (
      <p>No matching activity yet.</p>
    );
  }
  const strip = (
    <div className="strip">
      {pockets.map((p) => (
        <button key={p} onClick={() => open("Pocket", { p })}>
          <Icon p={p} />
          {meta[p]?.lock && <Lock size={13} />}
          <small>{meta[p]?.label || T(p)}</small>
          <b>{hide ? "••••" : M(b[p])}</b>
          {!hide && (
            <span className="meter" aria-hidden="true">
              <span
                style={{
                  background: colors[keys.indexOf(p)] || colors[6],
                  width: (100 * b[p]) / Math.max(st.wallet, 1) + "%",
                }}
              />
            </span>
          )}
        </button>
      ))}
    </div>
  );
  const queued = proposals(s, u);
  const home = (
    <>
      <div className="hero">
        <div className="flex items-center gap-2">
          {T("Wallet balance")}
          <button aria-label="Hide balance" onClick={() => privacy(!hide)}>
            {hide ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
          <button
            className="ml-auto limitChip"
            aria-label="RBI wallet limits"
            onClick={() => open("RBI wallet limits")}
          >
            <ShieldCheck size={15} /> {limits.small ? "Small PPI" : "Full KYC"}{" "}
            · RBI limits
          </button>
        </div>
        <Tide />
        {!hide && (
          <button
            className="coinTap"
            aria-label="Explore pocket breakdown"
            title="Explore pocket breakdown"
            onClick={() => open("Pocket breakdown")}
          >
            {" "}
            <span>↗</span>{" "}
          </button>
        )}
        <h1 key={st.wallet}>
          <span className="sr-only">Paytm Pocket AI wallet balance </span>
          {hide ? "••••••" : M(st.wallet)}
        </h1>
        <div className="actions">
          {[Plus, ArrowUpRight, ScanLine, History].map((I, i) => {
            const t = ["Add Money", "Send Money", "Scan & Pay", "History"][i];
            return (
              <button
                key={t}
                onClick={() =>
                  i === 0
                    ? open(t, {})
                    : go(i === 1 ? t : tabs[i === 2 ? 2 : 4])
                }
              >
                <i>
                  <I size={20} />
                </i>
                {T(t)}
              </button>
            );
          })}
        </div>
      </div>
      <section className="daily">
        <div className="flex items-center gap-2">
          <Sparkles size={18} />
          <b>{T("Safe to spend")}</b>
          <button className="ml-auto" onClick={() => open("Why?")}>
            {T("Why?")} ↗
          </button>
        </div>
        <h2 key={st.left}>
          {hide ? "••••" : M(st.left)} <small>{T("Today")}</small>
        </h2>
        {!hide && (
          <>
            <div
              className="meter allowance"
              role="meter"
              aria-label="Daily allowance remaining"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(
                (100 * st.left) / Math.max(1, st.allowance),
              )}
            >
              <span
                style={{
                  width: (100 * st.left) / Math.max(1, st.allowance) + "%",
                }}
              />
            </div>
            <Row
              a={T("Protected") + " · " + M(st.locked)}
              b={st.days + " " + T("days left")}
            />
            {!simple && <SpendWave s={s} u={u} today={T("Today")} />}
          </>
        )}
      </section>
      <Row
        a={<b>{T("Smart Pockets")}</b>}
        b={button("View all", () => go("Pockets"), "text")}
      />
      {strip}
      <button className="studioBanner futureLink" onClick={() => go("AI Financial Future Simulator")}>
        <ChartNoAxesCombined />
        <div>
          <b>AI Financial Future Simulator</b>
          <small>Test decisions over the next 1–12 months</small>
        </div>
        <ChevronRight />
      </button>
      <button className="studioBanner decisionLink" onClick={() => go("Can I Afford This?")}>
        <DecisionIcon />
        <div>
          <b>Can I Afford This?</b>
          <small>Compare three months with and without a purchase</small>
        </div>
        <ChevronRight />
      </button>
      <button className="studioBanner predictionLink" onClick={() => go("AI Expense Predictor")}>
        <ChartNoAxesCombined />
        <div>
          <b>AI Expense Predictor</b>
          <small>Next month’s costs, trends and savings</small>
        </div>
        <ChevronRight />
      </button>
      <button className="studioBanner" onClick={() => go("Wallet studio")}>
        <Layers />
        <div>
          <b>Wallet studio</b>
          <small>Rules, trips, bills &amp; forecasts</small>
        </div>
        <ChevronRight />
      </button>
      {queued.length > 0 &&
        button(
          queued.length + " rules to review",
          () => go("Pocket Rules"),
          "alt",
        )}
      {!hide && !simple && (
        <LimitSummary w={limits} open={() => open("RBI wallet limits")} />
      )}
      {!st.days && (
        <section>
          Cycle ended{" "}
          {u === "Arjun" &&
            button("Fund next cycle", () =>
              confirmAction({ k: "Fund", x: 1000000, parts: s.rules[u] }),
            )}
        </section>
      )}

      {u === "Arjun" && !simple && !hide && !demo && (
        <section>
          <b>How much could I save this cycle?</b>
          <p>Compare your last week with similar weeks in your wallet.</p>
          {button("Forecast my savings", () => open("Optimise"), "alt")}
          {button("View judge brief", () => go("Business Impact"), "text")}
        </section>
      )}
      <ActivePermissions {...{ s, u, run }} />
      <Hub go={go} />
      {personalised(s, u) && (
        <section>
          <b>Your merchant picks</b>
          <p>
            {pay.filter((e) => e.name === shops[0]).length} cafe visits this
            cycle · {r.stamps % 5}/5 stamps. Your next cafe reward is available
            on eligible purchases.
          </p>
        </section>
      )}
      {s.prefs[u + "categorise"] && (
        <section>
          <b>Category insight</b>
          <p>Food purchases this month · {M(spent(s, u, "Food"))}</p>
        </section>
      )}
      {!simple && (
        <>
          <section>
            {!s.prefs[u + "mute"] &&
              link("AI Insights", () => go("Ramya AI"), <Sparkles />)}
            {link(
              "Nearby offers · " + M(r.earned) + " earned",
              () => go("Merchant Circles"),
              <Gift />,
            )}
            {link("Family Wallet", () => go("Family Wallet"), <ShieldCheck />)}
            {link("What If", () => go("What If"))}
            {link("Financial Growth", () => go("Financial Growth"))}
            {link("Explore ecosystem", () => open("Menu"))}
          </section>
          <section>
            <Row
              a="My goals"
              b={button("+ Goal", () => open("Goal", {}), "text")}
            />
            {s.goals
              .filter((g) => g.u === u)
              .map((g, i) => (
                <Row
                  key={i}
                  a={g.name + " · " + g.date}
                  b={M(g.saved) + " / " + M(g.target)}
                />
              ))}
            <p>Saved in pockets · {M(b.Savings || 0)}</p>
          </section>
          <section>
            <b>Recent activity</b>
            {activity(log.filter((e) => e.amount).slice(0, 3))}
          </section>
        </>
      )}
    </>
  );
  const p = v.p || "Food",
    dest = v.dest || "Shopping",
    from = v.from || movable.find((q) => q !== dest) || "",
    reminders = Object.entries(s.reminders).filter(([, z]) => z.u === u);
  const pocketView = (
    <>
      {button("Mandates", () => go("Mandates"), "alt")}
      <ActivePermissions {...{ s, u, run }} />
      {demo && scene === 1 && !s.log.some((e) => e.k === "Allocate") ? (
        <section>
          <h3>AI allocation · ₹10,000</h3>
          {amounts(plan)}
          {button("Confirm & Apply", () => run({ k: "Allocate" }))}
        </section>
      ) : (
        <>
          <section>
            <div className="donut">
              <Donut
                data={pockets.map((name) => ({ name, value: b[name] }))}
                open={(p) => open("Pocket", { p })}
              />
              <b>{M(st.wallet)}</b>
            </div>
            {pockets.map((q) => (
              <button
                className="link"
                key={q}
                onClick={() => open("Pocket", { p: q })}
              >
                <Icon p={q} />
                <span>
                  {meta[q]?.label || (lang ? T(q) : label(q))}
                  {meta[q]?.lock && " 🔒"}
                  <small>
                    {Math.round(
                      (spent(s, u, q) * 100) / (b[q] + spent(s, u, q) || 1),
                    )}
                    % spent
                  </small>
                </span>
                {M(b[q])}
              </button>
            ))}
          </section>
          {button("Create pocket", () => open("Create", {}))}
          {button("Optimise with AI", () => open("Optimise"), "alt")}
          <label>
            <input
              type="checkbox"
              checked={!s.prefs[u + "mute"]}
              onChange={(e) =>
                run({ k: "Preference", name: "mute", flag: !e.target.checked })
              }
            />{" "}
            AI suggestions
          </label>
        </>
      )}
    </>
  );
  const scanner = (
    <>
      <section>
        <b>Pay from Pocket on Any Interoperable QR</b>
        <p>Concept Simulation • No real funds moved</p>
        {button("Try interoperable QR", () => scan(9), "alt")}
        {button("Voice to confirm", () => open("Voice command"), "alt")}
      </section>
      {!demo && navigator.onLine && (
        <UpiScanner
          onFound={(found) => {
            setScanned(found);
            go("Send Money");
          }}
        />
      )}
      <section>
        <p>{T("Simulated scanner · Select a demo QR")}</p>
        {shops.map((q, i) => (
          <button key={q} className="link" onClick={() => scan(i)}>
            <Icon p={cats[i]} />
            <span>{q}</span>
            <ScanLine size={18} />
          </button>
        ))}
      </section>
      {button("Failure Lab", () => open("Failure Lab"), "alt")}
    </>
  );
  const forecast = (() => {
    try {
      return stats(s, u, parse(v.what ?? "2500"));
    } catch {
      return null;
    }
  })();
  const what = (
    <section>
      {button(
        "What happens if I buy headphones for ₹2,500?",
        () => set("what", "2500"),
        "alt",
      )}
      {field("Purchase amount", "what", "2500")}
      {forecast ? (
        <>
          <Row a="New balance" b={M(forecast.after)} />
          <Row
            a="Daily planning rate"
            b={M(st.rate) + " → " + M(forecast.forecast)}
          />
          <div className="meter predicted" aria-hidden="true">
            <span
              style={{
                width:
                  Math.max(
                    0,
                    Math.min(
                      100,
                      (100 * forecast.forecast) / Math.max(st.rate, 1),
                    ),
                  ) + "%",
              }}
            />
          </div>
          <Row a="Savings unchanged" b={M(b.Savings || 0)} />
          <Row a="Shopping shortfall" b={M(forecast.short)} />
          <Row a="Projected gap" b={M(forecast.gap)} />
          <Row a="Earliest feasible date" b={forecast.feasible} />
          <p>
            Assumes {M(st.allowance)}/day for {st.days} days less today’s spend.
            Uses Shopping and the next planned Shopping allocation, with
            protected pockets excluded.
          </p>
        </>
      ) : (
        <p>Enter a valid positive amount.</p>
      )}
      {button("Time scrubber", () => go("Time scrubber"), "alt")}
    </section>
  );
  const history = (
    <section>
      {field("Search", "search")}
      {select("Status", "status", [
        "All",
        "Refunded",
        "Settled",
        ...new Set(log.map((e) => e.k)),
      ])}
      {select("Category", "category", [
        "All",
        ...new Set(cats.filter(Boolean)),
      ])}
      {activity(
        log
          .filter(
            (e) =>
              (!v.search ||
                (e.name + e.id + e.k)
                  .toLowerCase()
                  .includes(v.search.toLowerCase())) &&
              (!v.status ||
                v.status === "All" ||
                v.status === e.k ||
                (e.k === "Pay" &&
                  v.status === (pay.includes(e) ? "Settled" : "Refunded"))) &&
              (!v.category ||
                v.category === "All" ||
                e.category === v.category),
          )
          .slice(0, v.all ? 1000 : 18),
      )}
      {button("Show all", () => set("all", "1"), "text")}
    </section>
  );
  const family = u === "Arjun" || u === "Sunita";
  function content() {
    const x = pending?.x || 0,
      bonus = offer(s, shop, x).reward,
      charge = x - (pending?.flag ? 5000 : 0);
    const nextMonth = new Date(date(s.t));
    const originalDay = nextMonth.getUTCDate();
    nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 2, 0);
    nextMonth.setUTCDate(Math.min(originalDay, nextMonth.getUTCDate()));
    const net = amt - (v.voucher ? 5000 : 0),
      short = net - (b[source] || 0),
      dt = date(nextMonth.getTime());
    const mine = tx?.u === u,
      txAmount = tx ? (mine ? tx.amount : total(tx.credit || {})) : 0,
      demoNotice = "DEMO — NO MONEY TRANSFERRED";
    const detail =
      tx &&
      [
        demoNotice,
        mine ? tx.name : "From " + tx.u,
        tx.k + " " + M(txAmount),
        tx.id,
        new Date(tx.t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) +
          " IST",
        ...Object.entries((mine ? tx.d : tx.credit) || {}).map(
          ([p, x]) => p + " " + M(x),
        ),
        ...(mine ? ["Reward " + M(tx.reward || 0)] : []),
      ].join("\n");
    switch (modal) {
      case "Voice command":
        return <Voice lang={lang} hear={hear} />;
      case "Delegated payment":
        return (
          <>
            <h3>
              {tx?.name} · {M(tx?.amount || 0)}
            </h3>
            <p>Sunita’s wallet paid under delegation. Reference {tx?.id}</p>
            {button("Done", () => open(""))}
          </>
        );
      case "Blocked":
        return (
          <>
            <h3>
              {v.shop} · ₹{v.amount}
            </h3>
            <p role="alert">{v.reason}</p>
            <b>No funds moved</b>
            {v.kind === "Circle" &&
              button("Ask Parent", () =>
                run({
                  k: "AskParent",
                  ref: v.ref,
                  name: v.shop,
                  x: parse(v.amount),
                }),
              )}
            {v.kind === "Agent" &&
              button("Review manually", () =>
                open("Enter amount", {
                  shop: v.shop,
                  amount: v.amount,
                  source: v.source,
                  key: uid(),
                }),
              )}
            {button("AI Action Log", () => go("AI Action Log"), "alt")}
          </>
        );
      case "Extra review":
        return (
          pending && (
            <>
              <h3>Pause before paying</h3>
              <b>
                {pending.name} · {M(x)}
              </b>
              <p>Rule-based simulation only. No live fraud detection.</p>
              {friction(
                s,
                pending.k === "Pay" ? u : "Sunita",
                pending.name!,
                x,
                pending.urgent,
              ).map((z) => (
                <p key={z}>• {z}</p>
              ))}
              <p>
                Verify the payee and amount independently. Do not proceed
                because someone is rushing you.
              </p>
              {button("Cancel payment", () => open(""), "alt")}
              {button("I checked · Confirm payment", () =>
                pending.k === "Pay"
                  ? settle(true)
                  : attempt({ ...pending, reviewed: true }),
              )}
            </>
          )
        );
      case "RBI wallet limits":
        return (
          <>
            <p>{framing}</p>
            <p>
              Simulation only · {u} · {date(s.t)}
            </p>
            <h3>
              {limits.small
                ? "Small PPI · no cash loading"
                : "Full-KYC prepaid wallet"}
            </h3>
            <Row a="Balance" b={M(limits.held) + " / " + M(limits.cap)} />
            <LimitGraph w={limits} />
            <Row a="Can add now" b={M(limits.room)} />
            {limits.small ? (
              <>
                <Row
                  a="Loaded this month"
                  b={M(limits.loaded) + " / ₹10,000"}
                />
                <Row
                  a="Loaded since April"
                  b={M(limits.annual) + " / ₹1,20,000"}
                />
                <p>
                  Purchases only. No cash withdrawals or outgoing transfers.
                  Spending does not restore the monthly loading allowance.
                </p>
              </>
            ) : (
              <>
                <Row
                  a="Transfers this month"
                  b={M(limits.sent) + " / ₹10,000"}
                />
                <Row a="Can still send" b={M(limits.remaining)} />
                <p>
                  All recipients in this demo are unregistered. Person-to-person
                  and family transfers share the monthly limit. Merchant
                  purchases do not use it.
                </p>
              </>
            )}
            <p>
              All pockets share one balance cap. Refunds return to the original
              wallet even above that cap.
            </p>
            {u === "Arjun" && (
              <section>
                <b>Test a different wallet type</b>
                <p>
                  The test wallet starts with this cycle’s ₹10,000 allowance.
                  Prior-cycle history is excluded. No identity verification
                  takes place.
                </p>
                {button(
                  limits.small ? "Simulate full KYC" : "Simulate small PPI",
                  () =>
                    run({
                      k: "Preference",
                      name: "smallPPI",
                      flag: !limits.small,
                    }),
                )}
              </section>
            )}
            <p>
              Independent demo of selected rules for a hypothetical issuer. RBI
              cancelled Paytm Payments Bank’s banking licence on 24 April 2026.
              This demo is not a service of that bank.
            </p>
            <a
              target="_blank"
              rel="noreferrer"
              href="https://rbi.org.in/commonman/english/Scripts/FAQs.aspx?Id=2812"
            >
              RBI prepaid wallet FAQ
            </a>{" "}
            ·{" "}
            <a
              target="_blank"
              rel="noreferrer"
              href="https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=62621"
            >
              Licence notice
            </a>
          </>
        );
      case "Menu":
        return (
          <>
            {row("Launch Demo", () => {
              open("");
              tour(0, true);
            })}
            {row("Judge's Demo & Architecture", () => open("Judge"))}
            {extras.map((q) => row(q, () => go(q)))}
            {row("RBI wallet limits", () => open("RBI wallet limits"))}
            {row("Failure Lab", () => open("Failure Lab"))}
            {row(simple ? "Standard mode" : "Simple mode", () => easy(!simple))}
            {row(sound ? "Mute chime" : "Enable chime", () => chime(!sound))}
            {row(guideOff ? "Show AI guide" : "Hide AI guide", () =>
              useGuide.getState().hide(!guideOff),
            )}
            {row("Reset Demo State", () => open("Reset"))}
          </>
        );
      case "Judge":
        return judge;
      case "Reset":
        return (
          <>
            Restore the initial wallets and erase all local changes?
            {button("Reset All Data", reset)}
          </>
        );
      case "Why?":
        return why;
      case "Notifications":
        return (
          <>
            {Object.entries(family ? s.requests : {}).map(([id, q]) => (
              <p key={id}>
                Family request · {M(q.amount)} · {q.status}
              </p>
            ))}
            {reminders.map(([id, z]) => (
              <section key={id}>
                {z.name} · {z.date <= date(s.t) ? "Due now" : z.date}
                {field("Date", id, z.date, "date")}
                {button("Update", () =>
                  run({
                    k: "Reminder",
                    name: z.name,
                    ref: id,
                    when: v[id] || z.date,
                  }),
                )}
                {button(
                  "Cancel reminder",
                  () => run({ k: "Cancel", ref: id }),
                  "alt",
                )}
              </section>
            ))}
            {activity(log.slice(0, 5))}
            {button("Advance 30 days", () => run({ k: "Time", x: 30 * day }))}
          </>
        );
      case "Add Money":
      case "Send Money":
        return (
          <>
            {field("Amount ₹", "amount")}
            {modal === "Send Money" && (
              <>
                {select(
                  "Recipient",
                  "recipient",
                  people.filter((q) => q !== u),
                )}
                {select("Pocket", "from", movable)}
              </>
            )}
            {button("Preview", () =>
              safe(() =>
                confirmAction({
                  k: modal === "Add Money" ? "Add" : "Send",
                  name:
                    modal === "Add Money"
                      ? "Unallocated"
                      : v.recipient || people.find((q) => q !== u),
                  ref: v.from || movable[0],
                  x: parse(v.amount),
                }),
              ),
            )}
          </>
        );
      case "Confirm":
        return (
          pending && (
            <>
              <h3>
                {pending.k} · {pending.name} {pending.x ? M(pending.x) : ""}
              </h3>
              {pending.k === "Add" && (
                <Row a="Available to load" b={M(limits.room)} />
              )}
              {pending.k === "Send" && (
                <Row a="Transfer allowance" b={M(limits.remaining)} />
              )}
              {pending.ref && <p>Source or reference · {pending.ref}</p>}
              {pending.parts && (
                <Diff
                  b={b}
                  d={
                    pending.k === "Fund"
                      ? merge(plan, pending.parts)
                      : pending.parts
                  }
                />
              )}
              {pending.k === "Add" && (
                <Row a="New wallet balance" b={M(st.wallet + pending.x!)} />
              )}
              {pending.k === "Send" && (
                <Row a="New wallet balance" b={M(st.wallet - pending.x!)} />
              )}
              {pending.k === "Add" ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    addFunds();
                  }}
                >
                  <Row a="From" b="Main account (simulated bank)" />
                  {!account && (
                    <p className="safetyNote">
                      Demo confirmation code:{" "}
                      <b data-testid="add-code">{demoCode}</b>
                    </p>
                  )}
                  <Field
                    title={
                      account ? "Your Pocket AI password" : "Confirmation code"
                    }
                    type={account ? "password" : "text"}
                    value={secret}
                    set={typeSecret}
                  />
                  <p>
                    <b>Never enter your UPI PIN here.</b> Only your bank or UPI
                    app may ask for it. No real money is moved.
                  </p>
                  <button className="btn">Confirm & Apply</button>
                </form>
              ) : (
                button("Confirm & Apply", () => run(pending))
              )}
            </>
          )
        );
      case "Enter amount":
        return (
          <>
            <h3>{shop}</h3>
            {shop === "Other" && (
              <p>Concept Simulation • No real funds moved</p>
            )}
            <label>
              <input
                type="checkbox"
                checked={!!v.urgent}
                onChange={(e) => set("urgent", e.target.checked ? "1" : "")}
              />{" "}
              Simulate urgent QR
            </label>
            <p>
              {cat
                ? T("Matched by merchant category") + " · " + T(cat)
                : "Unknown category • select a pocket"}
            </p>
            {field("Amount ₹", "amount")}
            {select(
              "Pocket",
              "source",
              [...new Set([cat, ...available])],
              source,
            )}
            {r.vouchers > 0 && shop === shops[0] && (
              <label>
                <input
                  type="checkbox"
                  checked={!!v.voucher}
                  onChange={(e) => set("voucher", e.target.checked ? "1" : "")}
                />{" "}
                Use ₹50 cafe voucher
              </label>
            )}
            {button("Review payment", review)}
          </>
        );
      case "Payment":
        return (
          <div className="center">
            <h3>{shop}</h3>
            <h1>{M(x)}</h1>
            {v.voice && (
              <section className="safetyNote">
                <p>{v.voice}</p>
                <b>
                  Voice parsed intent only • Tap required to authorise (Audio
                  deepfake protection)
                </b>
                <p>Simulated transcription. No audio authentication.</p>
              </section>
            )}
            <section className="left">
              <b>{T("✨ AI Payment Recommendation")}</b>
              <h3>
                {source === "Food" ? "🍔 " : ""}
                {T(source)} {T("Pocket")}
              </h3>
              <Row a={T("Available")} b={M(b[source])} />
              <Row a={T("After Payment")} b={M(b[source] - charge)} />
              <hr />
              <Row a={T("🎁 Merchant Reward")} b={M(bonus)} />
              <p>
                {T(
                  st.left >= charge
                    ? "🟢 Within daily budget"
                    : "Above daily budget",
                )}
              </p>
              {bonus === 1000 && source === "Food" && (
                <p>
                  {T(
                    "This payment fits within your food budget and earns a ₹10 merchant-funded reward.",
                  )}
                </p>
              )}
            </section>
            {T("Safe to spend after payment")}
            <h2>{M(Math.max(0, st.left - charge))}</h2>
            {button(T("Confirm & Pay") + " " + M(charge), settle)}
            {button(
              "Change Payment Pocket",
              () => open("Enter amount"),
              "text",
            )}
          </div>
        );
      case "Alert":
        return (
          <div className="center alert">
            <p>
              {lang ? (
                T("Over budget") + " " + M(short)
              ) : (
                <>
                  This purchase exceeds your
                  <br />
                  {source.toLowerCase()} budget by {M(short)}.
                </>
              )}
            </p>
            <p>{T("Your emergency money is safe.")}</p>
            <h3>{T("Suggested alternatives")}</h3>
            {button("Create a Savings Goal", () => open("Goal"))}
            {button("Adjust My Budget", () => open("Adjust"))}
            {button("Remind Me Next Month", () =>
              run({ k: "Reminder", name: shop + " " + M(amt), when: dt }, () =>
                open("Notifications"),
              ),
            )}
            {button("Review Payment Options", () => open("Split"))}
            {button(
              "Wait 24 hours",
              () =>
                run(
                  {
                    k: "Wish",
                    x: amt,
                    name:
                      shop === "D-Mart" && amt === 250000
                        ? "Headphones · D-Mart"
                        : shop,
                  },
                  () => go("Wishlist"),
                ),
              "alt",
            )}
          </div>
        );
      case "Goal":
        return (
          <>
            {field("Goal name", "goal", v.shop || "Headphones")}
            {field("Target ₹", "target", v.amount || "2500")}
            {field("Already saved ₹", "saved", "0")}
            {field("Target date", "date", dt, "date")}
            {button("Save goal", () =>
              safe(() =>
                run({
                  k: "Goal",
                  name: v.goal ?? v.shop ?? "Headphones",
                  x: parse(v.target ?? v.amount ?? "2500"),
                  saved: v.saved && v.saved !== "0" ? parse(v.saved) : 0,
                  when: v.date || dt,
                }),
              ),
            )}
          </>
        );
      case "Adjust":
      case "Split": {
        const adjust = modal === "Adjust",
          options = available.filter((q) =>
            adjust
              ? ["Entertainment", "Food"].includes(q) && q !== source
              : !meta[q]?.restrict || meta[q].restrict === cat,
          );
        const val = (q: string) =>
          v["part" + q] ??
          String(
            (q === source ? b[q] : q === "Entertainment" ? short : 0) / 100,
          );
        return (
          <>
            {options.map((q) => (
              <div key={q}>
                {field(q + " · " + M(b[q]), "part" + q, val(q))}
                <small>
                  Remaining {M(b[q] - Math.round(Number(val(q)) * 100))}
                </small>
              </div>
            ))}
            <Row a="Required" b={M(adjust ? short : net)} />
            <Row a="After purchase today" b={M(Math.max(0, st.left - net))} />
            {button(adjust ? "Preview transfer" : "Preview split", () =>
              safe(() => {
                const parts: MapN = {};
                for (const q of options)
                  if (val(q) && val(q) !== "0") {
                    const x = parse(val(q));
                    check(x <= b[q], "Insufficient funds");
                    parts[q] = adjust ? -x : x;
                  }
                check(
                  total(parts) === (adjust ? -short : net),
                  "Check split total",
                );
                if (adjust)
                  confirmAction({
                    k: "Move",
                    parts: { ...parts, [source]: short },
                  });
                else {
                  preview({
                    k: "Pay",
                    parts,
                    name: shop,
                    x: amt,
                    flag: !!v.voucher,
                    u,
                    id: v.key,
                    version: s.log.length,
                  });
                  open("Confirm split");
                }
              }),
            )}
            {button("Cancel", () => open(""), "text")}
          </>
        );
      }
      case "Confirm split":
        return (
          <>
            {amounts(pending!.parts!)}
            {button("Confirm & Pay " + M(charge), settle)}
          </>
        );
      case "Failed":
        return <>Payment failed. No money moved.{button("Retry", settle)}</>;
      case "Success":
      case "Receipt":
        return (
          tx && (
            <div className="center">
              {modal === "Success" && (
                <div className="success">
                  <Burst />
                  <CheckCircle2 size={54} />
                </div>
              )}
              <h2>{M(txAmount)}</h2>
              <pre>{detail}</pre>
              <a
                download={tx.id + ".txt"}
                href={
                  "data:text/plain;charset=utf-8," + encodeURIComponent(detail!)
                }
              >
                {T("Download receipt")}
              </a>
              {tx.k === "Pay" && (
                <>
                  <Row a={T("Left today")} b={M(st.left)} />
                  <Row a={T("Food remaining")} b={M(b.Food || 0)} />
                  <Row a={T("Cafe stamps")} b={r.stamps + "/5"} />
                  {modal === "Receipt" &&
                    pay.includes(tx) &&
                    button(
                      "Refund Transaction",
                      () => run({ k: "Refund", ref: tx.id }),
                      "alt",
                    )}
                </>
              )}
              {queued.some((z) => z.ref === tx.id) &&
                button("Review round-up", () => go("Pocket Rules"), "alt")}
              {button("Done", () => open(""))}
            </div>
          )
        );
      case "Failure Lab":
        return (
          <>
            <p>
              Demo time is paused. Advance the clock to test duplicates and
              rollover.
            </p>
            {date(s.t)} · {clock} IST
            {button(
              fail ? "Cancel simulated failure" : "Fail next payment",
              () => {
                failure(!fail);
                open("");
              },
            )}
            {button(
              "Simulate duplicate",
              () => {
                const e = pay.at(-1);
                if (!e) return error("Pay first");
                safe(() => {
                  apply(s, {
                    k: "Pay",
                    id: uid(),
                    u,
                    x: e.amount,
                    name: e.name,
                    parts: Object.fromEntries(
                      Object.entries(e.d).map(([p, x]) => [p, -x]),
                    ),
                  });
                  toast("Window elapsed · simulation only");
                });
              },
              "alt",
            )}
            {[59, 1, 60, 86400, 1728000].map((n) => (
              <div key={n}>
                {button(
                  "Advance " + (n >= 86400 ? n / 86400 + " days" : n + "s"),
                  () =>
                    run({ k: "Time", x: n * 1000 }, () =>
                      toast("Clock updated"),
                    ),
                  "alt",
                )}
              </div>
            ))}
          </>
        );
      case "Pocket breakdown":
        return (
          <PocketWheel
            items={pockets
              .filter((p) => b[p] > 0)
              .map((p) => ({
                key: p,
                name: meta[p]?.label || T(p),
                value: b[p],
              }))}
            view={(p) => open("Pocket", { p })}
          />
        );
      case "Pocket":
        return (
          <>
            <h3>{label(p)}</h3>
            <Row a="Current allocation" b={M(b[p] + spent(s, u, p))} />
            <Row a="Available" b={M(b[p])} />
            <p>
              {meta[p]?.lock
                ? "Protected from checkout"
                : "Set a limit to control monthly spending."}
            </p>
            {meta[p]?.restrict ||
            p === "Family Emergency" ||
            p === "Reward Cash" ? (
              <p>
                Managed pocket · {meta[p]?.restrict || p}{" "}
                {meta[p]?.limit && " · Monthly limit " + M(meta[p].limit!)}
              </p>
            ) : (
              <>
                {field("Display name", "rename", meta[p]?.label || p)}
                {field(
                  "Monthly limit ₹ (blank for none)",
                  "limit",
                  String((meta[p]?.limit || 0) / 100 || ""),
                )}
                <label>
                  <input
                    type="checkbox"
                    checked={
                      v.lock === undefined ? !!meta[p]?.lock : v.lock === "yes"
                    }
                    onChange={(e) =>
                      set("lock", e.target.checked ? "yes" : "no")
                    }
                  />{" "}
                  Protect pocket
                </label>
                {button("Save settings", () =>
                  safe(() =>
                    run({
                      k: "Edit",
                      name: p,
                      meta: {
                        label: v.rename || meta[p]?.label || p,
                        lock:
                          v.lock === undefined
                            ? meta[p]?.lock
                            : v.lock === "yes",
                        limit:
                          v.limit === undefined
                            ? meta[p]?.limit
                            : v.limit
                              ? parse(v.limit)
                              : undefined,
                      },
                    }),
                  ),
                )}
                {button("Transfer", () => open("Transfer", { dest: p }), "alt")}
                {!b[p] &&
                  button(
                    "Delete empty pocket",
                    () => run({ k: "Edit", name: p, meta: { deleted: true } }),
                    "text",
                  )}
              </>
            )}{" "}
            {activity(log.filter((e) => e.d[p] || e.credit?.[p]).slice(0, 4))}
          </>
        );
      case "Create":
        return (
          <>
            {field("Pocket name", "new")}
            {button("Create", () =>
              safe(() => {
                check(
                  v.new?.trim() &&
                    (!Object.hasOwn(b, v.new) || meta[v.new]?.deleted),
                  "Choose a unique name",
                );
                run({ k: "Edit", name: v.new, meta: { deleted: false } });
              }),
            )}
          </>
        );
      case "Transfer":
        return (
          <>
            {select("From", "from", movable, from)}
            {select("To", "dest", pockets, dest)}
            {field("Amount ₹", "amount")}
            {button("Preview", () =>
              safe(() => {
                check(from !== dest, "Select different pockets");
                const x = parse(v.amount);
                confirmAction({ k: "Move", parts: { [from]: -x, [dest]: x } });
              }),
            )}
          </>
        );
      case "Optimise": {
        if (!s.prefs[u + "forecast"])
          return (
            <>
              <h3>Forecast my savings</h3>
              <p>
                Allow local analysis of up to 90 days of demo purchase
                categories, dates and amounts to estimate spare funds? No
                upload. Withdraw anytime in Compliance & Consent.
              </p>
              {button("Allow local forecast", () =>
                run(
                  { k: "Preference", name: "forecast", flag: true },
                  () => {},
                ),
              )}
            </>
          );
        const best = savingsForecast(s, u)[0];
        if (!best)
          return (
            <p>
              No savings move suggested. We need enough history and an open
              pocket with a projected surplus.
            </p>
          );
        const { p, expected, amount } = best;
        const d = { [p]: -amount, Savings: amount };
        return (
          <>
            <small>LOCAL ML · 5 NEAREST WEEKS</small>
            <h3>
              Move {M(amount)} from {p} to Savings?
            </h3>
            <p>
              We matched your last seven days across four categories to five
              similar periods in your demo history. The average {p} spend over
              the following {st.days} days was {M(expected)}.
            </p>
            <p>
              {p} has the most room. Keep at least half of the estimated surplus
              as a buffer. This estimate can change after a purchase.
            </p>
            <div className="savingsSplit">
              <div className="meter">
                <span style={{ width: (100 * expected) / b[p] + "%" }} />
                <span style={{ width: (100 * amount) / b[p] + "%" }} />
              </div>
              <small>
                Forecast {M(expected)} · Save {M(amount)} · Buffer{" "}
                {M(b[p] - expected - amount)}
              </small>
            </div>
            <Diff b={b} d={d} />
            {button("Confirm & Apply", () =>
              run({
                k: "Move",
                name: "Forecast savings",
                parts: d,
                version: s.log.length,
              }),
            )}
          </>
        );
      }
    }
  }
  const checks = monitor(s),
    last = log[0],
    all = active(s),
    hist = s.log.filter((e) => e.u === "Arjun" && e.k === "History");
  const closes = Array.from({ length: 90 }, (_, i) =>
    total(balance(s, "Arjun", s.t - day * i)),
  );
  const judge = (
    <>
      <div className="judgeTitle">
        <i>
          <PanelRight size={21} />
        </i>
        <div>
          <b>Judge’s Demo & Architecture</b>
          <small>
            {demo
              ? "Scene " + (scene + 1) + " · " + scenes[scene]
              : "Free exploration · " + clock + " IST"}
          </small>
        </div>
      </div>
      <section className="tour">
        <Tide />
        <small>GUIDED WALKTHROUGH</small>
        <h2>Follow the money</h2>
        <p>One allowance, one lunch and both sides of a wallet payment.</p>
        <button
          className="btn"
          onClick={() => {
            open("");
            tour(0, true);
          }}
        >
          <Play size={16} fill="currentColor" />
          {demo ? "Restart Demo" : "Launch Demo"} <span>90 sec</span>
        </button>
      </section>
      <section>
        <Row
          a={
            <b className="flex items-center gap-2">
              <ShieldCheck size={19} /> Trust Ledger
            </b>
          }
          b={<em>● LIVE</em>}
        />
        <small>Invariant Monitor</small>
        <Proof s={s} u={u} />
        {Object.entries(checks).map(([k, v]) => (
          <div className="check" key={k}>
            {v ? <Check size={16} /> : <X />}
            {k}
          </div>
        ))}
        {button("Try to break it", () => results(probes()), "alt")}
        {result.map((x, i) => (
          <p key={x}>
            {["Double tap", "Replay", "Locked debit", "Double refund"][i]} · {x}
          </p>
        ))}
      </section>
      <section>
        <b>Ledger event</b>
        {last.k === "Refund" && (
          <p>
            Reversal {last.id} · original {last.ref} · {M(last.principal)} net
            restored
          </p>
        )}
        <small>
          {latest?.id || last.id} · {latest?.name || last.name}
        </small>
        {latest ? (
          <>
            {Object.entries(latest.d).map(([p, x]) => {
              const after = balance(
                { ...s, log: s.log.slice(0, s.log.indexOf(latest) + 1) },
                latest.u,
              )[p];
              return <Row key={p} a={p} b={M(after - x) + " → " + M(after)} />;
            })}
            <Row a="Collection" b={M(-latest.principal)} />
            <Row a="Reward liability" b={M(latest.reward || 0)} />
          </>
        ) : (
          <Row
            a={last.k}
            b={
              M(
                st.wallet -
                  (last.u === u ? last.principal : total(last.credit || {})),
              ) +
              " → " +
              M(st.wallet)
            }
          />
        )}
      </section>
      <section>
        <b>Architecture</b>
        <p>UI → Validation → Ledger → Derived views</p>
        <p>
          Smart Rule Engine (Demo) or opted-in Live AI → typed proposal → local
          validation → user confirmation.
        </p>
      </section>
      <section>
        <b>Hypothesis Scorecard</b>
        <p>Simulated activity only · Does planning increase repeat use?</p>
        <Row a="Funded closes / 90" b={closes.filter(Boolean).length} />
        <Row
          a="Average close"
          b={M(Math.floor(closes.reduce((a, b) => a + b, 0) / 90))}
        />
        <Row
          a="Payments / active student"
          b={hist.length + active(s, "Arjun").length}
        />
        <p>Do rewards and payouts bring customers back?</p>
        <Row
          a="Repeat cafe customers"
          b={
            people.filter(
              (q) => active(s, q).filter((e) => e.name === shops[0]).length > 1,
            ).length
          }
        />
        <Row
          a="Reward cost"
          b={M(all.reduce((a, e) => a + (e.reward || 0), 0))}
        />
        <Row a="Ravi purchases" b={active(s, "Ravi").length} />
        <p>Do users choose discovery?</p>
        <Row
          a="Opt-in"
          b={
            people.filter((q) =>
              Object.keys(s.prefs).some(
                (k) => k.startsWith(q + "growth") && s.prefs[k],
              ),
            ).length *
              20 +
            "%"
          }
        />
        <Row
          a="Explorations"
          b={s.log.filter((e) => e.k === "Explore").length}
        />
      </section>
      {button("Business Impact", () => go("Business Impact"), "alt")}
      {button("Reset Demo State", () => open("Reset"), "text")}
    </>
  );
  const controls = demo && (
    <div className="controls">
      <div
        className="pace"
        key={scene}
        style={{ animationDuration: times[scene + 1] - times[scene] + "s" }}
      />
      <b>
        {scene + 1}/10 · {scenes[scene]}
      </b>
      <small>
        {times[scene]}–{times[scene + 1]}s
      </small>
      <div>
        {button("Previous", () => tour(Math.max(0, scene - 1)), "text")}
        {button("Skip", () => tour(-1), "text")}
        {button("Restart Demo", () => tour(0, true), "text")}
        {modal !== "Reset" && (
          <button
            aria-label="Reset All Data"
            className="text"
            onClick={() => open("Reset")}
          >
            ↺
          </button>
        )}
        {button(scene === 9 ? "Finish" : "Next", () => tour(scene + 1), "text")}
      </div>
    </div>
  );
  if (!ready)
    return (
      <main className="splash">
        <h1>Paytm Pocket AI</h1>
      </main>
    );
  const wide =
    ["Platform", "Business Impact"].includes(page) ||
    (page === "Merchant Circles" && u === "Ramesh");
  const common = { s, u, run, go, persona, lang };
  const liveGrants = permissions(s, u).filter(
    (g) => g.permission!.expires > s.t && !revoked(s, g.id),
  );
  return (
    <main
      className={
        (paused ? "paused " : "") +
        (dark ? "dark " : "") +
        (simple ? "simple " : "") +
        (demo ? "guided " : "") +
        (wide ? "wide" : "")
      }
      key={epoch}
    >
      <header>
        {/* A plain link, so the click reloads the app like a site logo. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="brand" href="/">
          <i>
            <Layers />
          </i>
          Paytm Pocket AI
        </a>
        <a className="accountLink" href={account ? "/account" : "/login"}>
          {account ? "My account" : "Log in"}
        </a>
        <button
          className="motionControl"
          aria-label={paused ? "Resume animations" : "Pause animations"}
          title={paused ? "Resume animations" : "Pause animations"}
          onClick={() => {
            pause(!paused);
            localStorage.setItem("pause-motion", String(!paused));
          }}
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
        <button
          className="desktop"
          aria-label="Toggle judge panel"
          onClick={() => (wide ? open("Judge") : toggle(!panel))}
        >
          <PanelRight size={19} />
        </button>
      </header>
      <div className="workspace">
        <article>
          <div className="top">
            <button className="avatar" onClick={() => open("Profiles")}>
              {shown(u)[0]}
            </button>
            <button className="user" onClick={() => open("Profiles")}>
              <small>
                {T(+clock.slice(0, 2) < 12 ? "Good morning" : "Welcome back")}
              </small>
              {shown(u)} ⌄
            </button>
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => language(+e.target.value)}
            >
              {["English", "हिंदी", "తెలుగు", "ಕನ್ನಡ"].map((x, i) => (
                <option value={i} key={x}>
                  {x}
                </option>
              ))}
            </select>
            <button
              className="bell"
              aria-label={
                "Notifications" +
                (unread.length ? ", " + unread.length + " unread" : "")
              }
              onClick={() => open("Notifications")}
            >
              <Bell size={19} />
              {unread.length > 0 && (
                <span className="badge" aria-hidden="true">
                  {unread.length > 9 ? "9+" : unread.length}
                </span>
              )}
            </button>
            <button
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={switchTheme}
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <button aria-label="Menu" onClick={() => open("Menu")}>
              <Menu size={21} />
            </button>
          </div>
          {!!liveGrants.length && (
            <div className="revokeBar">
              {liveGrants.map((g) => (
                <div key={g.id}>
                  <span>
                    {g.permission?.member || "Pocket AI"} ·{" "}
                    {g.permission?.pocket}
                  </span>
                  <button onClick={() => run({ k: "Revoke", ref: g.id })}>
                    Revoke Mandate
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="scroll" key={page + u}>
            {page !== "Home" && <h2>{T(page)}</h2>}
            {scene === 8 &&
              page !== "Financial Growth" &&
              button("Financial Growth", () => go("Financial Growth"))}
            {safety.includes(page) ? (
              <Permissions {...common} page={page} attempt={attempt} />
            ) : labPages.includes(page) ? (
              <Lab {...common} page={page} />
            ) : page === "Home" ? (
              home
            ) : page === "Send Money" ? (
              <SendMoney
                s={s}
                u={u}
                owner={account?.name || u}
                signedIn={!!account}
                submit={transfer}
                scanned={scanned}
                onScanned={() => setScanned(undefined)}
              />
            ) : page === "Pockets" ? (
              pocketView
            ) : page === "Scan & Pay" ? (
              scanner
            ) : page === "Activity" ? (
              history
            ) : page === "What If" ? (
              what
            ) : page === "Ramya AI" ? (
              <>
                <Voice lang={lang} hear={hear} />
                <Coach {...common} />
              </>
            ) : page === "AI Financial Future Simulator" ? (
              <Future
                key={u}
                s={s}
                u={u}
                limit={expenseLimits[u]}
                allow={() => run({ k: "Preference", name: "expenseForecast", flag: true })}
              />
            ) : page === "Can I Afford This?" ? (
              <Decision
                key={u}
                s={s}
                u={u}
                go={go}
                allow={() => run({ k: "Preference", name: "expenseForecast", flag: true })}
              />
            ) : page === "AI Expense Predictor" ? (
              <ExpensePredictor
                key={u}
                s={s}
                u={u}
                limit={expenseLimits[u]}
                updateLimit={(value) => setExpenseLimits((limits) => ({ ...limits, [u]: value }))}
                allow={(flag) => run({ k: "Preference", name: "expenseForecast", flag })}
              />
            ) : page === "Analytics" ? (
              <Analytics {...common} />
            ) : page === "Business Impact" ? (
              <Impact tryModel={() => open("Optimise")} />
            ) : (
              <Ecosystem {...common} page={page} />
            )}
          </div>
          {!modal && controls}
          {!modal && err && (
            <button className="err" onClick={() => error("")}>
              {err} ×
            </button>
          )}
          <nav>
            {[Home, Layers, ScanLine, Sparkles, Activity].map((I, i) => (
              <button
                key={i}
                className={page === tabs[i] ? "on" : ""}
                onClick={() => go(tabs[i])}
              >
                <i>
                  <I size={i === 2 ? 24 : 20} />
                </i>
                {T(tabs[i])}
              </button>
            ))}
          </nav>
        </article>
        {panel && !wide && modal !== "Judge" && <aside>{judge}</aside>}
      </div>
      <Dialog.Root
        open={!!modal}
        onOpenChange={(x) => {
          if (!x) open("");
        }}
      >
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className={modal === "Menu" ? "sheet menuSheet" : "sheet"}
          aria-describedby={undefined}
        >
          <Dialog.Title>
            {T(
              (
                {
                  Payment: "Paytm Pocket AI",
                  Alert: "✨ Pocket AI Alert",
                  Success: "Payment successful",
                } as Record<string, string>
              )[modal] || modal,
            )}
          </Dialog.Title>
          <Dialog.Close aria-label="Close">
            <X size={19} />
          </Dialog.Close>
          {modal === "Profiles" ? (
            <>
              {link("Compliance & Consent", () => go("Compliance & Consent"))}
              {link(account ? "My account" : "Log in or sign up", () =>
                location.assign(account ? "/account" : "/login"),
              )}
              {people.map((q, i) =>
                link(shown(q) + " · " + roles[i], () => persona(q)),
              )}
            </>
          ) : (
            content()
          )}
          {err && (
            <div className="err" role="alert">
              {err}
            </div>
          )}
          {controls}
        </Dialog.Content>
      </Dialog.Root>
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </main>
  );
}
