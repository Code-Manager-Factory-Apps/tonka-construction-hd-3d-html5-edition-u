import * as THREE from 'three';
import {
  addBox,
  addCab,
  addCylinder,
  addExhaustStack,
  addGarageBolts,
  addHeadlights,
  addTrackAssembly,
  addWheelAxle,
  type RigBuilderContext,
} from './geometryHelpers.ts';
import type { TruckId } from './types.ts';

type TruckBuilderFn = (ctx: RigBuilderContext) => void;

function buildFrontLoader(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;
  addBox(ctx, chassis, 1.45, 0.45, 2.7, bank.steelDark, { y: 0.55 });
  addBox(ctx, chassis, 1.38, 0.65, 1.15, bank.yellow, { y: 1.05, z: -0.7, paintId: 'base' });
  addHeadlights(ctx, chassis, 0.52, 0.9, 1.36);
  addExhaustStack(ctx, chassis, 0.5, 1.38, -0.95);
  addCab(ctx, chassis, { y: 1.42, z: 0.15, w: 1.2, h: 0.95, d: 1.05, paintId: 'base' });
  addWheelAxle(ctx, chassis, 0.85, 0.48, 0.88, 0.48, 0.36, true);
  addWheelAxle(ctx, chassis, 0.85, 0.48, -0.88, 0.48, 0.36, false);

  // Articulated lift arms + tilting scoop bucket
  const armPivot = new THREE.Group();
  armPivot.name = 'loader-arm';
  armPivot.position.set(0, 0.95, 0.75);
  chassis.add(armPivot);
  ctx.joints.arm = armPivot;

  for (const sx of [-0.66, 0.66]) {
    addBox(ctx, armPivot, 0.14, 0.18, 1.35, bank.yellow, { x: sx, y: 0.05, z: 0.62, paintId: 'base' });
  }
  addBox(ctx, armPivot, 1.2, 0.14, 0.14, bank.steelMid, { y: 0.08, z: 1.05 });

  const bucketPivot = new THREE.Group();
  bucketPivot.name = 'loader-bucket';
  bucketPivot.position.set(0, -0.05, 1.32);
  armPivot.add(bucketPivot);
  ctx.joints.bucket = bucketPivot;

  addBox(ctx, bucketPivot, 1.65, 0.1, 0.75, bank.steelDark, { y: -0.18, z: 0.32 });
  addBox(ctx, bucketPivot, 1.65, 0.52, 0.1, bank.steelDark, { y: 0.08, z: 0.0 });
  addBox(ctx, bucketPivot, 0.08, 0.48, 0.72, bank.steelMid, { x: -0.8, y: 0.05, z: 0.3 });
  addBox(ctx, bucketPivot, 0.08, 0.48, 0.72, bank.steelMid, { x: 0.8, y: 0.05, z: 0.3 });

  const scoopTip = new THREE.Object3D();
  scoopTip.position.set(0, -0.15, 0.72);
  bucketPivot.add(scoopTip);
  ctx.attachmentAnchors.workTip = scoopTip;
}

function buildDumpTruck(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;
  addBox(ctx, chassis, 1.4, 0.35, 3.2, bank.steelDark, { y: 0.52 });
  addBox(ctx, chassis, 1.35, 0.65, 0.9, bank.yellow, { y: 0.92, z: 1.08, paintId: 'base' });
  addHeadlights(ctx, chassis, 0.5, 0.85, 1.56);
  addExhaustStack(ctx, chassis, -0.58, 1.0, 0.42);
  addCab(ctx, chassis, { y: 1.38, z: 0.78, w: 1.25, h: 0.92, d: 0.95, paintId: 'base' });
  addWheelAxle(ctx, chassis, 0.82, 0.44, 1.05, 0.44, 0.32, true);
  addWheelAxle(ctx, chassis, 0.82, 0.44, -0.95, 0.44, 0.36, false);

  // Tilting dump bed hinged at rear
  const bedPivot = new THREE.Group();
  bedPivot.name = 'dump-bed';
  bedPivot.position.set(0, 0.78, -1.42);
  chassis.add(bedPivot);
  ctx.joints.bed = bedPivot;

  addBox(ctx, bedPivot, 1.56, 0.12, 1.85, bank.yellow, { y: 0.06, z: 0.9, paintId: 'base' });
  addBox(ctx, bedPivot, 0.1, 0.68, 1.85, bank.yellow, { x: -0.74, y: 0.4, z: 0.9, paintId: 'base' });
  addBox(ctx, bedPivot, 0.1, 0.68, 1.85, bank.yellow, { x: 0.74, y: 0.4, z: 0.9, paintId: 'base' });
  addBox(ctx, bedPivot, 1.56, 0.68, 0.1, bank.yellow, { y: 0.4, z: 1.8, paintId: 'base' });
  // Cab guard canopy
  addBox(ctx, bedPivot, 1.56, 0.08, 0.42, bank.yellow, { y: 0.76, z: 1.98, paintId: 'base' });

  const dumpTip = new THREE.Object3D();
  dumpTip.position.set(0, 0.25, -0.1);
  bedPivot.add(dumpTip);
  ctx.attachmentAnchors.workTip = dumpTip;
}

function buildBulldozer(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;
  // Base hull
  addBox(ctx, chassis, 1.35, 0.45, 2.35, bank.steelDark, { y: 0.52, paintId: 'base' });
  // Garage part 0: Engine hood
  addBox(ctx, chassis, 1.15, 0.68, 1.15, bank.yellow, {
    y: 1.05,
    z: 0.52,
    paintId: 'engine',
    garagePartId: 'engine',
  });
  addExhaustStack(ctx, chassis, 0.35, 1.38, 0.55);
  addHeadlights(ctx, chassis, 0.44, 1.1, 1.12);

  // Garage part 1: Roll cage / ROPS cab
  addCab(ctx, chassis, {
    y: 1.32,
    z: -0.48,
    w: 1.22,
    h: 0.92,
    d: 0.98,
    openRops: true,
    paintId: 'roll-cage',
    garagePartId: 'roll-cage',
  });

  // Garage part 2: Caterpillar tracks
  addTrackAssembly(ctx, chassis, 0.88, 0.42, 0.0, 2.45, 0.78, 0.4, 'tracks');

  // Garage part 3: Front push blade (articulated lift)
  const bladePivot = new THREE.Group();
  bladePivot.name = 'dozer-blade';
  bladePivot.position.set(0, 0.55, 1.15);
  chassis.add(bladePivot);
  ctx.joints.blade = bladePivot;

  for (const sx of [-0.62, 0.62]) {
    addBox(ctx, bladePivot, 0.12, 0.14, 0.75, bank.steelDark, { x: sx, y: -0.1, z: 0.35 });
  }
  addBox(ctx, bladePivot, 2.05, 0.82, 0.16, bank.yellow, {
    y: 0.08,
    z: 0.72,
    paintId: 'blade',
    garagePartId: 'blade',
  });
  addBox(ctx, bladePivot, 2.08, 0.14, 0.2, bank.steelMid, {
    y: -0.28,
    z: 0.74,
    garagePartId: 'blade',
  });

  // 4 Garage bolts for bay 8
  addGarageBolts(ctx, chassis, [
    [-0.65, 1.05, 0.6],
    [0.65, 1.05, 0.6],
    [-0.65, 1.1, -0.5],
    [0.65, 1.1, -0.5],
  ]);

  const bladeTip = new THREE.Object3D();
  bladeTip.position.set(0, -0.25, 0.85);
  bladePivot.add(bladeTip);
  ctx.attachmentAnchors.workTip = bladeTip;
}

function buildTowTruck(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;
  addBox(ctx, chassis, 1.4, 0.36, 3.15, bank.steelDark, { y: 0.52 });
  addBox(ctx, chassis, 1.32, 0.62, 0.95, bank.yellow, { y: 0.92, z: 1.05, paintId: 'base' });
  addHeadlights(ctx, chassis, 0.5, 0.86, 1.54);
  addCab(ctx, chassis, { y: 1.36, z: 0.48, w: 1.24, h: 0.92, d: 0.95, paintId: 'base' });
  addBox(ctx, chassis, 1.48, 0.42, 1.55, bank.yellow, { y: 0.88, z: -0.78, paintId: 'base' });
  addWheelAxle(ctx, chassis, 0.82, 0.44, 1.05, 0.44, 0.32, true);
  addWheelAxle(ctx, chassis, 0.82, 0.44, -0.95, 0.44, 0.34, false);

  // Rear A-frame tow boom + winch cable
  const boomPivot = new THREE.Group();
  boomPivot.name = 'tow-boom';
  boomPivot.position.set(0, 1.08, -0.72);
  chassis.add(boomPivot);
  ctx.joints.boom = boomPivot;

  addBox(ctx, boomPivot, 0.22, 0.22, 1.45, bank.steelMid, { y: 0.35, z: -0.58, rx: 0.45 });

  const cableGroup = new THREE.Group();
  cableGroup.name = 'tow-cable';
  cableGroup.position.set(0, 0.68, -1.22);
  boomPivot.add(cableGroup);
  ctx.joints.cable = cableGroup;

  addCylinder(ctx, cableGroup, 0.025, 0.025, 0.8, 8, bank.chrome, { y: -0.4 });
  const hook = addBox(ctx, cableGroup, 0.14, 0.18, 0.14, bank.red, { y: -0.82 });
  ctx.attachmentAnchors.workTip = hook;
}

function buildGrader(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;
  // Articulated gooseneck frame
  addBox(ctx, chassis, 0.55, 0.32, 3.65, bank.yellow, { y: 0.82, z: 0.1, paintId: 'base' });
  addBox(ctx, chassis, 1.25, 0.68, 1.1, bank.yellow, { y: 1.12, z: -1.18, paintId: 'base' });
  addExhaustStack(ctx, chassis, 0.42, 1.45, -1.2);
  addHeadlights(ctx, chassis, 0.35, 0.92, 1.88);

  // Garage part 0: Rear tandem wheels
  addWheelAxle(ctx, chassis, 0.84, 0.46, -0.85, 0.46, 0.32, false, 'rear-wheels');
  addWheelAxle(ctx, chassis, 0.84, 0.46, -1.58, 0.46, 0.32, false, 'rear-wheels');

  // Garage part 1: Cab
  addCab(ctx, chassis, {
    y: 1.44,
    z: -0.25,
    w: 1.16,
    h: 0.96,
    d: 0.98,
    paintId: 'cab',
    garagePartId: 'cab',
  });

  // Garage part 2: Front steerable wheels
  addWheelAxle(ctx, chassis, 0.8, 0.42, 1.55, 0.42, 0.28, true, 'front-wheels');

  // Garage part 3: Mid-mounted rotating/lifting moldboard blade
  const bladePivot = new THREE.Group();
  bladePivot.name = 'grader-blade';
  bladePivot.position.set(0, 0.52, 0.55);
  chassis.add(bladePivot);
  ctx.joints.blade = bladePivot;

  addCylinder(ctx, bladePivot, 0.45, 0.45, 0.1, 12, bank.steelDark, { y: 0.18 });
  addBox(ctx, bladePivot, 1.95, 0.42, 0.12, bank.yellow, {
    y: -0.1,
    ry: 0.25,
    paintId: 'blade',
    garagePartId: 'blade',
  });

  // 4 Garage bolts for bay 9
  addGarageBolts(ctx, chassis, [
    [-0.65, 0.72, -1.1],
    [0.65, 0.72, -1.1],
    [-0.55, 1.15, -0.25],
    [0.55, 0.72, 1.55],
  ]);

  const bladeTip = new THREE.Object3D();
  bladeTip.position.set(0, -0.28, 0.08);
  bladePivot.add(bladeTip);
  ctx.attachmentAnchors.workTip = bladeTip;
}

function buildCrane(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;
  addBox(ctx, chassis, 1.55, 0.42, 3.6, bank.steelDark, { y: 0.52 });
  addCab(ctx, chassis, { y: 1.15, z: 1.25, w: 1.28, h: 0.86, d: 0.92, paintId: 'base' });
  addHeadlights(ctx, chassis, 0.54, 0.72, 1.82);
  addWheelAxle(ctx, chassis, 0.88, 0.44, 1.2, 0.44, 0.34, true);
  addWheelAxle(ctx, chassis, 0.88, 0.44, -0.55, 0.44, 0.34, false);
  addWheelAxle(ctx, chassis, 0.88, 0.44, -1.4, 0.44, 0.34, false);

  // Slewing turret
  const turret = new THREE.Group();
  turret.name = 'crane-turret';
  turret.position.set(0, 0.76, -0.45);
  chassis.add(turret);
  ctx.joints.turret = turret;

  addBox(ctx, turret, 1.28, 0.72, 1.45, bank.yellow, { y: 0.36, z: -0.15, paintId: 'base' });
  addBox(ctx, turret, 1.22, 0.52, 0.55, bank.steelMid, { y: 0.3, z: -0.9 });

  // Luffing boom
  const boomPivot = new THREE.Group();
  boomPivot.name = 'crane-boom';
  boomPivot.position.set(0, 0.65, 0.25);
  turret.add(boomPivot);
  ctx.joints.boom = boomPivot;

  addBox(ctx, boomPivot, 0.32, 0.34, 3.25, bank.yellow, { y: 1.15, z: 1.15, rx: -0.68, paintId: 'base' });

  // Lowering cable + hook
  const cablePivot = new THREE.Group();
  cablePivot.name = 'crane-cable';
  cablePivot.position.set(0, 2.22, 2.38);
  boomPivot.add(cablePivot);
  ctx.joints.cable = cablePivot;

  const cableLine = addCylinder(ctx, cablePivot, 0.022, 0.022, 1.4, 8, bank.chrome, { y: -0.7 });
  ctx.joints.cableLine = cableLine;
  const hook = addBox(ctx, cablePivot, 0.2, 0.22, 0.2, bank.red, { y: -1.42 });
  ctx.joints.hook = hook;
  ctx.attachmentAnchors.workTip = hook;
}

function buildExcavator(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;
  addTrackAssembly(ctx, chassis, 0.88, 0.42, 0, 2.55, 0.76, 0.42);
  addBox(ctx, chassis, 1.35, 0.28, 1.5, bank.steelDark, { y: 0.68 });

  // Slewing upper house
  const turret = new THREE.Group();
  turret.name = 'excavator-turret';
  turret.position.set(0, 0.84, 0);
  chassis.add(turret);
  ctx.joints.turret = turret;

  addBox(ctx, turret, 1.42, 0.72, 1.65, bank.yellow, { y: 0.42, z: -0.25, paintId: 'base' });
  addCab(ctx, turret, { x: -0.32, y: 0.88, z: 0.25, w: 0.78, h: 0.92, d: 0.95, paintId: 'base' });
  addExhaustStack(ctx, turret, 0.45, 0.78, -0.75);

  // Boom -> Stick -> Bucket
  const boom = new THREE.Group();
  boom.name = 'excavator-boom';
  boom.position.set(0.28, 0.62, 0.42);
  turret.add(boom);
  ctx.joints.boom = boom;
  addBox(ctx, boom, 0.24, 0.28, 1.65, bank.yellow, { y: 0.65, z: 0.55, rx: -0.72, paintId: 'base' });

  const stick = new THREE.Group();
  stick.name = 'excavator-stick';
  stick.position.set(0, 1.25, 1.18);
  boom.add(stick);
  ctx.joints.stick = stick;
  addBox(ctx, stick, 0.2, 1.25, 0.22, bank.steelMid, { y: -0.58, z: 0.15, rx: -0.22 });

  const bucket = new THREE.Group();
  bucket.name = 'excavator-bucket';
  bucket.position.set(0, -1.18, 0.28);
  stick.add(bucket);
  ctx.joints.bucket = bucket;
  addBox(ctx, bucket, 0.58, 0.38, 0.48, bank.steelDark, { y: -0.15, z: 0.12 });
  ctx.attachmentAnchors.workTip = bucket;
}

function buildPaintTruck(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;
  addBox(ctx, chassis, 1.4, 0.36, 3.1, bank.steelDark, { y: 0.5 });
  addCab(ctx, chassis, { y: 1.25, z: 0.85, w: 1.24, h: 0.92, d: 0.95, paintId: 'base' });
  addHeadlights(ctx, chassis, 0.5, 0.82, 1.54);
  addWheelAxle(ctx, chassis, 0.8, 0.42, 1.0, 0.42, 0.3, true);
  addWheelAxle(ctx, chassis, 0.8, 0.42, -0.92, 0.42, 0.32, false);

  // Pressurized paint tanks on flatbed
  addBox(ctx, chassis, 1.46, 0.22, 1.65, bank.steelMid, { y: 0.78, z: -0.68 });
  addCylinder(ctx, chassis, 0.28, 0.28, 0.85, 12, bank.red, { x: -0.38, y: 1.28, z: -0.55 });
  addCylinder(ctx, chassis, 0.28, 0.28, 0.85, 12, bank.yellow, { x: 0.38, y: 1.28, z: -0.55 });

  // Articulated rear spray boom
  const sprayBoom = new THREE.Group();
  sprayBoom.name = 'paint-spray-boom';
  sprayBoom.position.set(0, 1.15, -1.42);
  chassis.add(sprayBoom);
  ctx.joints.sprayBoom = sprayBoom;

  addBox(ctx, sprayBoom, 0.14, 0.14, 0.85, bank.chrome, { z: -0.38 });
  const nozzle = addCylinder(ctx, sprayBoom, 0.06, 0.09, 0.18, 10, bank.steelDark, { y: -0.1, z: -0.82, rx: Math.PI / 2 });
  ctx.attachmentAnchors.workTip = nozzle;
}

function buildRoller(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;
  addBox(ctx, chassis, 1.28, 0.52, 1.5, bank.yellow, { y: 0.92, z: -0.58, paintId: 'base' });
  addExhaustStack(ctx, chassis, 0.45, 1.18, -0.95);
  addCab(ctx, chassis, { y: 1.42, z: -0.42, w: 1.16, h: 0.92, d: 0.92, paintId: 'base' });
  addWheelAxle(ctx, chassis, 0.82, 0.48, -0.92, 0.48, 0.36, false);

  // Articulated front yoke + heavy steel compactor drum
  const yoke = new THREE.Group();
  yoke.name = 'roller-yoke';
  yoke.position.set(0, 0.72, 0.25);
  chassis.add(yoke);
  ctx.steeringKnuckles.push(yoke);

  addBox(ctx, yoke, 1.72, 0.18, 0.95, bank.yellow, { y: 0.12, z: 0.65, paintId: 'base' });

  const drum = new THREE.Group();
  drum.name = 'roller-drum';
  drum.position.set(0, -0.18, 0.82);
  yoke.add(drum);
  ctx.joints.drum = drum;

  addCylinder(ctx, drum, 0.54, 0.54, 1.48, 18, bank.steelLight, { rz: Math.PI / 2 });
  addCylinder(ctx, drum, 0.26, 0.26, 1.54, 10, bank.yellow, { rz: Math.PI / 2 });
  ctx.attachmentAnchors.workTip = drum;
}

function buildCementTruck(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;
  addBox(ctx, chassis, 1.42, 0.38, 3.3, bank.steelDark, { y: 0.52 });
  addCab(ctx, chassis, { y: 1.32, z: 1.02, w: 1.26, h: 0.92, d: 0.95, paintId: 'base' });
  addHeadlights(ctx, chassis, 0.5, 0.86, 1.66);
  addWheelAxle(ctx, chassis, 0.84, 0.44, 1.15, 0.44, 0.32, true);
  addWheelAxle(ctx, chassis, 0.84, 0.44, -0.65, 0.44, 0.34, false);
  addWheelAxle(ctx, chassis, 0.84, 0.44, -1.35, 0.44, 0.34, false);

  // Tilted rotating mixer drum
  const drumMount = new THREE.Group();
  drumMount.position.set(0, 1.28, -0.45);
  drumMount.rotation.x = 0.26;
  chassis.add(drumMount);

  const drum = new THREE.Group();
  drum.name = 'mixer-drum';
  drumMount.add(drum);
  ctx.joints.drum = drum;

  addCylinder(ctx, drum, 0.55, 0.72, 1.35, 16, bank.yellow, { y: 0.35, rx: Math.PI / 2, paintId: 'base' });
  addCylinder(ctx, drum, 0.35, 0.55, 0.65, 16, bank.orange, { z: -0.95, rx: Math.PI / 2 });
  addBox(ctx, drum, 1.48, 0.14, 0.14, bank.red, { z: 0.1 });

  // Rear discharge chute
  const chute = new THREE.Group();
  chute.name = 'cement-chute';
  chute.position.set(0, 0.92, -1.62);
  chassis.add(chute);
  ctx.joints.chute = chute;
  addBox(ctx, chute, 0.34, 0.14, 0.95, bank.steelMid, { y: -0.15, z: -0.42, rx: 0.35 });
  ctx.attachmentAnchors.workTip = chute;
}

function buildMonsterTruck(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;
  // Lifted chassis frame
  addBox(ctx, chassis, 1.25, 0.38, 2.75, bank.steelDark, { y: 0.92 });

  // Garage part 0: Pickup body
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'monster-body';
  chassis.add(bodyGroup);
  addBox(ctx, bodyGroup, 1.48, 0.52, 2.65, bank.red, { y: 1.32, paintId: 'body', garagePartId: 'body' });
  addCab(ctx, bodyGroup, { y: 1.78, z: 0.18, w: 1.28, h: 0.76, d: 1.02, paintId: 'body', garagePartId: 'body' });

  // Garage part 1: Roll bar
  const rollBar = new THREE.Group();
  rollBar.name = 'monster-roll-bar';
  chassis.add(rollBar);
  addBox(ctx, rollBar, 1.18, 0.55, 0.12, bank.chrome, { y: 1.82, z: -0.48, garagePartId: 'roll-bar' });
  addBox(ctx, rollBar, 0.12, 0.55, 0.65, bank.chrome, { x: -0.52, y: 1.75, z: -0.78, rx: 0.45, garagePartId: 'roll-bar' });
  addBox(ctx, rollBar, 0.12, 0.55, 0.65, bank.chrome, { x: 0.52, y: 1.75, z: -0.78, rx: 0.45, garagePartId: 'roll-bar' });

  // Garage part 2: Front grille + bumper
  addBox(ctx, chassis, 1.42, 0.42, 0.18, bank.chrome, {
    y: 1.32,
    z: 1.38,
    paintId: 'grille',
    garagePartId: 'grille',
  });
  addHeadlights(ctx, chassis, 0.52, 1.35, 1.42);

  // Garage part 3: Oversized monster tires
  addWheelAxle(ctx, chassis, 1.05, 0.68, 0.98, 0.68, 0.52, true, 'tires');
  addWheelAxle(ctx, chassis, 1.05, 0.68, -0.98, 0.68, 0.52, false, 'tires');

  // 4 Garage bolts for bay 7
  addGarageBolts(ctx, chassis, [
    [-0.75, 1.32, 0.65],
    [0.75, 1.32, 0.65],
    [-0.75, 1.32, -0.65],
    [0.75, 1.32, -0.65],
  ]);

  const suspension = new THREE.Group();
  suspension.name = 'monster-suspension';
  chassis.add(suspension);
  ctx.joints.suspension = chassis;
}

function buildBigDumpTruck(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;
  addBox(ctx, chassis, 1.85, 0.5, 3.85, bank.steelDark, { y: 0.68 });
  addBox(ctx, chassis, 1.78, 0.72, 1.05, bank.yellow, { y: 1.25, z: 1.38, paintId: 'base' });
  addHeadlights(ctx, chassis, 0.68, 1.1, 1.94);
  addCab(ctx, chassis, { x: -0.35, y: 1.88, z: 1.25, w: 1.02, h: 0.92, d: 0.95, paintId: 'base' });
  addWheelAxle(ctx, chassis, 1.08, 0.58, 1.25, 0.58, 0.45, true);
  addWheelAxle(ctx, chassis, 1.08, 0.58, -0.65, 0.58, 0.48, false);
  addWheelAxle(ctx, chassis, 1.08, 0.58, -1.48, 0.58, 0.48, false);

  const bedPivot = new THREE.Group();
  bedPivot.name = 'big-dump-bed';
  bedPivot.position.set(0, 1.02, -1.72);
  chassis.add(bedPivot);
  ctx.joints.bed = bedPivot;

  addBox(ctx, bedPivot, 2.15, 0.16, 2.45, bank.yellow, { y: 0.08, z: 1.2, paintId: 'base' });
  addBox(ctx, bedPivot, 0.14, 0.95, 2.45, bank.yellow, { x: -1.0, y: 0.55, z: 1.2, paintId: 'base' });
  addBox(ctx, bedPivot, 0.14, 0.95, 2.45, bank.yellow, { x: 1.0, y: 0.55, z: 1.2, paintId: 'base' });
  addBox(ctx, bedPivot, 2.15, 0.95, 0.14, bank.yellow, { y: 0.55, z: 2.38, paintId: 'base' });
  addBox(ctx, bedPivot, 2.15, 0.1, 0.65, bank.yellow, { y: 1.05, z: 2.65, paintId: 'base' });
  ctx.attachmentAnchors.workTip = bedPivot;
}

function buildPaver(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;
  addTrackAssembly(ctx, chassis, 0.85, 0.36, -0.1, 2.25, 0.64, 0.36);
  addBox(ctx, chassis, 1.48, 0.52, 1.75, bank.yellow, { y: 0.88, z: 0.15, paintId: 'base' });
  addCab(ctx, chassis, { y: 1.45, z: -0.35, w: 1.25, h: 0.88, d: 0.9, openRops: true, paintId: 'base' });

  // Front asphalt hopper
  addBox(ctx, chassis, 1.65, 0.48, 0.95, bank.steelDark, { y: 0.92, z: 1.08 });

  // Rear heated screed plate
  const screed = new THREE.Group();
  screed.name = 'paver-screed';
  screed.position.set(0, 0.42, -1.25);
  chassis.add(screed);
  ctx.joints.screed = screed;

  addBox(ctx, screed, 2.15, 0.24, 0.52, bank.orange, { y: -0.1 });
  ctx.attachmentAnchors.workTip = screed;
}

function buildPileDriver(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;
  addTrackAssembly(ctx, chassis, 0.9, 0.4, -0.15, 2.45, 0.72, 0.4);
  addBox(ctx, chassis, 1.48, 0.58, 2.1, bank.yellow, { y: 0.95, z: -0.25, paintId: 'base' });
  addCab(ctx, chassis, { x: -0.22, y: 1.56, z: -0.45, w: 0.98, h: 0.92, d: 0.95, paintId: 'base' });

  // Vertical leader mast
  addBox(ctx, chassis, 0.36, 3.25, 0.36, bank.steelMid, { y: 2.15, z: 1.15 });
  addBox(ctx, chassis, 0.14, 2.45, 0.14, bank.steelDark, { x: -0.32, y: 1.75, z: 0.65, rx: 0.36 });
  addBox(ctx, chassis, 0.14, 2.45, 0.14, bank.steelDark, { x: 0.32, y: 1.75, z: 0.65, rx: 0.36 });

  // Sliding drop hammer
  const hammer = new THREE.Group();
  hammer.name = 'pile-hammer';
  hammer.position.set(0, 1.6, 1.15);
  chassis.add(hammer);
  ctx.joints.hammer = hammer;

  addBox(ctx, hammer, 0.52, 0.68, 0.52, bank.red);
  addCylinder(ctx, hammer, 0.22, 0.22, 0.32, 12, bank.steelDark, { y: -0.48 });
  ctx.attachmentAnchors.workTip = hammer;
}

export const TRUCK_BUILDERS: Record<TruckId, TruckBuilderFn> = {
  'front-loader': buildFrontLoader,
  'dump-truck': buildDumpTruck,
  bulldozer: buildBulldozer,
  'tow-truck': buildTowTruck,
  grader: buildGrader,
  crane: buildCrane,
  excavator: buildExcavator,
  'paint-truck': buildPaintTruck,
  roller: buildRoller,
  'cement-truck': buildCementTruck,
  'monster-truck': buildMonsterTruck,
  'big-dump-truck': buildBigDumpTruck,
  paver: buildPaver,
  'pile-driver': buildPileDriver,
};
