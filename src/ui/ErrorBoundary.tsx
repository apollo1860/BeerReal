import { Component, type ReactNode } from 'react';

/**
 * Fängt Fehler beim Anzeigen ab, statt einen weißen Bildschirm zu zeigen.
 * Die Sitzung bleibt gespeichert – nach „Neu laden“ geht es im selben Raum weiter.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="screen center">
        <h2>Ups, da hat was gehakt.</h2>
        <p className="muted">Keine Sorge, das Spiel läuft weiter. Einfach neu laden, dann bist du wieder im selben Raum.</p>
        <button className="btn primary" onClick={() => location.reload()}>
          Neu laden
        </button>
      </div>
    );
  }
}
