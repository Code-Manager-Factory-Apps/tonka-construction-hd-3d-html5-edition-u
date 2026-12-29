import * as THREE from 'three';
import {
  TONKA_PALETTE,
  createBoxMesh,
  createCylinderMesh,
  createPlaneMesh,
  createSphereMesh,
  createStandardMaterial,
} from '../materials.ts';
import type { BuiltScene, ResourceRegistry, SceneBuildContext, WorldTargetMeta } from '../types.ts';

const SNOW_PATH_2D: ReadonlyArray<[number, number]> = [
  [0, 425], [170, 330], [267, 213], [344, 203], [570, 262],
  [820, 205], [940, 183], [1180, 266], [1375, 257], [1570, 285], [1920, 272],
];

const SAND_PATH_2D: ReadonlyArray<[number, number]> = [
  [0, 359], [164, 299], [327, 282], [534, 244], [674, 248],
  [840, 275], [1390, 282], [1610, 278], [1850, 238], [1908, 240],
];

function mapRoadPoints(points: ReadonlyArray<[number, number]>, maxX: number): THREE.Vector3[] {
  return points.map(([x, y]) => {
    const wx = (x / maxX - 0.5) * 32;
    const wz = (y / 480 - 0.55) * 14;
    return new THREE.Vector3(wx, 0.04, wz);
  });
}

function buildRoadRibbon(
  registry: ResourceRegistry,
  points: THREE.Vector3[],
  material: THREE.Material,
  width = 2.1
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const segments = 48;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const pt = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).multiplyScalar(width * 0.5);

    positions.push(pt.x - normal.x, pt.y, pt.z - normal.z);
    positions.push(pt.x + normal.x, pt.y, pt.z + normal.z);
    uvs.push(0, t, 1, t);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const geo = registry.trackGeometry(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

export function buildSnowyMountainScene(ctx: SceneBuildContext): BuiltScene {
  const { registry, detail } = ctx;
  const stage = detail.mountain?.stage ?? 0;
  const step = detail.mountain?.step ?? 0;

  const root = new THREE.Group();
  root.name = 'scene-mountain';

  const snowGroundMat = createStandardMaterial(registry, { color: TONKA_PALETTE.snow, roughness: 0.9 });
  const ground = createPlaneMesh(registry, 80, 60, snowGroundMat, true);
  ground.name = 'mountain-ground';
  root.add(ground);

  // Winding mountain road path
  const roadPoints = mapRoadPoints(SNOW_PATH_2D, 1920);
  const roadMat = createStandardMaterial(registry, {
    color: '#6b7882',
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const road = buildRoadRibbon(registry, roadPoints, roadMat, 2.2);
  root.add(road);

  // Mountain peaks along the back ridge
  const peakMat = createStandardMaterial(registry, { color: '#7c92a6', roughness: 0.92 });
  const capMat = createStandardMaterial(registry, { color: '#ffffff', roughness: 0.85 });
  const peakGeo = registry.trackGeometry(new THREE.ConeGeometry(4.2, 8.5, 6));
  const capGeo = registry.trackGeometry(new THREE.ConeGeometry(1.9, 3.6, 6));

  for (let i = -3; i <= 3; i += 1) {
    const px = i * 5.2;
    const pz = -10.5 - (Math.abs(i) % 2) * 2.2;
    const peak = new THREE.Mesh(peakGeo, peakMat);
    peak.position.set(px, 4.25, pz);
    peak.castShadow = true;
    peak.receiveShadow = true;
    root.add(peak);

    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(px, 6.8, pz);
    cap.castShadow = true;
    root.add(cap);
  }

  // Evergreen trees
  const trunkMat = createStandardMaterial(registry, { color: TONKA_PALETTE.wood, roughness: 0.9 });
  const pineMat = createStandardMaterial(registry, { color: '#2e5745', roughness: 0.88 });
  const pineGeo = registry.trackGeometry(new THREE.ConeGeometry(0.9, 2.5, 7));
  for (const [tx, tz] of [[-12, 4], [-7, -5], [-2, 5.5], [4, -4.5], [9.5, 4.8], [13.5, -5]]) {
    const trunk = createCylinderMesh(registry, 0.14, 0.2, 0.9, 6, trunkMat);
    trunk.position.set(tx, 0.45, tz);
    root.add(trunk);
    const pine = new THREE.Mesh(pineGeo, pineMat);
    pine.position.set(tx, 2.0, tz);
    pine.castShadow = true;
    root.add(pine);
  }

  // Ski lodge at the far right of the pass
  const lodgeWallMat = createStandardMaterial(registry, { color: '#8a5837', roughness: 0.85 });
  const lodgeRoofMat = createStandardMaterial(registry, { color: '#eff6fc', roughness: 0.8 });
  const lodge = createBoxMesh(registry, 3.6, 2.2, 2.8, lodgeWallMat);
  lodge.position.set(14.2, 1.1, -3.4);
  root.add(lodge);
  const lodgeRoof = createBoxMesh(registry, 4.1, 0.65, 3.3, lodgeRoofMat);
  lodgeRoof.position.set(14.2, 2.5, -3.4);
  root.add(lodgeRoof);

  // Interactive road targets (snowdrifts & stranded cars)
  const targets: WorldTargetMeta[] = [];
  const driftMat = createStandardMaterial(registry, { color: '#dcebf7', roughness: 0.92 });
  const carRedMat = createStandardMaterial(registry, { color: '#c94338', roughness: 0.45 });
  const carBlueMat = createStandardMaterial(registry, { color: '#3b73b5', roughness: 0.45 });

  const snowSpots = [-10, -6.5, -3, 1.5, 6.2, 10.5];
  snowSpots.forEach((sx, idx) => {
    const cleared = stage > 4 || (stage === 0 && idx < step) || (stage >= 2 && idx < 3);
    if (!cleared) {
      const drift = createSphereMesh(registry, 0.85, 10, 8, driftMat);
      drift.scale.set(1.3, 0.65, 1.1);
      drift.position.set(sx, 0.35, -0.5 + (idx % 2) * 0.7);
      root.add(drift);
      targets.push({
        id: `mountain-drift-${idx}`,
        kind: 'work-target',
        label: 'Snowdrift',
        active: true,
        mesh: drift,
        position: { x: sx, y: 0.35, z: -0.5 + (idx % 2) * 0.7 },
      });
    }
  });

  if (stage <= 5) {
    const carPos = stage <= 1 ? { x: -2.2, z: -1.1 } : stage <= 3 ? { x: 5.5, z: -0.4 } : { x: 11.4, z: -0.2 };
    const carMesh = createBoxMesh(registry, 1.5, 0.7, 0.9, stage <= 1 ? carRedMat : carBlueMat);
    carMesh.position.set(carPos.x, 0.4, carPos.z);
    root.add(carMesh);
    targets.push({
      id: 'mountain-stranded-car',
      kind: 'work-target',
      label: 'Stranded Car',
      active: true,
      mesh: carMesh,
      position: { x: carPos.x, y: 0.4, z: carPos.z },
    });
  }

  return {
    destination: 'mountain',
    label: 'SNOWY MOUNTAIN',
    root,
    groundMeshes: [ground, road],
    targets,
    defaultFocus: { x: 0, y: 0.6, z: -0.5 },
    defaultDistance: 23,
    skyColor: '#bfd8ea',
    fogColor: '#d3e6f2',
    fogNear: 24,
    fogFar: 60,
    sunPosition: { x: -9, y: 17, z: 11 },
    sunIntensity: 3.0,
    hemiSkyColor: '#f3f9ff',
    hemiGroundColor: '#7b91a3',
    hemiIntensity: 2.25,
  };
}

export function buildDesertScene(ctx: SceneBuildContext): BuiltScene {
  const { registry, detail } = ctx;
  const stage = detail.desert?.stage ?? 0;
  const step = detail.desert?.step ?? 0;

  const root = new THREE.Group();
  root.name = 'scene-desert';

  const sandMat = createStandardMaterial(registry, { color: TONKA_PALETTE.sand, roughness: 0.96 });
  const ground = createPlaneMesh(registry, 80, 60, sandMat, true);
  ground.name = 'desert-ground';
  root.add(ground);

  // Progressive road surface (dirt -> graded -> asphalt)
  const roadColor = stage >= 3 ? TONKA_PALETTE.asphalt : stage >= 2 ? '#9a8059' : '#c7a46c';
  const roadPoints = mapRoadPoints(SAND_PATH_2D, 1908);
  const roadMat = createStandardMaterial(registry, {
    color: roadColor,
    roughness: stage >= 3 ? 0.72 : 0.95,
    side: THREE.DoubleSide,
  });
  const road = buildRoadRibbon(registry, roadPoints, roadMat, 2.3);
  root.add(road);

  // Center yellow stripe when painted (stage >= 5)
  if (stage >= 5) {
    const stripeMat = createStandardMaterial(registry, {
      color: TONKA_PALETTE.tonkaYellow,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const stripe = buildRoadRibbon(registry, roadPoints.map((p) => p.clone().setY(0.06)), stripeMat, 0.16);
    root.add(stripe);
  }

  // Desert canyon mesas & tunnel arch
  const mesaMat = createStandardMaterial(registry, { color: TONKA_PALETTE.canyon, roughness: 0.92 });
  for (const [mx, mz, mw, mh] of [
    [-11, -9, 6.5, 4.4],
    [-2, -10.5, 7.2, 5.4],
    [8.5, -9.2, 6.8, 4.8],
    [1.8, -1.6, 3.6, 2.8],
  ]) {
    const mesa = createBoxMesh(registry, mw, mh, 3.8, mesaMat);
    mesa.position.set(mx, mh / 2, mz);
    root.add(mesa);
  }

  // Cacti props
  const cactusMat = createStandardMaterial(registry, { color: '#4d8242', roughness: 0.84 });
  for (const [cx, cz] of [[-13, 4.5], [-5.5, 5.2], [5.2, 4.8], [12.5, 4.2]]) {
    const trunk = createCylinderMesh(registry, 0.22, 0.25, 1.9, 8, cactusMat);
    trunk.position.set(cx, 0.95, cz);
    root.add(trunk);
  }

  // Bridge gap & bridge deck at the right side of the desert highway
  const targets: WorldTargetMeta[] = [];
  const gapMat = createStandardMaterial(registry, { color: '#42362d', roughness: 0.98 });
  const gap = createBoxMesh(registry, 4.4, 0.12, 3.2, gapMat, false, true);
  gap.position.set(10.2, 0.03, -0.5);
  root.add(gap);

  if (stage >= 6) {
    const bridgePlaced = stage > 6 || step > 0;
    const deckMat = createStandardMaterial(registry, {
      color: bridgePlaced ? '#8a949b' : '#d6b458',
      metalness: 0.35,
      roughness: 0.5,
      transparent: !bridgePlaced,
      opacity: bridgePlaced ? 1 : 0.65,
    });
    const deck = createBoxMesh(registry, 4.1, 0.35, 2.4, deckMat);
    deck.position.set(10.2, bridgePlaced ? 0.22 : 2.1, -0.5);
    root.add(deck);
    if (!bridgePlaced) {
      targets.push({
        id: 'desert-bridge-slot',
        kind: 'work-target',
        label: 'Bridge Section',
        active: true,
        mesh: deck,
        position: { x: 10.2, y: 0.35, z: -0.5 },
      });
    }
  }

  // Active road work marker
  const markerSpots = [-11.5, -7.2, -2.5, 2.2, 6.2, 10.2];
  const activeIdx = Math.min(step, markerSpots.length - 1);
  const markerX = markerSpots[activeIdx];
  const markerMat = createStandardMaterial(registry, {
    color: TONKA_PALETTE.tonkaYellow,
    emissive: '#875e00',
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const marker = createCylinderMesh(registry, 0.55, 0.55, 0.22, 16, markerMat);
  marker.position.set(markerX, 0.16, -0.2);
  root.add(marker);
  targets.push({
    id: `desert-work-${activeIdx}`,
    kind: 'work-target',
    label: 'Road Work',
    active: true,
    mesh: marker,
    position: { x: markerX, y: 0.16, z: -0.2 },
  });

  return {
    destination: 'desert',
    label: 'DESERT ROAD',
    root,
    groundMeshes: [ground, road],
    targets,
    defaultFocus: { x: 0, y: 0.6, z: -0.4 },
    defaultDistance: 23,
    skyColor: '#e7d2a7',
    fogColor: '#e7d2a7',
    fogNear: 25,
    fogFar: 60,
    sunPosition: { x: -11, y: 19, z: 9 },
    sunIntensity: 3.35,
    hemiSkyColor: '#fff4dc',
    hemiGroundColor: '#9e7b49',
    hemiIntensity: 1.95,
  };
}
