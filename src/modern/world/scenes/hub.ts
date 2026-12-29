import * as THREE from 'three';
import type { TargetId } from '../../../contracts.ts';
import {
  TONKA_PALETTE,
  createBoxMesh,
  createCylinderMesh,
  createPlaneMesh,
  createSignTexture,
  createSphereMesh,
  createStandardMaterial,
} from '../materials.ts';
import type { BuiltScene, SceneBuildContext, WorldTargetMeta } from '../types.ts';

interface HubSignDef {
  readonly id: TargetId;
  readonly label: string;
  readonly detail: string;
  readonly x: number;
  readonly z: number;
  readonly color: string;
}

export const HUB_SIGNS: readonly HubSignDef[] = [
  { id: 'quarry', label: 'QUARRY', detail: 'Dig and haul', x: -7, z: -1, color: '#cf6b37' },
  { id: 'mountain', label: 'SNOWY MOUNTAIN', detail: 'Clear the pass', x: -3.5, z: -5, color: '#588fa8' },
  { id: 'desert', label: 'DESERT ROAD', detail: 'Build the highway', x: 1.2, z: -5, color: '#d49a3a' },
  { id: 'city', label: 'TONKA CITY', detail: 'Choose a site', x: 6.5, z: -1, color: '#4d7c8a' },
  { id: 'garage', label: 'GARAGE', detail: 'Build your truck', x: 4.5, z: 4, color: '#bd5941' },
  { id: 'book', label: 'TRUCK BOOK', detail: 'Meet the fleet', x: -4.2, z: 4, color: '#5d6b8a' },
  { id: 'time-card', label: 'TIME CARD', detail: 'Builder progress', x: 0, z: 6.2, color: '#98753a' },
];

export function buildHubScene(ctx: SceneBuildContext): BuiltScene {
  const { registry } = ctx;
  const root = new THREE.Group();
  root.name = 'scene-land';

  const groundMat = createStandardMaterial(registry, {
    color: TONKA_PALETTE.grassLight,
    roughness: 0.94,
  });
  const ground = createPlaneMesh(registry, 84, 84, groundMat, true);
  ground.name = 'hub-ground';
  root.add(ground);

  // Dirt ring road connecting the hub destinations
  const roadGeo = registry.trackGeometry(new THREE.RingGeometry(3.4, 5.4, 32));
  const roadMat = createStandardMaterial(registry, {
    color: TONKA_PALETTE.dirtRoad,
    roughness: 0.98,
    side: THREE.DoubleSide,
  });
  const ringRoad = new THREE.Mesh(roadGeo, roadMat);
  ringRoad.rotation.x = -Math.PI / 2;
  ringRoad.position.y = 0.02;
  ringRoad.receiveShadow = true;
  root.add(ringRoad);

  // Central Tonka Land plaza pad
  const plazaMat = createStandardMaterial(registry, {
    color: TONKA_PALETTE.warmConcrete,
    roughness: 0.88,
  });
  const plaza = createCylinderMesh(registry, 2.5, 2.7, 0.14, 24, plazaMat, false, true);
  plaza.position.y = 0.07;
  root.add(plaza);

  // Surrounding rolling hills for sunlit depth
  const hillLightMat = createStandardMaterial(registry, { color: '#97aa64', roughness: 0.96 });
  const hillDarkMat = createStandardMaterial(registry, { color: TONKA_PALETTE.grassDark, roughness: 0.96 });
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const hill = createSphereMesh(registry, 1, 16, 12, i % 2 === 0 ? hillLightMat : hillDarkMat, false, true);
    hill.position.set(Math.cos(angle) * 16.5, -0.35, Math.sin(angle) * 13.5 - 1.5);
    hill.scale.set(4.1, 1.75, 2.9);
    root.add(hill);
  }

  // Hub landmarks: pine trees, water tower, stacked culverts, cones
  const trunkMat = createStandardMaterial(registry, { color: TONKA_PALETTE.wood, roughness: 0.9 });
  const foliageMat = createStandardMaterial(registry, { color: '#4c7538', roughness: 0.88 });
  const coneGeo = registry.trackGeometry(new THREE.ConeGeometry(0.85, 2.2, 8));

  const treeSpots: Array<[number, number, number]> = [
    [-10.5, -6.5, 1.1],
    [-9.5, 4.5, 0.95],
    [10.2, -5.5, 1.15],
    [9.8, 5.2, 1.0],
    [-1.4, -8.5, 1.2],
    [4.4, -8.2, 1.05],
  ];
  for (const [tx, tz, scale] of treeSpots) {
    const trunk = createCylinderMesh(registry, 0.16 * scale, 0.22 * scale, 1.1 * scale, 8, trunkMat);
    trunk.position.set(tx, 0.55 * scale, tz);
    root.add(trunk);

    const canopy = new THREE.Mesh(coneGeo, foliageMat);
    canopy.scale.setScalar(scale);
    canopy.position.set(tx, 2.0 * scale, tz);
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    root.add(canopy);
  }

  // Water tower landmark near Quarry/Mountain side
  const steelMat = createStandardMaterial(registry, { color: '#6b7d85', metalness: 0.45, roughness: 0.45 });
  const tankMat = createStandardMaterial(registry, { color: '#d99e32', metalness: 0.2, roughness: 0.5 });
  for (const [lx, lz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
    const leg = createCylinderMesh(registry, 0.08, 0.1, 3.2, 8, steelMat);
    leg.position.set(-10.2 + lx, 1.6, -2.5 + lz);
    root.add(leg);
  }
  const tank = createCylinderMesh(registry, 1.05, 1.05, 1.4, 16, tankMat);
  tank.position.set(-10.2, 3.6, -2.5);
  root.add(tank);

  // Interactive 7 signs
  const postMat = createStandardMaterial(registry, { color: '#5c422c', roughness: 0.88 });
  const trimMat = createStandardMaterial(registry, { color: '#f5d273', roughness: 0.5, metalness: 0.15 });
  const targets: WorldTargetMeta[] = [];

  for (const sign of HUB_SIGNS) {
    const group = new THREE.Group();
    group.position.set(sign.x, 0, sign.z);
    group.name = `sign-${sign.id}`;

    const post = createCylinderMesh(registry, 0.09, 0.11, 1.35, 8, postMat);
    post.position.y = 0.675;
    group.add(post);

    const frame = createBoxMesh(registry, 2.7, 1.36, 0.14, trimMat);
    frame.position.y = 1.62;
    group.add(frame);

    const tex = createSignTexture(registry, sign.label, sign.detail, sign.color);
    const faceMat = createStandardMaterial(registry, {
      color: tex ? '#ffffff' : sign.color,
      map: tex,
      roughness: 0.62,
    });
    const board = createBoxMesh(registry, 2.52, 1.18, 0.18, faceMat);
    board.position.y = 1.62;
    group.add(board);

    root.add(group);
    targets.push({
      id: `sign-${sign.id}`,
      kind: 'sign',
      label: sign.label,
      targetId: sign.id,
      destination: sign.id === 'book' || sign.id === 'time-card' ? undefined : sign.id,
      active: true,
      mesh: board,
      position: { x: sign.x, y: 1.62, z: sign.z },
    });
  }

  return {
    destination: 'land',
    label: 'TONKA LAND',
    root,
    groundMeshes: [ground, ringRoad, plaza],
    targets,
    defaultFocus: { x: 0, y: 0.4, z: 0.5 },
    defaultDistance: 21,
    skyColor: '#b7d8e6',
    fogColor: '#b7d8e6',
    fogNear: 24,
    fogFar: 58,
    sunPosition: { x: -8, y: 17, z: 9 },
    sunIntensity: 3.1,
    hemiSkyColor: '#e8f5ff',
    hemiGroundColor: '#5b6944',
    hemiIntensity: 2.1,
    update(snapshot) {
      for (const target of targets) {
        const isSelected = snapshot.selectedTarget === target.targetId;
        target.mesh.scale.setScalar(isSelected ? 1.12 : 1);
      }
    },
  };
}
