import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  AMBIENCE_LOOPS,
  AudioEngine,
  type AudioInstance,
  type CanvasLike,
  MediaAtlas,
  type MediaManifest,
  MissingMediaKeyError,
  type SoundMap,
  resolveMediaUrl,
} from '../../src/media/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, '../..');
const laneRoot = path.resolve(appRoot, '..');
const assetsMediaDir = path.join(laneRoot, 'assets', 'media');
const publicMediaDir = path.join(appRoot, 'public', 'media');

function listFilesRecursive(rootDir: string, baseDir = rootDir): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    const fullPath = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(fullPath, baseDir));
    } else if (entry.isFile()) {
      results.push(path.relative(baseDir, fullPath).replace(/\\/g, '/'));
    }
  }
  return results.sort();
}

function sha256(filePath: string): string {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function loadRealManifest(): MediaManifest {
  return JSON.parse(fs.readFileSync(path.join(publicMediaDir, 'manifest.json'), 'utf8')) as MediaManifest;
}

function loadRealSounds(): SoundMap {
  return JSON.parse(fs.readFileSync(path.join(publicMediaDir, 'sounds_mp3.json'), 'utf8')) as SoundMap;
}

interface FakeAudioRecord extends AudioInstance {
  playCount: number;
  pauseCount: number;
}

function createFakeAudioFactory() {
  const created: FakeAudioRecord[] = [];
  const factory = (src: string): AudioInstance => {
    const rec: FakeAudioRecord = {
      src,
      volume: 1,
      loop: false,
      paused: true,
      currentTime: 0,
      onended: null,
      onpause: null,
      playCount: 0,
      pauseCount: 0,
      async play() {
        rec.paused = false;
        rec.playCount += 1;
      },
      pause() {
        if (!rec.paused) {
          rec.paused = true;
          rec.pauseCount += 1;
          rec.onpause?.();
        }
      },
    };
    created.push(rec);
    return rec;
  };
  return { created, factory };
}

describe('Slice 2 — Archive intake & shared media', () => {
  it('copies all 63 media files verbatim byte-for-byte from assets/media to app/public/media', () => {
    const srcFiles = listFilesRecursive(assetsMediaDir);
    const dstFiles = listFilesRecursive(publicMediaDir);

    assert.equal(srcFiles.length, 63);
    assert.equal(dstFiles.length, 63);
    assert.deepEqual(dstFiles, srcFiles);

    for (const rel of srcFiles) {
      const srcPath = path.join(assetsMediaDir, rel);
      const dstPath = path.join(publicMediaDir, rel);
      assert.equal(sha256(dstPath), sha256(srcPath), `Byte-for-byte mismatch for ${rel}`);
    }
  });

  it('resolves all 61 sheets, 602 objects, 29 clips, and 108 sound keys with cached crops', async () => {
    const manifest = loadRealManifest();
    const sounds = loadRealSounds();

    const drawCalls: Array<{ sx: number; sy: number; sw: number; sh: number }> = [];
    const loadedUrls: string[] = [];

    const atlas = new MediaAtlas(manifest, {
      baseUrl: './',
      loadImage: async (url) => {
        loadedUrls.push(url);
        return { url } as unknown as CanvasImageSource;
      },
      createCanvas: (width, height): CanvasLike => ({
        width,
        height,
        getContext: () => ({
          clearRect: () => {},
          drawImage: (_img, sx, sy, sw, sh) => {
            drawCalls.push({ sx, sy, sw, sh });
          },
        }),
      }),
    });

    const counts = atlas.getCounts();
    assert.equal(counts.sheets, 61);
    assert.equal(counts.objects, 602);
    assert.equal(counts.clips, 29);
    assert.equal(counts.soundKeys, 108);

    // Resolve every sheet URL and verify file exists in public/media
    for (const sheetKey of Object.keys(manifest.art_files)) {
      const url = atlas.getSheetUrl(sheetKey);
      assert.ok(url.startsWith('./media/art/'), `Unexpected sheet URL: ${url}`);
      const diskPath = path.join(publicMediaDir, manifest.art_files[sheetKey]);
      assert.ok(fs.existsSync(diskPath), `Missing sheet file on disk: ${diskPath}`);
    }

    // Resolve all 602 objects
    for (const objectId of Object.keys(manifest.objects)) {
      const obj = atlas.getObject(objectId);
      assert.equal(obj.id, objectId);
      assert.ok(obj.frames.length > 0, `Object ${objectId} has no frames`);
    }

    // Resolve all 29 clips
    for (const clipId of Object.keys(manifest.clips)) {
      const frames = atlas.getClip(clipId);
      assert.ok(frames.length > 0, `Clip ${clipId} has no frames`);
    }

    // Verify cached crop returns identical canvas instance and loads sheet once
    const cropA = await atlas.getObjectCrop('1.0', 0);
    const cropB = await atlas.getObjectCrop('1.0', 0);
    assert.equal(cropA, cropB);
    assert.equal(loadedUrls.length, 1);
    assert.equal(drawCalls.length, 1);

    // Resolve all 108 sound keys
    const engine = new AudioEngine({ sounds, initiallyUnlocked: true });
    await engine.loadSounds();
    assert.equal(engine.getSoundCount(), 108);
    for (const key of manifest.sound_keys) {
      const uri = engine.resolveSound(key);
      assert.ok(uri.startsWith('data:audio/mpeg;base64,'), `Expected MP3 data URI for ${key}`);
    }
    assert.equal(resolveMediaUrl('sounds_mp3.json', '/tonka/'), '/tonka/media/sounds_mp3.json');
  });

  it('queues Foreman Joe greeting before gesture and plays on first gesture', async () => {
    const sounds = loadRealSounds();
    const { created, factory } = createFakeAudioFactory();
    const engine = new AudioEngine({ sounds, createAudio: factory, initiallyUnlocked: false });

    const beforeUnlock = await engine.queueGreeting('10.20');
    assert.equal(beforeUnlock, null);
    assert.equal(engine.isUnlocked(), false);
    assert.equal(engine.getQueuedSpeechKey(), '10.20');
    assert.equal(created.length, 0);

    // Simulate first trusted gesture via EventTarget
    const target = new EventTarget();
    engine.attachGestureListeners(target);
    target.dispatchEvent(new Event('pointerdown'));

    // Flush microtasks from async unlock()
    await new Promise((r) => setTimeout(r, 0));

    assert.equal(engine.isUnlocked(), true);
    assert.equal(engine.getQueuedSpeechKey(), null);
    assert.equal(engine.getActiveSpeechKey(), '10.20');
    assert.equal(created.length, 1);
    assert.equal(created[0].playCount, 1);
    assert.equal(created[0].paused, false);
  });

  it('supports all 14 ambient loops independently of speech and SFX', async () => {
    const sounds = loadRealSounds();
    const { created, factory } = createFakeAudioFactory();
    const engine = new AudioEngine({ sounds, createAudio: factory, initiallyUnlocked: true });

    // Start speech and SFX alongside ambience
    await engine.playSpeech('10.20');
    const sfx = await engine.playSfx('HORN');
    assert.ok(sfx);
    assert.equal(engine.getActiveSpeechKey(), '10.20');
    assert.equal(engine.getActiveSfxCount(), 1);

    // Cycle through all 14 ambient loops (amb1..amb14)
    for (let i = 1; i <= 14; i += 1) {
      const amb = await engine.playAmbience(i);
      assert.ok(amb, `Expected ambient loop amb${i} to start`);
      assert.equal(amb.loop, true);
      assert.equal(engine.getActiveAmbienceKey(), `amb${i}`);
    }

    assert.equal(AMBIENCE_LOOPS.length, 14);
    // Speech and SFX remained active while ambience switched
    assert.equal(engine.getActiveSpeechKey(), '10.20');
    assert.equal(engine.getActiveSfxCount(), 1);
    // Previous 13 ambient instances were paused when replaced
    const ambInstances = created.filter((c) => c.loop);
    assert.equal(ambInstances.length, 14);
    for (let i = 0; i < 13; i += 1) {
      assert.equal(ambInstances[i].paused, true);
    }
    assert.equal(ambInstances[13].paused, false);
  });

  it('interrupts active narration when new speech starts and respects mute', async () => {
    const sounds = loadRealSounds();
    const { created, factory } = createFakeAudioFactory();
    const engine = new AudioEngine({ sounds, createAudio: factory, initiallyUnlocked: true });

    const firstSpeech = await engine.playSpeech('page0');
    assert.ok(firstSpeech);
    assert.equal(firstSpeech.paused, false);
    assert.equal(engine.getActiveSpeechKey(), 'page0');

    // Starting page1 interrupts page0
    const secondSpeech = await engine.playSpeech('page1');
    assert.ok(secondSpeech);
    assert.equal(firstSpeech.paused, true);
    assert.equal(secondSpeech.paused, false);
    assert.equal(engine.getActiveSpeechKey(), 'page1');

    // Start ambience + SFX, then mute all channels
    const amb = await engine.playAmbience(10);
    const sfx = await engine.playSfx('BTNCLIK1');
    assert.ok(amb && sfx);

    engine.setMuted(true);
    assert.equal(engine.isMuted(), true);
    assert.equal(secondSpeech.paused, true);
    assert.equal(amb.paused, true);
    assert.equal(sfx.paused, true);
    assert.equal(engine.getActiveSpeechKey(), null);
    assert.equal(engine.getActiveAmbienceKey(), null);
    assert.equal(engine.getActiveSfxCount(), 0);

    // No new audio plays while muted
    const countBefore = created.length;
    assert.equal(await engine.playSpeech('10.20'), null);
    assert.equal(await engine.playSfx('HORN'), null);
    assert.equal(created.length, countBefore);

    // Unmuting resumes desired ambience
    engine.setMuted(false);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(engine.getActiveAmbienceKey(), 'amb10');
  });

  it('detects missing keys across sheets, objects, clips, and sounds', async () => {
    const manifest = loadRealManifest();
    const sounds = loadRealSounds();
    const missingEvents: MissingMediaKeyError[] = [];

    const atlas = new MediaAtlas(manifest, {
      onMissingKey: (err) => missingEvents.push(err),
    });

    assert.throws(() => atlas.getSheetUrl('missing_sheet'), (err: unknown) => {
      return err instanceof MissingMediaKeyError && err.kind === 'sheet' && err.key === 'missing_sheet';
    });
    assert.throws(() => atlas.getObject('999.999'), (err: unknown) => {
      return err instanceof MissingMediaKeyError && err.kind === 'object' && err.key === '999.999';
    });
    assert.throws(() => atlas.getClip('999.clip'), (err: unknown) => {
      return err instanceof MissingMediaKeyError && err.kind === 'clip' && err.key === '999.clip';
    });

    const engine = new AudioEngine({
      sounds,
      initiallyUnlocked: true,
      onMissingKey: (err) => missingEvents.push(err),
    });
    await engine.loadSounds();

    assert.throws(() => engine.resolveSound('NO_SUCH_SOUND'), (err: unknown) => {
      return err instanceof MissingMediaKeyError && err.kind === 'sound' && err.key === 'NO_SUCH_SOUND';
    });

    // playSfx / playSpeech report missing key cleanly without throwing unhandled errors
    assert.equal(await engine.playSfx('MISSING_SFX'), null);
    assert.equal(await engine.playSpeech('MISSING_SPEECH'), null);
    assert.equal(engine.getMissingKeys().length, 3);
    assert.equal(missingEvents.length, 6);
  });
});
