import { nextColor } from '../ui/palette';
import { create } from 'zustand';
import type { CasStatus } from '../cas/client';
import {
  analyzeRows,
  evaluateParams,
  type Analysis,
  type CoordSystem,
  type ParamEvaluation,
} from '@core/objects';

export interface RowState {
  id: string;
  source: string;
  visible: boolean;
  /** Fixed at creation: deleting another row does not recolour this one. */
  color: string;
  /** Coordinate system chosen on the keypad when typing ρ, θ, φ (disambiguates `rho = 2`). */
  coords?: CoordSystem;
}

export type InputMode = 'math' | 'text';

export interface SliderConfig {
  min: number;
  max: number;
  step: number;
}

interface State {
  rows: RowState[];
  /** State of the CAS worker (Pyodide + SymPy). */
  cas: { status: CasStatus; detail?: string };
  setCas: (status: CasStatus, detail?: string) => void;
  /** Active view. */
  mode: '2d' | '3d';
  setMode: (m: '2d' | '3d') => void;
  /** Global time T (animation). */
  time: number;
  setTime: (t: number) => void;
  /** Geometry errors per row id, reported by the 2D view. */
  sceneErrors: Record<string, string>;
  setSceneErrors: (e: Record<string, string>) => void;
  /** Non-fatal notes per row id (reduced sampling, non-isolated singular locus…). */
  sceneNotes: Record<string, string>;
  setSceneNotes: (n: Record<string, string>) => void;
  /** Active keypad tab. */
  coordTab: CoordSystem;
  setCoordTab: (c: CoordSystem) => void;
  setRowCoords: (id: string, c: CoordSystem) => void;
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
  rows: [{ id: newId(), source: '', visible: true, color: nextColor([]) }],
  cas: { status: 'idle' },
  setCas: (status, detail) => set({ cas: detail ? { status, detail } : { status } }),
  coordTab: 'cartesian',
  setCoordTab: (coordTab) => set({ coordTab }),
  setRowCoords: (id, coords) =>
    set((s) => ({ rows: s.rows.map((r) => (r.id === id ? { ...r, coords } : r)) })),
  inputMode: 'math',
  mode: '2d',
  setMode: (mode) => set({ mode }),
  time: 0,
  setTime: (time) => set({ time }),
  sceneErrors: {},
  setSceneErrors: (sceneErrors) => set({ sceneErrors }),
  sceneNotes: {},
  setSceneNotes: (sceneNotes) => set({ sceneNotes }),
  setInputMode: (inputMode) => set({ inputMode }),
  toggleVisible: (id) =>
    set((s) => ({ rows: s.rows.map((r) => (r.id === id ? { ...r, visible: !r.visible } : r)) })),
  sliderValues: {},
  sliderConfig: {},
  setSource: (id, source) =>
    set((s) => ({ rows: s.rows.map((r) => (r.id === id ? { ...r, source } : r)) })),
  addRow: (source = '') => {
    const id = newId();
    set((s) => ({
      rows: [
        ...s.rows,
        { id, source, visible: true, color: nextColor(s.rows.map((r) => r.color)) },
      ],
    }));
    return id;
  },
  removeRow: (id) =>
    set((s) => {
      const rows = s.rows.filter((r) => r.id !== id);
      return {
        rows:
          rows.length > 0
            ? rows
            : [{ id: newId(), source: '', visible: true, color: nextColor([]) }],
      };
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

// Single-entry memoisation shared by the list and the views: analysis depends on rows only,
// parameter values on the analysis plus the slider values (a slider drag does not re-parse).
let lastRows: RowState[] | null = null;
let lastAnalysis: Analysis | null = null;
export function getAnalysis(rows: RowState[]): Analysis {
  if (rows !== lastRows || !lastAnalysis) {
    lastAnalysis = analyzeRows(rows);
    lastRows = rows;
  }
  return lastAnalysis;
}

let lastParamsKey: { a: Analysis; v: Record<string, number> } | null = null;
let lastParams: ParamEvaluation | null = null;
export function getParams(
  analysis: Analysis,
  sliderValues: Record<string, number>,
): ParamEvaluation {
  if (
    !lastParams ||
    !lastParamsKey ||
    lastParamsKey.a !== analysis ||
    lastParamsKey.v !== sliderValues
  ) {
    lastParams = evaluateParams(analysis, sliderValues);
    lastParamsKey = { a: analysis, v: sliderValues };
  }
  return lastParams;
}
