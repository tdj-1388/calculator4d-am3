import { create } from 'zustand';

export interface RowState {
  id: string;
  source: string;
  visible: boolean;
}

export type InputMode = 'math' | 'text';

export interface SliderConfig {
  min: number;
  max: number;
  step: number;
}

interface State {
  rows: RowState[];
  inputMode: InputMode;
  setInputMode: (m: InputMode) => void;
  toggleVisible: (id: string) => void;
  sliderValues: Record<string, number>;
  sliderConfig: Record<string, SliderConfig>;
  setSource: (id: string, source: string) => void;
  addRow: (source?: string) => string;
  removeRow: (id: string) => void;
  setSlider: (name: string, value: number) => void;
  setSliderConfig: (name: string, cfg: Partial<SliderConfig>) => void;
}

export const DEFAULT_SLIDER: SliderConfig = { min: -10, max: 10, step: 0.1 };

let counter = 0;
const newId = () => `r${++counter}`;

export const useStore = create<State>((set) => ({
  rows: [{ id: newId(), source: '', visible: true }],
  inputMode: 'math',
  setInputMode: (inputMode) => set({ inputMode }),
  toggleVisible: (id) =>
    set((s) => ({ rows: s.rows.map((r) => (r.id === id ? { ...r, visible: !r.visible } : r)) })),
  sliderValues: {},
  sliderConfig: {},
  setSource: (id, source) =>
    set((s) => ({ rows: s.rows.map((r) => (r.id === id ? { ...r, source } : r)) })),
  addRow: (source = '') => {
    const id = newId();
    set((s) => ({ rows: [...s.rows, { id, source, visible: true }] }));
    return id;
  },
  removeRow: (id) =>
    set((s) => {
      const rows = s.rows.filter((r) => r.id !== id);
      return { rows: rows.length > 0 ? rows : [{ id: newId(), source: '', visible: true }] };
    }),
  setSlider: (name, value) => set((s) => ({ sliderValues: { ...s.sliderValues, [name]: value } })),
  setSliderConfig: (name, cfg) =>
    set((s) => ({
      sliderConfig: {
        ...s.sliderConfig,
        [name]: { ...DEFAULT_SLIDER, ...s.sliderConfig[name], ...cfg },
      },
    })),
}));
