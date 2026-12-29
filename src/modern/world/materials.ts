import * as THREE from 'three';
import type { ResourceRegistry } from './types.ts';

export function createResourceRegistry(): ResourceRegistry {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  let disposedCount = 0;

  return {
    trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
      geometries.add(geometry);
      return geometry;
    },
    trackMaterial<T extends THREE.Material>(material: T): T {
      materials.add(material);
      return material;
    },
    trackTexture<T extends THREE.Texture>(texture: T): T {
      textures.add(texture);
      return texture;
    },
    get geometryCount() {
      return geometries.size;
    },
    get materialCount() {
      return materials.size;
    },
    get textureCount() {
      return textures.size;
    },
    get disposedCount() {
      return disposedCount;
    },
    disposeAll(): number {
      let count = 0;
      for (const geo of geometries) {
        geo.dispose();
        count += 1;
      }
      for (const mat of materials) {
        mat.dispose();
        count += 1;
      }
      for (const tex of textures) {
        tex.dispose();
        count += 1;
      }
      geometries.clear();
      materials.clear();
      textures.clear();
      disposedCount += count;
      return count;
    },
  };
}

export interface StandardMaterialOptions {
  color: string | number;
  roughness?: number;
  metalness?: number;
  emissive?: string | number;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  map?: THREE.Texture | null;
}

export function createStandardMaterial(
  registry: ResourceRegistry,
  opts: StandardMaterialOptions
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: opts.color,
    roughness: opts.roughness ?? 0.78,
    metalness: opts.metalness ?? 0.08,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    map: opts.map ?? null,
  });
  return registry.trackMaterial(mat);
}

export function createSignTexture(
  registry: ResourceRegistry,
  title: string,
  subtitle: string,
  bgColor: string,
  accentColor = '#ffe49e'
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  ctx.fillStyle = '#fff9df';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 48px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, canvas.width / 2, subtitle ? 102 : 128, canvas.width - 56);

  if (subtitle) {
    ctx.fillStyle = '#ffefbe';
    ctx.font = '600 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(subtitle, canvas.width / 2, 166, canvas.width - 64);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return registry.trackTexture(texture);
}

export function createBoxMesh(
  registry: ResourceRegistry,
  width: number,
  height: number,
  depth: number,
  material: THREE.Material,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const geo = registry.trackGeometry(new THREE.BoxGeometry(width, height, depth));
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

export function createCylinderMesh(
  registry: ResourceRegistry,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  radialSegments: number,
  material: THREE.Material,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const geo = registry.trackGeometry(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments)
  );
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

export function createSphereMesh(
  registry: ResourceRegistry,
  radius: number,
  widthSegments: number,
  heightSegments: number,
  material: THREE.Material,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const geo = registry.trackGeometry(
    new THREE.SphereGeometry(radius, widthSegments, heightSegments)
  );
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

export function createPlaneMesh(
  registry: ResourceRegistry,
  width: number,
  height: number,
  material: THREE.Material,
  receiveShadow = true
): THREE.Mesh {
  const geo = registry.trackGeometry(new THREE.PlaneGeometry(width, height));
  const mesh = new THREE.Mesh(geo, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

/** Shared Tonka-authentic PBR palette constants. */
export const TONKA_PALETTE = {
  tonkaYellow: '#f5bb18',
  tonkaAmber: '#d98c12',
  darkSteel: '#242d32',
  warmConcrete: '#cbc4b4',
  asphalt: '#363c42',
  dirtRoad: '#c8b184',
  grassLight: '#8eaa55',
  grassDark: '#738f44',
  quarryRed: '#a84e32',
  quarryCoal: '#2b2f35',
  quarryStone: '#867e72',
  goldOre: '#ffd238',
  snow: '#eff6fc',
  ice: '#9cc8db',
  sand: '#dfb673',
  canyon: '#b7673f',
  water: '#4ea7cf',
  wood: '#6b4a31',
} as const;
