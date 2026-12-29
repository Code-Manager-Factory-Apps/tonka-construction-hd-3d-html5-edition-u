import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as THREE from 'three';
import {
  FLEET_ROSTER,
  GARAGE_BAY_CONFIGS,
  GARAGE_PAINT_COLORS,
  VEHICLE_CATALOG,
  createAllFleetRigs,
  createHelicopterRig,
  createTowedCarRig,
  createVehicleRig,
  updateVehicleRig,
} from '../../src/modern/fleet/index.ts';

function countMeshes(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) count++;
  });
  return count;
}

describe('Slice 8 — Articulated 3D Fleet', () => {
  it('builds all 14 Tonka trucks, helicopter, and towed car with multipart PBR geometry and cab interiors', () => {
    assert.equal(FLEET_ROSTER.length, 14);
    const fleet = createAllFleetRigs();

    for (const id of FLEET_ROSTER) {
      const rig = fleet[id];
      assert.ok(rig, `Missing rig for ${id}`);
      assert.equal(rig.id, id);
      assert.ok(countMeshes(rig.root) >= 8, `${id} should be multipart (>= 8 meshes)`);
      assert.ok(rig.cabInterior.steeringWheel, `${id} missing cab steering wheel`);
      assert.ok(rig.cabInterior.throttleLever, `${id} missing cab throttle lever`);
      assert.ok(rig.cabInterior.hornButton, `${id} missing cab horn button`);

      const meta = VEHICLE_CATALOG[id];
      if (id === 'roller') {
        assert.ok(rig.wheels.length >= 2, 'roller should have >= 2 rear wheels');
        assert.ok(rig.joints.drum, 'roller should have front compactor drum');
      } else if (meta.locomotion === 'wheeled') {
        assert.ok(rig.wheels.length >= 4, `${id} should have >= 4 wheels`);
      } else if (meta.locomotion === 'tracked') {
        assert.ok(rig.trackSprockets.length >= 4, `${id} should have track sprockets`);
      }
      rig.dispose();
    }

    const heli = createHelicopterRig();
    assert.equal(heli.id, 'helicopter');
    assert.ok(heli.joints.mainRotor, 'Helicopter missing mainRotor');
    assert.ok(heli.joints.tailRotor, 'Helicopter missing tailRotor');
    assert.ok(heli.joints.cable, 'Helicopter missing winch cable');
    heli.dispose();

    const car = createTowedCarRig('#e63946');
    assert.equal(car.id, 'towed-car');
    assert.equal(car.wheels.length, 4);
    assert.ok(car.attachmentAnchors.towHook, 'Towed car missing towHook anchor');
    car.dispose();
  });

  it('animates wheels, tracks, steering knuckles, and cab interior in motion', () => {
    const loader = createVehicleRig('front-loader');
    updateVehicleRig(loader, {
      position: { x: 2, y: 0, z: -3 },
      heading: 0.5,
      speed: 4,
      steerAngle: 0.35,
      elapsedSeconds: 0.0,
      cab: { steeringAngle: 0.35, throttle: 0.8, hornActive: true },
    });
    updateVehicleRig(loader, {
      position: { x: 2.4, y: 0, z: -3.2 },
      heading: 0.55,
      speed: 4,
      steerAngle: 0.35,
      elapsedSeconds: 0.1,
      cab: { steeringAngle: 0.35, throttle: 0.8, hornActive: true },
    });

    assert.equal(loader.root.position.x, 2.4);
    assert.equal(loader.root.rotation.y, 0.55);
    assert.notEqual(loader.wheels[0].rotation.x, 0);
    assert.equal(loader.steeringKnuckles[0].rotation.y, 0.35);
    assert.notEqual(loader.cabInterior.steeringWheel.rotation.y, 0);
    assert.ok(loader.cabInterior.throttleLever.rotation.x < 0);
    loader.dispose();

    const dozer = createVehicleRig('bulldozer');
    updateVehicleRig(dozer, { speed: 3, elapsedSeconds: 0 });
    updateVehicleRig(dozer, { speed: 3, elapsedSeconds: 0.1 });
    assert.notEqual(dozer.trackSprockets[0].rotation.x, 0);
    dozer.dispose();
  });

  it('animates every working attachment including crane cable, scoop, drum, and pile driver', () => {
    // 1. Crane cable + turret + boom
    const crane = createVehicleRig('crane');
    updateVehicleRig(crane, { working: true, workProgress: 0, elapsedSeconds: 0 });
    const hookTopY = crane.joints.hook.position.y;
    const cableTopScale = crane.joints.cableLine.scale.y;
    updateVehicleRig(crane, { working: true, workProgress: 0.5, elapsedSeconds: 0.5 });
    assert.ok(crane.joints.hook.position.y < hookTopY, 'Crane hook should lower at workProgress=0.5');
    assert.ok(crane.joints.cableLine.scale.y > cableTopScale, 'Crane cable should extend');
    crane.dispose();

    // 2. Front loader scoop & arm
    const loader = createVehicleRig('front-loader');
    updateVehicleRig(loader, { working: true, workProgress: 0, elapsedSeconds: 0 });
    const armRest = loader.joints.arm.rotation.x;
    updateVehicleRig(loader, { working: true, workProgress: 0.5, elapsedSeconds: 0.5 });
    assert.notEqual(loader.joints.arm.rotation.x, armRest);
    assert.notEqual(loader.joints.bucket.rotation.x, 0);
    loader.dispose();

    // 3. Cement truck drum & Roller drum
    const cement = createVehicleRig('cement-truck');
    updateVehicleRig(cement, { working: true, workProgress: 0.2, elapsedSeconds: 0 });
    updateVehicleRig(cement, { working: true, workProgress: 0.5, elapsedSeconds: 0.1 });
    assert.notEqual(cement.joints.drum.rotation.z, 0);
    assert.ok(cement.joints.chute.rotation.x > 0);
    cement.dispose();

    const roller = createVehicleRig('roller');
    updateVehicleRig(roller, { working: true, speed: 2, elapsedSeconds: 0 });
    updateVehicleRig(roller, { working: true, speed: 2, elapsedSeconds: 0.1 });
    assert.notEqual(roller.joints.drum.rotation.x, 0);
    roller.dispose();

    // 4. Pile driver hammer lift & drop
    const pile = createVehicleRig('pile-driver');
    updateVehicleRig(pile, { working: true, workProgress: 0.05, elapsedSeconds: 0 });
    const lowY = pile.joints.hammer.position.y;
    updateVehicleRig(pile, { working: true, workProgress: 0.75, elapsedSeconds: 0.5 });
    const peakY = pile.joints.hammer.position.y;
    updateVehicleRig(pile, { working: true, workProgress: 0.98, elapsedSeconds: 0.8 });
    const droppedY = pile.joints.hammer.position.y;
    assert.ok(peakY > lowY + 1.0, 'Pile driver hammer should lift toward top of mast');
    assert.ok(droppedY < peakY - 1.0, 'Pile driver hammer should drop onto pile');
    pile.dispose();

    // 5. Remaining articulated attachments
    for (const id of [
      'dump-truck',
      'big-dump-truck',
      'bulldozer',
      'tow-truck',
      'grader',
      'excavator',
      'paint-truck',
      'monster-truck',
      'paver',
      'helicopter',
    ] as const) {
      const rig = createVehicleRig(id);
      updateVehicleRig(rig, { working: true, workProgress: 0.1, elapsedSeconds: 0 });
      updateVehicleRig(rig, { working: true, workProgress: 0.45, elapsedSeconds: 0.1 });
      assert.ok(Object.keys(rig.joints).length >= 1, `${id} should expose articulated joints`);
      rig.dispose();
    }
  });

  it('reflects Garage fitted parts, tightened bolts, paint colors, and wash suds', () => {
    for (const bayId of [7, 8, 9] as const) {
      const cfg = GARAGE_BAY_CONFIGS[bayId];
      const rig = createVehicleRig(cfg.truckId);

      const paintTargetPart = bayId === 9 ? cfg.partIds[1] : cfg.partIds[0];

      // Fit only first 2 parts, tighten bolt 0 & 2, paint target part red, suds 0.8
      updateVehicleRig(rig, {
        garage: {
          fittedParts: [cfg.partIds[0], cfg.partIds[1]],
          tightenedBolts: [0, 2],
          partColors: { [paintTargetPart]: GARAGE_PAINT_COLORS[0] },
          sudsLevel: 0.8,
        },
      });

      for (const obj of rig.garageParts.get(cfg.partIds[0]) ?? []) {
        assert.equal(obj.visible, true);
      }
      for (const obj of rig.garageParts.get(cfg.partIds[2]) ?? []) {
        assert.equal(obj.visible, false);
      }

      assert.equal(rig.garageBolts.length, 4);
      assert.notEqual(rig.garageBolts[0].rotation.x, 0);
      assert.equal(rig.garageBolts[1].rotation.x, 0);

      const painted = rig.paintableMeshes.get(paintTargetPart) ?? [];
      assert.ok(painted.length >= 1, `Bay ${bayId} paint target should be paintable`);
      const mat = painted[0].material as THREE.MeshStandardMaterial;
      assert.equal(mat.color.getHexString(), GARAGE_PAINT_COLORS[0].slice(1));

      assert.equal(rig.sudsOverlay.visible, true);
      rig.dispose();
    }
  });
});
