"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Sparkles, X } from "lucide-react";
import { pages, useGuide } from "../lib/guide";
import { languages } from "../lib/profile";

type Message = { role: "user" | "model"; text: string };

export default function Guide() {
  const path = usePathname(),
    { view, summary, hidden, touring, hide } = useGuide(),
    [open, show] = useState(false),
    [messages, set] = useState<Message[]>([]),
    [q, type] = useState(""),
    [busy, wait] = useState(false),
    [lang, language] = useState(0),
    [share, consent] = useState(false),
    end = useRef<HTMLDivElement>(null);
  const page = path === "/" ? view || "Home" : path,
    name =
      path === "/" ? page : path.slice(1).replace(/^./, (c) => c.toUpperCase());
  useEffect(() => {
    useGuide.setState({
      hidden: localStorage.getItem("pocket-guide-hidden") === "true",
    });
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);
  async function ask(question: string) {
    if (busy || !question.trim()) return;
    if (
      !window.confirm(
        "Send this question, screen and language to Google Gemini?" +
          (share
            ? " Your balance summary is included."
            : " No balance or chat history is included."),
      )
    )
      return;
    wait(true);
    type("");
    const asked: Message[] = [...messages, { role: "user", text: question }],
      reply = (text: string) => set([...asked, { role: "model", text }]);
    reply("…");
    try {
      const res = await fetch("/api/guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          page: name,
          lang,
          consent: true,
          shareSummary: share,
          summary: share ? summary : "",
        }),
      });
      if (!res.ok || !res.body)
        throw Error((await res.json().catch(() => ({}))).error);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let text = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += value;
        reply(text);
      }
      if (!text) throw Error();
    } catch (e) {
      // Still useful without the AI: show the built-in help for this screen.
      reply(
        ((e as Error).message || "The AI guide is unavailable right now") +
          ". Built-in help: " +
          (pages[page] || "Use the bottom bar or Menu to move around."),
      );
    }
    wait(false);
  }
  // The judge tour has its own controls where the button would sit.
  if (hidden || touring) return null;
  if (!open)
    return (
      <button className="guideButton" onClick={() => show(true)}>
        <Sparkles size={18} /> Guide
      </button>
    );
  return (
    <div
      className="guidePanel"
      role="dialog"
      aria-label="AI guide"
      onKeyDown={(e) => e.key === "Escape" && show(false)}
    >
      <div className="guideHead">
        <b>AI guide · {name}</b>
        <select
          aria-label="Guide language"
          value={lang}
          onChange={(e) => language(+e.target.value)}
        >
          {languages.map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
        <button aria-label="Close guide" onClick={() => show(false)}>
          <X size={18} />
        </button>
      </div>
      <div className="guideBody" aria-live="polite">
        <p>{pages[page] || "Ask me how to use this screen."}</p>
        {messages.map((m, i) => (
          <p key={i} className={m.role}>
            {m.text}
          </p>
        ))}
        <div ref={end} />
      </div>
      <div className="guideChips">
        {[
          "Walk me through this page",
          "What should I do next?",
          "How do I save money here?",
        ].map((x) => (
          <button key={x} disabled={busy} onClick={() => ask(x)}>
            {x}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
      >
        <input
          aria-label="Ask the guide"
          placeholder="Ask anything about the app"
          maxLength={500}
          autoFocus
          value={q}
          onChange={(e) => type(e.target.value)}
        />
        <button disabled={busy || !q.trim()}>Send</button>
      </form>
      <label>
        <input
          type="checkbox"
          checked={share}
          onChange={(e) => consent(e.target.checked)}
        />{" "}
        Share my balance summary for personal tips
      </label>
      <small>
        Only approved questions go to Google Gemini. Never type a password, OTP
        or PIN. AI can be wrong.
      </small>
      <button className="guideHide" onClick={() => hide(true)}>
        Hide guide (turn it back on from Menu)
      </button>
    </div>
  );
}
