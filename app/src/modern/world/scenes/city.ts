import * as THREE from 'three';
import {
  TONKA_PALETTE,
  createBoxMesh,
  createCylinderMesh,
  createPlaneMesh,
  createSignTexture,
  createSphereMesh,
  createStandardMaterial,
} from '../materials.ts';
import type {
  BuiltScene,
  DestinationId,
  ResourceRegistry,
  SceneBuildContext,
  WorldTargetMeta,
} from '../types.ts';

function addCraneRigAndSockets(
  registry: ResourceRegistry,
  root: THREE.Group,
  targets: WorldTargetMeta[],
  socketPositions: ReadonlyArray<{ x: number; y: number; z: number; key: string; label: string }>,
  craneLoad: number | null
): void {
  // Staging truck / crane pad on the left
  const padMat = createStandardMaterial(registry, { color: '#5c666d', roughness: 0.85 });
  const pad = createBoxMesh(registry, 4.2, 0.16, 4.2, padMat, false, true);
  pad.position.set(-8.2, 0.08, 3.2);
  root.add(pad);

  const payloadMat = createStandardMaterial(registry, {
    color: TONKA_PALETTE.tonkaYellow,
    emissive: '#593d00',
    emissiveIntensity: 0.3,
    roughness: 0.42,
  });
  const selectedPayloadMat = createStandardMaterial(registry, {
    color: '#ffe066',
    emissive: '#ffaa00',
    emissiveIntensity: 0.65,
    roughness: 0.32,
  });

  const ringGeo = registry.trackGeometry(new THREE.RingGeometry(0.65, 0.92, 24));
  const activeSocketMat = createStandardMaterial(registry, {
    color: '#ffdf4d',
    emissive: '#ffae00',
    emissiveIntensity: 0.85,
    side: THREE.DoubleSide,
  });
  const idleSocketMat = createStandardMaterial(registry, {
    color: '#4e788a',
    emissive: '#1e3c4a',
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
  });

  socketPositions.forEach((sock, idx) => {
    // Pickable payload on the staging pad
    const isLoaded = craneLoad === idx;
    const payload = createBoxMesh(
      registry,
      0.85,
      0.65,
      0.85,
      isLoaded ? selectedPayloadMat : payloadMat
    );
    payload.position.set(-9.3 + idx * 1.15, 0.52, 3.2);
    payload.name = `crane-payload-${idx}`;
    root.add(payload);

    targets.push({
      id: `crane-payload-${idx}`,
      kind: 'crane-payload',
      label: `Payload: ${sock.label}`,
      socketIndex: idx,
      payloadKey: sock.key,
      active: true,
      mesh: payload,
      position: { x: payload.position.x, y: payload.position.y, z: payload.position.z },
    });

    // Glowing drop socket on the structure
    const isMatch = craneLoad === idx;
    const ring = new THREE.Mesh(ringGeo, isMatch ? activeSocketMat : idleSocketMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(sock.x, sock.y, sock.z);
    ring.name = `crane-socket-${idx}`;
    root.add(ring);

    targets.push({
      id: `crane-socket-${idx}`,
      kind: 'crane-socket',
      label: `Socket: ${sock.label}`,
      socketIndex: idx,
      payloadKey: sock.key,
      active: true,
      mesh: ring,
      position: { x: sock.x, y: sock.y, z: sock.z },
    });
  });
}

export function buildTonkaCityHubScene(ctx: SceneBuildContext): BuiltScene {
  const { registry } = ctx;
  const root = new THREE.Group();
  root.name = 'scene-city';

  const groundMat = createStandardMaterial(registry, { color: TONKA_PALETTE.asphalt, roughness: 0.88 });
  const ground = createPlaneMesh(registry, 80, 70, groundMat, true);
  root.add(ground);

  // Sidewalk plaza
  const plazaMat = createStandardMaterial(registry, { color: TONKA_PALETTE.warmConcrete, roughness: 0.86 });
  const plaza = createBoxMesh(registry, 18, 0.14, 13, plazaMat, false, true);
  plaza.position.set(0, 0.07, 0);
  root.add(plaza);

  // Background city skyline blocks
  const bldgColors = ['#697d8c', '#82786d', '#546875', '#8f8474'];
  for (let i = -3; i <= 3; i += 1) {
    if (i === 0) continue;
    const bMat = createStandardMaterial(registry, {
      color: bldgColors[Math.abs(i) % bldgColors.length],
      roughness: 0.72,
    });
    const h = 4 + (Math.abs(i) % 3) * 2.4;
    const bldg = createBoxMesh(registry, 3.2, h, 3.2, bMat);
    bldg.position.set(i * 4.5, h / 2, -10.5);
    root.add(bldg);
  }

  // Three city site portals: Park, Castle, Skyscraper + Back to Map
  const portals: Array<{ dest: DestinationId; label: string; detail: string; x: number; z: number; color: string }> = [
    { dest: 'park', label: 'CITY PARK', detail: 'Pond & fountain', x: -6.2, z: -1.5, color: '#4d8a55' },
    { dest: 'castle', label: 'CASTLE', detail: 'Towers & keep', x: 0, z: -2.8, color: '#8a684d' },
    { dest: 'skyscraper', label: 'SKYSCRAPER', detail: 'Steel & glass', x: 6.2, z: -1.5, color: '#4a708a' },
    { dest: 'land', label: 'TONKA LAND', detail: 'Return to map', x: 0, z: 5.5, color: '#78623d' },
  ];

  const postMat = createStandardMaterial(registry, { color: '#444f54', roughness: 0.7 });
  const targets: WorldTargetMeta[] = [];

  for (const portal of portals) {
    const post = createCylinderMesh(registry, 0.09, 0.11, 1.4, 8, postMat);
    post.position.set(portal.x, 0.7, portal.z);
    root.add(post);

    const tex = createSignTexture(registry, portal.label, portal.detail, portal.color);
    const faceMat = createStandardMaterial(registry, {
      color: tex ? '#ffffff' : portal.color,
      map: tex,
      roughness: 0.6,
    });
    const board = createBoxMesh(registry, 2.6, 1.25, 0.18, faceMat);
    board.position.set(portal.x, 1.65, portal.z);
    root.add(board);

    targets.push({
      id: `city-portal-${portal.dest}`,
      kind: 'portal',
      label: portal.label,
      destination: portal.dest,
      active: true,
      mesh: board,
      position: { x: portal.x, y: 1.65, z: portal.z },
    });
  }

  return {
    destination: 'city',
    label: 'TONKA CITY',
    root,
    groundMeshes: [ground, plaza],
    targets,
    defaultFocus: { x: 0, y: 0.8, z: 0 },
    defaultDistance: 21,
    skyColor: '#b9d5e3',
    fogColor: '#b9d5e3',
    fogNear: 25,
    fogFar: 60,
    sunPosition: { x: -8, y: 18, z: 10 },
    sunIntensity: 3.1,
    hemiSkyColor: '#eef6ff',
    hemiGroundColor: '#566066',
    hemiIntensity: 2.0,
  };
}

export function buildParkScene(ctx: SceneBuildContext): BuiltScene {
  const { registry, detail } = ctx;
  const park = detail.park ?? {};
  const phase = park.phase ?? 3;
  const craneLoad = park.craneLoad ?? null;

  const root = new THREE.Group();
  root.name = 'scene-park';

  const grassMat = createStandardMaterial(registry, { color: TONKA_PALETTE.grassLight, roughness: 0.94 });
  const ground = createPlaneMesh(registry, 72, 62, grassMat, true);
  root.add(ground);

  const targets: WorldTargetMeta[] = [];

  // Progressive pond & park structures
  if (phase >= 2) {
    const basinMat = createStandardMaterial(registry, { color: '#7a7060', roughness: 0.9 });
    const basin = createCylinderMesh(registry, 4.4, 4.1, 0.24, 24, basinMat, false, true);
    basin.position.set(1.2, 0.12, -1.2);
    root.add(basin);

    if (phase >= 3) {
      const waterMat = createStandardMaterial(registry, {
        color: TONKA_PALETTE.water,
        roughness: 0.22,
        metalness: 0.15,
      });
      const water = createCylinderMesh(registry, 3.9, 3.9, 0.16, 24, waterMat, false, true);
      water.position.set(1.2, 0.22, -1.2);
      root.add(water);
    }
  }

  if (phase >= 4) {
    const stoneMat = createStandardMaterial(registry, { color: TONKA_PALETTE.warmConcrete, roughness: 0.72 });
    const fountain = createCylinderMesh(registry, 0.65, 1.0, 1.5, 12, stoneMat);
    fountain.position.set(1.2, 0.95, -1.2);
    root.add(fountain);
  }

  if (phase >= 5) {
    const trunkMat = createStandardMaterial(registry, { color: TONKA_PALETTE.wood, roughness: 0.9 });
    const leafMat = createStandardMaterial(registry, { color: '#4d8741', roughness: 0.85 });
    for (const [tx, tz] of [[-4.5, -4.5], [6.5, -4.2], [7.2, 2.2]]) {
      const trunk = createCylinderMesh(registry, 0.16, 0.2, 1.2, 8, trunkMat);
      trunk.position.set(tx, 0.6, tz);
      root.add(trunk);
      const crown = createSphereMesh(registry, 1.05, 12, 10, leafMat);
      crown.position.set(tx, 1.9, tz);
      root.add(crown);
    }
  }

  if (phase >= 6) {
    const gazeboMat = createStandardMaterial(registry, { color: '#d9c8a9', roughness: 0.72 });
    const roofMat = createStandardMaterial(registry, { color: '#b5563c', roughness: 0.68 });
    const base = createCylinderMesh(registry, 1.8, 1.8, 0.3, 8, gazeboMat);
    base.position.set(6.2, 0.15, -1.4);
    root.add(base);
    const roofGeo = registry.trackGeometry(new THREE.ConeGeometry(2.1, 1.2, 8));
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(6.2, 2.2, -1.4);
    roof.castShadow = true;
    root.add(roof);
  }

  addCraneRigAndSockets(
    registry,
    root,
    targets,
    [
      { x: 1.2, y: 0.32, z: -1.2, key: '4.31', label: 'Fountain' },
      { x: 6.2, y: 0.32, z: -1.4, key: '4.24', label: 'Gazebo' },
      { x: -3.2, y: 0.12, z: -3.5, key: '4.55', label: 'Park Bench' },
    ],
    craneLoad
  );

  return {
    destination: 'park',
    label: 'CITY PARK',
    root,
    groundMeshes: [ground],
    targets,
    defaultFocus: { x: 0, y: 0.7, z: -0.5 },
    defaultDistance: 20,
    skyColor: '#b7dce8',
    fogColor: '#b7dce8',
    fogNear: 24,
    fogFar: 56,
    sunPosition: { x: -8, y: 17, z: 9 },
    sunIntensity: 3.1,
    hemiSkyColor: '#eef8ff',
    hemiGroundColor: '#5b7245',
    hemiIntensity: 2.1,
  };
}

export function buildCastleScene(ctx: SceneBuildContext): BuiltScene {
  const { registry, detail } = ctx;
  const castle = detail.castle ?? {};
  const phase = castle.phase ?? 5;
  const craneLoad = castle.craneLoad ?? null;

  const root = new THREE.Group();
  root.name = 'scene-castle';

  const groundMat = createStandardMaterial(registry, { color: '#9ab066', roughness: 0.94 });
  const ground = createPlaneMesh(registry, 72, 62, groundMat, true);
  root.add(ground);

  const stoneMat = createStandardMaterial(registry, { color: '#c4bcb0', roughness: 0.86 });
  const roofMat = createStandardMaterial(registry, { color: '#3b648f', roughness: 0.55 });
  const bannerMat = createStandardMaterial(registry, { color: '#d44537', roughness: 0.65 });

  // Progressive castle foundation & walls
  const foundation = createBoxMesh(registry, 8.5, 0.35, 6.5, stoneMat, false, true);
  foundation.position.set(1.2, 0.175, -1.8);
  root.add(foundation);

  if (phase >= 3) {
    const frontWall = createBoxMesh(registry, 7.6, 2.2, 0.7, stoneMat);
    frontWall.position.set(1.2, 1.45, 1.1);
    root.add(frontWall);
    const backWall = createBoxMesh(registry, 7.6, 2.5, 0.7, stoneMat);
    backWall.position.set(1.2, 1.6, -4.6);
    root.add(backWall);
  }

  if (phase >= 5) {
    const spireGeo = registry.trackGeometry(new THREE.ConeGeometry(1.05, 1.8, 12));
    for (const [tx, tz] of [[-2.6, 1.1], [5.0, 1.1], [-2.6, -4.6], [5.0, -4.6]]) {
      const tower = createCylinderMesh(registry, 0.85, 0.95, 3.8, 12, stoneMat);
      tower.position.set(tx, 1.9, tz);
      root.add(tower);
      const spire = new THREE.Mesh(spireGeo, roofMat);
      spire.position.set(tx, 4.7, tz);
      spire.castShadow = true;
      root.add(spire);
    }
  }

  if (phase >= 6) {
    const keep = createBoxMesh(registry, 3.4, 4.6, 3.2, stoneMat);
    keep.position.set(1.2, 2.3, -1.8);
    root.add(keep);
  }

  if (phase >= 8) {
    const flag = createBoxMesh(registry, 0.9, 0.55, 0.08, bannerMat);
    flag.position.set(1.2, 5.2, -1.8);
    root.add(flag);
  }

  const targets: WorldTargetMeta[] = [];
  addCraneRigAndSockets(
    registry,
    root,
    targets,
    [
      { x: -2.6, y: 0.36, z: 1.1, key: '5.48', label: 'West Tower' },
      { x: 5.0, y: 0.36, z: 1.1, key: '5.50', label: 'East Tower' },
      { x: 1.2, y: 0.36, z: -1.8, key: '5.140', label: 'Central Keep' },
    ],
    craneLoad
  );

  return {
    destination: 'castle',
    label: 'CASTLE',
    root,
    groundMeshes: [ground, foundation],
    targets,
    defaultFocus: { x: 0.5, y: 1.2, z: -1 },
    defaultDistance: 21,
    skyColor: '#bad6e8',
    fogColor: '#bad6e8',
    fogNear: 25,
    fogFar: 60,
    sunPosition: { x: -9, y: 18, z: 10 },
    sunIntensity: 3.15,
    hemiSkyColor: '#eef6ff',
    hemiGroundColor: '#677052',
    hemiIntensity: 2.0,
  };
}

export function buildSkyscraperScene(ctx: SceneBuildContext): BuiltScene {
  const { registry, detail } = ctx;
  const tower = detail.skyscraper ?? {};
  const phase = tower.phase ?? 6;
  const towerSkin = tower.towerSkin ?? 0;
  const craneLoad = tower.craneLoad ?? null;

  const root = new THREE.Group();
  root.name = 'scene-skyscraper';

  const groundMat = createStandardMaterial(registry, { color: TONKA_PALETTE.asphalt, roughness: 0.88 });
  const ground = createPlaneMesh(registry, 72, 62, groundMat, true);
  root.add(ground);

  const concreteMat = createStandardMaterial(registry, { color: TONKA_PALETTE.warmConcrete, roughness: 0.82 });
  const steelMat = createStandardMaterial(registry, { color: '#4d616e', metalness: 0.55, roughness: 0.38 });
  const skinColors = ['#69a7c9', '#d1a354', '#7f98a6'];
  const glassMat = createStandardMaterial(registry, {
    color: skinColors[towerSkin % skinColors.length],
    metalness: 0.45,
    roughness: 0.22,
  });

  // Foundation plinth
  const plinth = createBoxMesh(registry, 6.2, 0.4, 6.2, concreteMat, false, true);
  plinth.position.set(1.5, 0.2, -1.6);
  root.add(plinth);

  // Progressive steel frame & tower floors
  if (phase >= 6) {
    for (const [cx, cz] of [[-0.8, -3.9], [3.8, -3.9], [-0.8, 0.7], [3.8, 0.7]]) {
      const col = createBoxMesh(registry, 0.42, 6.5, 0.42, steelMat);
      col.position.set(cx, 3.45, cz);
      root.add(col);
    }
  }

  const floorCount = phase >= 10 ? 4 : phase >= 8 ? 3 : phase >= 7 ? 2 : 1;
  for (let f = 0; f < floorCount; f += 1) {
    const floor = createBoxMesh(registry, 4.8, 1.55, 4.8, phase >= 10 ? glassMat : concreteMat);
    floor.position.set(1.5, 1.15 + f * 1.65, -1.6);
    root.add(floor);
  }

  const targets: WorldTargetMeta[] = [];
  addCraneRigAndSockets(
    registry,
    root,
    targets,
    [
      { x: 1.5, y: 0.42, z: -1.6, key: '6.162', label: 'Tower Core' },
      { x: -0.8, y: 0.42, z: 0.7, key: '6.55', label: 'Steel Girder' },
      { x: 3.8, y: 0.42, z: -3.9, key: '6.96', label: 'Facade Panel' },
    ],
    craneLoad
  );

  return {
    destination: 'skyscraper',
    label: 'SKYSCRAPER',
    root,
    groundMeshes: [ground, plinth],
    targets,
    defaultFocus: { x: 0.5, y: 1.8, z: -1 },
    defaultDistance: 22,
    skyColor: '#b7d4e6',
    fogColor: '#b7d4e6',
    fogNear: 25,
    fogFar: 62,
    sunPosition: { x: -10, y: 20, z: 11 },
    sunIntensity: 3.2,
    hemiSkyColor: '#eef8ff',
    hemiGroundColor: '#566168',
    hemiIntensity: 2.0,
  };
}
