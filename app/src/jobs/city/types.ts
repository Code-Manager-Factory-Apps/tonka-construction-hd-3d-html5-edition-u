export type CitySiteId = 4 | 5 | 6;
export type CityToolId = 0 | 5 | 6 | 9 | 13;

export interface CityTarget {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  /** Reference atlas payload used by the crane tray. */
  readonly payload?: number;
}

export interface CityPhase {
  readonly tool: CityToolId | null;
  readonly instruction: string;
  readonly targets: readonly CityTarget[];
  readonly kind?: 'facade';
}

export interface CityPlacement {
  readonly decoration: string;
  readonly x: number;
  readonly y: number;
}

export interface CitySiteProgress {
  /** Clear and survey are setup tasks; the numbered construction phase remains 5/7/9. */
  readonly lotPhase: 0 | 1 | 2;
  readonly phase: number;
  readonly placed: readonly string[];
  readonly done: boolean;
  readonly facade: 0 | 1 | 2;
  readonly decorations: readonly CityPlacement[];
}

export interface CityProgress {
  readonly sites: Readonly<Record<CitySiteId, CitySiteProgress>>;
}

export type CityActionResult =
  | { readonly ok: true; readonly completedPhase: boolean; readonly completedSite: boolean }
  | { readonly ok: false; readonly reason: 'wrong-tool' | 'wrong-payload' | 'missing-load' | 'already-placed' | 'site-complete' | 'invalid-target' };
