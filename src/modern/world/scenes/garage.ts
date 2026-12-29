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

export function buildGarageScene(ctx: SceneBuildContext): BuiltScene {
  const { registry, detail } = ctx;
  const garage = detail.garage ?? {};
  const fittedParts = garage.fittedParts ?? 0;

  const root = new THREE.Group();
  root.name = 'scene-garage';

  // Concrete workshop floor
  const floorMat = createStandardMaterial(registry, { color: '#7b848a', roughness: 0.78 });
  const ground = createPlaneMesh(registry, 36, 30, floorMat, true);
  root.add(ground);

  // Safety yellow bay border lines
  const safetyMat = createStandardMaterial(registry, { color: TONKA_PALETTE.tonkaYellow, roughness: 0.5 });
  for (const x of [-4.2, 4.2]) {
    const stripe = createBoxMesh(registry, 0.2, 0.04, 8.8, safetyMat, false, true);
    stripe.position.set(x, 0.02, 0);
    root.add(stripe);
  }

  // Garage interior walls & steel rafters
  const wallMat = createStandardMaterial(registry, { color: '#cfd6d9', roughness: 0.85 });
  const steelMat = createStandardMaterial(registry, { color: '#39474f', metalness: 0.55, roughness: 0.42 });
  const redTrimMat = createStandardMaterial(registry, { color: '#b54535', roughness: 0.55 });

  const backWall = createBoxMesh(registry, 22, 7.2, 0.6, wallMat);
  backWall.position.set(0, 3.6, -7.2);
  root.add(backWall);

  for (const side of [-1, 1]) {
    const sideWall = createBoxMesh(registry, 0.6, 7.2, 16, wallMat);
    sideWall.position.set(side * 10.8, 3.6, 0.5);
    root.add(sideWall);
  }

  // Steel I-beam columns & overhead gantry rail
  for (const cx of [-8.8, -4.4, 4.4, 8.8]) {
    const col = createBoxMesh(registry, 0.45, 7.0, 0.45, steelMat);
    col.position.set(cx, 3.5, -6.6);
    root.add(col);
  }
  const gantry = createBoxMesh(registry, 18.5, 0.45, 0.55, redTrimMat);
  gantry.position.set(0, 6.2, -1.2);
  root.add(gantry);

  // Rolling bay door & tool rack props
  const doorMat = createStandardMaterial(registry, { color: '#586870', metalness: 0.35, roughness: 0.48 });
  const bayDoor = createBoxMesh(registry, 6.4, 4.6, 0.25, doorMat);
  bayDoor.position.set(0, 2.3, -6.8);
  root.add(bayDoor);

  const benchMat = createStandardMaterial(registry, { color: '#8f5a38', roughness: 0.8 });
  const bench = createBoxMesh(registry, 3.4, 1.05, 1.2, benchMat);
  bench.position.set(-7.2, 0.525, -5.6);
  root.add(bench);

  // Central hydraulic lift pad
  const liftMat = createStandardMaterial(registry, { color: '#424f57', metalness: 0.45, roughness: 0.45 });
  const liftPad = createBoxMesh(registry, 5.2, 0.22, 7.2, liftMat, false, true);
  liftPad.position.set(0, 0.11, 0);
  root.add(liftPad);

  // Interactive Garage stations (Part Bay, Paint Booth, Wash Arch, Map Return)
  const targets: WorldTargetMeta[] = [];

  const partBenchMat = createStandardMaterial(registry, {
    color: fittedParts >= 4 ? '#4d9960' : TONKA_PALETTE.tonkaYellow,
    roughness: 0.42,
  });
  const partCrate = createBoxMesh(registry, 1.2, 0.9, 1.2, partBenchMat);
  partCrate.position.set(-5.8, 0.45, 1.8);
  root.add(partCrate);
  targets.push({
    id: 'garage-parts-station',
    kind: 'work-target',
    label: 'Fit Parts & Bolts',
    active: true,
    mesh: partCrate,
    position: { x: -5.8, y: 0.45, z: 1.8 },
  });

  const paintArch = createBoxMesh(registry, 1.4, 2.2, 1.4, redTrimMat);
  paintArch.position.set(6.2, 1.1, -2.0);
  root.add(paintArch);
  targets.push({
    id: 'garage-paint-station',
    kind: 'work-target',
    label: 'Paint & Wash',
    active: true,
    mesh: paintArch,
    position: { x: 6.2, y: 1.1, z: -2.0 },
  });

  const mapTex = createSignTexture(registry, 'MAP', 'Exit Garage', '#4f6d7a');
  const mapBoardMat = createStandardMaterial(registry, {
    color: mapTex ? '#ffffff' : '#4f6d7a',
    map: mapTex,
    roughness: 0.6,
  });
  const mapBoard = createBoxMesh(registry, 2.0, 1.0, 0.16, mapBoardMat);
  mapBoard.position.set(6.4, 1.4, 3.6);
  root.add(mapBoard);
  targets.push({
    id: 'garage-exit-map',
    kind: 'portal',
    label: 'Tonka Land',
    destination: 'land',
    active: true,
    mesh: mapBoard,
    position: { x: 6.4, y: 1.4, z: 3.6 },
  });

  return {
    destination: 'garage',
    label: 'GARAGE',
    root,
    groundMeshes: [ground, liftPad],
    targets,
    defaultFocus: { x: 0, y: 1.2, z: -0.5 },
    defaultDistance: 17,
    skyColor: '#9fb4be',
    fogColor: '#9fb4be',
    fogNear: 20,
    fogFar: 48,
    sunPosition: { x: -6, y: 14, z: 10 },
    sunIntensity: 2.85,
    hemiSkyColor: '#f5f9ff',
    hemiGroundColor: '#565c61',
    hemiIntensity: 2.2,
  };
}

export function buildMasterAwardScene(ctx: SceneBuildContext): BuiltScene {
  const { registry, detail } = ctx;
  const award = detail.masterAward ?? {};
  const builderName = award.builderName || 'BUILDER';

  const root = new THREE.Group();
  root.name = 'scene-master-award';

  const plazaMat = createStandardMaterial(registry, { color: '#7d9b52', roughness: 0.9 });
  const ground = createPlaneMesh(registry, 70, 60, plazaMat, true);
  root.add(ground);

  const stoneMat = createStandardMaterial(registry, { color: '#dcd5c3', roughness: 0.72 });
  const goldMat = createStandardMaterial(registry, {
    color: '#ffd238',
    metalness: 0.75,
    roughness: 0.25,
    emissive: '#6b4d00',
    emissiveIntensity: 0.28,
  });

  // Stepped ceremonial podium
  const step1 = createCylinderMesh(registry, 4.4, 4.7, 0.45, 24, stoneMat);
  step1.position.set(0, 0.225, -1.5);
  root.add(step1);

  const step2 = createCylinderMesh(registry, 2.8, 3.0, 0.55, 24, stoneMat);
  step2.position.set(0, 0.725, -1.5);
  root.add(step2);

  // Master Builder Trophy
  const pedestal = createCylinderMesh(registry, 0.95, 1.15, 1.1, 16, goldMat);
  pedestal.position.set(0, 1.55, -1.5);
  root.add(pedestal);

  const cup = createCylinderMesh(registry, 1.35, 0.7, 1.5, 18, goldMat);
  cup.position.set(0, 2.8, -1.5);
  root.add(cup);

  const starOrb = createSphereMesh(registry, 0.55, 14, 12, goldMat);
  starOrb.position.set(0, 3.9, -1.5);
  root.add(starOrb);

  // Award plaque sign
  const plaqueTex = createSignTexture(registry, 'MASTER BUILDER', builderName.toUpperCase(), '#8a621c', '#ffe885');
  const plaqueMat = createStandardMaterial(registry, {
    color: plaqueTex ? '#ffffff' : '#8a621c',
    map: plaqueTex,
    roughness: 0.5,
  });
  const plaque = createBoxMesh(registry, 3.4, 1.45, 0.22, plaqueMat);
  plaque.position.set(0, 1.75, 2.2);
  root.add(plaque);

  const targets: WorldTargetMeta[] = [
    {
      id: 'master-award-return',
      kind: 'portal',
      label: 'Tonka Land',
      destination: 'land',
      active: true,
      mesh: plaque,
      position: { x: 0, y: 1.75, z: 2.2 },
    },
  ];

  return {
    destination: 'master-award',
    label: 'MASTER BUILDER',
    root,
    groundMeshes: [ground, step1, step2],
    targets,
    defaultFocus: { x: 0, y: 1.9, z: -1.0 },
    defaultDistance: 16,
    skyColor: '#c4e0ee',
    fogColor: '#c4e0ee',
    fogNear: 24,
    fogFar: 58,
    sunPosition: { x: -7, y: 16, z: 10 },
    sunIntensity: 3.3,
    hemiSkyColor: '#fff9e6',
    hemiGroundColor: '#6b7a4a',
    hemiIntensity: 2.2,
  };
}
