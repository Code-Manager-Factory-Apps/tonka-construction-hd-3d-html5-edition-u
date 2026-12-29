import {
  type FrameRect,
  type MediaManifest,
  MissingMediaKeyError,
  type MissingKeyHandler,
  type RawFrameRect,
  type SpriteObject,
} from './types.ts';
import { resolveMediaUrl } from './url.ts';

export interface CanvasLike {
  width: number;
  height: number;
  getContext(contextId: '2d'): {
    clearRect(x: number, y: number, w: number, h: number): void;
    drawImage(
      image: CanvasImageSource,
      sx: number,
      sy: number,
      sw: number,
      sh: number,
      dx: number,
      dy: number,
      dw: number,
      dh: number,
    ): void;
  } | null;
}

export interface MediaAtlasOptions {
  manifest?: MediaManifest;
  baseUrl?: string;
  fetchFn?: typeof fetch;
  loadImage?: (url: string) => Promise<CanvasImageSource>;
  createCanvas?: (width: number, height: number) => CanvasLike;
  onMissingKey?: MissingKeyHandler;
}

function toFrameRect(raw: RawFrameRect): FrameRect {
  return {
    sheet: raw[0],
    sx: raw[1],
    sy: raw[2],
    sw: raw[3],
    sh: raw[4],
    dx: raw[5],
    dy: raw[6],
  };
}

function defaultLoadImage(url: string): Promise<CanvasImageSource> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load sprite sheet: ${url}`));
    img.src = url;
  });
}

function defaultCreateCanvas(width: number, height: number): CanvasLike {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height) as unknown as CanvasLike;
  }
  throw new Error('No 2D canvas factory available in this environment');
}

/**
 * Cached manifest resolver, sprite-sheet loader, and offscreen crop cache.
 */
export class MediaAtlas {
  readonly manifest: MediaManifest;
  private readonly baseUrl?: string;
  private readonly loadImageFn: (url: string) => Promise<CanvasImageSource>;
  private readonly createCanvasFn: (width: number, height: number) => CanvasLike;
  private readonly onMissingKey?: MissingKeyHandler;

  private readonly objectCache = new Map<string, SpriteObject>();
  private readonly clipCache = new Map<string, readonly FrameRect[]>();
  private readonly sheetPromises = new Map<string, Promise<CanvasImageSource>>();
  private readonly sheetImages = new Map<string, CanvasImageSource>();
  private readonly cropCache = new Map<string, CanvasLike>();

  constructor(manifest: MediaManifest, options: Omit<MediaAtlasOptions, 'manifest' | 'fetchFn'> = {}) {
    this.manifest = manifest;
    this.baseUrl = options.baseUrl;
    this.loadImageFn = options.loadImage ?? defaultLoadImage;
    this.createCanvasFn = options.createCanvas ?? defaultCreateCanvas;
    this.onMissingKey = options.onMissingKey;
  }

  getCounts(): { sheets: number; objects: number; clips: number; soundKeys: number } {
    return {
      sheets: Object.keys(this.manifest.art_files).length,
      objects: Object.keys(this.manifest.objects).length,
      clips: Object.keys(this.manifest.clips).length,
      soundKeys: this.manifest.sound_keys.length,
    };
  }

  hasSheet(sheetKey: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.manifest.art_files, sheetKey);
  }

  hasObject(objectId: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.manifest.objects, objectId);
  }

  hasClip(clipId: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.manifest.clips, clipId);
  }

  getSheetUrl(sheetKey: string): string {
    const rel = this.manifest.art_files[sheetKey];
    if (!rel) {
      const err = new MissingMediaKeyError('sheet', sheetKey);
      this.onMissingKey?.(err);
      throw err;
    }
    return resolveMediaUrl(rel, this.baseUrl);
  }

  async loadSheet(sheetKey: string): Promise<CanvasImageSource> {
    const cached = this.sheetImages.get(sheetKey);
    if (cached) return cached;

    const inflight = this.sheetPromises.get(sheetKey);
    if (inflight) return inflight;

    const url = this.getSheetUrl(sheetKey);
    const promise = this.loadImageFn(url).then((img) => {
      this.sheetImages.set(sheetKey, img);
      return img;
    });
    this.sheetPromises.set(sheetKey, promise);
    try {
      return await promise;
    } catch (err) {
      this.sheetPromises.delete(sheetKey);
      throw err;
    }
  }

  getLoadedSheet(sheetKey: string): CanvasImageSource | null {
    return this.sheetImages.get(sheetKey) ?? null;
  }

  getObject(objectId: string): SpriteObject {
    const cached = this.objectCache.get(objectId);
    if (cached) return cached;

    const raw = this.manifest.objects[objectId];
    if (!raw) {
      const err = new MissingMediaKeyError('object', objectId);
      this.onMissingKey?.(err);
      throw err;
    }

    const obj: SpriteObject = {
      id: objectId,
      cx: raw[0],
      cy: raw[1],
      w: raw[2],
      h: raw[3],
      frames: raw[4].map(toFrameRect),
    };
    this.objectCache.set(objectId, obj);
    return obj;
  }

  getObjectFrame(objectId: string, frameIndex = 0): FrameRect {
    const obj = this.getObject(objectId);
    if (obj.frames.length === 0) {
      throw new Error(`Object "${objectId}" has no frames`);
    }
    const idx = ((frameIndex % obj.frames.length) + obj.frames.length) % obj.frames.length;
    return obj.frames[idx];
  }

  getClip(clipId: string): readonly FrameRect[] {
    const cached = this.clipCache.get(clipId);
    if (cached) return cached;

    const raw = this.manifest.clips[clipId];
    if (!raw) {
      const err = new MissingMediaKeyError('clip', clipId);
      this.onMissingKey?.(err);
      throw err;
    }

    const frames = raw.map(toFrameRect);
    this.clipCache.set(clipId, frames);
    return frames;
  }

  getClipFrame(clipId: string, timeSeconds: number, fps = 8): FrameRect {
    const frames = this.getClip(clipId);
    if (frames.length === 0) {
      throw new Error(`Clip "${clipId}" has no frames`);
    }
    const idx = Math.floor(Math.max(0, timeSeconds) * fps) % frames.length;
    return frames[idx];
  }

  async getCrop(frame: FrameRect): Promise<CanvasLike> {
    const cacheKey = `${frame.sheet}:${frame.sx}:${frame.sy}:${frame.sw}:${frame.sh}`;
    const cached = this.cropCache.get(cacheKey);
    if (cached) return cached;

    const sheet = await this.loadSheet(frame.sheet);
    const canvas = this.createCanvasFn(Math.max(1, frame.sw), Math.max(1, frame.sh));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, frame.sw, frame.sh);
      ctx.drawImage(sheet, frame.sx, frame.sy, frame.sw, frame.sh, 0, 0, frame.sw, frame.sh);
    }
    this.cropCache.set(cacheKey, canvas);
    return canvas;
  }

  async getObjectCrop(objectId: string, frameIndex = 0): Promise<CanvasLike> {
    return this.getCrop(this.getObjectFrame(objectId, frameIndex));
  }

  async getClipCrop(clipId: string, frameIndex = 0): Promise<CanvasLike> {
    const frames = this.getClip(clipId);
    const idx = ((frameIndex % frames.length) + frames.length) % frames.length;
    return this.getCrop(frames[idx]);
  }

  clearCropCache(): void {
    this.cropCache.clear();
  }
}

export async function loadMediaManifest(
  options: Pick<MediaAtlasOptions, 'baseUrl' | 'fetchFn'> = {},
): Promise<MediaManifest> {
  const fetchFn = options.fetchFn ?? fetch;
  const url = resolveMediaUrl('manifest.json', options.baseUrl);
  const res = await fetchFn(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch media manifest (${res.status}) from ${url}`);
  }
  return (await res.json()) as MediaManifest;
}

export async function createMediaAtlas(options: MediaAtlasOptions = {}): Promise<MediaAtlas> {
  const manifest = options.manifest ?? (await loadMediaManifest(options));
  return new MediaAtlas(manifest, options);
}
