import type { BuilderSave, GameSnapshot, SceneId, TargetId, Vec3 } from '../contracts';

export const SAVE_KEY = 'tc96-builder-v1';

export type ScreenId = SceneId | 'book' | 'time-card' | 'master-award';
export interface WorkTarget { id: string; label: string; position: Vec3; duration: number; jobId: string; }
export interface SiteDefinition { scene: SceneId; targets: readonly WorkTarget[]; }
export interface PendingAction { targetId: string; remainingSeconds: number; totalSeconds: number; jobId: string; phase: 'driving' | 'working'; }
export interface CoreSnapshot extends GameSnapshot {
  readonly navigation: readonly ScreenId[];
  readonly pendingAction: PendingAction | null;
  readonly completedJobs: readonly string[];
  readonly earnedCertificates: readonly string[];
  readonly builderName: string;
  readonly masterUnlocked: boolean;
  readonly lastCompletedJob: string | null;
  readonly saveWarning: string | null;
}
export type CoreAction =
  | { type: 'navigate'; screen: ScreenId }
  | { type: 'back' }
  | { type: 'select-target'; target: TargetId; position?: Vec3 }
  | { type: 'drive'; x: number; z: number }
  | { type: 'work' }
  | { type: 'restart-job' }
  | { type: 'set-builder-name'; name: string }
  | { type: 'set-muted'; muted: boolean }
  | { type: 'set-view'; view: 'modern' | 'classic' }
  | { type: 'return-home' };
export interface CoreSession {
  snapshot(): CoreSnapshot;
  subscribe(listener: (snapshot: CoreSnapshot) => void): () => void;
  dispatch(action: CoreAction): void;
  step(deltaSeconds: number): void;
  readonly ready: Promise<void>;
}
export type SaveState = BuilderSave;
