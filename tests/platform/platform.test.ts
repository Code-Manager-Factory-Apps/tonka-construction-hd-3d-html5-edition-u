import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  BUILDER_SAVE_KEY,
  attachLifecycleHandlers,
  createBuilderSaveStorage,
  detectPlatformTarget,
  exportCertificatePng,
  guardedInvoke,
  isTauriRuntime,
  printCertificate,
  sanitizeExportFilename,
  sanitizeStorageKey,
  validateBuilderSave,
} from '../../src/platform/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, '../..');
const tauriRoot = path.join(appRoot, 'src-tauri');

const SAMPLE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

interface MockGlobalsSnapshot {
  window?: unknown;
  document?: unknown;
  navigator?: unknown;
  URL?: unknown;
}

function saveGlobals(): MockGlobalsSnapshot {
  return {
    window: (globalThis as Record<string, unknown>).window,
    document: (globalThis as Record<string, unknown>).document,
    navigator: (globalThis as Record<string, unknown>).navigator,
    URL: (globalThis as Record<string, unknown>).URL,
  };
}

function restoreGlobals(snap: MockGlobalsSnapshot): void {
  for (const key of ['window', 'document', 'navigator', 'URL'] as const) {
    if (snap[key] === undefined) {
      delete (globalThis as Record<string, unknown>)[key];
    } else {
      Object.defineProperty(globalThis, key, {
        value: snap[key],
        configurable: true,
        writable: true,
      });
    }
  }
}

function createMemoryLocalStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('Slice 12 — Tauri v2 config, capability scope & guarded platform adapters', () => {
  const originalGlobals = saveGlobals();

  afterEach(() => {
    restoreGlobals(originalGlobals);
  });

  it('validates Tauri v2 config for desktop and mobile targets with strict CSP', () => {
    const confPath = path.join(tauriRoot, 'tauri.conf.json');
    const conf = JSON.parse(fs.readFileSync(confPath, 'utf8')) as {
      productName: string;
      version: string;
      identifier: string;
      build: { frontendDist: string };
      app: {
        windows: Array<{ label: string; width: number; height: number }>;
        security: { csp: string; capabilities: string[] };
      };
      bundle: {
        active: boolean;
        targets: string;
        icon: string[];
        windows?: unknown;
        macOS?: unknown;
        linux?: unknown;
        android?: { minSdkVersion: number };
        iOS?: { minimumSystemVersion: string };
      };
    };

    assert.equal(conf.build.frontendDist, '../dist');
    assert.match(conf.identifier, /^[a-z0-9-]+(\.[a-z0-9-]+){2,}$/);
    assert.equal(conf.bundle.active, true);
    assert.equal(conf.bundle.targets, 'all');
    assert.ok(conf.bundle.windows);
    assert.ok(conf.bundle.macOS);
    assert.ok(conf.bundle.linux);
    assert.ok(conf.bundle.android && conf.bundle.android.minSdkVersion >= 24);
    assert.ok(conf.bundle.iOS && conf.bundle.iOS.minimumSystemVersion);

    for (const relIcon of conf.bundle.icon) {
      const fullIconPath = path.join(tauriRoot, relIcon);
      assert.ok(fs.existsSync(fullIconPath), `Missing icon asset: ${relIcon}`);
      assert.ok(fs.statSync(fullIconPath).size > 0, `Empty icon asset: ${relIcon}`);
    }

    const csp = conf.app.security.csp;
    assert.ok(!csp.includes('unsafe-eval'), 'CSP must forbid unsafe-eval');
    assert.ok(!csp.includes('*'), 'CSP must not use wildcard sources');
    assert.ok(csp.includes("script-src 'self'"), 'CSP must lock script-src to self');
    assert.ok(csp.includes("object-src 'none'"), 'CSP must forbid object-src');
    assert.ok(csp.includes("frame-ancestors 'none'"), 'CSP must forbid frame-ancestors');
    assert.ok(csp.includes('media-src') && csp.includes('data:') && csp.includes('blob:'));
    assert.ok(csp.includes('img-src') && csp.includes('data:') && csp.includes('blob:'));

    const cargoToml = fs.readFileSync(path.join(tauriRoot, 'Cargo.toml'), 'utf8');
    assert.ok(cargoToml.includes('staticlib') && cargoToml.includes('cdylib') && cargoToml.includes('rlib'));
    const libRs = fs.readFileSync(path.join(tauriRoot, 'src', 'lib.rs'), 'utf8');
    assert.ok(libRs.includes('#[cfg_attr(mobile, tauri::mobile_entry_point)]'));
  });

  it('validates minimal capability scope across desktop and mobile platforms', () => {
    const capPath = path.join(tauriRoot, 'capabilities', 'default.json');
    const cap = JSON.parse(fs.readFileSync(capPath, 'utf8')) as {
      identifier: string;
      windows: string[];
      platforms: string[];
      permissions: string[];
    };

    assert.equal(cap.identifier, 'default');
    assert.deepEqual(cap.windows, ['main']);
    assert.deepEqual(new Set(cap.platforms), new Set(['linux', 'macOS', 'windows', 'android', 'iOS']));

    for (const perm of cap.permissions) {
      assert.ok(!perm.startsWith('fs:'), `Unexpected filesystem permission: ${perm}`);
      assert.ok(!perm.startsWith('shell:'), `Unexpected shell permission: ${perm}`);
      assert.ok(!perm.startsWith('http:'), `Unexpected http permission: ${perm}`);
      assert.ok(!perm.startsWith('process:'), `Unexpected process permission: ${perm}`);
      assert.ok(!perm.includes('*'), `Wildcard permission forbidden: ${perm}`);
    }
  });

  it('runs cleanly in standalone browser mode without Tauri globals', async () => {
    const localStorage = createMemoryLocalStorage();
    let printed = false;
    let clickedDownload = '';
    const revokedUrls: string[] = [];

    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage,
        print: () => {
          printed = true;
        },
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: { userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', platform: 'Linux x86_64' },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'document', {
      value: {
        createElement: () => ({
          href: '',
          download: '',
          rel: '',
          style: {},
          click() {
            clickedDownload = this.download;
          },
          remove() {},
        }),
        body: { appendChild() {} },
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'URL', {
      value: {
        createObjectURL: () => 'blob:tonka-cert-1',
        revokeObjectURL: (url: string) => {
          revokedUrls.push(url);
        },
      },
      configurable: true,
      writable: true,
    });

    assert.equal(isTauriRuntime(), false);
    assert.equal(detectPlatformTarget(), 'web');

    const invokeRes = await guardedInvoke('tonka_load_state', { key: BUILDER_SAVE_KEY });
    assert.equal(invokeRes.ok, false);
    assert.equal(invokeRes.reason, 'not-tauri');

    const storage = createBuilderSaveStorage();
    await storage.save(BUILDER_SAVE_KEY, {
      version: 1,
      builderName: 'Sunny',
      completedJobs: ['quarry', 'mountain'],
      earnedCertificates: ['quarry'],
      muted: false,
    });
    const loaded = await storage.load(BUILDER_SAVE_KEY);
    assert.deepEqual(loaded, {
      version: 1,
      builderName: 'Sunny',
      completedJobs: ['quarry', 'mountain'],
      earnedCertificates: ['quarry'],
      muted: false,
    });

    // Corrupt save JSON must not crash hydration.
    localStorage.setItem(BUILDER_SAVE_KEY, '{not-valid-json');
    assert.equal(await storage.load(BUILDER_SAVE_KEY), null);

    await storage.remove(BUILDER_SAVE_KEY);
    assert.equal(localStorage.getItem(BUILDER_SAVE_KEY), null);

    const exportRes = await exportCertificatePng({
      filename: '../../master-builder.png',
      dataUrl: SAMPLE_PNG_DATA_URL,
    });
    assert.equal(exportRes.ok, true);
    assert.equal(exportRes.method, 'browser-download');
    assert.equal(clickedDownload, 'master-builder.png');
    assert.deepEqual(revokedUrls, ['blob:tonka-cert-1']);

    assert.equal(printCertificate(), true);
    assert.equal(printed, true);
  });

  it('exercises native WebViews with permitted and restricted permissions across 5 platforms', async () => {
    const cases: Array<{ ua: string; platform: string; maxTouchPoints?: number; expected: string }> = [
      { ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', platform: 'Win32', expected: 'windows' },
      { ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)', platform: 'MacIntel', expected: 'macos' },
      { ua: 'Mozilla/5.0 (X11; Linux x86_64)', platform: 'Linux x86_64', expected: 'linux' },
      { ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)', platform: 'Linux armv8l', expected: 'android' },
      { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', platform: 'iPhone', expected: 'ios' },
    ];

    for (const tc of cases) {
      const nativeStore = new Map<string, string>();
      const localStorage = createMemoryLocalStorage();

      Object.defineProperty(globalThis, 'window', {
        value: {
          localStorage,
          __TAURI_INTERNALS__: {
            invoke: async (cmd: string, args?: Record<string, unknown>) => {
              if (cmd === 'tonka_save_state') {
                nativeStore.set(String(args?.key), String(args?.payload));
                return null;
              }
              if (cmd === 'tonka_load_state') {
                return nativeStore.get(String(args?.key)) ?? null;
              }
              if (cmd === 'tonka_export_certificate_png') {
                return { savedPath: `/app-exports/${String(args?.filename)}` };
              }
              throw new Error('Permission denied by capability scope');
            },
          },
        },
        configurable: true,
        writable: true,
      });
      Object.defineProperty(globalThis, 'navigator', {
        value: { userAgent: tc.ua, platform: tc.platform, maxTouchPoints: tc.maxTouchPoints ?? 0 },
        configurable: true,
        writable: true,
      });

      assert.equal(isTauriRuntime(), true);
      assert.equal(detectPlatformTarget(), tc.expected);

      const storage = createBuilderSaveStorage();
      await storage.save(BUILDER_SAVE_KEY, {
        version: 1,
        builderName: `Builder-${tc.expected}`,
        completedJobs: ['quarry'],
        earnedCertificates: ['quarry'],
        muted: true,
      });
      const loaded = await storage.load(BUILDER_SAVE_KEY);
      assert.equal(loaded?.builderName, `Builder-${tc.expected}`);

      const nativeExport = await exportCertificatePng({
        filename: 'quarry-cert.png',
        dataUrl: SAMPLE_PNG_DATA_URL,
      });
      assert.equal(nativeExport.ok, true);
      assert.equal(nativeExport.method, 'tauri-native');
    }

    // Restricted native WebView: invoke rejects with permission denied, must fall back to localStorage + browser download.
    const fallbackStorage = createMemoryLocalStorage();
    let downloaded = false;
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: fallbackStorage,
        __TAURI_INTERNALS__: {
          invoke: async () => {
            throw new Error('Command not allowed by restricted capability');
          },
        },
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'document', {
      value: {
        createElement: () => ({
          href: '',
          download: '',
          rel: '',
          style: {},
          click() {
            downloaded = true;
          },
          remove() {},
        }),
        body: { appendChild() {} },
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'URL', {
      value: { createObjectURL: () => 'blob:fallback', revokeObjectURL: () => {} },
      configurable: true,
      writable: true,
    });

    const restrictedInvoke = await guardedInvoke('tonka_save_state', { key: 'x', payload: '{}' });
    assert.equal(restrictedInvoke.ok, false);
    assert.equal(restrictedInvoke.reason, 'restricted');

    const storage = createBuilderSaveStorage();
    await storage.save(BUILDER_SAVE_KEY, {
      version: 1,
      builderName: 'FallbackBuilder',
      completedJobs: ['desert'],
      earnedCertificates: [],
      muted: false,
    });
    const hydrated = await storage.load(BUILDER_SAVE_KEY);
    assert.equal(hydrated?.builderName, 'FallbackBuilder');

    const fallbackExport = await exportCertificatePng({
      filename: 'desert-cert.png',
      dataUrl: SAMPLE_PNG_DATA_URL,
    });
    assert.equal(fallbackExport.ok, true);
    assert.equal(fallbackExport.method, 'browser-download');
    assert.equal(downloaded, true);
  });

  it('handles pause/resume lifecycle transitions and sanitizes keys/filenames', () => {
    const docListeners = new Map<string, () => void>();
    const winListeners = new Map<string, () => void>();
    const docObj = {
      visibilityState: 'visible',
      addEventListener: (ev: string, fn: () => void) => docListeners.set(ev, fn),
      removeEventListener: (ev: string) => docListeners.delete(ev),
    };
    const winObj = {
      addEventListener: (ev: string, fn: () => void) => winListeners.set(ev, fn),
      removeEventListener: (ev: string) => winListeners.delete(ev),
    };

    Object.defineProperty(globalThis, 'document', { value: docObj, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'window', { value: winObj, configurable: true, writable: true });

    let pauses = 0;
    let resumes = 0;
    const detach = attachLifecycleHandlers({
      onPause: () => {
        pauses += 1;
      },
      onResume: () => {
        resumes += 1;
      },
    });

    docObj.visibilityState = 'hidden';
    docListeners.get('visibilitychange')?.();
    winListeners.get('pagehide')?.(); // Duplicate pause while hidden should be ignored.
    assert.equal(pauses, 1);
    assert.equal(resumes, 0);

    docObj.visibilityState = 'visible';
    docListeners.get('visibilitychange')?.();
    winListeners.get('focus')?.(); // Duplicate resume while visible should be ignored.
    assert.equal(pauses, 1);
    assert.equal(resumes, 1);

    detach();
    assert.equal(docListeners.size, 0);
    assert.equal(winListeners.size, 0);

    assert.equal(sanitizeStorageKey('../etc/passwd'), '__etc_passwd');
    assert.equal(sanitizeExportFilename('..\\..\\evil/cert'), 'cert.png');
    assert.deepEqual(
      validateBuilderSave({ version: 1, builderName: '  Joe  ', completedJobs: ['quarry', 42], earnedCertificates: ['quarry'], muted: 1 }),
      { version: 1, builderName: 'Joe', completedJobs: ['quarry'], earnedCertificates: ['quarry'], muted: true },
    );
    assert.equal(validateBuilderSave({ version: 2 }), null);
  });

  it('verifies offline media assets exist for bundled WebView and web delivery', () => {
    const publicMedia = path.join(appRoot, 'public', 'media');
    assert.ok(fs.existsSync(path.join(publicMedia, 'manifest.json')));
    assert.ok(fs.existsSync(path.join(publicMedia, 'sounds_mp3.json')));
    assert.ok(fs.readdirSync(path.join(publicMedia, 'art')).length > 0);
  });
});
