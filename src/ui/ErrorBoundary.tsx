import { Component, type ReactNode } from 'react';

interface Props {
  /** What failed, for the message ("la vista 3D"). */
  label: string;
  children: ReactNode;
}

/** An unexpected render error must never blank the whole page (docs/02 M1: «mai crash globale»). */
export class ErrorBoundary extends Component<Props, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        role="alert"
        style={{ flex: 1, padding: 16, font: '14px system-ui, sans-serif', color: '#8a1c13' }}
      >
        <strong>Errore imprevisto in {this.props.label}.</strong>
        <div style={{ margin: '6px 0 10px', color: '#444' }}>{this.state.error.message}</div>
        <button onClick={() => this.setState({ error: null })}>Ripristina</button>
      </div>
    );
  }
}
