import { create } from 'zustand';
import { analyzeRows, evaluateParams, type Analysis, type ParamEvaluation } from '@core/objects';

export interface RowState {
  id: string;
  source: string;
}

export interface SliderConfig {
  min: number;
  max: number;
  step: number;
}

interface State {
  rows: RowState[];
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
  rows: [{ id: newId(), source: '' }],
  sliderValues: {},
  sliderConfig: {},
  setSource: (id, source) =>
    set((s) => ({ rows: s.rows.map((r) => (r.id === id ? { ...r, source } : r)) })),
  addRow: (source = '') => {
    const id = newId();
    set((s) => ({ rows: [...s.rows, { id, source }] }));
    return id;
  },
  removeRow: (id) =>
    set((s) => {
      const rows = s.rows.filter((r) => r.id !== id);
      return { rows: rows.length > 0 ? rows : [{ id: newId(), source: '' }] };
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

/** Pure derivation (memoize in components with useMemo on rows/sliders). */
export function derive(
  rows: readonly RowState[],
  sliderValues: Record<string, number>,
): { analysis: Analysis; params: ParamEvaluation } {
  const analysis = analyzeRows(rows);
  return { analysis, params: evaluateParams(analysis, sliderValues) };
}
