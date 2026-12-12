import { useEffect, useRef, useState } from 'react';
import { getAnalysis, getParams, useStore } from '@state/store';
import { SceneClient } from '../render/view2d/client';
import { pointSource, sceneIsFresh } from '../render/view2d/drag';
import { drawView, regionToCanvas } from '../render/view2d/draw';
import type { SceneResult } from '../render/view2d/protocol';
import { makeSceneRequest } from '../render/view2d/request';
import {
  boundsOf,
  defaultViewport,
  lockAspect,
  pan,
  resize,
  screenToWorld,
  worldToScreen,
  zoomAt,
  type Viewport,
} from '../render/view2d/viewport';
import './View2D.css';

interface DragState {
  kind: 'pan' | 'point';
  id?: string;
  label?: string | undefined;
  lastX: number;
  lastY: number;
}

/** Hit radius (px) for dragging a point. */
const HIT = 12;

export function View2D({ active }: { active: boolean }) {
  const [failure, setFailure] = useState<string | null>(null);
  const activeRef = useRef(active);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const readout = useRef<HTMLDivElement>(null);
  const vpRef = useRef<Viewport>(defaultViewport());
  const sceneRef = useRef<SceneResult | null>(null);
  const imagesRef = useRef(new Map<string, HTMLCanvasElement>());
  const colorsRef = useRef(new Map<string, string>());
  const dirty = useRef(true);
  const drag = useRef<DragState | null>(null);
  const dragPoint = useRef<{ id: string; x: number; y: number } | undefined>(undefined);
  const client = useRef<SceneClient | null>(null);
  const busy = useRef(false);
  const queued = useRef(false);
  const inputs = useRef({
    rows: useStore.getState().rows,
    sliders: useStore.getState().sliderValues,
    time: 0,
  });
  const [locked, setLocked] = useState(true);
  const lockedRef = useRef(true);

  const rows = useStore((s) => s.rows);
  const sliderValues = useStore((s) => s.sliderValues);
  const time = useStore((s) => s.time);

  // ---- geometry requests (coalesced: at most one in flight, the latest inputs win) -------------
  const recompute = useRef<() => void>(() => undefined);
  const recomputeImpl = () => {
    const c = client.current;
    if (!c || !activeRef.current) return;
    if (busy.current) {
      queued.current = true;
      return;
    }
    busy.current = true;
    const { rows: rs, sliders, time: t } = inputs.current;
    const analysis = getAnalysis(rs);
    const params = getParams(analysis, sliders);
    const vis = new Map(rs.map((r) => [r.id, r.visible]));
    const req = makeSceneRequest(
      c.nextSeq(),
      analysis,
      (id) => vis.get(id) ?? true,
      params,
      t,
      vpRef.current,
    );
    colorsRef.current = new Map(rs.map((r) => [r.id, r.color]));
    void c.request(req).then((res) => {
      busy.current = false;
      if (res) {
        setFailure(null);
        sceneRef.current = res;
        imagesRef.current.clear();
        const errors: Record<string, string> = {};
        for (const g of res.geometry) {
          if (g.error) errors[g.id] = g.error;
          if (g.region) {
            imagesRef.current.set(
              g.id,
              regionToCanvas(
                g.region.mask,
                g.region.nx,
                g.region.ny,
                colorsRef.current.get(g.id) ?? '#0072B2',
              ),
            );
          }
        }
        useStore.getState().setSceneErrors(errors);
        const notes: Record<string, string> = {};
        for (const g of res.geometry) if (g.warning) notes[g.id] = g.warning;
        useStore.getState().setSceneNotes(notes);
        if (wrap.current) wrap.current.dataset.scene = JSON.stringify(summary(res));
        dirty.current = true;
      }
      if (queued.current) {
        queued.current = false;
        recompute.current();
      }
    });
  };

  // Keep the refs in step with props/state (refs are only written in effects).
  useEffect(() => {
    lockedRef.current = locked;
    activeRef.current = active;
    inputs.current = { rows, sliders: sliderValues, time };
    recompute.current = recomputeImpl;
  });

  useEffect(() => {
    client.current = new SceneClient({ onFailure: (r) => setFailure(r) });
    recompute.current();
    return () => {
      client.current?.dispose();
      client.current = null;
    };
  }, []);

  // inputs changed (rows, sliders, time) → new geometry
  useEffect(() => {
    recompute.current();
  }, [rows, sliderValues, time, active]);

  // ---- drawing loop ------------------------------------------------------------------------------
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const cv = canvas.current;
      if (!cv || !dirty.current) return;
      dirty.current = false;
      const vp = vpRef.current;
      const dpr = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(vp.width * dpr) || cv.height !== Math.round(vp.height * dpr)) {
        cv.width = Math.round(vp.width * dpr);
        cv.height = Math.round(vp.height * dpr);
      }
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t0 = performance.now();
      drawView(ctx, vp, sceneRef.current, {
        colors: colorsRef.current,
        regionImages: imagesRef.current,
        dragPoint: dragPoint.current,
      });
      // Draw statistics for the browser performance test (cheap: one array push).
      const w = window as unknown as { __view2dDraws?: number[] };
      const draws = (w.__view2dDraws ??= []);
      draws.push(performance.now() - t0);
      if (draws.length > 600) draws.splice(0, draws.length - 600); // bounded: kept only for tests
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // ---- view changes ------------------------------------------------------------------------------
  const setView = (vp: Viewport) => {
    vpRef.current = vp;
    dirty.current = true;
    if (wrap.current)
      wrap.current.dataset.view = JSON.stringify({ cx: vp.cx, cy: vp.cy, sx: vp.sx, sy: vp.sy });
    const s = sceneRef.current;
    if (!s || !sceneIsFresh(boundsOf(vp), s, vp)) recompute.current();
  };

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setView(resize(vpRef.current, r.width, r.height));
    });
    ro.observe(el);
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * 0.0015);
      const axis = lockedRef.current ? 'both' : e.shiftKey ? 'x' : e.altKey ? 'y' : 'both';
      setView(
        zoomAt(
          vpRef.current,
          e.clientX - r.left,
          e.clientY - r.top,
          factor,
          lockedRef.current,
          axis,
        ),
      );
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      ro.disconnect();
      el.removeEventListener('wheel', onWheel);
    };
  }, []);

  // ---- pointer interaction ------------------------------------------------------------------------
  const local = (e: { clientX: number; clientY: number }) => {
    const r = wrap.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };

  const hitPoint = (px: number, py: number) => {
    const s = sceneRef.current;
    if (!s) return undefined;
    for (const g of s.geometry) {
      if (!g.draggable) continue;
      for (const [x, y] of g.points) {
        const [sx, sy] = worldToScreen(vpRef.current, x, y);
        if (Math.hypot(sx - px, sy - py) <= HIT) return g;
      }
    }
    return undefined;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const [px, py] = local(e);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const hit = hitPoint(px, py);
    drag.current = hit
      ? { kind: 'point', id: hit.id, label: hit.label, lastX: px, lastY: py }
      : { kind: 'pan', lastX: px, lastY: py };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const [px, py] = local(e);
    const vp = vpRef.current;
    if (readout.current) {
      const [wx, wy] = screenToWorld(vp, px, py);
      readout.current.textContent = `x = ${wx.toPrecision(5)}   y = ${wy.toPrecision(5)}`;
    }
    const d = drag.current;
    if (!d) {
      if (wrap.current) wrap.current.style.cursor = hitPoint(px, py) ? 'grab' : 'default';
      return;
    }
    if (d.kind === 'pan') {
      setView(pan(vp, px - d.lastX, py - d.lastY));
      if (wrap.current) wrap.current.style.cursor = 'grabbing';
    } else if (d.id) {
      const [wx, wy] = screenToWorld(vp, px, py);
      dragPoint.current = { id: d.id, x: wx, y: wy };
      dirty.current = true;
      useStore.getState().setSource(d.id, pointSource(d.label, wx, wy, vp.sx, vp.sy));
    }
    d.lastX = px;
    d.lastY = py;
  };

  const onPointerUp = () => {
    drag.current = null;
    dragPoint.current = undefined;
    dirty.current = true;
    if (wrap.current) wrap.current.style.cursor = 'default';
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const vp = vpRef.current;
    const step = 40;
    const k = e.key;
    if (k === 'ArrowLeft') setView(pan(vp, step, 0));
    else if (k === 'ArrowRight') setView(pan(vp, -step, 0));
    else if (k === 'ArrowUp') setView(pan(vp, 0, step));
    else if (k === 'ArrowDown') setView(pan(vp, 0, -step));
    else if (k === '+' || k === '=')
      setView(zoomAt(vp, vp.width / 2, vp.height / 2, 1.25, lockedRef.current));
    else if (k === '-') setView(zoomAt(vp, vp.width / 2, vp.height / 2, 0.8, lockedRef.current));
    else if (k === '0') setView({ ...defaultViewport(vp.width, vp.height) });
    else return;
    e.preventDefault();
  };

  return (
    <div
      ref={wrap}
      className="view2d"
      data-testid="view2d"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={() => setView(defaultViewport(vpRef.current.width, vpRef.current.height))}
      onKeyDown={onKeyDown}
      tabIndex={0}
      role="group"
      aria-label="Vista 2D"
    >
      {failure && (
        <div className="viewfail" role="alert">
          {failure}
        </div>
      )}
      <canvas
        ref={canvas}
        className="view2d__canvas"
        role="img"
        aria-label="Grafico 2D: trascina per spostare, rotellina per ingrandire, frecce e +/- da tastiera"
      />
      <div className="view2d__tools" onPointerDown={(e) => e.stopPropagation()}>
        <button
          aria-pressed={locked}
          title="Rapporto 1:1 tra gli assi"
          onClick={() => {
            const next = !locked;
            setLocked(next);
            lockedRef.current = next;
            if (next) setView(lockAspect(vpRef.current));
          }}
        >
          1:1
        </button>
        <button
          title="Ripristina la vista (doppio clic)"
          onClick={() => setView(defaultViewport(vpRef.current.width, vpRef.current.height))}
        >
          ⌂
        </button>
      </div>
      <div ref={readout} className="view2d__readout" aria-hidden="true" />
    </div>
  );
}

function summary(res: SceneResult) {
  let polylines = 0;
  let levels = 0;
  let singular = 0;
  let points = 0;
  let regions = 0;
  let errors = 0;
  let arrows = 0;
  let warnings = 0;
  for (const g of res.geometry) {
    arrows += g.arrows ? g.arrows.mags.length : 0;
    if (g.warning) warnings++;
    polylines += g.polylines.length;
    levels += g.levels.length;
    singular += g.singular.length;
    points += g.points.length;
    if (g.region) regions++;
    if (g.error) errors++;
  }
  return {
    objects: res.geometry.length,
    polylines,
    levels,
    singular,
    points,
    regions,
    arrows,
    warnings,
    errors,
    ms: +res.ms.toFixed(1),
  };
}
