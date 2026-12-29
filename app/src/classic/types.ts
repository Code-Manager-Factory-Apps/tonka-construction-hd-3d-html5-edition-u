import type { GameSnapshot, RendererMountOptions, SceneId, TargetId } from '../contracts.ts';
import type { MediaAtlas } from '../media/index.ts';

export type ClassicSceneId =
  | SceneId
  | 'bay'
  | 'cab';

export type ClassicBayId = 7 | 8 | 9;
export type ClassicCabId = 71 | 81 | 91;

export interface ClassicViewport {
  readonly hostWidth: number;
  readonly hostHeight: number;
  readonly logicalWidth: number;
  readonly logicalHeight: number;
  readonly scale: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly drawWidth: number;
  readonly drawHeight: number;
}

export interface ClassicPointer {
  readonly x: number;
  readonly y: number;
  readonly inside: boolean;
}

export interface ClassicHotTarget {
  readonly id: string;
  readonly kind:
    | 'sign'
    | 'zone'
    | 'drive'
    | 'work'
    | 'back'
    | 'bay'
    | 'part'
    | 'bolt'
    | 'paint'
    | 'wheel'
    | 'decor'
    | 'scroll'
    | 'joe'
    | 'train';
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly targetId?: TargetId;
  readonly payload?: unknown;
}

export interface ClassicTruckPose {
  readonly toolId: number;
  readonly x: number;
  readonly y: number;
  readonly dir: number;
  readonly state: number;
  readonly scale?: number;
  readonly moving?: boolean;
}

export interface ClassicQuarryViewState {
  readonly piles: readonly [number, number, number];
  readonly rock: number;
  readonly cave: number;
  readonly cargo: string;
  readonly gold: boolean;
  readonly done?: boolean;
  readonly stones?: readonly (readonly [number, number])[];
  readonly crusherTime?: number;
}

export interface ClassicRoadViewState {
  readonly stage: number;
  readonly step: number;
  readonly done?: boolean;
}

export interface ClassicBuildViewState {
  readonly phase: number;
  readonly placed: readonly number[];
  readonly done?: boolean;
  readonly skin?: number;
  readonly cityTool: number;
  readonly heldLoad: number | null;
  readonly selectedSkin?: number | null;
}

export interface ClassicBayViewState {
  readonly bay: ClassicBayId;
  readonly fitted: readonly number[];
  readonly tight: readonly number[];
  readonly color: Readonly<Record<number, number>>;
  readonly selectedPart: number | null;
  readonly pickedPaint: number | null;
}

export interface ClassicCabViewState {
  readonly cab: ClassicCabId;
  readonly running: boolean;
  readonly tilt: number;
  readonly road: number;
  readonly speed: number;
}

export type ClassicDecorItem = readonly [id: string, x: number, y: number];

export interface ClassicActiveAnim {
  readonly kind: 'dig' | 'build';
  readonly start: number;
  readonly until: number;
  readonly x?: number;
  readonly y?: number;
  readonly j?: number;
  readonly tool?: number;
}

export interface ClassicSpeechClip {
  readonly id: string;
  readonly start: number;
}

export interface ClassicPresentationState {
  readonly scene: ClassicSceneId;
  readonly elapsedSeconds: number;
  readonly camX: number;
  readonly selectedTarget: TargetId | null;
  readonly won: Readonly<Record<number, boolean>>;
  readonly truck: ClassicTruckPose;
  readonly anim?: ClassicActiveAnim | null;
  readonly speechClip?: ClassicSpeechClip | null;
  readonly decor?: readonly ClassicDecorItem[];
  readonly selectedDecor?: string | null;
  readonly quarry?: ClassicQuarryViewState;
  readonly road?: ClassicRoadViewState;
  readonly build?: ClassicBuildViewState;
  readonly garageFixed?: Readonly<Record<number, boolean>>;
  readonly bay?: ClassicBayViewState;
  readonly cab?: ClassicCabViewState;
}

export interface ClassicRendererOptions extends RendererMountOptions {
  readonly atlas: MediaAtlas;
  readonly onHit?: (hit: ClassicHotTarget, logical: ClassicPointer) => void;
  readonly onDrive?: (worldX: number, worldY: number) => void;
  readonly projectSnapshot?: (snapshot: GameSnapshot) => ClassicPresentationState;
}
