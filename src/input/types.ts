/** Normalized 2D movement vector in ground-plane coordinates (-1..1). */
export interface MoveVector {
  /** Left (-1) to Right (+1). */
  readonly x: number;
  /** Up/North (-1) to Down/South (+1), non-inverted. */
  readonly z: number;
}

export type HotkeyAction = 'work' | 'horn' | 'guide' | 'back';

export type PointerKind = 'mouse' | 'touch' | 'pen';

export interface TapEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly localX: number;
  readonly localY: number;
  readonly width: number;
  readonly height: number;
  readonly pointerType: PointerKind;
}

export interface OrbitEvent {
  readonly deltaX: number;
  readonly deltaY: number;
  readonly deltaYaw: number;
  readonly deltaPitch: number;
  readonly pointerType: PointerKind;
}

export interface ZoomEvent {
  readonly deltaDistance: number;
  readonly source: 'wheel' | 'pinch';
}

export interface InputCallbacks {
  onMoveChange?: (move: MoveVector) => void;
  onWork?: () => void;
  onHorn?: () => void;
  onToggleGuide?: () => void;
  onBack?: () => void;
  onGroundTap?: (tap: TapEvent) => void;
  onCameraOrbit?: (orbit: OrbitEvent) => void;
  onCameraZoom?: (zoom: ZoomEvent) => void;
}

export interface InputFocusContext {
  /** When true, world driving and world hotkeys are suppressed; Esc still fires onBack. */
  modalOpen: boolean;
  /** When true, pointer taps/gestures on HUD elements are ignored by world gestures. */
  hudCaptured?: boolean;
}

export interface VirtualStickState {
  readonly active: boolean;
  readonly pointerId: number | null;
  readonly originX: number;
  readonly originY: number;
  readonly knobX: number;
  readonly knobY: number;
  readonly vector: MoveVector;
}

export interface InputController {
  getMoveVector(): MoveVector;
  setVirtualStickVector(vector: MoveVector): void;
  setFocusContext(context: Partial<InputFocusContext>): void;
  clearInputs(): void;
  dispose(): void;
}
