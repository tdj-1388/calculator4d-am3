import { ExpressionList } from './ExpressionList';

export function App() {
  return (
    <div style={{ display: 'flex', fontFamily: 'system-ui, sans-serif' }}>
      <ExpressionList />
      <main style={{ flex: 1, display: 'grid', placeItems: 'center', color: '#6b7280' }}>
        <p>La vista grafica arriva nella Fase 2.</p>
      </main>
    </div>
  );
}
