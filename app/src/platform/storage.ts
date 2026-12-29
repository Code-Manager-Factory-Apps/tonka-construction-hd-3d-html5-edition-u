import type { BuilderSave, StorageAdapter } from '../contracts.ts';
import { guardedInvoke, isTauriRuntime } from './runtime.ts';

export const BUILDER_SAVE_KEY = 'tc96-builder-v1';

const MAX_BUILDER_NAME_LENGTH = 48;
const MAX_KEY_LENGTH = 128;

/**
 * Sanitizes a storage key to prevent path traversal or invalid characters in native storage.
 */
export function sanitizeStorageKey(key: string): string {
  const cleaned = key
    .replace(/[^a-zA-Z0-9._:-]/g, '_')
    .replace(/\.{2,}/g, '_')
    .slice(0, MAX_KEY_LENGTH);
  return cleaned.length > 0 ? cleaned : BUILDER_SAVE_KEY;
}

/**
 * Validates and normalizes a `BuilderSave` payload before hydration.
 * Returns null if the payload is not a valid version-1 save object.
 */
export function validateBuilderSave(input: unknown): BuilderSave | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return null;
  }
  const record = input as Record<string, unknown>;
  if (record.version !== 1) {
    return null;
  }
  if (typeof record.builderName !== 'string') {
    return null;
  }
  if (!Array.isArray(record.completedJobs) || !Array.isArray(record.earnedCertificates)) {
    return null;
  }

  const completedJobs = Array.from(
    new Set(record.completedJobs.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)),
  );
  const earnedCertificates = Array.from(
    new Set(record.earnedCertificates.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)),
  );

  return {
    version: 1,
    builderName: record.builderName.trim().slice(0, MAX_BUILDER_NAME_LENGTH),
    completedJobs,
    earnedCertificates,
    muted: Boolean(record.muted),
  };
}

function getBrowserLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Restricted WebViews or private-browsing modes may throw on localStorage access.
  }
  return null;
}

export interface PlatformStorageOptions<T> {
  /** Optional validator applied on load; invalid payloads return null instead of crashing. */
  validate?: (raw: unknown) => T | null;
  /** Optional callback invoked when a write fails (e.g. quota exceeded). */
  onWriteWarning?: (message: string) => void;
}

/**
 * Tier-1 local StorageAdapter supporting both standalone Web (`localStorage`) and
 * Tauri v2 native WebViews (guarded IPC to app-local storage with `localStorage` + memory fallback).
 */
export class PlatformStorageAdapter<T> implements StorageAdapter<T> {
  private readonly memoryFallback = new Map<string, string>();
  private readonly validate?: (raw: unknown) => T | null;
  private readonly onWriteWarning?: (message: string) => void;

  constructor(options: PlatformStorageOptions<T> = {}) {
    this.validate = options.validate;
    this.onWriteWarning = options.onWriteWarning;
  }

  private parseAndValidate(rawJson: string | null): T | null {
    if (!rawJson) return null;
    try {
      const parsed: unknown = JSON.parse(rawJson);
      return this.validate ? this.validate(parsed) : (parsed as T);
    } catch {
      return null;
    }
  }

  async load(key: string): Promise<T | null> {
    const safeKey = sanitizeStorageKey(key);

    if (isTauriRuntime()) {
      const nativeRes = await guardedInvoke<string | null>('tonka_load_state', { key: safeKey });
      if (nativeRes.ok && typeof nativeRes.data === 'string') {
        const validated = this.parseAndValidate(nativeRes.data);
        if (validated !== null) {
          return validated;
        }
      }
    }

    const ls = getBrowserLocalStorage();
    if (ls) {
      try {
        const raw = ls.getItem(safeKey);
        if (raw !== null) {
          return this.parseAndValidate(raw);
        }
      } catch {
        // Fall through to in-memory fallback when localStorage is restricted.
      }
    }

    return this.parseAndValidate(this.memoryFallback.get(safeKey) ?? null);
  }

  async save(key: string, value: T): Promise<void> {
    const safeKey = sanitizeStorageKey(key);
    const serialized = JSON.stringify(value);
    this.memoryFallback.set(safeKey, serialized);

    let persisted = false;

    if (isTauriRuntime()) {
      const nativeRes = await guardedInvoke<void>('tonka_save_state', {
        key: safeKey,
        payload: serialized,
      });
      if (nativeRes.ok) {
        persisted = true;
      }
    }

    const ls = getBrowserLocalStorage();
    if (ls) {
      try {
        ls.setItem(safeKey, serialized);
        persisted = true;
      } catch (err) {
        if (!persisted) {
          this.onWriteWarning?.(
            `Unable to persist "${safeKey}" to browser storage: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      }
    } else if (!persisted) {
      this.onWriteWarning?.(`Storage unavailable for "${safeKey}"; using in-memory session fallback.`);
    }
  }

  async remove(key: string): Promise<void> {
    const safeKey = sanitizeStorageKey(key);
    this.memoryFallback.delete(safeKey);

    if (isTauriRuntime()) {
      await guardedInvoke<void>('tonka_remove_state', { key: safeKey });
    }

    const ls = getBrowserLocalStorage();
    if (ls) {
      try {
        ls.removeItem(safeKey);
      } catch {
        // Ignore restricted storage removal errors.
      }
    }
  }
}

/**
 * Creates a validated Tier-1 StorageAdapter for the canonical `tc96-builder-v1` save format.
 */
export function createBuilderSaveStorage(
  onWriteWarning?: (message: string) => void,
): StorageAdapter<BuilderSave> {
  return new PlatformStorageAdapter<BuilderSave>({
    validate: validateBuilderSave,
    onWriteWarning,
  });
}
