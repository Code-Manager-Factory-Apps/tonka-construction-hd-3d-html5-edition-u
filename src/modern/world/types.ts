import type * as THREE from 'three';
import type { GameSnapshot, RendererMountOptions, SceneId, TargetId, Vec3, WorldRenderer } from '../../contracts.ts';

/** All ten labeled destinations including Master Builder award presentation. */
export type DestinationId = SceneId | 'master-award';

export type CameraMode = 'follow' | 'orbit' | 'overview';

export interface CameraConfig {
  mode: CameraMode;
  distance: number;
  minDistance: number;
  maxDistance: number;
  yaw: number;
  pitch: number;
  target: Vec3;
}

export interface WorldTargetMeta {
  readonly id: string;
  readonly kind: 'sign' | 'work-target' | 'crane-payload' | 'crane-socket' | 'portal';
  readonly label: string;
  readonly targetId?: TargetId;
  readonly destination?: DestinationId;
  readonly socketIndex?: number;
  readonly payloadKey?: string;
  readonly active: boolean;
  readonly mesh: THREE.Object3D;
  readonly position: Vec3;
}

export type PickResult =
  | { kind: 'sign'; targetId: TargetId; label: string; point: Vec3 }
  | { kind: 'portal'; destination: DestinationId; label: string; point: Vec3 }
  | { kind: 'work-target'; id: string; label: string; point: Vec3 }
  | { kind: 'crane-payload'; id: string; payloadKey: string; socketIndex: number; point: Vec3 }
  | { kind: 'crane-socket'; id: string; socketIndex: number; payloadKey: string; point: Vec3 }
  | { kind: 'ground'; point: Vec3 }
  | null;

export interface QuarryDetail {
  readonly piles: readonly [number, number, number];
  readonly rockHits: number;
  readonly goldCollected: boolean;
  readonly caveHits: number;
  readonly cargo: string;
}

export interface RoadDetail {
  readonly stage: number;
  readonly step: number;
}

export interface CityBuildDetail {
  readonly phase: number;
  readonly placed: readonly number[];
  readonly craneLoad: number | null;
  readonly towerSkin: number;
}

export interface GarageDetail {
  readonly bayId: number;
  readonly fittedParts: number;
  readonly tightenedBolts: number;
  readonly paintIndex: number | null;
  readonly washActive: boolean;
}

export interface MasterAwardDetail {
  readonly active: boolean;
  readonly builderName: string;
  readonly earnedCount: number;
}

export interface WorldDetailState {
  readonly quarry?: Partial<QuarryDetail>;
  readonly mountain?: Partial<RoadDetail>;
  readonly desert?: Partial<RoadDetail>;
  readonly park?: Partial<CityBuildDetail>;
  readonly castle?: Partial<CityBuildDetail>;
  readonly skyscraper?: Partial<CityBuildDetail>;
  readonly garage?: Partial<GarageDetail>;
  readonly masterAward?: Partial<MasterAwardDetail>;
}

/** Optional composition hook for the 3D fleet module. */
export interface FleetAdapter {
  mount?(root: THREE.Group): void;
  update(snapshot: GameSnapshot, detail: WorldDetailState): void;
  dispose(): void;
}

/** Optional composition hook for the 3D particle/effects module. */
export interface EffectsAdapter {
  mount?(root: THREE.Group): void;
  update(snapshot: GameSnapshot, detail: WorldDetailState): void;
  dispose(): void;
}

export interface WebGLRendererLike {
  domElement: HTMLElement;
  shadowMap: { enabled: boolean; type: THREE.ShadowMapType };
  outputColorSpace: string;
  toneMapping: THREE.ToneMapping;
  toneMappingExposure: number;
  setPixelRatio(value: number): void;
  setSize(width: number, height: number, updateStyle?: boolean): void;
  render(scene: THREE.Scene, camera: THREE.Camera): void;
  dispose(): void;
}

export interface ModernRendererOptions extends RendererMountOptions {
  detail?: WorldDetailState;
  fleet?: FleetAdapter;
  effects?: EffectsAdapter;
  onDestinationPick?: (destination: DestinationId) => void;
  onCranePick?: (hit: Extract<PickResult, { kind: 'crane-payload' | 'crane-socket' }>) => void;
  onGroundDrive?: (point: Vec3) => void;
  createWebGLRenderer?: (host: HTMLElement) => WebGLRendererLike;
}

export interface WorldInspection {
  readonly destination: DestinationId;
  readonly label: string;
  readonly cameraMode: CameraMode;
  readonly cameraDistance: number;
  readonly cameraPosition: Vec3;
  readonly targetCount: number;
  readonly visibleTargetIds: readonly string[];
  readonly cranePayloadCount: number;
  readonly craneSocketCount: number;
  readonly meshCount: number;
  readonly lightCount: number;
  readonly shadowCasters: number;
  readonly disposedResources: number;
  readonly activeGeometries: number;
  readonly activeMaterials: number;
}

export interface ModernWorldRenderer extends WorldRenderer {
  setCameraMode(mode: CameraMode): void;
  orbitBy(deltaYaw: number, deltaPitch: number): void;
  zoomBy(deltaDistance: number): void;
  setDestinationOverride(destination: DestinationId | null): void;
  setWorldDetail(detail: WorldDetailState): void;
  pickAt(ndcX: number, ndcY: number): PickResult;
  inspect(): WorldInspection;
}

export interface SceneBuildContext {
  readonly destination: DestinationId;
  readonly detail: WorldDetailState;
  readonly registry: ResourceRegistry;
}

export interface BuiltScene {
  readonly destination: DestinationId;
  readonly label: string;
  readonly root: THREE.Group;
  readonly groundMeshes: THREE.Object3D[];
  readonly targets: WorldTargetMeta[];
  readonly defaultFocus: Vec3;
  readonly defaultDistance: number;
  readonly skyColor: string;
  readonly fogColor: string;
  readonly fogNear: number;
  readonly fogFar: number;
  readonly sunPosition: Vec3;
  readonly sunIntensity: number;
  readonly hemiSkyColor: string;
  readonly hemiGroundColor: string;
  readonly hemiIntensity: number;
  update?(snapshot: GameSnapshot, detail: WorldDetailState): void;
}

export interface ResourceRegistry {
  trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T;
  trackMaterial<T extends THREE.Material>(material: T): T;
  trackTexture<T extends THREE.Texture>(texture: T): T;
  readonly geometryCount: number;
  readonly materialCount: number;
  readonly textureCount: number;
  readonly disposedCount: number;
  disposeAll(): number;
}
