import { lazy, Suspense, useState } from 'react';
import { useStore } from '@state/store';
import { ErrorBoundary } from './ErrorBoundary';
import { ExpressionList } from './ExpressionList';
import { View2D } from './View2D';
import './View3D.css';

// Three.js + R3F are heavy: loaded only when the 3D view is first opened.
const View3D = lazy(() => import('./View3D'));

const pane = (visible: boolean): React.CSSProperties => ({
  flex: 1,
  minWidth: 0,
  display: visible ? 'flex' : 'none',
});

export function App() {
  const mode = useStore((s) => s.mode);
  const setMode = useStore((s) => s.setMode);
  // Both views stay mounted once visited (hidden with CSS): switching keeps pan/zoom and camera,
  // and avoids tearing down the WebGL canvas and its DOM overlays on every switch.
  const [visited3d, setVisited3d] = useState(mode === '3d');
  if (mode === '3d' && !visited3d) setVisited3d(true); // adjusting state during render is the supported pattern

  return (
    <div
      style={{
        display: 'flex',
        fontFamily: 'system-ui, sans-serif',
        height: '100vh',
        position: 'relative',
      }}
    >
      <ErrorBoundary label="la lista delle espressioni">
        <ExpressionList />
      </ErrorBoundary>
      <div style={pane(mode === '2d')}>
        <ErrorBoundary label="la vista 2D">
          <View2D active={mode === '2d'} />
        </ErrorBoundary>
      </div>
      {visited3d && (
        <div style={pane(mode === '3d')}>
          <ErrorBoundary label="la vista 3D">
            <Suspense
              fallback={
                <div style={{ flex: 1, display: 'grid', placeItems: 'center' }}>
                  Caricamento vista 3D…
                </div>
              }
            >
              <View3D active={mode === '3d'} />
            </Suspense>
          </ErrorBoundary>
        </div>
      )}
      <div className="modetoggle" role="group" aria-label="Vista">
        <button aria-pressed={mode === '2d'} onClick={() => setMode('2d')}>
          2D
        </button>
        <button aria-pressed={mode === '3d'} onClick={() => setMode('3d')}>
          3D
        </button>
      </div>
    </div>
  );
}
