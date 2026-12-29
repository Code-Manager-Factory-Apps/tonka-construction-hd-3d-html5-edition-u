/**
 * Guarded Tauri v2 runtime detection and IPC helpers.
 * All native calls are strictly gated behind `typeof window !== "undefined" && "__TAURI_INTERNALS__" in window`
 * so the web edition runs 100% standalone with zero Tauri globals or runtime errors.
 */

export type PlatformTarget = 'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'web';

export interface TauriInternals {
  invoke?: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  metadata?: {
    currentWindow?: { label?: string };
  };
}

export type TauriWindow = Window & {
  __TAURI_INTERNALS__?: TauriInternals;
};

export interface InvokeResult<T> {
  readonly ok: boolean;
  readonly data: T | null;
  readonly reason?: 'not-tauri' | 'missing-invoke' | 'restricted' | 'error';
  readonly errorMessage?: string;
}

/**
 * Mandatory runtime guard for Tauri v2.
 * Returns true only when running inside a Tauri WebView with `__TAURI_INTERNALS__` present.
 */
export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window && Boolean((window as TauriWindow).__TAURI_INTERNALS__);
}

/**
 * Detects the current host platform for diagnostics, export UX, and mobile ergonomics.
 */
export function detectPlatformTarget(): PlatformTarget {
  if (!isTauriRuntime()) {
    return 'web';
  }
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const ua = (nav?.userAgent ?? '').toLowerCase();
  const platform = (nav?.platform ?? '').toLowerCase();

  if (ua.includes('android')) return 'android';
  if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod') || (platform.includes('mac') && (nav?.maxTouchPoints ?? 0) > 1)) {
    return 'ios';
  }
  if (platform.includes('win') || ua.includes('windows')) return 'windows';
  if (platform.includes('mac') || ua.includes('macintosh')) return 'macos';
  return 'linux';
}

function isPermissionOrScopeError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('not allowed') ||
    msg.includes('permission') ||
    msg.includes('denied') ||
    msg.includes('capability') ||
    msg.includes('scope') ||
    msg.includes('forbidden')
  );
}

/**
 * Invokes a Tauri command only when running in a Tauri WebView.
 * Never throws on missing globals or restricted WebView capabilities; returns a structured result
 * so callers can cleanly fall back to browser APIs.
 */
export async function guardedInvoke<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<InvokeResult<T>> {
  if (!isTauriRuntime()) {
    return { ok: false, data: null, reason: 'not-tauri' };
  }

  const internals = (window as TauriWindow).__TAURI_INTERNALS__;
  if (!internals || typeof internals.invoke !== 'function') {
    return { ok: false, data: null, reason: 'missing-invoke' };
  }

  try {
    const data = await internals.invoke<T>(command, args);
    return { ok: true, data };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      data: null,
      reason: isPermissionOrScopeError(err) ? 'restricted' : 'error',
      errorMessage,
    };
  }
}
