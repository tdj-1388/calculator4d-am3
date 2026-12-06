import { lazy, Suspense } from 'react';
import { useStore } from '@state/store';
import { ExpressionList } from './ExpressionList';
import { View2D } from './View2D';
import './View3D.css';

// Three.js + R3F are heavy: loaded only when the 3D view is first opened.
const View3D = lazy(() => import('./View3D'));

export function App() {
  const mode = useStore((s) => s.mode);
  const setMode = useStore((s) => s.setMode);
  return (
    <div
      style={{
        display: 'flex',
        fontFamily: 'system-ui, sans-serif',
        height: '100vh',
        position: 'relative',
      }}
    >
      <ExpressionList />
      {mode === '2d' ? (
        <View2D />
      ) : (
        <Suspense
          fallback={
            <div style={{ flex: 1, display: 'grid', placeItems: 'center' }}>
              Caricamento vista 3D…
            </div>
          }
        >
          <View3D />
        </Suspense>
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
