import { ReactNode, useEffect, useState } from "react";
import { Layers } from "lucide-react";

export async function api(url: string, data?: unknown, method = "POST") {
  const res = await fetch(
    url,
    data === undefined
      ? undefined
      : {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(out.error || "Request failed. Try again.");
  return out;
}

export function Shell({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const [dark, theme] = useState(false);
  useEffect(() => theme(localStorage.getItem("pocket-theme") === "dark"), []);
  return (
    <main className={"auth" + (dark ? " dark" : "")}>
      <header>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="brand" href="/">
          <i>
            <Layers />
          </i>
          Paytm Pocket AI
        </a>
      </header>
      <div className="authBody">
        <h1>{title}</h1>
        <p className="demoContacts">
          For local OTP demos, use an @example.com address, a fictional number
          starting with 9000, 8000 or 7000, and a unique test password.
        </p>
        {children}
      </div>
    </main>
  );
}

export type Pending = {
  flow: string;
  channels: ("email" | "mobile")[];
  expiresIn: number;
  cooldown: number;
  simulated?: Record<string, string>;
};

// One code box per channel, with its own expiry and resend countdown.
export function Codes({
  pending,
  extra,
  done,
}: {
  pending: Pending;
  extra?: Record<string, string>;
  done: () => void;
}) {
  return (
    <>
      {pending.simulated && (
        <p className="safetyNote">
          <b>Simulated OTP (demo only).</b> No message is sent; the code is
          shown here. Do not use real contact details.
        </p>
      )}
      {pending.channels.map((c) => (
        <Code key={c} channel={c} pending={pending} extra={extra} done={done} />
      ))}
    </>
  );
}
function Code({
  channel,
  pending,
  extra,
  done,
}: {
  channel: "email" | "mobile";
  pending: Pending;
  extra?: Record<string, string>;
  done: () => void;
}) {
  const [code, set] = useState(""),
    [sample, show] = useState(pending.simulated?.[channel]),
    [age, tick] = useState(0),
    [note, warn] = useState(""),
    [ok, passed] = useState(false);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, pending.expiresIn - age),
    wait = Math.max(0, pending.cooldown - age),
    name = channel === "email" ? "Email" : "Mobile";
  async function run(fn: () => Promise<void>) {
    try {
      warn("");
      await fn();
    } catch (e) {
      warn((e as Error).message);
    }
  }
  if (ok) return <p role="status">{name} verified ✓</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const r = await api("/api/auth/verify", {
            ...extra,
            flow: pending.flow,
            channel,
            code,
          });
          passed(true);
          if (r.done) done();
        });
      }}
    >
      <label>
        {name} code
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => set(e.target.value.replace(/\D/g, ""))}
        />
      </label>
      {sample && <p data-testid={"sample-" + channel}>Demo code: {sample}</p>}
      <small>
        {left
          ? `Expires in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`
          : "Code expired"}
      </small>
      <button className="btn" disabled={code.length !== 6}>
        Verify {name.toLowerCase()}
      </button>
      <button
        type="button"
        className="alt"
        disabled={wait > 0}
        onClick={() =>
          run(async () => {
            const r = await api("/api/auth/resend", {
              flow: pending.flow,
              channel,
            });
            show(r.simulated?.[channel]);
            set("");
            tick(0);
          })
        }
      >
        {wait ? `Resend in ${wait}s` : `Resend ${name.toLowerCase()} code`}
      </button>
      {note && <p role="alert">{note}</p>}
    </form>
  );
}
