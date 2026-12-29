/** Raw tuple format stored in `media/manifest.json` for a single sprite frame. */
export type RawFrameRect = readonly [
  sheet: string,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dx: number,
  dy: number,
];

/** Raw tuple format stored in `media/manifest.json` for an object entry. */
export type RawObjectEntry = readonly [
  cx: number,
  cy: number,
  w: number,
  h: number,
  frames: readonly RawFrameRect[],
];

/** Structure of `public/media/manifest.json`. */
export interface MediaManifest {
  readonly art_files: Readonly<Record<string, string>>;
  readonly objects: Readonly<Record<string, RawObjectEntry>>;
  readonly clips: Readonly<Record<string, readonly RawFrameRect[]>>;
  readonly sound_keys: readonly string[];
}

/** Normalized frame rectangle with named fields. */
export interface FrameRect {
  readonly sheet: string;
  readonly sx: number;
  readonly sy: number;
  readonly sw: number;
  readonly sh: number;
  readonly dx: number;
  readonly dy: number;
}

/** Normalized object entry with named fields. */
export interface SpriteObject {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly w: number;
  readonly h: number;
  readonly frames: readonly FrameRect[];
}

/** Map of sound key to MP3 data URI from `public/media/sounds_mp3.json`. */
export type SoundMap = Readonly<Record<string, string>>;

export type AudioChannel = 'speech' | 'ambience' | 'sfx';

export type MediaKeyKind = 'sheet' | 'object' | 'clip' | 'sound';

/** Explicit error thrown or reported when an unknown media key is requested. */
export class MissingMediaKeyError extends Error {
  readonly kind: MediaKeyKind;
  readonly key: string;

  constructor(kind: MediaKeyKind, key: string) {
    super(`Missing media ${kind} key: "${key}"`);
    this.name = 'MissingMediaKeyError';
    this.kind = kind;
    this.key = key;
  }
}

export type MissingKeyHandler = (error: MissingMediaKeyError) => void;

/** Minimal audio instance contract so browser HTMLAudioElement and test doubles share one interface. */
export interface AudioInstance {
  src: string;
  volume: number;
  loop: boolean;
  paused: boolean;
  currentTime: number;
  onended: (() => void) | null;
  onpause: (() => void) | null;
  play(): Promise<void>;
  pause(): void;
}
