import { create } from "zustand";
import { BEERS } from "@/data/beers";

export interface KilnhouseState {
  active: number;
  dir: 1 | -1;
  hoveredCard: number | null;
  openCard: number | null;
  ready: boolean;
  entered: boolean;
  logoDone: boolean;
  cart: Record<string, number>;
  toast: { id: number; text: string } | null;

  setActive: (index: number, dir?: 1 | -1) => void;
  next: (step?: 1 | -1) => void;
  setHoveredCard: (index: number | null) => void;
  tapCard: (index: number) => void;
  closeCard: () => void;
  setReady: (ready: boolean) => void;
  setEntered: (entered: boolean) => void;
  setLogoDone: (done: boolean) => void;
  addToCart: (beerId: string, count?: number, quiet?: boolean, customToast?: string) => void;
  showToast: (text: string) => void;
  clearToast: (id?: number) => void;
}

const TOTAL = BEERS.length;

function wrapIndex(i: number): number {
  return ((i % TOTAL) + TOTAL) % TOTAL;
}

let toastSeq = 1;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useKilnhouseStore = create<KilnhouseState>((set, get) => ({
  active: 0,
  dir: 1,
  hoveredCard: null,
  openCard: null,
  ready: false,
  entered: false,
  logoDone: false,
  cart: {},
  toast: null,

  setActive: (index, explicitDir) => {
    const nextIdx = wrapIndex(index);
    const prevIdx = get().active;
    if (nextIdx === prevIdx && !explicitDir) return;

    let d: 1 | -1 = explicitDir ?? 1;
    if (!explicitDir) {
      const forward = (nextIdx - prevIdx + TOTAL) % TOTAL;
      const backward = (prevIdx - nextIdx + TOTAL) % TOTAL;
      d = forward <= backward ? 1 : -1;
    }
    set({ active: nextIdx, dir: d });
  },

  next: (step = 1) => {
    const { active, setActive } = get();
    setActive(active + step, step);
  },

  setHoveredCard: (index) => set({ hoveredCard: index }),

  tapCard: (index) =>
    set((s) => ({ openCard: s.openCard === index ? null : index })),

  closeCard: () => set({ openCard: null }),

  setReady: (ready) => set({ ready }),
  setEntered: (entered) => set({ entered }),
  setLogoDone: (logoDone) => set({ logoDone }),

  addToCart: (beerId, count = 1, quiet = false, customToast) => {
    const beer = BEERS.find((b) => b.id === beerId);
    set((s) => ({
      cart: {
        ...s.cart,
        [beerId]: (s.cart[beerId] ?? 0) + count,
      },
    }));
    if (!quiet) {
      const msg =
        customToast ??
        (beer
          ? `Added ${beer.name} (${beer.volume}) to your cart`
          : `Added ${count} to your cart`);
      get().showToast(msg);
    }
  },

  showToast: (text) => {
    const id = ++toastSeq;
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: { id, text } });
    toastTimer = setTimeout(() => {
      const curr = get().toast;
      if (curr && curr.id === id) {
        set({ toast: null });
      }
    }, 2200);
  },

  clearToast: (id) => {
    if (!id || get().toast?.id === id) {
      set({ toast: null });
    }
  },
}));

/**
 * Sync --accent and --deep CSS variables on :root directly via Zustand subscription
 * so switching beers never triggers a React re-render of the page root.
 */
export function initRootAccentSubscription(): () => void {
  if (typeof document === "undefined") return () => {};
  const apply = (idx: number) => {
    const beer = BEERS[idx] ?? BEERS[0];
    const root = document.documentElement;
    root.style.setProperty("--accent", beer.colors.accent);
    root.style.setProperty("--deep", beer.colors.deep);
    root.style.setProperty("--wash", beer.colors.wash);
  };
  apply(useKilnhouseStore.getState().active);
  let last = useKilnhouseStore.getState().active;
  return useKilnhouseStore.subscribe((state) => {
    if (state.active !== last) {
      last = state.active;
      apply(state.active);
    }
  });
}

export function getCartTotalCount(cart: Record<string, number>): number {
  let total = 0;
  for (const key in cart) total += cart[key] ?? 0;
  return total;
}
