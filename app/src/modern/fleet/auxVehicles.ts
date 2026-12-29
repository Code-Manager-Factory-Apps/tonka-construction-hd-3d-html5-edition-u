import * as THREE from 'three';
import {
  addBox,
  addCabInterior,
  addCylinder,
  addHeadlights,
  addWheelAxle,
  type RigBuilderContext,
} from './geometryHelpers.ts';

export function buildHelicopter(ctx: RigBuilderContext): void {
  const { chassis, bank } = ctx;

  // Fuselage
  addBox(ctx, chassis, 1.35, 1.05, 2.55, bank.yellow, { y: 1.45, paintId: 'base' });
  addBox(ctx, chassis, 1.25, 0.72, 0.92, bank.glass, { y: 1.48, z: 1.42 });
  addCabInterior(ctx, chassis, 0, 1.35, 0.95);

  // Landing skids
  for (const sx of [-0.72, 0.72]) {
    addBox(ctx, chassis, 0.1, 0.08, 2.85, bank.steelDark, { x: sx, y: 0.42, z: 0.15 });
    addBox(ctx, chassis, 0.08, 0.58, 0.08, bank.steelMid, { x: sx, y: 0.72, z: 0.78 });
    addBox(ctx, chassis, 0.08, 0.58, 0.08, bank.steelMid, { x: sx, y: 0.72, z: -0.58 });
  }

  // Tail boom + vertical stabilizer
  addBox(ctx, chassis, 0.36, 0.38, 2.45, bank.yellow, { y: 1.58, z: -2.25, paintId: 'base' });
  addBox(ctx, chassis, 0.12, 0.88, 0.45, bank.orange, { y: 1.92, z: -3.35 });

  // Main rotor
  const mainRotor = new THREE.Group();
  mainRotor.name = 'main-rotor';
  mainRotor.position.set(0, 2.15, 0.1);
  chassis.add(mainRotor);
  ctx.joints.mainRotor = mainRotor;

  addCylinder(ctx, mainRotor, 0.12, 0.14, 0.25, 10, bank.steelDark);
  addBox(ctx, mainRotor, 4.8, 0.04, 0.22, bank.steelDark, { y: 0.1 });
  addBox(ctx, mainRotor, 0.22, 0.04, 4.8, bank.steelDark, { y: 0.1 });

  // Tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.name = 'tail-rotor';
  tailRotor.position.set(0.22, 1.85, -3.38);
  chassis.add(tailRotor);
  ctx.joints.tailRotor = tailRotor;

  addBox(ctx, tailRotor, 0.04, 1.05, 0.12, bank.steelDark);
  addBox(ctx, tailRotor, 0.04, 0.12, 1.05, bank.steelDark);

  // Rescue / cargo winch cable
  const cable = new THREE.Group();
  cable.name = 'heli-cable';
  cable.position.set(0, 0.92, 0.35);
  chassis.add(cable);
  ctx.joints.cable = cable;

  addCylinder(ctx, cable, 0.02, 0.02, 1.1, 8, bank.chrome, { y: -0.55 });
  const hook = addBox(ctx, cable, 0.16, 0.18, 0.16, bank.red, { y: -1.12 });
  ctx.attachmentAnchors.workTip = hook;
}

export function buildTowedCar(ctx: RigBuilderContext, bodyColor: number | string = 0x2f74d0): void {
  const { chassis, bank } = ctx;
  const carPaint = bank.createPaintable(bodyColor);

  // Lower car body
  addBox(ctx, chassis, 1.48, 0.52, 2.85, carPaint, { y: 0.58, paintId: 'base' });
  // Cabin greenhouse
  addBox(ctx, chassis, 1.24, 0.48, 1.38, carPaint, { y: 1.05, z: -0.1, paintId: 'base' });
  addBox(ctx, chassis, 1.14, 0.36, 0.05, bank.glass, { y: 1.04, z: 0.58 });
  addBox(ctx, chassis, 1.14, 0.36, 0.05, bank.glass, { y: 1.04, z: -0.78 });
  addCabInterior(ctx, chassis, 0, 0.78, 0.05);

  // Bumpers & lights
  addBox(ctx, chassis, 1.54, 0.18, 0.16, bank.chrome, { y: 0.42, z: 1.46 });
  addBox(ctx, chassis, 1.54, 0.18, 0.16, bank.chrome, { y: 0.42, z: -1.46 });
  addHeadlights(ctx, chassis, 0.5, 0.62, 1.44);

  // 4 rolling wheels
  addWheelAxle(ctx, chassis, 0.76, 0.34, 0.92, 0.34, 0.22, true);
  addWheelAxle(ctx, chassis, 0.76, 0.34, -0.92, 0.34, 0.22, false);

  // Front tow-hook anchor
  const towHook = addBox(ctx, chassis, 0.16, 0.12, 0.18, bank.steelMid, { y: 0.34, z: 1.56 });
  ctx.attachmentAnchors.towHook = towHook;
}
