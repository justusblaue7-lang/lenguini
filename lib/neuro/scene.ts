/**
 * Gemeinsamer Vertrag zwischen PinnedStage (Scroll-Mechanik) und den
 * prozeduralen Szenen. Eine Szene ist eine reine Funktion des Fortschritts p
 * (0..1) – `time` fließt nur in ruhige Ambient-Details ein.
 */
export interface SceneInstance {
  resize(w: number, h: number, dpr: number): void;
  /** p: gedämpfter Scrollfortschritt 0..1, time: Sekunden (nur Ambient), frame: laufende Nummer. */
  draw(p: number, time: number, frame: number): void;
  dispose?(): void;
}

export type SceneFactory = (canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) => SceneInstance;
