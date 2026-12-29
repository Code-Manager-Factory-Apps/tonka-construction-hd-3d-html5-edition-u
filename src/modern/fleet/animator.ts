import * as THREE from 'three';
import type { FleetUpdateInput, VehicleRig } from './types.ts';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/** Smooth triangle wave 0 -> 1 -> 0 over [0, 1]. */
function pingPong(t: number): number {
  const p = ((t % 1) + 1) % 1;
  return p < 0.5 ? p * 2 : (1 - p) * 2;
}

export function updateVehicleRig(rig: VehicleRig, input: FleetUpdateInput): void {
  if (input.position) {
    rig.root.position.set(input.position.x, input.position.y, input.position.z);
  }
  if (input.heading !== undefined) {
    rig.root.rotation.y = input.heading;
  }

  const elapsed = input.elapsedSeconds ?? 0;
  const dt =
    rig._runtime.lastElapsedSeconds === null
      ? 0
      : Math.max(0, Math.min(0.1, elapsed - rig._runtime.lastElapsedSeconds));
  rig._runtime.lastElapsedSeconds = elapsed;

  const speed = input.speed ?? 0;
  const wheelDelta = speed * dt * 2.1;
  rig._runtime.wheelSpinRad += wheelDelta;

  for (const wheel of rig.wheels) {
    wheel.rotation.x = rig._runtime.wheelSpinRad;
  }
  for (const sprocket of rig.trackSprockets) {
    sprocket.rotation.x = rig._runtime.wheelSpinRad * 1.4;
  }

  const steer = input.steerAngle ?? 0;
  for (const knuckle of rig.steeringKnuckles) {
    knuckle.rotation.y = steer;
  }

  updateAttachments(rig, input, dt);
  updateCabInterior(rig, input, elapsed);
  updateGarageState(rig, input);
}

function updateAttachments(rig: VehicleRig, input: FleetUpdateInput, dt: number): void {
  const working = input.working ?? false;
  const p = clamp01(input.workProgress ?? 0);
  const wave = working ? pingPong(p) : 0;
  const { joints } = rig;

  switch (rig.id) {
    case 'front-loader': {
      if (joints.arm) joints.arm.rotation.x = -0.78 * wave;
      if (joints.bucket) joints.bucket.rotation.x = working ? (p < 0.5 ? -0.35 : 0.65) : 0;
      break;
    }
    case 'dump-truck':
    case 'big-dump-truck': {
      if (joints.bed) joints.bed.rotation.x = -0.75 * wave;
      break;
    }
    case 'bulldozer': {
      if (joints.blade) {
        joints.blade.position.y = 0.55 + (working ? Math.sin(p * Math.PI * 2) * 0.22 : 0);
        joints.blade.rotation.x = working ? -0.18 * wave : 0;
      }
      break;
    }
    case 'tow-truck': {
      if (joints.boom) joints.boom.rotation.x = -0.28 * wave;
      if (joints.cable) joints.cable.position.y = 0.68 - 0.55 * wave;
      break;
    }
    case 'grader': {
      if (joints.blade) {
        joints.blade.position.y = working ? 0.36 : 0.52;
        joints.blade.rotation.y = working ? Math.sin(p * Math.PI * 2) * 0.38 : 0;
      }
      break;
    }
    case 'crane': {
      if (joints.turret) joints.turret.rotation.y = working ? Math.sin(p * Math.PI * 2) * 0.85 : 0;
      if (joints.boom) joints.boom.rotation.x = working ? -0.22 * wave : 0;
      if (joints.cableLine) {
        const ext = 1 + 0.9 * wave;
        joints.cableLine.scale.y = ext;
        joints.cableLine.position.y = -0.7 * ext;
      }
      if (joints.hook) {
        joints.hook.position.y = -1.42 * (1 + 0.9 * wave);
      }
      break;
    }
    case 'excavator': {
      if (joints.turret) joints.turret.rotation.y = working ? Math.sin(p * Math.PI * 2) * 0.75 : 0;
      if (joints.boom) joints.boom.rotation.x = 0.38 * wave;
      if (joints.stick) joints.stick.rotation.x = -0.55 * wave;
      if (joints.bucket) joints.bucket.rotation.x = 0.85 * wave;
      break;
    }
    case 'paint-truck': {
      if (joints.sprayBoom) joints.sprayBoom.rotation.y = working ? Math.sin(p * Math.PI * 4) * 0.55 : 0;
      break;
    }
    case 'roller': {
      if (joints.drum) {
        const drumSpeed = (input.speed ?? 0) * 2.2 + (working ? 3.5 : 0);
        rig._runtime.drumSpinRad += drumSpeed * dt;
        joints.drum.rotation.x = rig._runtime.drumSpinRad;
      }
      break;
    }
    case 'cement-truck': {
      if (joints.drum) {
        rig._runtime.drumSpinRad += (working ? 4.2 : 1.1) * dt;
        joints.drum.rotation.z = rig._runtime.drumSpinRad;
      }
      if (joints.chute) joints.chute.rotation.x = working ? 0.35 : 0;
      break;
    }
    case 'monster-truck': {
      if (joints.suspension) {
        joints.suspension.position.y = working ? Math.abs(Math.sin(p * Math.PI * 4)) * 0.28 : 0;
      }
      break;
    }
    case 'paver': {
      if (joints.screed) joints.screed.position.y = working ? 0.26 : 0.42;
      break;
    }
    case 'pile-driver': {
      if (joints.hammer) {
        // Slow lift (0..0.78), rapid drop (0.78..1.0)
        const lift = p < 0.78 ? p / 0.78 : Math.max(0, 1 - (p - 0.78) / 0.14);
        joints.hammer.position.y = working ? 1.15 + lift * 2.15 : 1.6;
      }
      break;
    }
    case 'helicopter': {
      const rotorRate = working ? 18 : 9;
      rig._runtime.rotorSpinRad += rotorRate * dt;
      if (joints.mainRotor) joints.mainRotor.rotation.y = rig._runtime.rotorSpinRad;
      if (joints.tailRotor) joints.tailRotor.rotation.x = rig._runtime.rotorSpinRad * 1.8;
      if (joints.cable) joints.cable.position.y = 0.92 - 0.85 * wave;
      break;
    }
    case 'towed-car':
      break;
  }
}

function updateCabInterior(rig: VehicleRig, input: FleetUpdateInput, elapsed: number): void {
  const { cabInterior } = rig;
  const steer = input.cab?.steeringAngle ?? input.steerAngle ?? 0;
  cabInterior.steeringWheel.rotation.y = steer * 1.8;

  const throttle = input.cab?.throttle ?? (input.working ? 0.75 : Math.min(1, Math.abs(input.speed ?? 0) * 0.2));
  cabInterior.throttleLever.rotation.x = -0.45 * clamp01(throttle);

  const horn = input.cab?.hornActive ?? false;
  cabInterior.hornButton.position.y = horn ? 0.002 + Math.sin(elapsed * 45) * 0.004 : 0.01;
}

function updateGarageState(rig: VehicleRig, input: FleetUpdateInput): void {
  const garage = input.garage;
  if (!garage) return;

  if (garage.fittedParts) {
    const fittedSet = new Set(garage.fittedParts);
    for (const [partId, objects] of rig.garageParts.entries()) {
      const visible = fittedSet.has(partId);
      for (const obj of objects) {
        obj.visible = visible;
      }
    }
  }

  if (garage.tightenedBolts) {
    const tightSet = new Set(garage.tightenedBolts);
    for (let i = 0; i < rig.garageBolts.length; i++) {
      const bolt = rig.garageBolts[i];
      const tight = tightSet.has(i);
      bolt.rotation.x = tight ? Math.PI * 0.75 : 0;
      bolt.scale.setScalar(tight ? 0.85 : 1.15);
      bolt.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat?.color) {
            mat.color.setHex(tight ? 0x7ce86b : 0xc2ccd6);
          }
        }
      });
    }
  }

  if (garage.partColors) {
    for (const [partId, hex] of Object.entries(garage.partColors)) {
      const meshes = rig.paintableMeshes.get(partId);
      if (!meshes) continue;
      for (const mesh of meshes) {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat?.color) {
          mat.color.set(hex);
        }
      }
    }
  }

  if (garage.sudsLevel !== undefined) {
    const suds = clamp01(garage.sudsLevel);
    rig.sudsOverlay.visible = suds > 0.02;
    rig.sudsOverlay.scale.setScalar(0.65 + suds * 0.45);
  }
}
