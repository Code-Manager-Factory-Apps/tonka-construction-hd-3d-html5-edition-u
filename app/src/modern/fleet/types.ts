import type * as THREE from 'three';

/** Canonical 0..13 truck order matching `source/work/game.js`. */
export const FLEET_ROSTER = [
  'front-loader',
  'dump-truck',
  'bulldozer',
  'tow-truck',
  'grader',
  'crane',
  'excavator',
  'paint-truck',
  'roller',
  'cement-truck',
  'monster-truck',
  'big-dump-truck',
  'paver',
  'pile-driver',
] as const;

export type TruckId = (typeof FLEET_ROSTER)[number];
export type VehicleId = TruckId | 'helicopter' | 'towed-car';

export interface VehicleMeta {
  readonly index: number;
  readonly id: VehicleId;
  readonly displayName: string;
  readonly locomotion: 'wheeled' | 'tracked' | 'air';
  readonly attachmentKind: string;
}

export const VEHICLE_CATALOG: Record<VehicleId, VehicleMeta> = {
  'front-loader': { index: 0, id: 'front-loader', displayName: 'Front Loader', locomotion: 'wheeled', attachmentKind: 'scoop' },
  'dump-truck': { index: 1, id: 'dump-truck', displayName: 'Dump Truck', locomotion: 'wheeled', attachmentKind: 'bed' },
  bulldozer: { index: 2, id: 'bulldozer', displayName: 'Bulldozer', locomotion: 'tracked', attachmentKind: 'blade' },
  'tow-truck': { index: 3, id: 'tow-truck', displayName: 'Tow Truck', locomotion: 'wheeled', attachmentKind: 'winch' },
  grader: { index: 4, id: 'grader', displayName: 'Grader', locomotion: 'wheeled', attachmentKind: 'moldboard' },
  crane: { index: 5, id: 'crane', displayName: 'Crane', locomotion: 'wheeled', attachmentKind: 'crane-cable' },
  excavator: { index: 6, id: 'excavator', displayName: 'Excavator', locomotion: 'tracked', attachmentKind: 'dig-arm' },
  'paint-truck': { index: 7, id: 'paint-truck', displayName: 'Paint Truck', locomotion: 'wheeled', attachmentKind: 'spray-boom' },
  roller: { index: 8, id: 'roller', displayName: 'Roller', locomotion: 'wheeled', attachmentKind: 'drum' },
  'cement-truck': { index: 9, id: 'cement-truck', displayName: 'Cement Truck', locomotion: 'wheeled', attachmentKind: 'mixer-drum' },
  'monster-truck': { index: 10, id: 'monster-truck', displayName: 'Monster Truck', locomotion: 'wheeled', attachmentKind: 'suspension' },
  'big-dump-truck': { index: 11, id: 'big-dump-truck', displayName: 'Big Dump Truck', locomotion: 'wheeled', attachmentKind: 'heavy-bed' },
  paver: { index: 12, id: 'paver', displayName: 'Paver', locomotion: 'tracked', attachmentKind: 'screed' },
  'pile-driver': { index: 13, id: 'pile-driver', displayName: 'Pile Driver', locomotion: 'tracked', attachmentKind: 'pile-hammer' },
  helicopter: { index: 14, id: 'helicopter', displayName: 'Helicopter', locomotion: 'air', attachmentKind: 'rotor-winch' },
  'towed-car': { index: 15, id: 'towed-car', displayName: 'Stranded Car', locomotion: 'wheeled', attachmentKind: 'tow-hook' },
};

/** Garage bay definitions matching `game.js` bays 7, 8, and 9. */
export interface GarageBayConfig {
  readonly bayId: 7 | 8 | 9;
  readonly truckId: TruckId;
  readonly partIds: readonly [string, string, string, string];
  readonly partLabels: readonly [string, string, string, string];
}

export const GARAGE_BAY_CONFIGS: Record<7 | 8 | 9, GarageBayConfig> = {
  7: {
    bayId: 7,
    truckId: 'monster-truck',
    partIds: ['body', 'roll-bar', 'grille', 'tires'],
    partLabels: ['Body', 'Roll bar', 'Grille', 'Tires'],
  },
  8: {
    bayId: 8,
    truckId: 'bulldozer',
    partIds: ['engine', 'roll-cage', 'tracks', 'blade'],
    partLabels: ['Engine', 'Roll cage', 'Tracks', 'Blade'],
  },
  9: {
    bayId: 9,
    truckId: 'grader',
    partIds: ['rear-wheels', 'cab', 'front-wheels', 'blade'],
    partLabels: ['Rear wheels', 'Cab', 'Front wheels', 'Blade'],
  },
};

export const GARAGE_PAINT_COLORS = [
  '#ec2923', // Red
  '#ff8e16', // Orange
  '#ffd900', // Tonka Yellow
  '#33d032', // Green
  '#0254e8', // Blue
  '#ad2bc5', // Purple
] as const;

export interface GarageStateInput {
  /** Which of the 4 bay part slots are fitted (by partId or index 0..3). */
  readonly fittedParts?: readonly string[];
  /** Which of the 4 bolts are tightened (indices 0..3). */
  readonly tightenedBolts?: readonly number[];
  /** Per-part paint hex overrides (keyed by partId or 'base'). */
  readonly partColors?: Readonly<Record<string, string>>;
  /** 0..1 soap suds level during car wash. */
  readonly sudsLevel?: number;
}

export interface CabInteriorInput {
  /** Steering wheel turn in radians (-0.7..0.7). */
  readonly steeringAngle?: number;
  /** 0..1 throttle / lever push. */
  readonly throttle?: number;
  /** Horn pressed pulse (vibrates steering hub). */
  readonly hornActive?: boolean;
}

export interface FleetUpdateInput {
  /** World-space position in meters. */
  readonly position?: { readonly x: number; readonly y: number; readonly z: number };
  /** Heading in radians around +Y. */
  readonly heading?: number;
  /** Forward/reverse speed in m/s (negative = reverse). */
  readonly speed?: number;
  /** Front-wheel steering angle in radians. */
  readonly steerAngle?: number;
  /** Whether the primary work attachment is actively running. */
  readonly working?: boolean;
  /** Normalized 0..1 (or cyclical) work progress from simulation. */
  readonly workProgress?: number;
  /** Elapsed simulation seconds for continuous spins (rotors, drums, beacons). */
  readonly elapsedSeconds?: number;
  /** Optional cab interior state (for first-person cab seat view). */
  readonly cab?: CabInteriorInput;
  /** Optional garage assembly / paint / wash state. */
  readonly garage?: GarageStateInput;
}

export interface CabInteriorRig {
  readonly group: THREE.Group;
  readonly steeringWheel: THREE.Object3D;
  readonly throttleLever: THREE.Object3D;
  readonly hornButton: THREE.Object3D;
  readonly seat: THREE.Object3D;
}

export interface VehicleRig {
  readonly id: VehicleId;
  readonly root: THREE.Group;
  readonly chassis: THREE.Group;
  readonly wheels: readonly THREE.Object3D[];
  readonly steeringKnuckles: readonly THREE.Object3D[];
  readonly trackSprockets: readonly THREE.Object3D[];
  readonly joints: Readonly<Record<string, THREE.Object3D>>;
  readonly attachmentAnchors: Readonly<Record<string, THREE.Object3D>>;
  readonly cabInterior: CabInteriorRig;
  readonly garageParts: ReadonlyMap<string, readonly THREE.Object3D[]>;
  readonly garageBolts: readonly THREE.Object3D[];
  readonly paintableMeshes: ReadonlyMap<string, readonly THREE.Mesh[]>;
  readonly sudsOverlay: THREE.Group;
  /** Internal runtime state for incremental wheel spin. */
  readonly _runtime: {
    wheelSpinRad: number;
    drumSpinRad: number;
    rotorSpinRad: number;
    lastElapsedSeconds: number | null;
  };
  dispose(): void;
}
