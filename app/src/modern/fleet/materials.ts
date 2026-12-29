import * as THREE from 'three';

/** Shared Tonka PBR material palette. */
export const PALETTE = {
  tonkaYellow: 0xf7b500,
  tonkaOrange: 0xf06d18,
  tonkaRed: 0xd92920,
  steelDark: 0x262b31,
  steelMid: 0x58626e,
  steelLight: 0x9aa6b2,
  chrome: 0xdbe3ec,
  rubber: 0x1b1d20,
  cabGlass: 0x7cb9e8,
  cabInterior: 0x22262b,
  beaconAmber: 0xffa600,
  headlight: 0xfff3c4,
  taillight: 0xe62e25,
  sudsWhite: 0xf2fbff,
  asphalt: 0x2b2d30,
  boltSteel: 0xc2ccd6,
  boltTight: 0x7ce86b,
} as const;

export interface MaterialBank {
  readonly yellow: THREE.MeshStandardMaterial;
  readonly orange: THREE.MeshStandardMaterial;
  readonly red: THREE.MeshStandardMaterial;
  readonly steelDark: THREE.MeshStandardMaterial;
  readonly steelMid: THREE.MeshStandardMaterial;
  readonly steelLight: THREE.MeshStandardMaterial;
  readonly chrome: THREE.MeshStandardMaterial;
  readonly rubber: THREE.MeshStandardMaterial;
  readonly glass: THREE.MeshStandardMaterial;
  readonly interior: THREE.MeshStandardMaterial;
  readonly beacon: THREE.MeshStandardMaterial;
  readonly headlight: THREE.MeshStandardMaterial;
  readonly taillight: THREE.MeshStandardMaterial;
  readonly suds: THREE.MeshStandardMaterial;
  readonly boltLoose: THREE.MeshStandardMaterial;
  readonly boltTight: THREE.MeshStandardMaterial;
  /** Cloneable paint material for garage-paintable parts. */
  createPaintable(hex?: number | string): THREE.MeshStandardMaterial;
  track(resource: THREE.Material | THREE.BufferGeometry): void;
  disposeAll(): void;
}

export function createMaterialBank(): MaterialBank {
  const trackedMaterials: THREE.Material[] = [];
  const trackedGeometries: THREE.BufferGeometry[] = [];

  const std = (
    color: number,
    roughness: number,
    metalness: number,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {},
  ): THREE.MeshStandardMaterial => {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      ...extra,
    });
    trackedMaterials.push(mat);
    return mat;
  };

  const bank: MaterialBank = {
    yellow: std(PALETTE.tonkaYellow, 0.35, 0.25),
    orange: std(PALETTE.tonkaOrange, 0.38, 0.2),
    red: std(PALETTE.tonkaRed, 0.36, 0.2),
    steelDark: std(PALETTE.steelDark, 0.55, 0.72),
    steelMid: std(PALETTE.steelMid, 0.45, 0.75),
    steelLight: std(PALETTE.steelLight, 0.35, 0.8),
    chrome: std(PALETTE.chrome, 0.18, 0.95),
    rubber: std(PALETTE.rubber, 0.88, 0.05),
    glass: std(PALETTE.cabGlass, 0.12, 0.1, {
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
    interior: std(PALETTE.cabInterior, 0.75, 0.1),
    beacon: std(PALETTE.beaconAmber, 0.25, 0.1, {
      emissive: PALETTE.beaconAmber,
      emissiveIntensity: 0.45,
    }),
    headlight: std(PALETTE.headlight, 0.2, 0.1, {
      emissive: PALETTE.headlight,
      emissiveIntensity: 0.6,
    }),
    taillight: std(PALETTE.taillight, 0.3, 0.1, {
      emissive: PALETTE.taillight,
      emissiveIntensity: 0.35,
    }),
    suds: std(PALETTE.sudsWhite, 0.35, 0.02, {
      transparent: true,
      opacity: 0.82,
    }),
    boltLoose: std(PALETTE.boltSteel, 0.35, 0.85),
    boltTight: std(PALETTE.boltTight, 0.3, 0.6),
    createPaintable(hex: number | string = PALETTE.tonkaYellow) {
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.34,
        metalness: 0.25,
      });
      trackedMaterials.push(mat);
      return mat;
    },
    track(resource) {
      if ('isMaterial' in resource && resource.isMaterial) {
        trackedMaterials.push(resource as THREE.Material);
      } else {
        trackedGeometries.push(resource as THREE.BufferGeometry);
      }
    },
    disposeAll() {
      for (const g of trackedGeometries) g.dispose();
      for (const m of trackedMaterials) m.dispose();
      trackedGeometries.length = 0;
      trackedMaterials.length = 0;
    },
  };

  return bank;
}
