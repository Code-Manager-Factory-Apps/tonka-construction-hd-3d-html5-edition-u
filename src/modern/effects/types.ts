export const PARTICLE_KINDS = [
  'dirt',
  'rocks',
  'gold',
  'snow',
  'concrete',
  'paint-mist',
  'suds',
  'sparks',
] as const;

export type ParticleKind = (typeof PARTICLE_KINDS)[number];

export interface ParticlePreset {
  readonly kind: ParticleKind;
  readonly defaultColor: number;
  readonly secondaryColor: number;
  readonly baseSize: number;
  readonly lifetime: number;
  readonly gravity: number;
  readonly drag: number;
  readonly bounce: number;
  readonly speedMin: number;
  readonly speedMax: number;
  readonly upwardBias: number;
  readonly spread: number;
  readonly defaultCount: number;
  readonly spinRate: number;
  readonly emissiveIntensity: number;
}

export interface EmitOptions {
  readonly count?: number;
  readonly color?: number | string;
  readonly direction?: { readonly x: number; readonly y: number; readonly z: number };
  readonly speedScale?: number;
  readonly sizeScale?: number;
  readonly spread?: number;
}

export interface ParticlePoolStats {
  readonly capacity: number;
  readonly activeCount: number;
  readonly totalEmitted: number;
  readonly recycledCount: number;
  readonly activeByKind: Readonly<Record<ParticleKind, number>>;
}
