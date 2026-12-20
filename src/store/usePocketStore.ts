import { create } from "zustand";
import { seed, State } from "../data/seedData";
import { monitor } from "../engine/invariants";
import type { Action } from "../engine/walletEngine";
export const storageKey = "pocket-studio-preview";
const isRecord = (x: unknown) =>
  !!x && typeof x === "object" && !Array.isArray(x);
type Account = { name: string; language?: string };
// Server writes run one at a time, in the order they were made.
let queue: Promise<unknown> = Promise.resolve();

function local() {
  let s = seed();
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (raw && [1, 2].includes(raw.version)) {
      const v = { ...s, ...raw.state };
      if (
        v.log.length >= s.log.length &&
        v.meta.Arjun &&
        Number.isFinite(v.t) &&
        Array.isArray(v.goals) &&
        Array.isArray(v.offers) &&
        [v.meta, v.prefs, v.requests, v.rules, v.reminders, v.batches].every(
          isRecord,
        ) &&
        Object.values(monitor(v)).every(Boolean)
      )
        s = v;
    }
  } catch {
    // Blocked storage throws again here; the seed wallet must still load.
    try {
      localStorage.removeItem(storageKey);
    } catch {}
  }
  return s;
}
const post = async (data: unknown) => {
  const res = await fetch("/api/wallet", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw Error((await res.json()).error);
};

export const usePocketStore = create<{
  s: State;
  ready: boolean;
  account?: Account;
  problem: string;
  load: () => Promise<void>;
  save: (s: State, demo?: boolean, action?: Action) => void;
  reset: () => void;
  addMoney: (action: Action, password: string) => Promise<void>;
}>((set, get) => ({
  s: seed(),
  ready: false,
  problem: "",
  async load() {
    await queue;
    // The hint cookie avoids a request for visitors without an account.
    if (document.cookie.includes("pocket_signed=1")) {
      try {
        const res = await fetch("/api/wallet");
        if (res.ok) {
          const { state, name, language } = await res.json();
          return set({
            s: state,
            account: { name, language },
            ready: true,
          });
        }
        if (res.status !== 401) throw Error();
        document.cookie = "pocket_signed=; Max-Age=0; path=/";
      } catch {
        // Keep what is on screen rather than showing someone else's wallet.
        return set({
          ready: true,
          problem: "Could not load your wallet. Check the connection.",
        });
      }
    }
    set({ s: local(), account: undefined, ready: true });
  },
  save(s, demo, action) {
    const { account } = get();
    if (!demo && !account)
      localStorage.setItem(
        storageKey,
        JSON.stringify({ version: 2, state: s }),
      );
    set({ s, problem: "" });
    if (!demo && account && action)
      queue = queue
        .then(() => post({ action }))
        .catch((e) => {
          set({ problem: "Not saved: " + e.message });
          setTimeout(() => get().load());
        });
  },
  // The server checks the password before the money appears.
  async addMoney(action, password) {
    await queue;
    await post({ action, password });
    await get().load();
  },
  reset() {
    if (!get().account) return get().save(seed());
    queue = queue
      .then(() => post({ reset: true }))
      .catch((e) => set({ problem: "Not reset: " + e.message }));
    get().load();
  },
}));
