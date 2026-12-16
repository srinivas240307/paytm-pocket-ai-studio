import { create } from "zustand";
import { seed, State } from "../data/seedData";
import { monitor } from "../engine/invariants";
const key = "pocket-studio-preview";
export const usePocketStore = create<{
  s: State;
  ready: boolean;
  load: () => void;
  save: (s: State, demo?: boolean) => void;
}>((set) => ({
  s: seed(),
  ready: false,
  load() {
    let s = seed();
    try {
      const raw = JSON.parse(localStorage.getItem(key) || "null");
      if (raw && [1, 2].includes(raw.version)) {
        const v = { ...s, ...raw.state };
        if (
          v.log.length >= s.log.length &&
          v.meta.Arjun &&
          Number.isFinite(v.t) &&
          Array.isArray(v.goals) &&
          Array.isArray(v.offers) &&
          Object.values(monitor(v)).every(Boolean)
        )
          s = v;
      }
    } catch {
      localStorage.removeItem(key);
    }
    set({ s, ready: true });
  },
  save(s, demo) {
    if (!demo)
      localStorage.setItem(key, JSON.stringify({ version: 2, state: s }));
    set({ s });
  },
}));
