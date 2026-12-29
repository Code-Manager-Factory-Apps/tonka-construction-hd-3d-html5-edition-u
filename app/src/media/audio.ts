import {
  type AudioInstance,
  MissingMediaKeyError,
  type MissingKeyHandler,
  type SoundMap,
} from './types.ts';
import { resolveMediaUrl } from './url.ts';

export interface AudioEngineOptions {
  sounds?: SoundMap;
  baseUrl?: string;
  fetchFn?: typeof fetch;
  createAudio?: (src: string) => AudioInstance;
  onMissingKey?: MissingKeyHandler;
  initiallyUnlocked?: boolean;
  initiallyMuted?: boolean;
}

export interface PlaySpeechOptions {
  volume?: number;
  queueIfLocked?: boolean;
}

export interface PlaySfxOptions {
  volume?: number;
  loop?: boolean;
}

function defaultCreateAudio(src: string): AudioInstance {
  const el = new Audio(src);
  return {
    get src() {
      return el.src;
    },
    set src(value: string) {
      el.src = value;
    },
    get volume() {
      return el.volume;
    },
    set volume(value: number) {
      el.volume = value;
    },
    get loop() {
      return el.loop;
    },
    set loop(value: boolean) {
      el.loop = value;
    },
    get paused() {
      return el.paused;
    },
    get currentTime() {
      return el.currentTime;
    },
    set currentTime(value: number) {
      el.currentTime = value;
    },
    get onended() {
      return el.onended as (() => void) | null;
    },
    set onended(fn: (() => void) | null) {
      el.onended = fn;
    },
    get onpause() {
      return el.onpause as (() => void) | null;
    },
    set onpause(fn: (() => void) | null) {
      el.onpause = fn;
    },
    play() {
      return el.play();
    },
    pause() {
      el.pause();
    },
  };
}

export const AMBIENCE_LOOPS = [
  'amb1',
  'amb2',
  'amb3',
  'amb4',
  'amb5',
  'amb6',
  'amb7',
  'amb8',
  'amb9',
  'amb10',
  'amb11',
  'amb12',
  'amb13',
  'amb14',
] as const;

/**
 * Gesture-unlocked MP3 audio engine with independent speech, ambience, and SFX channels.
 */
export class AudioEngine {
  private readonly baseUrl?: string;
  private readonly fetchFn: typeof fetch;
  private readonly createAudioFn: (src: string) => AudioInstance;
  private readonly onMissingKey?: MissingKeyHandler;

  private sounds: SoundMap | null;
  private loadPromise: Promise<SoundMap> | null = null;

  private unlocked: boolean;
  private muted: boolean;

  private activeSpeech: AudioInstance | null = null;
  private activeSpeechKey: string | null = null;
  private queuedSpeech: { key: string; volume: number } | null = null;

  private activeAmbience: AudioInstance | null = null;
  private activeAmbienceKey: string | null = null;
  private desiredAmbience: { key: string; volume: number } | null = null;

  private readonly activeSfx = new Set<AudioInstance>();
  private readonly missingKeys: MissingMediaKeyError[] = [];

  private detachListeners: (() => void) | null = null;

  constructor(options: AudioEngineOptions = {}) {
    this.sounds = options.sounds ?? null;
    this.baseUrl = options.baseUrl;
    this.fetchFn = options.fetchFn ?? fetch;
    this.createAudioFn = options.createAudio ?? defaultCreateAudio;
    this.onMissingKey = options.onMissingKey;
    this.unlocked = options.initiallyUnlocked ?? false;
    this.muted = options.initiallyMuted ?? false;
  }

  async loadSounds(): Promise<SoundMap> {
    if (this.sounds) return this.sounds;
    if (this.loadPromise) return this.loadPromise;

    const url = resolveMediaUrl('sounds_mp3.json', this.baseUrl);
    this.loadPromise = this.fetchFn(url).then(async (res) => {
      if (!res.ok) {
        throw new Error(`Failed to fetch sounds_mp3.json (${res.status}) from ${url}`);
      }
      const data = (await res.json()) as SoundMap;
      this.sounds = data;
      return data;
    });

    try {
      return await this.loadPromise;
    } catch (err) {
      this.loadPromise = null;
      throw err;
    }
  }

  getSoundCount(): number {
    return this.sounds ? Object.keys(this.sounds).length : 0;
  }

  hasSound(key: string): boolean {
    return this.sounds !== null && Object.prototype.hasOwnProperty.call(this.sounds, key);
  }

  resolveSound(key: string): string {
    if (!this.sounds) {
      throw new Error(`Sounds not loaded yet when resolving "${key}"`);
    }
    const uri = this.sounds[key];
    if (!uri) {
      const err = new MissingMediaKeyError('sound', key);
      this.missingKeys.push(err);
      this.onMissingKey?.(err);
      throw err;
    }
    return uri;
  }

  private async resolveSoundSafe(key: string): Promise<string | null> {
    await this.loadSounds();
    try {
      return this.resolveSound(key);
    } catch (err) {
      if (err instanceof MissingMediaKeyError) {
        return null;
      }
      throw err;
    }
  }

  getMissingKeys(): readonly MissingMediaKeyError[] {
    return this.missingKeys;
  }

  isUnlocked(): boolean {
    return this.unlocked;
  }

  isMuted(): boolean {
    return this.muted;
  }

  getActiveSpeechKey(): string | null {
    return this.activeSpeechKey;
  }

  getQueuedSpeechKey(): string | null {
    return this.queuedSpeech?.key ?? null;
  }

  getActiveAmbienceKey(): string | null {
    return this.activeAmbienceKey;
  }

  getActiveSfxCount(): number {
    return this.activeSfx.size;
  }

  /**
   * Queue Foreman Joe's greeting (or any speech clip) to play on the first trusted gesture.
   * If already unlocked and unmuted, plays immediately.
   */
  async queueGreeting(key = '10.20', volume = 0.83): Promise<AudioInstance | null> {
    return this.playSpeech(key, { volume, queueIfLocked: true });
  }

  /**
   * Unlock audio playback on a trusted user gesture and flush queued greeting / ambience.
   */
  async unlock(): Promise<void> {
    if (this.unlocked) return;
    this.unlocked = true;
    this.detachListeners?.();
    this.detachListeners = null;

    if (this.muted) return;

    const pendingSpeech = this.queuedSpeech;
    this.queuedSpeech = null;
    if (pendingSpeech) {
      await this.playSpeech(pendingSpeech.key, { volume: pendingSpeech.volume, queueIfLocked: false });
    }

    if (this.desiredAmbience && !this.activeAmbience) {
      await this.startAmbienceInstance(this.desiredAmbience.key, this.desiredAmbience.volume);
    }
  }

  attachGestureListeners(target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> = window): () => void {
    this.detachListeners?.();
    if (this.unlocked) return () => {};

    const events = ['pointerdown', 'keydown', 'touchstart', 'click'] as const;
    const onGesture = () => {
      void this.unlock();
    };
    for (const evt of events) {
      target.addEventListener(evt, onGesture, { passive: true });
    }
    const cleanup = () => {
      for (const evt of events) {
        target.removeEventListener(evt, onGesture);
      }
      if (this.detachListeners === cleanup) {
        this.detachListeners = null;
      }
    };
    this.detachListeners = cleanup;
    return cleanup;
  }

  setMuted(muted: boolean): void {
    if (this.muted === muted) return;
    this.muted = muted;
    if (muted) {
      this.stopSpeech();
      this.pauseActiveAmbience();
      this.stopAllSfx();
      return;
    }

    if (this.unlocked && this.desiredAmbience) {
      void this.startAmbienceInstance(this.desiredAmbience.key, this.desiredAmbience.volume);
    }
  }

  stopSpeech(): void {
    this.queuedSpeech = null;
    if (this.activeSpeech) {
      const prev = this.activeSpeech;
      this.activeSpeech = null;
      this.activeSpeechKey = null;
      prev.onended = null;
      prev.onpause = null;
      prev.pause();
    }
  }

  async playSpeech(key: string, options: PlaySpeechOptions = {}): Promise<AudioInstance | null> {
    const volume = options.volume ?? 0.83;
    const queueIfLocked = options.queueIfLocked ?? true;

    // Interrupt any currently playing or queued speech first so narration never overlaps.
    this.stopSpeech();

    const src = await this.resolveSoundSafe(key);
    if (!src) return null;

    if (this.muted) {
      return null;
    }

    if (!this.unlocked) {
      if (queueIfLocked) {
        this.queuedSpeech = { key, volume };
      }
      return null;
    }

    const instance = this.createAudioFn(src);
    instance.volume = volume;
    instance.loop = false;

    const clearIfCurrent = () => {
      if (this.activeSpeech === instance) {
        this.activeSpeech = null;
        this.activeSpeechKey = null;
      }
    };
    instance.onended = clearIfCurrent;
    instance.onpause = clearIfCurrent;

    this.activeSpeech = instance;
    this.activeSpeechKey = key;

    try {
      await instance.play();
      return instance;
    } catch {
      clearIfCurrent();
      return null;
    }
  }

  private pauseActiveAmbience(): void {
    if (this.activeAmbience) {
      const prev = this.activeAmbience;
      this.activeAmbience = null;
      this.activeAmbienceKey = null;
      prev.onended = null;
      prev.onpause = null;
      prev.pause();
    }
  }

  stopAmbience(): void {
    this.desiredAmbience = null;
    this.pauseActiveAmbience();
  }

  async playAmbience(siteOrKey: number | string | null, volume = 0.17): Promise<AudioInstance | null> {
    if (siteOrKey === null || siteOrKey === 0 || siteOrKey === '') {
      this.stopAmbience();
      return null;
    }

    const key = typeof siteOrKey === 'number' ? `amb${siteOrKey}` : siteOrKey;
    const src = await this.resolveSoundSafe(key);
    if (!src) {
      this.stopAmbience();
      return null;
    }

    this.desiredAmbience = { key, volume };
    this.pauseActiveAmbience();

    if (this.muted || !this.unlocked) {
      return null;
    }

    return this.startAmbienceInstance(key, volume, src);
  }

  private async startAmbienceInstance(key: string, volume: number, preResolvedSrc?: string): Promise<AudioInstance | null> {
    const src = preResolvedSrc ?? (await this.resolveSoundSafe(key));
    if (!src || this.muted || !this.unlocked) return null;

    this.pauseActiveAmbience();
    const instance = this.createAudioFn(src);
    instance.volume = volume;
    instance.loop = true;

    const clearIfCurrent = () => {
      if (this.activeAmbience === instance) {
        this.activeAmbience = null;
        this.activeAmbienceKey = null;
      }
    };
    instance.onended = clearIfCurrent;
    instance.onpause = clearIfCurrent;

    this.activeAmbience = instance;
    this.activeAmbienceKey = key;

    try {
      await instance.play();
      return instance;
    } catch {
      clearIfCurrent();
      return null;
    }
  }

  stopAllSfx(): void {
    for (const sfx of this.activeSfx) {
      sfx.onended = null;
      sfx.onpause = null;
      sfx.pause();
    }
    this.activeSfx.clear();
  }

  async playSfx(key: string, options: PlaySfxOptions = {}): Promise<AudioInstance | null> {
    const src = await this.resolveSoundSafe(key);
    if (!src) return null;

    if (this.muted || !this.unlocked) {
      return null;
    }

    const instance = this.createAudioFn(src);
    instance.volume = options.volume ?? 0.65;
    instance.loop = options.loop ?? false;

    const removeSfx = () => {
      this.activeSfx.delete(instance);
    };
    instance.onended = removeSfx;
    instance.onpause = removeSfx;

    this.activeSfx.add(instance);

    try {
      await instance.play();
      return instance;
    } catch {
      removeSfx();
      return null;
    }
  }

  dispose(): void {
    this.detachListeners?.();
    this.detachListeners = null;
    this.stopSpeech();
    this.stopAmbience();
    this.stopAllSfx();
  }
}

export function createAudioEngine(options: AudioEngineOptions = {}): AudioEngine {
  return new AudioEngine(options);
}
