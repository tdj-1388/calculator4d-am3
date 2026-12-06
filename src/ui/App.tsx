import { ExpressionList } from './ExpressionList';
import { View2D } from './View2D';

export function App() {
  return (
    <div style={{ display: 'flex', fontFamily: 'system-ui, sans-serif', height: '100vh' }}>
      <ExpressionList />
      <View2D />
    </div>
  );
}
