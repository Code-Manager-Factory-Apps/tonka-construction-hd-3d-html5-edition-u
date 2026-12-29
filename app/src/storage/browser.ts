import type { StorageAdapter } from '../contracts';

/** Tier one browser store. Every browser API access is guarded for SSR and privacy modes. */
export class BrowserStorageAdapter<T> implements StorageAdapter<T> {
  private readonly memory = new Map<string, T>();
  async load(key: string): Promise<T | null> {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return this.memory.get(key) ?? null;
      const raw = window.localStorage.getItem(key);
      return raw === null ? this.memory.get(key) ?? null : JSON.parse(raw) as T;
    } catch { return this.memory.get(key) ?? null; }
  }
  async save(key: string, value: T): Promise<void> {
    this.memory.set(key, value);
    try { if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(key, JSON.stringify(value)); }
    catch { /* The in-memory copy keeps this session usable when storage is disabled or full. */ }
  }
  async remove(key: string): Promise<void> {
    this.memory.delete(key);
    try { if (typeof window !== 'undefined' && window.localStorage) window.localStorage.removeItem(key); } catch { /* no-op */ }
  }
}
