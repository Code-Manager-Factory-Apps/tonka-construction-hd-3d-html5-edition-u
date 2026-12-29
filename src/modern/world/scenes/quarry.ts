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
import type { BuiltScene, SceneBuildContext, WorldTargetMeta } from '../types.ts';

export function buildQuarryScene(ctx: SceneBuildContext): BuiltScene {
  const { registry, detail } = ctx;
  const quarryState = detail.quarry ?? {};
  const piles = quarryState.piles ?? [0, 0, 0];
  const rockHits = quarryState.rockHits ?? 0;
  const goldCollected = quarryState.goldCollected ?? false;
  const caveHits = quarryState.caveHits ?? 0;

  const root = new THREE.Group();
  root.name = 'scene-quarry';

  // Quarry floor
  const floorMat = createStandardMaterial(registry, { color: '#9c8a72', roughness: 0.96 });
  const ground = createPlaneMesh(registry, 70, 60, floorMat, true);
  ground.name = 'quarry-ground';
  root.add(ground);

  // Quarry rock walls (tiered back & sides)
  const cliffMat = createStandardMaterial(registry, { color: TONKA_PALETTE.quarryStone, roughness: 0.94 });
  const cliffDarkMat = createStandardMaterial(registry, { color: '#696054', roughness: 0.96 });
  for (let i = -3; i <= 3; i += 1) {
    const tier1 = createBoxMesh(registry, 4.4, 3.2 + (Math.abs(i) % 2) * 0.8, 3.6, cliffMat);
    tier1.position.set(i * 4.1, 1.6, -9.2);
    root.add(tier1);

    const tier2 = createBoxMesh(registry, 4.2, 5.4, 3.4, cliffDarkMat);
    tier2.position.set(i * 4.1, 2.7, -12.4);
    root.add(tier2);
  }
  for (const side of [-1, 1]) {
    const sideWall = createBoxMesh(registry, 3.2, 4.2, 18, cliffDarkMat);
    sideWall.position.set(side * 14.5, 2.1, -1.5);
    root.add(sideWall);
  }

  // Crusher Hopper on the left
  const hopperSteelMat = createStandardMaterial(registry, {
    color: '#4c5e66',
    metalness: 0.45,
    roughness: 0.48,
  });
  const hopperAccentMat = createStandardMaterial(registry, {
    color: TONKA_PALETTE.tonkaYellow,
    roughness: 0.45,
  });
  const hopperGroup = new THREE.Group();
  hopperGroup.position.set(-8.5, 0, 0.5);
  const hopperBase = createBoxMesh(registry, 3.2, 2.0, 3.0, hopperSteelMat);
  hopperBase.position.y = 1.0;
  hopperGroup.add(hopperBase);
  const chuteGeo = registry.trackGeometry(new THREE.CylinderGeometry(1.7, 0.95, 1.3, 4));
  const chute = new THREE.Mesh(chuteGeo, hopperAccentMat);
  chute.rotation.y = Math.PI / 4;
  chute.position.y = 2.65;
  chute.castShadow = true;
  chute.receiveShadow = true;
  hopperGroup.add(chute);
  root.add(hopperGroup);

  const targets: WorldTargetMeta[] = [];
  targets.push({
    id: 'quarry-hopper',
    kind: 'work-target',
    label: 'Hopper',
    active: true,
    mesh: chute,
    position: { x: -8.5, y: 2.65, z: 0.5 },
  });

  // Dirt, Black coal, Red ore piles
  const pileDefs: Array<{ id: string; label: string; color: string; x: number; z: number; count: number }> = [
    { id: 'quarry-pile-dirt', label: 'Dirt', color: '#8f6b47', x: -2.6, z: 2.8, count: piles[0] },
    { id: 'quarry-pile-coal', label: 'Black rocks', color: TONKA_PALETTE.quarryCoal, x: 0.5, z: 1.8, count: piles[1] },
    { id: 'quarry-pile-ore', label: 'Red rocks', color: TONKA_PALETTE.quarryRed, x: 3.6, z: 2.4, count: piles[2] },
  ];

  for (const pile of pileDefs) {
    const remaining = Math.max(0.25, 1 - pile.count / 3);
    const pileMat = createStandardMaterial(registry, { color: pile.color, roughness: 0.92 });
    const moundGeo = registry.trackGeometry(new THREE.ConeGeometry(1.55, 1.7 * remaining, 9));
    const mound = new THREE.Mesh(moundGeo, pileMat);
    mound.position.set(pile.x, 0.85 * remaining, pile.z);
    mound.castShadow = true;
    mound.receiveShadow = true;
    mound.visible = pile.count < 3;
    root.add(mound);

    if (pile.count < 3) {
      targets.push({
        id: pile.id,
        kind: 'work-target',
        label: pile.label,
        active: true,
        mesh: mound,
        position: { x: pile.x, y: 0.85 * remaining, z: pile.z },
      });
    }
  }

  // Marked back rock wall & gold vein
  const wallTargetMat = createStandardMaterial(registry, {
    color: rockHits >= 3 ? TONKA_PALETTE.goldOre : '#b89f6d',
    emissive: rockHits >= 3 ? '#6b4d00' : '#000000',
    emissiveIntensity: rockHits >= 3 ? 0.45 : 0,
    roughness: rockHits >= 3 ? 0.32 : 0.88,
    metalness: rockHits >= 3 ? 0.65 : 0.05,
  });
  const rockTarget = createBoxMesh(registry, 2.2, 2.1, 1.4, wallTargetMat);
  rockTarget.position.set(0.2, 1.15, -6.9);
  rockTarget.visible = !goldCollected;
  root.add(rockTarget);
  if (!goldCollected) {
    targets.push({
      id: 'quarry-rock-wall',
      kind: 'work-target',
      label: rockHits >= 3 ? 'Gold' : 'Rock wall',
      active: true,
      mesh: rockTarget,
      position: { x: 0.2, y: 1.15, z: -6.9 },
    });
  }

  // Bat Cave easter egg on the right
  const caveMat = createStandardMaterial(registry, { color: '#242228', roughness: 0.98 });
  const caveArch = createSphereMesh(registry, 1.9, 14, 10, caveMat);
  caveArch.scale.set(1.2, 1.1, 0.8);
  caveArch.position.set(9.2, 0.95, -2.8);
  root.add(caveArch);
  if (caveHits < 5) {
    targets.push({
      id: 'quarry-cave',
      kind: 'work-target',
      label: 'Cave',
      active: true,
      mesh: caveArch,
      position: { x: 9.2, y: 0.95, z: -2.8 },
    });
  }

  // Back sign to Tonka Land
  const postMat = createStandardMaterial(registry, { color: TONKA_PALETTE.wood, roughness: 0.9 });
  const signTex = createSignTexture(registry, 'MAP', 'Back to Tonka Land', '#5e7346');
  const signMat = createStandardMaterial(registry, {
    color: signTex ? '#ffffff' : '#5e7346',
    map: signTex,
    roughness: 0.65,
  });
  const backPost = createCylinderMesh(registry, 0.08, 0.1, 1.2, 8, postMat);
  backPost.position.set(-10.5, 0.6, -5.5);
  root.add(backPost);
  const backBoard = createBoxMesh(registry, 2.0, 1.0, 0.15, signMat);
  backBoard.position.set(-10.5, 1.4, -5.5);
  root.add(backBoard);
  targets.push({
    id: 'quarry-back-map',
    kind: 'portal',
    label: 'Tonka Land',
    destination: 'land',
    active: true,
    mesh: backBoard,
    position: { x: -10.5, y: 1.4, z: -5.5 },
  });

  return {
    destination: 'quarry',
    label: 'QUARRY',
    root,
    groundMeshes: [ground],
    targets,
    defaultFocus: { x: 0, y: 0.8, z: -1 },
    defaultDistance: 21,
    skyColor: '#c8dce6',
    fogColor: '#c8dce6',
    fogNear: 24,
    fogFar: 55,
    sunPosition: { x: -10, y: 18, z: 8 },
    sunIntensity: 3.15,
    hemiSkyColor: '#eef6ff',
    hemiGroundColor: '#75644e',
    hemiIntensity: 1.95,
  };
}
