import { updateVehicleRig } from './animator.ts';
import { buildHelicopter, buildTowedCar } from './auxVehicles.ts';
import { createRigContext, finalizeRig } from './geometryHelpers.ts';
import { createMaterialBank } from './materials.ts';
import { TRUCK_BUILDERS } from './truckBuilders.ts';
import { FLEET_ROSTER, type TruckId, type VehicleId, type VehicleRig } from './types.ts';

export * from './types.ts';
export { updateVehicleRig };

export interface CreateVehicleOptions {
  /** Optional custom paint hex for towed-car or initial base color. */
  readonly color?: number | string;
}

export function createVehicleRig(id: VehicleId, options: CreateVehicleOptions = {}): VehicleRig {
  const bank = createMaterialBank();
  const ctx = createRigContext(id, bank);

  if (id === 'helicopter') {
    buildHelicopter(ctx);
  } else if (id === 'towed-car') {
    buildTowedCar(ctx, options.color);
  } else {
    const builder = TRUCK_BUILDERS[id as TruckId];
    if (!builder) {
      throw new Error(`Unknown vehicle id: ${String(id)}`);
    }
    builder(ctx);
  }

  return finalizeRig(ctx);
}

export function createHelicopterRig(): VehicleRig {
  return createVehicleRig('helicopter');
}

export function createTowedCarRig(color?: number | string): VehicleRig {
  return createVehicleRig('towed-car', { color });
}

export function createAllFleetRigs(): Record<TruckId, VehicleRig> {
  const out = {} as Record<TruckId, VehicleRig>;
  for (const id of FLEET_ROSTER) {
    out[id] = createVehicleRig(id);
  }
  return out;
}
