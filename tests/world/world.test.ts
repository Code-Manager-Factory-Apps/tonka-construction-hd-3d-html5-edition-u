import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import type { GameSnapshot, SceneId } from '../../src/contracts.ts';
import { createModernWorldRenderer } from '../../src/modern/world/index.ts';
import type { DestinationId, WebGLRendererLike } from '../../src/modern/world/types.ts';

function makeSnapshot(scene: SceneId = 'land', x = 0, z = 2): GameSnapshot {
  return {
    scene,
    view: 'modern',
    truck: {
      id: 'front-loader',
      position: { x, y: 0.45, z },
      heading: 0,
      selected: true,
      working: false,
      workSeconds: 0,
    },
    selectedTarget: null,
    elapsedSeconds: 12,
    revision: 1,
  };
}

function createFakeHost() {
  return {
    clientWidth: 1280,
    clientHeight: 800,
  } as unknown as HTMLElement;
}

function createStubWebGLRenderer() {
  const calls = {
    sizes: [] as Array<{ width: number; height: number }>,
    pixelRatios: [] as number[],
    renders: 0,
    disposed: 0,
    removed: 0,
  };
  const domElement = {
    className: '',
    addEventListener() {},
    removeEventListener() {},
    remove() {
      calls.removed += 1;
    },
  } as unknown as HTMLElement;

  const backend: WebGLRendererLike = {
    domElement,
    shadowMap: { enabled: true, type: THREE.PCFSoftShadowMap },
    outputColorSpace: THREE.SRGBColorSpace,
    toneMapping: THREE.ACESFilmicToneMapping,
    toneMappingExposure: 1.15,
    setPixelRatio(value: number) {
      calls.pixelRatios.push(value);
    },
    setSize(width: number, height: number) {
      calls.sizes.push({ width, height });
    },
    render() {
      calls.renders += 1;
    },
    dispose() {
      calls.disposed += 1;
    },
  };

  return { backend, calls };
}

test('renders all ten labeled destinations including Master award presentation with sunlit depth', () => {
  const { backend } = createStubWebGLRenderer();
  const renderer = createModernWorldRenderer({
    host: createFakeHost(),
    initial: makeSnapshot('land'),
    onPick() {},
    createWebGLRenderer: () => backend,
  });

  const expected: ReadonlyArray<{ dest: DestinationId; label: string; scene?: SceneId }> = [
    { dest: 'land', label: 'TONKA LAND', scene: 'land' },
    { dest: 'quarry', label: 'QUARRY', scene: 'quarry' },
    { dest: 'mountain', label: 'SNOWY MOUNTAIN', scene: 'mountain' },
    { dest: 'desert', label: 'DESERT ROAD', scene: 'desert' },
    { dest: 'city', label: 'TONKA CITY', scene: 'city' },
    { dest: 'park', label: 'CITY PARK', scene: 'park' },
    { dest: 'castle', label: 'CASTLE', scene: 'castle' },
    { dest: 'skyscraper', label: 'SKYSCRAPER', scene: 'skyscraper' },
    { dest: 'garage', label: 'GARAGE', scene: 'garage' },
    { dest: 'master-award', label: 'MASTER BUILDER' },
  ];

  for (const entry of expected) {
    if (entry.scene) {
      renderer.setWorldDetail({ masterAward: { active: false } });
      renderer.draw(makeSnapshot(entry.scene));
    } else {
      renderer.setWorldDetail({
        masterAward: { active: true, builderName: 'Ahmed', earnedCount: 7 },
      });
      renderer.draw(makeSnapshot('land'));
    }

    const info = renderer.inspect();
    assert.equal(info.destination, entry.dest);
    assert.equal(info.label, entry.label);
    assert.ok(info.lightCount >= 3, `${entry.dest} should have sunlit multi-light rig`);
    assert.ok(info.shadowCasters > 0, `${entry.dest} should have shadow-casting geometry`);
    assert.ok(info.visibleTargetIds.length > 0, `${entry.dest} should expose visible targets`);
  }

  renderer.dispose();
});

test('supports follow and orbit views, camera zoom clamping, and resize', () => {
  const { backend, calls } = createStubWebGLRenderer();
  const renderer = createModernWorldRenderer({
    host: createFakeHost(),
    initial: makeSnapshot('land', 0, 2),
    onPick() {},
    createWebGLRenderer: () => backend,
  });

  // Follow view tracks truck movement
  const beforeFollow = renderer.inspect().cameraPosition;
  renderer.draw(makeSnapshot('land', 10, 8));
  const afterFollow = renderer.inspect().cameraPosition;
  assert.notDeepEqual(afterFollow, beforeFollow);
  assert.equal(renderer.inspect().cameraMode, 'follow');

  // Orbit view changes mode and moves camera
  renderer.orbitBy(0.45, 0.2);
  const orbited = renderer.inspect();
  assert.equal(orbited.cameraMode, 'orbit');
  assert.notDeepEqual(orbited.cameraPosition, afterFollow);

  // Camera zoom clamps within [9, 36]
  renderer.zoomBy(-100);
  assert.equal(renderer.inspect().cameraDistance, 9);
  renderer.zoomBy(100);
  assert.equal(renderer.inspect().cameraDistance, 36);

  // Resize caps mobile pixelRatio and updates renderer size
  renderer.resize(390, 844, 3);
  assert.deepEqual(calls.sizes.at(-1), { width: 390, height: 844 });
  assert.equal(calls.pixelRatios.at(-1), 1.25);

  renderer.resize(1280, 800, 2);
  assert.deepEqual(calls.sizes.at(-1), { width: 1280, height: 800 });
  assert.equal(calls.pixelRatios.at(-1), 1.5);

  renderer.dispose();
});

test('supports raycast picking for hub signs, ground drive, and city crane sockets', () => {
  const { backend } = createStubWebGLRenderer();
  const renderer = createModernWorldRenderer({
    host: createFakeHost(),
    initial: makeSnapshot('park'),
    onPick() {},
    createWebGLRenderer: () => backend,
  });

  const parkInfo = renderer.inspect();
  assert.equal(parkInfo.cranePayloadCount, 3);
  assert.equal(parkInfo.craneSocketCount, 3);

  // Raycast directly onto ground center in overview mode
  renderer.setCameraMode('overview');
  const centerHit = renderer.pickAt(0, 0);
  assert.ok(centerHit !== null, 'center raycast should hit scene geometry or ground');

  // Check progressive city structure growth across phases
  renderer.draw(makeSnapshot('skyscraper'));
  renderer.setWorldDetail({ skyscraper: { phase: 2 } });
  const earlyTowerMeshes = renderer.inspect().meshCount;
  renderer.setWorldDetail({ skyscraper: { phase: 10, towerSkin: 1 } });
  const finishedTowerMeshes = renderer.inspect().meshCount;
  assert.ok(
    finishedTowerMeshes > earlyTowerMeshes,
    'progressive skyscraper should add structural meshes as phase advances'
  );

  renderer.dispose();
});

test('composes fleet and effects adapters and cleans up resources across repeated swaps', () => {
  const { backend, calls } = createStubWebGLRenderer();
  let fleetUpdates = 0;
  let fleetDisposed = 0;
  let effectsUpdates = 0;
  let effectsDisposed = 0;

  const renderer = createModernWorldRenderer({
    host: createFakeHost(),
    initial: makeSnapshot('land'),
    onPick() {},
    createWebGLRenderer: () => backend,
    fleet: {
      update() {
        fleetUpdates += 1;
      },
      dispose() {
        fleetDisposed += 1;
      },
    },
    effects: {
      update() {
        effectsUpdates += 1;
      },
      dispose() {
        effectsDisposed += 1;
      },
    },
  });

  const cycle: SceneId[] = ['quarry', 'mountain', 'desert', 'city', 'park', 'castle', 'skyscraper', 'garage', 'land'];
  for (const sceneId of cycle) {
    renderer.draw(makeSnapshot(sceneId));
  }

  const midInfo = renderer.inspect();
  assert.ok(midInfo.disposedResources > 40, 'repeated scene swaps must dispose previous scene resources');
  assert.equal(fleetUpdates, cycle.length);
  assert.equal(effectsUpdates, cycle.length);

  renderer.dispose();
  assert.equal(fleetDisposed, 1);
  assert.equal(effectsDisposed, 1);
  assert.equal(calls.disposed, 1);
  assert.equal(calls.removed, 1);
});
