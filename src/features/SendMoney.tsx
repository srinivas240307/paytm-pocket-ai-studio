import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Delete, Search, Star } from "lucide-react";
import UpiScanner from "./UpiScanner";
import { date, Entry, Payee, people, State } from "../data/seedData";
import { Action, balance, money as M, parse } from "../engine/walletEngine";
import { stats } from "../engine/safeToSpend";
import {
  bankBalance,
  checks,
  shares,
  statusOf,
  transferKinds,
} from "../engine/transfer";
import { upiLink, Upi } from "../engine/upi";
import { Field, Row, Select } from "../components/ui";

type Contact = Payee & { photo?: string };
type Submit = (
  a: Omit<Action, "id" | "u">,
  secret: string,
) => Promise<string | undefined>;
const newCode = () => String(Math.floor(100000 + Math.random() * 900000));
const key = (p: Payee) => p.type + ":" + p.id;
const demoContacts: Contact[] = people.map((name) => ({
  type: "Wallet",
  id: name,
  name,
}));
const read = <T,>(name: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(name) || "") as T;
  } catch {
    return fallback;
  }
};

function Person({ c, onClick }: { c: Contact; onClick: () => void }) {
  return (
    <button className="person" onClick={onClick}>
      {c.photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={c.photo} alt="" />
      ) : (
        <i aria-hidden="true">{c.name[0].toUpperCase()}</i>
      )}
      <span>
        {c.name}
        <small>
          {c.type === "Wallet" ? "Demo wallet contact" : c.type + " · " + c.id}
        </small>
      </span>
    </button>
  );
}

export default function SendMoney({
  s,
  u,
  owner,
  signedIn,
  submit,
  scanned,
  onScanned,
}: {
  s: State;
  u: string;
  owner: string;
  signedIn: boolean;
  submit: Submit;
  scanned?: Upi;
  onScanned: () => void;
}) {
  const store = "pocket-send:" + owner;
  const [view, go] = useState("home"),
    [q, search] = useState(""),
    [book, setBook] = useState<{ saved: Contact[]; fav: string[] }>(() =>
      read(store, { saved: [], fav: [] }),
    ),
    [to, setTo] = useState<Contact>(),
    [v, setV] = useState<Record<string, string>>({}),
    [upi, setUpi] = useState<Upi>(),
    [note, warn] = useState(""),
    [result, setResult] = useState(""),
    [busy, wait] = useState(false),
    [code, setCode] = useState("");
  useEffect(() => {
    localStorage.setItem(store, JSON.stringify(book));
  }, [store, book]);
  const set = (k: string, x: string) => setV((old) => ({ ...old, [k]: x }));
  const show = (next: string) => {
    warn("");
    if (next === "home") search("");
    go(next);
    document.querySelector(".scroll")?.scrollTo(0, 0);
  };
  const b = balance(s, u),
    pockets = Object.keys(b).filter((p) => !s.meta[u][p]?.lock && b[p] > 0),
    bank = bankBalance(s.log, u),
    history = s.log
      .filter((e) => e.u === u && transferKinds.includes(e.k))
      .reverse(),
    paid = history.filter((e) => ["Send", "BankSend"].includes(e.k));
  const asContact = (e: Entry): Contact =>
    e.payee || { type: "Wallet", id: e.name, name: e.name };
  const unique = (list: Contact[]) =>
    list.filter((c, i) => list.findIndex((z) => key(z) === key(c)) === i);
  const contacts = unique([...book.saved, ...demoContacts]).filter(
    (c) => !(c.type === "Wallet" && c.id === u),
  );
  const recent = unique(paid.map(asContact)).slice(0, 4),
    count = (c: Contact) =>
      paid.filter((e) => key(asContact(e)) === key(c)).length,
    frequent = unique(paid.map(asContact))
      .filter((c) => count(c) > 1)
      .sort((a, z) => count(z) - count(a))
      .slice(0, 4),
    favourites = contacts.filter((c) => book.fav.includes(key(c)));

  function pick(c: Contact, amount = "") {
    setTo(c);
    setV({ amount, source: c.type === "Wallet" ? "" : v.source || "" });
    setUpi(undefined);
    show("details");
  }
  const save = (c: Contact) =>
    setBook((old) => ({
      ...old,
      saved: unique([c, ...old.saved]).slice(0, 100),
    }));
  // A scanned QR goes straight to confirmation, or to the amount when unset.
  function fromUpi(found: Upi) {
    pick({ type: "UPI", id: found.payee, name: found.name }, found.amount);
    setUpi(found);
    if (found.amount) {
      setCode(newCode());
      show("review");
    } else show("amount");
  }
  useEffect(() => {
    if (!scanned) return;
    fromUpi(scanned);
    onScanned();
    // Runs once per scan; the other values are only read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanned]);
  // Contact Picker: the phone shows its own permission screen (Android Chrome).
  async function sync() {
    const picker = (
      navigator as unknown as {
        contacts?: {
          select: (
            f: string[],
            o: object,
          ) => Promise<{ name?: string[]; tel?: string[]; icon?: Blob[] }[]>;
        };
      }
    ).contacts;
    if (!picker)
      return warn(
        "This browser cannot open phone contacts. Add a mobile number or UPI ID below.",
      );
    try {
      for (const p of await picker.select(["name", "tel", "icon"], {
        multiple: true,
      })) {
        const id = (p.tel?.[0] || "").replace(/\D/g, "").slice(-10);
        if (!checks.Mobile.test(id)) continue;
        const icon = p.icon?.[0];
        const photo =
          icon && icon.size < 40000
            ? await new Promise<string>((done) => {
                const r = new FileReader();
                r.onload = () => done(String(r.result));
                r.readAsDataURL(icon);
              })
            : undefined;
        save({
          type: "Mobile",
          id,
          name: (p.name?.[0] || id).slice(0, 60),
          photo,
        });
      }
    } catch {
      warn("Contacts were not shared.");
    }
  }
  function addRecipient(type: string) {
    const name = (v.name || "").trim(),
      id = (v.id || "").trim();
    if (type === "Mobile") {
      if (!checks.Mobile.test(id))
        return warn("Enter a 10-digit mobile number.");
      return pick({ type, id, name: name || id });
    }
    if (type === "UPI") {
      if (!checks.UPI.test(id))
        return warn("Enter a UPI ID such as name@bank.");
      return pick({ type, id, name: name || id });
    }
    const ifsc = (v.ifsc || "").trim().toUpperCase();
    if (!name) return warn("Enter the account holder's name.");
    if (!checks.Account.test(id))
      return warn("Account numbers have 9 to 18 digits.");
    if (id !== (v.again || "").trim())
      return warn("Account numbers do not match.");
    if (!checks.IFSC.test(ifsc))
      return warn("Enter an 11-character IFSC such as SBIN0001234.");
    // Only the last four digits are kept.
    pick({ type: "Bank", id: "••••" + id.slice(-4) + " " + ifsc, name });
  }

  let paise = 0;
  try {
    paise = parse(v.amount || "");
  } catch {}
  const source = v.source || pockets[0] || "Bank",
    wallet = to?.type === "Wallet";
  function review() {
    if (!paise) return warn("Enter an amount.");
    const available = source === "Bank" ? bank : b[source] || 0;
    if (paise > available) return warn("Not enough balance in " + source + ".");
    setCode(newCode());
    set("secret", "");
    show("review");
  }
  async function pay() {
    if (!to || busy) return;
    const outcome = v.outcome || "Success";
    if (outcome !== "Failure") {
      if (!signedIn && v.secret !== code)
        return warn("Enter the confirmation code shown.");
      if (signedIn && !v.secret) return warn("Enter your password.");
    }
    wait(true);
    const { photo: _photo, ...payee } = to;
    const id = await submit(
      {
        k:
          outcome === "Pending"
            ? "SendPending"
            : outcome === "Failure"
              ? "SendFail"
              : source === "Bank"
                ? "BankSend"
                : "Send",
        name: to.name,
        x: paise,
        ref: source === "Bank" ? undefined : source,
        source,
        payee,
        note: v.note || undefined,
      },
      v.secret || "",
    );
    wait(false);
    set("secret", "");
    if (id) {
      setResult(id);
      show("receipt");
    }
  }
  async function complete(e: Entry) {
    if (busy) return;
    wait(true);
    const id = await submit(
      {
        k: e.source === "Bank" ? "BankSend" : "Send",
        name: e.name,
        x: e.amount,
        ref: e.source === "Bank" ? undefined : e.source,
        source: e.source,
        payee: e.payee,
        note: e.note,
        of: e.id,
      },
      v.secret || "",
    );
    wait(false);
    if (id) setResult(id);
  }
  const receipt = (e: Entry) =>
    [
      "DEMO — NO MONEY TRANSFERRED",
      (e.k === "Request" ? "Requested from " : "To ") + e.name,
      e.payee ? e.payee.type + " · " + e.payee.id : "",
      M(e.amount),
      "Status: " + statusOf(s.log, e),
      e.source ? "From: " + e.source : "",
      e.note ? "Note: " + e.note : "",
      "Reference: " + e.id,
      new Date(e.t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) +
        " IST",
    ]
      .filter(Boolean)
      .join("\n");
  const back = (next = "home") => (
    <button className="text" onClick={() => show(next)}>
      ← Back
    </button>
  );
  const row = (e: Entry) => (
    <button
      key={e.id}
      className="link"
      onClick={() => {
        setResult(e.id);
        show("receipt");
      }}
    >
      <span>
        {e.name}
        <small>
          {date(e.t)} · {statusOf(s.log, e)}
        </small>
      </span>
      {M(e.amount)}
    </button>
  );
  const list = (title: string, items: Contact[]) =>
    items.length > 0 && (
      <section>
        <b>{title}</b>
        {items.map((c) => (
          <Person key={key(c)} c={c} onClick={() => pick(c)} />
        ))}
      </section>
    );
  const alert = note && (
    <p className="safetyNote" role="alert">
      {note}
    </p>
  );
  const demoTag = <p className="safetyNote">Demo mode · no real money moves</p>;

  if (view === "home") {
    const term = q.trim().toLowerCase(),
      found = contacts.filter((c) =>
        (c.name + " " + c.id).toLowerCase().includes(term),
      ),
      manual: Contact | undefined = checks.Mobile.test(term)
        ? { type: "Mobile", id: term, name: term }
        : checks.UPI.test(term)
          ? { type: "UPI", id: term, name: term }
          : undefined;
    return (
      <div className="send">
        {demoTag}
        <label className="searchBar">
          <Search size={18} />
          <input
            aria-label="Search name, mobile or UPI ID"
            placeholder="Name, mobile number or UPI ID"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {term ? (
          <section>
            {found.map((c) => (
              <Person key={key(c)} c={c} onClick={() => pick(c)} />
            ))}
            {manual && !found.some((c) => c.id === term) && (
              <Person c={manual} onClick={() => pick(manual)} />
            )}
            {!found.length && !manual && <p>No match.</p>}
          </section>
        ) : (
          <>
            <div className="tiles">
              {["Mobile Number", "UPI ID", "Bank Account", "Scan / Upload QR"]
                .map((t, i) => [t, ["Mobile", "UPI", "Bank", "QR"][i]])
                .map(([t, type]) => (
                  <button
                    key={type}
                    onClick={() => {
                      setV({});
                      show(type);
                    }}
                  >
                    {t}
                  </button>
                ))}
            </div>
            <div className="tiles">
              {[
                ["Request Money", "request"],
                ["Split Expenses", "split"],
                ["History", "history"],
                ["Check Balance", "balance"],
                ["My QR Code", "myqr"],
              ].map(([t, next]) => (
                <button
                  key={next}
                  onClick={() => {
                    setV({});
                    show(next);
                  }}
                >
                  {t}
                </button>
              ))}
              {paid[0] && (
                <button
                  onClick={() =>
                    pick(asContact(paid[0]), String(paid[0].amount / 100))
                  }
                >
                  Repeat Payment
                </button>
              )}
            </div>
            {list("Favourites", favourites)}
            {list("Recent", recent)}
            {list("Frequently paid", frequent)}
            <section>
              <b>Contacts</b>
              <button className="alt" onClick={sync}>
                Sync phone contacts
              </button>
              <small>
                Only the contacts you pick are saved, on this device.
              </small>
              {alert}
              {contacts.map((c) => (
                <Person key={key(c)} c={c} onClick={() => pick(c)} />
              ))}
            </section>
            <Insights s={s} u={u} paid={paid} />
          </>
        )}
      </div>
    );
  }
  if (["Mobile", "UPI", "Bank"].includes(view))
    return (
      <div className="send">
        {back()}
        <section>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addRecipient(view);
            }}
          >
            <Field
              title={
                view === "Bank" ? "Account holder name" : "Name (optional)"
              }
              value={v.name || ""}
              set={(x) => set("name", x)}
            />
            <Field
              title={
                view === "Mobile"
                  ? "Mobile number"
                  : view === "UPI"
                    ? "UPI ID"
                    : "Account number"
              }
              value={v.id || ""}
              set={(x) => set("id", x)}
            />
            {view === "Bank" && (
              <>
                <Field
                  title="Re-enter account number"
                  value={v.again || ""}
                  set={(x) => set("again", x)}
                />
                <Field
                  title="IFSC"
                  value={v.ifsc || ""}
                  set={(x) => set("ifsc", x)}
                />
              </>
            )}
            {alert}
            <button className="btn">Continue</button>
          </form>
        </section>
      </div>
    );
  if (view === "QR")
    return (
      <div className="send">
        {back()}
        <UpiScanner onFound={fromUpi} />
      </div>
    );
  if (view === "details" && to) {
    const starred = book.fav.includes(key(to));
    return (
      <div className="send">
        {back()}
        <section className="center">
          <Person c={to} onClick={() => show("amount")} />
          <p>
            Format checked. The name is <b>not verified with a bank</b>, so
            confirm it with the recipient.
          </p>
          <button
            className="alt"
            aria-pressed={starred}
            onClick={() => {
              save(to);
              setBook((old) => ({
                ...old,
                fav: starred
                  ? old.fav.filter((x) => x !== key(to))
                  : [...old.fav, key(to)],
              }));
            }}
          >
            <Star size={16} fill={starred ? "currentColor" : "none"} />{" "}
            {starred ? "Remove favourite" : "Add to favourites"}
          </button>
          <button className="btn" onClick={() => show("amount")}>
            Enter amount
          </button>
        </section>
      </div>
    );
  }
  if (view === "amount" && to) {
    const press = (k: string) => {
      const now = v.amount || "",
        next = k === "⌫" ? now.slice(0, -1) : now + k;
      if (/^\d{0,7}(\.\d{0,2})?$/.test(next)) set("amount", next);
    };
    return (
      <div className="send">
        {back("details")}
        <section className="center">
          <p>Paying {to.name}</p>
          {!wallet && <small>{to.id}</small>}
          <output aria-label="Amount">₹{v.amount || "0"}</output>
          <div className="keypad">
            {"123456789.0⌫".split("").map((k) => (
              <button
                key={k}
                aria-label={k === "⌫" ? "Delete digit" : k}
                onClick={() => press(k)}
              >
                {k === "⌫" ? <Delete size={20} /> : k}
              </button>
            ))}
          </div>
          <Field
            title="Note (optional)"
            value={v.note || ""}
            set={(x) => set("note", x.slice(0, 60))}
          />
          <label>
            Pay from
            <select
              value={source}
              onChange={(e) => set("source", e.target.value)}
            >
              {pockets.map((p) => (
                <option key={p} value={p}>
                  {p} pocket · {M(b[p])}
                </option>
              ))}
              {!wallet && (
                <option value="Bank">Demo bank ••4821 · {M(bank)}</option>
              )}
            </select>
          </label>
          {alert}
          <button className="btn" onClick={review}>
            Review payment
          </button>
        </section>
      </div>
    );
  }
  if (view === "review" && to) {
    const link =
      to.type === "UPI"
        ? upiLink(
            upi || {
              text:
                "upi://pay?pa=" + to.id + "&pn=" + encodeURIComponent(to.name),
              amount: "",
            },
            v.amount || "",
          )
        : "";
    return (
      <div className="send">
        {back(upi?.amount ? "QR" : "amount")}
        {demoTag}
        {upi && (
          <section>
            <b>Recipient from QR</b>
            <Row a="Type" b={upi.merchant ? "Merchant" : "Personal"} />
            <Row a="QR" b={upi.dynamic ? "Dynamic (one payment)" : "Static"} />
            <Row a="Amount" b={upi.amount ? "Fixed by QR" : "Entered by you"} />
            <small>
              The name comes from the QR and is not verified. Your UPI app shows
              the bank-registered name.
            </small>
            {upi.warnings.map((w) => (
              <p key={w} className="safetyNote" role="alert">
                {w}
              </p>
            ))}
          </section>
        )}
        <section>
          <Row a="To" b={to.name} />
          <Row a={to.type} b={to.id} />
          <Row a="Amount" b={M(paise)} />
          <Row
            a="From"
            b={source === "Bank" ? "Demo bank ••4821" : source + " pocket"}
          />
          {v.note && <Row a="Note" b={v.note} />}
          <Select
            title="Demo result"
            list={["Success", "Pending", "Failure"]}
            value={v.outcome || "Success"}
            set={(x) => set("outcome", x)}
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              pay();
            }}
          >
            {!signedIn && (
              <p>
                Demo confirmation code: <b data-testid="send-code">{code}</b>
              </p>
            )}
            <Field
              title={signedIn ? "Your Pocket AI password" : "Confirmation code"}
              type={signedIn ? "password" : "text"}
              value={v.secret || ""}
              set={(x) => set("secret", x)}
            />
            <p>
              <b>Never enter your UPI PIN here.</b>
            </p>
            {alert}
            <button className="btn" disabled={busy}>
              Confirm demo payment
            </button>
          </form>
        </section>
        {link && (
          <section>
            <b>Pay with real money instead</b>
            <p>
              Opens your own UPI app, which asks for your PIN. Pocket AI cannot
              see the result or record it.
            </p>
            <a className="btn" href={link}>
              Open UPI app
            </a>
          </section>
        )}
      </div>
    );
  }
  if (view === "receipt") {
    const e = s.log.find((z) => z.id === result);
    if (!e) return <div className="send">{back()}</div>;
    const status = statusOf(s.log, e);
    return (
      <div className="send">
        {back("history")}
        <section className={"center result " + status}>
          <h3 role="status">
            {status === "Success"
              ? "Demo payment successful"
              : status === "Failed"
                ? "Payment failed · no money moved"
                : status === "Pending"
                  ? "Payment pending · no money moved yet"
                  : status === "Requested"
                    ? "Request created"
                    : "Pending payment resolved"}
          </h3>
          <pre>{receipt(e)}</pre>
          <a
            download={e.id + ".txt"}
            href={
              "data:text/plain;charset=utf-8," + encodeURIComponent(receipt(e))
            }
          >
            Download receipt
          </a>
          {status === "Pending" && (
            <>
              {signedIn && (
                <Field
                  title="Your Pocket AI password"
                  type="password"
                  value={v.secret || ""}
                  set={(x) => set("secret", x)}
                />
              )}
              <button
                className="btn"
                disabled={busy}
                onClick={() => complete(e)}
              >
                Check status (demo: completes it)
              </button>
            </>
          )}
          {e.k !== "Request" && (
            <button
              className="alt"
              onClick={() => pick(asContact(e), String(e.amount / 100))}
            >
              Repeat payment
            </button>
          )}
          <button className="alt" onClick={() => show("home")}>
            Done
          </button>
        </section>
      </div>
    );
  }
  if (view === "history") {
    const filter = v.filter || "All";
    const rows = history.filter(
      (e) =>
        (filter === "All" || statusOf(s.log, e) === filter) &&
        (e.name + " " + e.id + " " + (e.note || ""))
          .toLowerCase()
          .includes((v.find || "").toLowerCase()),
    );
    return (
      <div className="send">
        {back()}
        <section>
          <Field
            title="Search transfers"
            value={v.find || ""}
            set={(x) => set("find", x)}
          />
          <Select
            title="Status"
            list={["All", "Success", "Pending", "Failed", "Requested"]}
            value={filter}
            set={(x) => set("filter", x)}
          />
          {rows.length ? rows.map(row) : <p>No transfers yet.</p>}
        </section>
      </div>
    );
  }
  if (view === "request" || view === "split") {
    const chosen = contacts.filter((c) =>
      view === "split" ? v["with:" + key(c)] : key(c) === v.from,
    );
    let total = 0;
    try {
      total = parse(v.amount || "");
    } catch {}
    // In a split, your own share is one of the parts.
    const parts =
      view === "split" ? shares(total, chosen.length + 1).slice(1) : [total];
    async function create() {
      if (!total || !chosen.length)
        return warn("Enter an amount and choose a person.");
      if (parts.some((p) => !p))
        return warn("The amount is too small to split.");
      for (const [i, c] of chosen.entries()) {
        const { photo: _photo, ...payee } = c;
        await submit(
          {
            k: "Request",
            name: c.name,
            x: parts[i] ?? parts[0],
            payee,
            note: v.note || (view === "split" ? "Split expense" : undefined),
          },
          "",
        );
      }
      setV({ filter: "Requested" });
      show("history");
    }
    return (
      <div className="send">
        {back()}
        {demoTag}
        <section>
          <Field
            title={view === "split" ? "Total bill ₹" : "Amount ₹"}
            value={v.amount || ""}
            set={(x) => set("amount", x)}
          />
          {view === "request" ? (
            <label>
              Request from
              <select
                value={v.from || ""}
                onChange={(e) => set("from", e.target.value)}
              >
                <option value="">Choose a contact</option>
                {contacts.map((c) => (
                  <option key={key(c)} value={key(c)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            contacts.map((c) => (
              <label key={key(c)} className="check">
                <input
                  type="checkbox"
                  checked={!!v["with:" + key(c)]}
                  onChange={(e) =>
                    set("with:" + key(c), e.target.checked ? "1" : "")
                  }
                />{" "}
                {c.name}
              </label>
            ))
          )}
          {view === "split" && total > 0 && chosen.length > 0 && (
            <Row a="Your share" b={M(shares(total, chosen.length + 1)[0])} />
          )}
          <Field
            title="Note (optional)"
            value={v.note || ""}
            set={(x) => set("note", x.slice(0, 60))}
          />
          {alert}
          <button className="btn" onClick={create}>
            {view === "split" ? "Send split requests" : "Create request"}
          </button>
          <small>Requests are recorded here; nothing is sent to them.</small>
        </section>
      </div>
    );
  }
  if (view === "balance") {
    const st = stats(s, u);
    return (
      <div className="send">
        {back()}
        <section>
          <Row a="Pocket wallet" b={M(st.wallet)} />
          {Object.entries(b).map(([p, x]) => (
            <Row key={p} a={"· " + p} b={M(x)} />
          ))}
          <Row a="Demo bank ••4821" b={M(bank)} />
          <small>Simulated balances. No bank is linked.</small>
        </section>
      </div>
    );
  }
  const mine = (v.upi ?? read("pocket-upi:" + owner, "")).trim(),
    real = checks.UPI.test(mine);
  return (
    <div className="send">
      {back()}
      <section className="center">
        <b>{real ? "Receive with your UPI ID" : "Demo QR · cannot be paid"}</b>
        <div className="qr">
          <QRCodeSVG
            size={160}
            marginSize={4}
            value={
              real
                ? "upi://pay?pa=" + mine + "&pn=" + encodeURIComponent(owner)
                : "DEMO-PAY:" + owner
            }
          />
        </div>
        <p>{real ? mine : owner}</p>
        <Field
          title="Your real UPI ID (optional)"
          value={v.upi ?? mine}
          set={(x) => {
            set("upi", x);
            localStorage.setItem("pocket-upi:" + owner, JSON.stringify(x));
          }}
        />
        <small>
          With your real UPI ID, money paid to this QR goes to your bank, not to
          this demo wallet.
        </small>
      </section>
    </div>
  );
}

// Rule-based figures first; the AI is asked only when the user taps.
function Insights({ s, u, paid }: { s: State; u: string; paid: Entry[] }) {
  const [tip, say] = useState("");
  const month = date(s.t).slice(0, 7),
    now = paid.filter((e) => date(e.t).startsWith(month)),
    total = now.reduce((a, e) => a + e.amount, 0),
    by: Record<string, number> = {};
  for (const e of now) by[e.name] = (by[e.name] || 0) + e.amount;
  const top = Object.entries(by).sort((a, z) => z[1] - a[1])[0],
    st = stats(s, u),
    facts = `Sent this month ${M(total)} in ${now.length} transfers. Safe to spend today ${M(st.left)}. Protected ${M(st.locked)}.`;
  async function ask() {
    say("Thinking…");
    try {
      const res = await fetch("/api/guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question:
            "Give two short, practical suggestions about my money transfers.",
          page: "Send Money",
          consent: true,
          shareSummary: true,
          summary: facts,
        }),
      });
      say(res.ok ? await res.text() : "AI suggestions are unavailable now.");
    } catch {
      say("AI suggestions are unavailable offline.");
    }
  }
  return (
    <section>
      <b>Spending insights</b>
      <Row a="Sent this month" b={M(total)} />
      <Row a="Transfers" b={now.length} />
      {top && <Row a={"Most sent to " + top[0]} b={M(top[1])} />}
      <p>
        {total > st.rate * 7
          ? "Transfers are above a week of your daily plan. Check before sending more."
          : "Transfers are within a week of your daily plan."}
      </p>
      <button className="alt" onClick={ask}>
        Ask Gemini · share monthly total, count, daily allowance and protected
        amount
      </button>
      {tip && <p aria-live="polite">{tip}</p>}
    </section>
  );
}
