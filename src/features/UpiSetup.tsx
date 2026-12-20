import { useEffect, useState } from "react";
import { api } from "./AuthShell";
import { Row } from "../components/ui";

type View = {
  details: boolean;
  bound: boolean;
  thisDevice: boolean;
  accounts: { id: string; label: string }[];
  primary?: string;
  vpa?: string;
  pin: boolean;
  ready: boolean;
};
const banks = [
  ["sbi", "Demo State Bank"],
  ["hdfc", "Demo HD Bank"],
  ["coop", "Demo Co-operative Bank"],
];

// `version` changes when the profile is saved, so the steps refresh.
export default function UpiSetup({ version }: { version: string }) {
  const [me, update] = useState<View>(),
    [bank, pick] = useState("sbi"),
    [name, setName] = useState(""),
    [agree, setAgree] = useState(false),
    [provider, open] = useState(false),
    [note, warn] = useState("");
  useEffect(() => {
    api("/api/upi")
      .then(update)
      .catch((e) => warn(e.message));
  }, [version]);
  async function step(data: object) {
    try {
      warn("");
      update(await api("/api/upi", data));
      open(false);
    } catch (e) {
      warn((e as Error).message);
    }
  }
  if (!me) return <section>{note || "Loading UPI setup…"}</section>;
  const linked = me.accounts.length > 0,
    steps: [string, boolean][] = [
      ["Create profile", true],
      ["Mobile OTP verification", true],
      ["Email OTP verification", true],
      ["Complete personal details", me.details],
      ["Link bank account", me.thisDevice && linked],
      ["UPI registration", !!me.vpa],
      ["Set UPI PIN through authorised flow", me.pin],
      ["UPI ready", me.ready],
    ],
    current = steps.findIndex(([, done]) => !done);
  return (
    <section aria-label="UPI setup">
      <b>UPI setup</b>
      <p className="safetyNote">
        Demo mode. No bank, NPCI or payment provider is contacted, and nothing
        here is real verification.
      </p>
      <ol className="steps">
        {steps.map(([label, done], i) => (
          <li
            key={label}
            className={done ? "done" : ""}
            aria-current={i === current ? "step" : undefined}
          >
            {done ? "✓ " : ""}
            {label}
          </li>
        ))}
      </ol>
      <Row a="Account verification" b="Email and mobile (demo OTP)" />
      <Row a="Bank linking" b={linked ? "Linked (simulated)" : "Not linked"} />
      <Row
        a="UPI registration"
        b={me.ready ? "Ready (demo)" : me.vpa ? "PIN pending" : "Not started"}
      />
      {!me.details ? (
        <p>Add your date of birth and city in Edit profile to continue.</p>
      ) : !me.thisDevice ? (
        <>
          <label className="check">
            <input
              type="checkbox"
              checked={agree}
              onChange={(e) => setAgree(e.target.checked)}
            />{" "}
            Bind this device to my mobile number (simulated SMS check)
          </label>
          <button
            className="btn"
            disabled={!agree}
            onClick={() => step({ step: "device", consent: true })}
          >
            Verify this device
          </button>
        </>
      ) : (
        <>
          <label>
            Find my bank account
            <select value={bank} onChange={(e) => pick(e.target.value)}>
              {banks.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button className="alt" onClick={() => step({ step: "link", bank })}>
            Link bank account
          </button>
          {me.accounts.map((a) => (
            <div key={a.id} className="linked">
              <span>
                {a.label}
                {a.id === me.primary && <small> · Preferred</small>}
              </span>
              {a.id !== me.primary && (
                <button onClick={() => step({ step: "primary", bank: a.id })}>
                  Make preferred
                </button>
              )}
              <button onClick={() => step({ step: "unlink", bank: a.id })}>
                Unlink
              </button>
            </div>
          ))}
          {linked && !me.vpa && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                step({ step: "vpa", name });
              }}
            >
              <label>
                Choose your UPI ID
                <input value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <small>Ends with @demoupi. It cannot receive real money.</small>
              <button className="btn">Create UPI ID</button>
            </form>
          )}
          {me.vpa && <Row a="UPI ID" b={me.vpa} />}
          {me.vpa &&
            linked &&
            !me.pin &&
            (provider ? (
              <div className="providerFlow">
                <b>Provider screen (simulated)</b>
                <p>
                  In a real app, your bank or UPI provider opens its own secure
                  screen and you set the PIN there. This demo has no PIN field.{" "}
                  <b>Never type a real UPI PIN into Pocket AI.</b>
                </p>
                <button className="btn" onClick={() => step({ step: "pin" })}>
                  Finish simulated PIN setup
                </button>
                <button className="alt" onClick={() => open(false)}>
                  Cancel
                </button>
              </div>
            ) : (
              <button className="btn" onClick={() => open(true)}>
                Set UPI PIN with provider
              </button>
            ))}
          {me.ready && <p role="status">UPI ready (demo)</p>}
        </>
      )}
      {note && <p role="alert">{note}</p>}
    </section>
  );
}
