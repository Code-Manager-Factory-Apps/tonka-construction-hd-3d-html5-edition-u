import { detectPlatformTarget, guardedInvoke, isTauriRuntime } from './runtime.ts';

export interface CertificateExportOptions {
  readonly filename: string;
  readonly dataUrl: string;
  readonly title?: string;
}

export interface CertificateExportResult {
  readonly ok: boolean;
  readonly method: 'tauri-native' | 'web-share' | 'browser-download' | 'none';
  readonly pathOrFilename?: string;
  readonly reason?: string;
}

const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';

/**
 * Sanitizes an export filename to a safe basename ending in `.png`.
 */
export function sanitizeExportFilename(filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? 'tonka-certificate.png';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  const withExt = cleaned.toLowerCase().endsWith('.png') ? cleaned : `${cleaned || 'tonka-certificate'}.png`;
  return withExt.slice(0, 96);
}

/**
 * Extracts and validates the base64 payload from a PNG data URL.
 */
export function extractPngBase64(dataUrl: string): string | null {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith(PNG_DATA_URL_PREFIX)) {
    return null;
  }
  const base64 = dataUrl.slice(PNG_DATA_URL_PREFIX.length).trim();
  if (base64.length === 0 || !/^[A-Za-z0-9+/=]+$/.test(base64)) {
    return null;
  }
  return base64;
}

function base64ToUint8Array(base64: string): Uint8Array {
  if (typeof atob === 'function') {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }
  const nodeBuffer = (globalThis as { Buffer?: { from(input: string, encoding: string): Uint8Array } }).Buffer;
  if (nodeBuffer) {
    return Uint8Array.from(nodeBuffer.from(base64, 'base64'));
  }
  throw new Error('Base64 decoding is not supported in this runtime');
}

/**
 * Exports a certificate PNG using native Tauri save/share when available and permitted,
 * falling back cleanly to Web Share (on mobile) or browser Blob download.
 */
export async function exportCertificatePng(options: CertificateExportOptions): Promise<CertificateExportResult> {
  const safeFilename = sanitizeExportFilename(options.filename);
  const base64Png = extractPngBase64(options.dataUrl);
  if (!base64Png) {
    return { ok: false, method: 'none', reason: 'invalid-png-data-url' };
  }

  if (isTauriRuntime()) {
    const nativeRes = await guardedInvoke<{ savedPath?: string }>('tonka_export_certificate_png', {
      filename: safeFilename,
      base64Png,
    });
    if (nativeRes.ok) {
      return {
        ok: true,
        method: 'tauri-native',
        pathOrFilename: nativeRes.data?.savedPath ?? safeFilename,
      };
    }
  }

  const bytes = base64ToUint8Array(base64Png);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/png' });

  // On mobile browsers or restricted mobile WebViews, prefer Web Share API when File sharing is supported.
  const platform = detectPlatformTarget();
  if (
    (platform === 'ios' || platform === 'android' || platform === 'web') &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof File !== 'undefined'
  ) {
    try {
      const file = new File([blob], safeFilename, { type: 'image/png' });
      const canShare = typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;
      if (canShare) {
        await navigator.share({
          title: options.title ?? 'Tonka Construction HD Certificate',
          files: [file],
        });
        return { ok: true, method: 'web-share', pathOrFilename: safeFilename };
      }
    } catch {
      // Fall through to browser anchor download if share was cancelled or unsupported.
    }
  }

  if (typeof document !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const objectUrl = URL.createObjectURL(blob);
    try {
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = safeFilename;
      anchor.rel = 'noopener';
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      return { ok: true, method: 'browser-download', pathOrFilename: safeFilename };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  return { ok: false, method: 'none', reason: 'no-export-transport' };
}

/**
 * Triggers certificate printing via browser `window.print()` with safe guard for headless/restricted WebViews.
 */
export function printCertificate(): boolean {
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    try {
      window.print();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
