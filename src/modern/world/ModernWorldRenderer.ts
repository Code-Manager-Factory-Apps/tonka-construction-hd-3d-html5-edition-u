import * as THREE from 'three';
import type { GameSnapshot, RendererFactory } from '../../contracts.ts';
import { createWorldCameraController } from './camera.ts';
import { createLightingRig } from './lighting.ts';
import { createBoxMesh, createCylinderMesh, createResourceRegistry, createStandardMaterial, TONKA_PALETTE } from './materials.ts';
import { createWorldPicker } from './picking.ts';
import { buildCastleScene, buildParkScene, buildSkyscraperScene, buildTonkaCityHubScene } from './scenes/city.ts';
import { buildGarageScene, buildMasterAwardScene } from './scenes/garage.ts';
import { buildHubScene } from './scenes/hub.ts';
import { buildQuarryScene } from './scenes/quarry.ts';
import { buildDesertScene, buildSnowyMountainScene } from './scenes/roads.ts';
import type {
  BuiltScene,
  CameraMode,
  DestinationId,
  ModernRendererOptions,
  ModernWorldRenderer,
  SceneBuildContext,
  WebGLRendererLike,
  WorldDetailState,
  WorldInspection,
} from './types.ts';

function createDefaultWebGLRenderer(host: HTMLElement): WebGLRendererLike {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.domElement.className = 'world-canvas';
  host.appendChild(renderer.domElement);
  return renderer;
}

function buildSceneForDestination(ctx: SceneBuildContext): BuiltScene {
  switch (ctx.destination) {
    case 'land':
      return buildHubScene(ctx);
    case 'quarry':
      return buildQuarryScene(ctx);
    case 'mountain':
      return buildSnowyMountainScene(ctx);
    case 'desert':
      return buildDesertScene(ctx);
    case 'city':
      return buildTonkaCityHubScene(ctx);
    case 'park':
      return buildParkScene(ctx);
    case 'castle':
      return buildCastleScene(ctx);
    case 'skyscraper':
      return buildSkyscraperScene(ctx);
    case 'garage':
      return buildGarageScene(ctx);
    case 'master-award':
      return buildMasterAwardScene(ctx);
  }
}

function createFallbackTruck(parent: THREE.Object3D) {
  const registry = createResourceRegistry();
  const group = new THREE.Group();
  group.name = 'fallback-fleet-truck';

  const yellow = createStandardMaterial(registry, {
    color: TONKA_PALETTE.tonkaYellow,
    metalness: 0.14,
    roughness: 0.4,
  });
  const dark = createStandardMaterial(registry, {
    color: TONKA_PALETTE.darkSteel,
    roughness: 0.85,
  });
  const glass = createStandardMaterial(registry, {
    color: '#9bc4ce',
    metalness: 0.25,
    roughness: 0.2,
  });

  const body = createBoxMesh(registry, 1.7, 0.55, 2.5, yellow);
  body.position.y = 0.52;
  group.add(body);

  const cab = createBoxMesh(registry, 1.2, 0.82, 0.95, yellow);
  cab.position.set(0, 1.1, -0.25);
  group.add(cab);

  const windshield = createBoxMesh(registry, 1.02, 0.45, 0.06, glass, false, false);
  windshield.position.set(0, 1.2, -0.73);
  group.add(windshield);

  for (const x of [-0.9, 0.9]) {
    for (const z of [-0.76, 0.76]) {
      const wheel = createCylinderMesh(registry, 0.37, 0.37, 0.24, 14, dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.38, z);
      group.add(wheel);
    }
  }

  parent.add(group);
  return {
    group,
    update(snapshot: GameSnapshot) {
      group.position.set(snapshot.truck.position.x, 0, snapshot.truck.position.z);
      group.rotation.y = snapshot.truck.heading;
    },
    dispose() {
      parent.remove(group);
      registry.disposeAll();
    },
  };
}

export function createModernWorldRenderer(options: ModernRendererOptions): ModernWorldRenderer {
  const { host, initial, onPick } = options;
  const scene = new THREE.Scene();
  const cameraCtrl = createWorldCameraController();
  const lighting = createLightingRig(scene);
  const picker = createWorldPicker();

  const renderer = options.createWebGLRenderer
    ? options.createWebGLRenderer(host)
    : createDefaultWebGLRenderer(host);

  const worldRoot = new THREE.Group();
  worldRoot.name = 'world-root';
  scene.add(worldRoot);

  const fleetRoot = new THREE.Group();
  fleetRoot.name = 'fleet-root';
  scene.add(fleetRoot);

  const effectsRoot = new THREE.Group();
  effectsRoot.name = 'effects-root';
  scene.add(effectsRoot);

  const fallbackTruck = options.fleet ? null : createFallbackTruck(fleetRoot);
  options.fleet?.mount?.(fleetRoot);
  options.effects?.mount?.(effectsRoot);

  let detailState: WorldDetailState = options.detail ?? {};
  let destinationOverride: DestinationId | null = detailState.masterAward?.active ? 'master-award' : null;
  let activeRegistry = createResourceRegistry();
  let currentBuilt: BuiltScene | null = null;
  let totalDisposedResources = 0;
  let lastSnapshot: GameSnapshot = initial;
  let isMobileViewport = false;
  let isDisposed = false;

  const resolveDestination = (snapshot: GameSnapshot): DestinationId => {
    if (destinationOverride) return destinationOverride;
    if (detailState.masterAward?.active) return 'master-award';
    return snapshot.scene;
  };

  const swapScene = (destination: DestinationId) => {
    if (currentBuilt) {
      worldRoot.remove(currentBuilt.root);
      totalDisposedResources += activeRegistry.disposeAll();
      currentBuilt = null;
    }

    activeRegistry = createResourceRegistry();
    currentBuilt = buildSceneForDestination({
      destination,
      detail: detailState,
      registry: activeRegistry,
    });
    worldRoot.add(currentBuilt.root);

    lighting.applyScene(currentBuilt, isMobileViewport);
    cameraCtrl.setFocus(currentBuilt.defaultFocus, currentBuilt.defaultDistance);
    if (destination === 'master-award') {
      cameraCtrl.setMode('overview');
    }
  };

  // Pointer orbit, wheel zoom & raycast picking on the canvas
  let dragging = false;
  let dragDistance = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;

  const dom = renderer.domElement;
  const onPointerDown = (event: PointerEvent) => {
    dragging = true;
    dragDistance = 0;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!dragging) return;
    const dx = event.clientX - lastPointerX;
    const dy = event.clientY - lastPointerY;
    dragDistance += Math.hypot(dx, dy);
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    if (dragDistance > 6) {
      cameraCtrl.orbitBy(-dx * 0.008, dy * 0.006);
      renderer.render(scene, cameraCtrl.camera);
    }
  };
  const onPointerUp = (event: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    if (dragDistance <= 6 && typeof dom.getBoundingClientRect === 'function') {
      const rect = dom.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const ndcX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        const hit = picker.pick(ndcX, ndcY, cameraCtrl.camera, currentBuilt);
        if (hit?.kind === 'sign') {
          onPick(hit.targetId);
        } else if (hit?.kind === 'portal') {
          options.onDestinationPick?.(hit.destination);
        } else if (hit && (hit.kind === 'crane-payload' || hit.kind === 'crane-socket')) {
          options.onCranePick?.(hit);
        } else if (hit?.kind === 'ground') {
          options.onGroundDrive?.(hit.point);
        }
      }
    }
  };
  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    cameraCtrl.zoomBy(event.deltaY * 0.015);
    renderer.render(scene, cameraCtrl.camera);
  };

  if (typeof dom.addEventListener === 'function') {
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
  }

  swapScene(resolveDestination(initial));

  return {
    resize(width, height, pixelRatio) {
      if (isDisposed) return;
      isMobileViewport = width <= 760;
      const cappedRatio = Math.min(pixelRatio || 1, isMobileViewport ? 1.25 : 1.5);
      renderer.setPixelRatio(cappedRatio);
      renderer.setSize(width, height, false);
      cameraCtrl.resize(width, height);
      if (currentBuilt) {
        lighting.applyScene(currentBuilt, isMobileViewport);
      }
      renderer.render(scene, cameraCtrl.camera);
    },

    draw(snapshot) {
      if (isDisposed) return;
      lastSnapshot = snapshot;
      const targetDest = resolveDestination(snapshot);
      if (!currentBuilt || currentBuilt.destination !== targetDest) {
        swapScene(targetDest);
      }

      currentBuilt?.update?.(snapshot, detailState);
      fallbackTruck?.update(snapshot);
      options.fleet?.update(snapshot, detailState);
      options.effects?.update(snapshot, detailState);
      cameraCtrl.update(snapshot);
      renderer.render(scene, cameraCtrl.camera);
    },

    setCameraMode(mode: CameraMode) {
      cameraCtrl.setMode(mode);
      if (mode === 'overview' && currentBuilt) {
        cameraCtrl.setFocus(currentBuilt.defaultFocus, currentBuilt.defaultDistance);
      }
    },

    orbitBy(deltaYaw: number, deltaPitch: number) {
      cameraCtrl.orbitBy(deltaYaw, deltaPitch);
    },

    zoomBy(deltaDistance: number) {
      cameraCtrl.zoomBy(deltaDistance);
    },

    setDestinationOverride(destination: DestinationId | null) {
      destinationOverride = destination;
      swapScene(resolveDestination(lastSnapshot));
    },

    setWorldDetail(detail: WorldDetailState) {
      detailState = detail;
      const dest = resolveDestination(lastSnapshot);
      swapScene(dest);
    },

    pickAt(ndcX: number, ndcY: number) {
      return picker.pick(ndcX, ndcY, cameraCtrl.camera, currentBuilt);
    },

    inspect(): WorldInspection {
      let meshCount = 0;
      let lightCount = 0;
      let shadowCasters = 0;
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          meshCount += 1;
          if (obj.castShadow) shadowCasters += 1;
        }
        if ((obj as THREE.Light).isLight) {
          lightCount += 1;
        }
      });

      const targets = currentBuilt?.targets ?? [];
      return {
        destination: currentBuilt?.destination ?? 'land',
        label: currentBuilt?.label ?? '',
        cameraMode: cameraCtrl.config.mode,
        cameraDistance: cameraCtrl.config.distance,
        cameraPosition: {
          x: cameraCtrl.camera.position.x,
          y: cameraCtrl.camera.position.y,
          z: cameraCtrl.camera.position.z,
        },
        targetCount: targets.length,
        visibleTargetIds: targets.filter((t) => t.active && t.mesh.visible).map((t) => t.id),
        cranePayloadCount: targets.filter((t) => t.kind === 'crane-payload').length,
        craneSocketCount: targets.filter((t) => t.kind === 'crane-socket').length,
        meshCount,
        lightCount,
        shadowCasters,
        disposedResources: totalDisposedResources,
        activeGeometries: activeRegistry.geometryCount,
        activeMaterials: activeRegistry.materialCount,
      };
    },

    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      if (typeof dom.removeEventListener === 'function') {
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointermove', onPointerMove);
        dom.removeEventListener('pointerup', onPointerUp);
        dom.removeEventListener('wheel', onWheel);
      }
      if (currentBuilt) {
        worldRoot.remove(currentBuilt.root);
        currentBuilt = null;
      }
      totalDisposedResources += activeRegistry.disposeAll();
      fallbackTruck?.dispose();
      options.fleet?.dispose();
      options.effects?.dispose();
      lighting.dispose();
      scene.clear();
      renderer.dispose();
      dom.remove?.();
    },
  };
}

export const modernRendererFactory: RendererFactory = (options) =>
  createModernWorldRenderer(options);
