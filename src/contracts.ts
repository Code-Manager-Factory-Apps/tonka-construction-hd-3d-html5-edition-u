/** Shared, renderer-agnostic gameplay contracts. World coordinates are logical meters. */
export type ViewMode = 'modern' | 'classic';
export type SceneId = 'land' | 'quarry' | 'mountain' | 'desert' | 'city' | 'park' | 'castle' | 'skyscraper' | 'garage';
export type TargetId = 'quarry' | 'mountain' | 'desert' | 'city' | 'garage' | 'book' | 'time-card';

export interface Vec3 { x: number; y: number; z: number }
export interface TruckState {
  readonly id: string;
  readonly position: Vec3;
  readonly heading: number;
  readonly selected: boolean;
  readonly working: boolean;
  readonly workSeconds: number;
}
export interface GameSnapshot {
  readonly scene: SceneId;
  readonly view: ViewMode;
  readonly truck: TruckState;
  readonly selectedTarget: TargetId | null;
  readonly elapsedSeconds: number;
  readonly revision: number;
}
export type GameAction =
  | { type: 'select-target'; target: TargetId; position?: Vec3 }
  | { type: 'set-view'; view: ViewMode }
  | { type: 'drive'; x: number; z: number }
  | { type: 'work' }
  | { type: 'return-home' };
export type Unsubscribe = () => void;

/** The one authoritative clock advances the session; views only project snapshots. */
export interface SimulationSession {
  snapshot(): GameSnapshot;
  subscribe(listener: (snapshot: GameSnapshot) => void): Unsubscribe;
  dispatch(action: GameAction): void;
  step(deltaSeconds: number): void;
}
export interface RendererMountOptions {
  host: HTMLElement;
  initial: GameSnapshot;
  onPick(target: TargetId): void;
}
/** Views own only their drawing resources. They must not start a simulation/RAF loop. */
export interface WorldRenderer {
  resize(width: number, height: number, pixelRatio: number): void;
  draw(snapshot: GameSnapshot): void;
  dispose(): void;
}
export type RendererFactory = (options: RendererMountOptions) => WorldRenderer;


/** Tier-one persistence contract; native adapters may replace the browser implementation. */
export interface StorageAdapter<T> {
  load(key: string): Promise<T | null>;
  save(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
}
export interface BuilderSave {
  readonly version: 1;
  readonly builderName: string;
  readonly completedJobs: readonly string[];
  readonly earnedCertificates: readonly string[];
  readonly muted: boolean;
}
