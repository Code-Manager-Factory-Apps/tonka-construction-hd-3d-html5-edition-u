import * as THREE from 'three';
import type { MaterialBank } from './materials.ts';
import type { CabInteriorRig, VehicleId, VehicleRig } from './types.ts';

export interface RigBuilderContext {
  readonly id: VehicleId;
  readonly bank: MaterialBank;
  readonly root: THREE.Group;
  readonly chassis: THREE.Group;
  readonly wheels: THREE.Object3D[];
  readonly steeringKnuckles: THREE.Object3D[];
  readonly trackSprockets: THREE.Object3D[];
  readonly joints: Record<string, THREE.Object3D>;
  readonly attachmentAnchors: Record<string, THREE.Object3D>;
  readonly garageParts: Map<string, THREE.Object3D[]>;
  readonly garageBolts: THREE.Object3D[];
  readonly paintableMeshes: Map<string, THREE.Mesh[]>;
  readonly sudsOverlay: THREE.Group;
  cabInterior?: CabInteriorRig;
}

export function createRigContext(id: VehicleId, bank: MaterialBank): RigBuilderContext {
  const root = new THREE.Group();
  root.name = `vehicle:${id}`;
  const chassis = new THREE.Group();
  chassis.name = 'chassis';
  root.add(chassis);

  const sudsOverlay = new THREE.Group();
  sudsOverlay.name = 'suds-overlay';
  sudsOverlay.visible = false;
  root.add(sudsOverlay);

  return {
    id,
    bank,
    root,
    chassis,
    wheels: [],
    steeringKnuckles: [],
    trackSprockets: [],
    joints: {},
    attachmentAnchors: {},
    garageParts: new Map(),
    garageBolts: [],
    paintableMeshes: new Map(),
    sudsOverlay,
  };
}

export function finalizeRig(ctx: RigBuilderContext): VehicleRig {
  if (!ctx.cabInterior) {
    ctx.cabInterior = addCabInterior(ctx, ctx.chassis, 0, 1.15, 0.7);
  }
  if (ctx.sudsOverlay.children.length === 0) {
    populateSudsOverlay(ctx);
  }
  return {
    id: ctx.id,
    root: ctx.root,
    chassis: ctx.chassis,
    wheels: ctx.wheels,
    steeringKnuckles: ctx.steeringKnuckles,
    trackSprockets: ctx.trackSprockets,
    joints: ctx.joints,
    attachmentAnchors: ctx.attachmentAnchors,
    cabInterior: ctx.cabInterior,
    garageParts: ctx.garageParts,
    garageBolts: ctx.garageBolts,
    paintableMeshes: ctx.paintableMeshes,
    sudsOverlay: ctx.sudsOverlay,
    _runtime: {
      wheelSpinRad: 0,
      drumSpinRad: 0,
      rotorSpinRad: 0,
      lastElapsedSeconds: null,
    },
    dispose() {
      ctx.bank.disposeAll();
    },
  };
}

export function registerGaragePart(ctx: RigBuilderContext, partId: string, obj: THREE.Object3D): void {
  const list = ctx.garageParts.get(partId) ?? [];
  list.push(obj);
  ctx.garageParts.set(partId, list);
}

export function registerPaintable(ctx: RigBuilderContext, partId: string, mesh: THREE.Mesh): void {
  const list = ctx.paintableMeshes.get(partId) ?? [];
  list.push(mesh);
  ctx.paintableMeshes.set(partId, list);
}

export interface MeshPlacement {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  paintId?: string;
  garagePartId?: string;
  name?: string;
}

export function addBox(
  ctx: RigBuilderContext,
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  opts: MeshPlacement = {},
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  ctx.bank.track(geo);
  const mesh = new THREE.Mesh(geo, opts.paintId ? ctx.bank.createPaintable((mat as THREE.MeshStandardMaterial).color.getHex()) : mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (opts.name) mesh.name = opts.name;
  mesh.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
  mesh.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
  parent.add(mesh);
  if (opts.paintId) registerPaintable(ctx, opts.paintId, mesh);
  if (opts.garagePartId) registerGaragePart(ctx, opts.garagePartId, mesh);
  return mesh;
}

export function addCylinder(
  ctx: RigBuilderContext,
  parent: THREE.Object3D,
  rTop: number,
  rBottom: number,
  height: number,
  radialSegments: number,
  mat: THREE.Material,
  opts: MeshPlacement = {},
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, height, radialSegments);
  ctx.bank.track(geo);
  const mesh = new THREE.Mesh(geo, opts.paintId ? ctx.bank.createPaintable((mat as THREE.MeshStandardMaterial).color.getHex()) : mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (opts.name) mesh.name = opts.name;
  mesh.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
  mesh.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
  parent.add(mesh);
  if (opts.paintId) registerPaintable(ctx, opts.paintId, mesh);
  if (opts.garagePartId) registerGaragePart(ctx, opts.garagePartId, mesh);
  return mesh;
}

export function addWheel(
  ctx: RigBuilderContext,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  radius: number,
  width: number,
  steerable = false,
  garagePartId?: string,
): THREE.Group {
  const knuckle = new THREE.Group();
  knuckle.position.set(x, y, z);
  parent.add(knuckle);
  if (steerable) ctx.steeringKnuckles.push(knuckle);

  const wheelGroup = new THREE.Group();
  wheelGroup.name = 'wheel';
  knuckle.add(wheelGroup);
  ctx.wheels.push(wheelGroup);

  // Tire aligned along X axis (axle)
  addCylinder(ctx, wheelGroup, radius, radius, width, 16, ctx.bank.rubber, {
    rz: Math.PI / 2,
  });
  // Rim
  addCylinder(ctx, wheelGroup, radius * 0.56, radius * 0.56, width * 1.04, 12, ctx.bank.yellow, {
    rz: Math.PI / 2,
  });
  // Hub cap
  addCylinder(ctx, wheelGroup, radius * 0.24, radius * 0.24, width * 1.08, 8, ctx.bank.chrome, {
    rz: Math.PI / 2,
  });

  if (garagePartId) registerGaragePart(ctx, garagePartId, knuckle);
  return wheelGroup;
}

export function addWheelAxle(
  ctx: RigBuilderContext,
  parent: THREE.Object3D,
  halfTrack: number,
  y: number,
  z: number,
  radius: number,
  width: number,
  steerable = false,
  garagePartId?: string,
): void {
  addWheel(ctx, parent, -halfTrack, y, z, radius, width, steerable, garagePartId);
  addWheel(ctx, parent, halfTrack, y, z, radius, width, steerable, garagePartId);
}

export function addTrackAssembly(
  ctx: RigBuilderContext,
  parent: THREE.Object3D,
  halfTrack: number,
  y: number,
  z: number,
  length: number,
  height: number,
  width: number,
  garagePartId?: string,
): THREE.Group {
  const tracksGroup = new THREE.Group();
  tracksGroup.name = 'tracks-assembly';
  parent.add(tracksGroup);

  for (const side of [-1, 1]) {
    const x = side * halfTrack;
    // Main track belt
    addBox(ctx, tracksGroup, width, height * 0.88, length, ctx.bank.rubber, { x, y, z });
    // Inner track beam
    addBox(ctx, tracksGroup, width * 0.72, height * 0.45, length * 0.86, ctx.bank.steelDark, { x, y, z });
    // Front and rear sprockets
    const sprocketR = height * 0.52;
    for (const sz of [z + length * 0.44, z - length * 0.44]) {
      const sp = new THREE.Group();
      sp.position.set(x, y, sz);
      tracksGroup.add(sp);
      addCylinder(ctx, sp, sprocketR, sprocketR, width * 1.06, 12, ctx.bank.steelMid, { rz: Math.PI / 2 });
      addCylinder(ctx, sp, sprocketR * 0.45, sprocketR * 0.45, width * 1.1, 8, ctx.bank.yellow, { rz: Math.PI / 2 });
      ctx.trackSprockets.push(sp);
    }
    // Bogie rollers
    for (const rz of [-0.22, 0, 0.22]) {
      addCylinder(ctx, tracksGroup, sprocketR * 0.5, sprocketR * 0.5, width * 1.04, 10, ctx.bank.steelDark, {
        x,
        y: y - height * 0.22,
        z: z + rz * length,
        rz: Math.PI / 2,
      });
    }
  }

  if (garagePartId) registerGaragePart(ctx, garagePartId, tracksGroup);
  return tracksGroup;
}

export function addCabInterior(
  ctx: RigBuilderContext,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
): CabInteriorRig {
  const group = new THREE.Group();
  group.name = 'cab-interior';
  group.position.set(x, y, z);
  parent.add(group);

  // Driver seat
  const seat = new THREE.Group();
  addBox(ctx, seat, 0.46, 0.12, 0.44, ctx.bank.interior, { y: -0.18, z: -0.12 });
  addBox(ctx, seat, 0.44, 0.46, 0.1, ctx.bank.interior, { y: 0.08, z: -0.3 });
  group.add(seat);

  // Dashboard console
  addBox(ctx, group, 0.85, 0.28, 0.26, ctx.bank.steelDark, { y: -0.02, z: 0.28 });

  // Steering column + wheel
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 0.14, 0.16);
  steeringWheel.rotation.x = -0.45;
  group.add(steeringWheel);
  addCylinder(ctx, steeringWheel, 0.18, 0.18, 0.035, 14, ctx.bank.rubber);
  addBox(ctx, steeringWheel, 0.32, 0.025, 0.035, ctx.bank.steelMid);
  const hornButton = addCylinder(ctx, steeringWheel, 0.055, 0.055, 0.045, 10, ctx.bank.yellow, { y: 0.01 });

  // Throttle / hydraulic lever
  const throttleLever = new THREE.Group();
  throttleLever.position.set(0.28, -0.04, 0.14);
  group.add(throttleLever);
  addCylinder(ctx, throttleLever, 0.02, 0.02, 0.26, 8, ctx.bank.chrome, { y: 0.13 });
  addBox(ctx, throttleLever, 0.06, 0.05, 0.07, ctx.bank.red, { y: 0.27 });

  const interior: CabInteriorRig = { group, steeringWheel, throttleLever, hornButton, seat };
  ctx.cabInterior = interior;
  return interior;
}

export interface CabOptions {
  x?: number;
  y?: number;
  z?: number;
  w?: number;
  h?: number;
  d?: number;
  openRops?: boolean;
  paintId?: string;
  garagePartId?: string;
  mat?: THREE.Material;
}

export function addCab(ctx: RigBuilderContext, parent: THREE.Object3D, opts: CabOptions = {}): THREE.Group {
  const x = opts.x ?? 0;
  const y = opts.y ?? 1.25;
  const z = opts.z ?? 0.65;
  const w = opts.w ?? 1.25;
  const h = opts.h ?? 0.95;
  const d = opts.d ?? 1.05;
  const mat = opts.mat ?? ctx.bank.yellow;

  const cabGroup = new THREE.Group();
  cabGroup.name = 'cab';
  cabGroup.position.set(x, y, z);
  parent.add(cabGroup);

  if (opts.garagePartId) registerGaragePart(ctx, opts.garagePartId, cabGroup);

  // Floor & lower cowl
  addBox(ctx, cabGroup, w, 0.14, d, mat, { y: -h * 0.45, paintId: opts.paintId });
  // Roof
  addBox(ctx, cabGroup, w * 1.02, 0.1, d * 1.02, mat, { y: h * 0.48, paintId: opts.paintId });
  // 4 corner pillars
  const px = w * 0.44;
  const pz = d * 0.44;
  for (const sx of [-px, px]) {
    for (const sz of [-pz, pz]) {
      addBox(ctx, cabGroup, 0.08, h * 0.88, 0.08, ctx.bank.steelDark, { x: sx, y: 0, z: sz });
    }
  }

  if (!opts.openRops) {
    // Windshield & side glass
    addBox(ctx, cabGroup, w * 0.84, h * 0.56, 0.04, ctx.bank.glass, { y: 0.08, z: d * 0.46 });
    addBox(ctx, cabGroup, 0.04, h * 0.54, d * 0.78, ctx.bank.glass, { x: -w * 0.48, y: 0.08 });
    addBox(ctx, cabGroup, 0.04, h * 0.54, d * 0.78, ctx.bank.glass, { x: w * 0.48, y: 0.08 });
  }

  // Amber safety beacon on roof
  addCylinder(ctx, cabGroup, 0.075, 0.09, 0.12, 10, ctx.bank.beacon, { y: h * 0.58 });

  // Detailed interior
  addCabInterior(ctx, cabGroup, 0, -0.08, 0.02);

  return cabGroup;
}

export function addHeadlights(
  ctx: RigBuilderContext,
  parent: THREE.Object3D,
  halfWidth: number,
  y: number,
  z: number,
): void {
  addBox(ctx, parent, 0.18, 0.12, 0.06, ctx.bank.headlight, { x: -halfWidth, y, z });
  addBox(ctx, parent, 0.18, 0.12, 0.06, ctx.bank.headlight, { x: halfWidth, y, z });
}

export function addExhaustStack(
  ctx: RigBuilderContext,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  height = 0.7,
): void {
  addCylinder(ctx, parent, 0.055, 0.065, height, 8, ctx.bank.chrome, { x, y: y + height * 0.5, z });
}

export function addGarageBolts(
  ctx: RigBuilderContext,
  parent: THREE.Object3D,
  positions: readonly [number, number, number][],
): void {
  for (let i = 0; i < positions.length; i++) {
    const [x, y, z] = positions[i];
    const bolt = new THREE.Group();
    bolt.name = `garage-bolt-${i}`;
    bolt.position.set(x, y, z);
    parent.add(bolt);
    addCylinder(ctx, bolt, 0.09, 0.09, 0.12, 6, ctx.bank.boltLoose, { rz: Math.PI / 2 });
    ctx.garageBolts.push(bolt);
  }
}

export function populateSudsOverlay(ctx: RigBuilderContext): void {
  const spots: readonly [number, number, number, number][] = [
    [-0.7, 1.0, 0.8, 0.28],
    [0.65, 1.15, 0.5, 0.24],
    [0.0, 1.65, 0.6, 0.3],
    [-0.6, 0.9, -0.7, 0.26],
    [0.55, 1.0, -0.8, 0.25],
    [0.0, 1.25, -1.1, 0.28],
  ];
  for (const [x, y, z, r] of spots) {
    const geo = new THREE.SphereGeometry(r, 10, 8);
    ctx.bank.track(geo);
    const puff = new THREE.Mesh(geo, ctx.bank.suds);
    puff.position.set(x, y, z);
    ctx.sudsOverlay.add(puff);
  }
}
