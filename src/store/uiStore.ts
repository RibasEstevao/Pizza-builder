import { create } from 'zustand';
import type { IngredientId } from '../types/ingredient';

export type Panel = 'none' | 'cart' | 'checkout';
export type BakePhase = 'idle' | 'closing' | 'baking' | 'opening';

interface UiState {
  toast: { id: number; text: string; tone: 'info' | 'warn' } | null;
  /** Dica contextual da mesa de preparo (ex.: "Arraste cogumelos até a pizza"). */
  hint: string | null;
  dragging: IngredientId | null;
  overPizza: boolean;
  panel: Panel;
  bakePhase: BakePhase;
  /** true enquanto a animação de forno roda (bloqueia edição). */
  baking: boolean;
  showToast: (text: string, tone?: 'info' | 'warn') => void;
  setHint: (text: string | null) => void;
  setDragging: (id: IngredientId | null) => void;
  setOverPizza: (v: boolean) => void;
  openPanel: (p: Panel) => void;
  setBakePhase: (p: BakePhase) => void;
  requestBake: () => void;
}

let toastSeq = 0;

export const useUi = create<UiState>()((set, get) => ({
  toast: null,
  hint: null,
  dragging: null,
  overPizza: false,
  panel: 'none',
  bakePhase: 'idle',
  baking: false,
  showToast: (text, tone = 'info') => set({ toast: { id: ++toastSeq, text, tone } }),
  setHint: (hint) => set({ hint }),
  setDragging: (dragging) => set({ dragging, overPizza: false }),
  setOverPizza: (overPizza) => set({ overPizza }),
  openPanel: (panel) => set({ panel }),
  setBakePhase: (bakePhase) => set({ bakePhase, baking: bakePhase !== 'idle' }),
  requestBake: () => {
    if (get().bakePhase === 'idle') set({ bakePhase: 'closing', baking: true });
  },
}));
