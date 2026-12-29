import { createGestureRecognizer } from './gestures.ts';
import { createKeyboardTracker } from './keyboard.ts';
import type {
  HotkeyAction,
  InputCallbacks,
  InputController,
  InputFocusContext,
  MoveVector,
} from './types.ts';

export interface InputControllerOptions {
  worldElement?: HTMLElement | null;
  windowTarget?: Window | null;
  documentTarget?: Document | null;
  callbacks?: InputCallbacks;
  initialFocus?: InputFocusContext;
  dragThresholdPx?: number;
}

function combineMoveVectors(keyMove: MoveVector, stickMove: MoveVector): MoveVector {
  const x = keyMove.x + stickMove.x;
  const z = keyMove.z + stickMove.z;
  const mag = Math.hypot(x, z);
  if (mag === 0) return { x: 0, z: 0 };
  if (mag > 1) return { x: x / mag, z: z / mag };
  return { x, z };
}

export function createInputController(options: InputControllerOptions = {}): InputController {
  const callbacks = options.callbacks ?? {};
  const win = options.windowTarget !== undefined ? options.windowTarget : (typeof window !== 'undefined' ? window : null);
  const doc = options.documentTarget !== undefined ? options.documentTarget : (typeof document !== 'undefined' ? document : null);
  const worldEl = options.worldElement ?? null;

  let focusContext: InputFocusContext = {
    modalOpen: options.initialFocus?.modalOpen ?? false,
    hudCaptured: options.initialFocus?.hudCaptured ?? false,
  };

  let stickVector: MoveVector = { x: 0, z: 0 };
  let lastCombined: MoveVector = { x: 0, z: 0 };

  const keyboard = createKeyboardTracker();
  const gestures = createGestureRecognizer({
    dragThresholdPx: options.dragThresholdPx,
    onTap: (tap) => {
      if (focusContext.modalOpen || focusContext.hudCaptured) return;
      callbacks.onGroundTap?.(tap);
    },
    onOrbit: (orbit) => {
      if (focusContext.modalOpen) return;
      callbacks.onCameraOrbit?.(orbit);
    },
    onZoom: (zoom) => {
      if (focusContext.modalOpen) return;
      callbacks.onCameraZoom?.(zoom);
    },
  });

  const emitMoveIfChanged = () => {
    const next = combineMoveVectors(keyboard.getMoveVector(), stickVector);
    if (next.x !== lastCombined.x || next.z !== lastCombined.z) {
      lastCombined = next;
      callbacks.onMoveChange?.(next);
    }
  };

  const dispatchCommand = (cmd: HotkeyAction) => {
    if (cmd === 'work') callbacks.onWork?.();
    else if (cmd === 'horn') callbacks.onHorn?.();
    else if (cmd === 'guide') callbacks.onToggleGuide?.();
    else if (cmd === 'back') callbacks.onBack?.();
  };

  const clearInputs = () => {
    const keyCleared = keyboard.clear();
    gestures.clear();
    if (stickVector.x !== 0 || stickVector.z !== 0) {
      stickVector = { x: 0, z: 0 };
    }
    if (keyCleared || lastCombined.x !== 0 || lastCombined.z !== 0) {
      lastCombined = { x: 0, z: 0 };
      callbacks.onMoveChange?.(lastCombined);
    }
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const res = keyboard.onKeyDown(event, focusContext.modalOpen);
    if (res.handled && !event.defaultPrevented) {
      // Prevent Space from scrolling or re-activating a focused button during world driving
      if (event.key === ' ' || event.code === 'Space' || event.key.startsWith('Arrow')) {
        event.preventDefault();
      }
    }
    if (res.moveChanged) emitMoveIfChanged();
    if (res.command) dispatchCommand(res.command);
  };

  const handleKeyUp = (event: KeyboardEvent) => {
    const res = keyboard.onKeyUp(event);
    if (res.moveChanged) emitMoveIfChanged();
  };

  const handleBlur = () => {
    clearInputs();
  };

  const handleVisibilityChange = () => {
    if (doc && doc.visibilityState === 'hidden') {
      clearInputs();
    }
  };

  const handlePointerDown = (event: PointerEvent) => {
    if (focusContext.modalOpen || focusContext.hudCaptured) return;
    gestures.onPointerDown(event, focusContext.modalOpen);
  };

  const handlePointerMove = (event: PointerEvent) => {
    gestures.onPointerMove(event, focusContext.modalOpen);
  };

  const handlePointerUp = (event: PointerEvent) => {
    if (!worldEl) return;
    const rect = worldEl.getBoundingClientRect();
    gestures.onPointerUp(event, rect, focusContext.modalOpen || Boolean(focusContext.hudCaptured));
  };

  const handlePointerCancel = (event: PointerEvent) => {
    gestures.onPointerCancel(event.pointerId);
  };

  const handleWheel = (event: WheelEvent) => {
    if (focusContext.modalOpen || focusContext.hudCaptured) return;
    event.preventDefault();
    gestures.onWheel(event, focusContext.modalOpen);
  };

  const handleContextMenu = (event: MouseEvent) => {
    // Allow right-drag camera orbit without opening browser context menu on the 3D canvas
    event.preventDefault();
  };

  if (win) {
    win.addEventListener('keydown', handleKeyDown);
    win.addEventListener('keyup', handleKeyUp);
    win.addEventListener('blur', handleBlur);
  }
  if (doc) {
    doc.addEventListener('visibilitychange', handleVisibilityChange);
  }
  if (worldEl) {
    worldEl.addEventListener('pointerdown', handlePointerDown);
    worldEl.addEventListener('pointermove', handlePointerMove);
    worldEl.addEventListener('pointerup', handlePointerUp);
    worldEl.addEventListener('pointercancel', handlePointerCancel);
    worldEl.addEventListener('wheel', handleWheel, { passive: false });
    worldEl.addEventListener('contextmenu', handleContextMenu);
  }

  return {
    getMoveVector: () => lastCombined,
    setVirtualStickVector(vector) {
      stickVector = vector;
      emitMoveIfChanged();
    },
    setFocusContext(context) {
      focusContext = { ...focusContext, ...context };
      if (focusContext.modalOpen) {
        clearInputs();
      }
    },
    clearInputs,
    dispose() {
      clearInputs();
      if (win) {
        win.removeEventListener('keydown', handleKeyDown);
        win.removeEventListener('keyup', handleKeyUp);
        win.removeEventListener('blur', handleBlur);
      }
      if (doc) {
        doc.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (worldEl) {
        worldEl.removeEventListener('pointerdown', handlePointerDown);
        worldEl.removeEventListener('pointermove', handlePointerMove);
        worldEl.removeEventListener('pointerup', handlePointerUp);
        worldEl.removeEventListener('pointercancel', handlePointerCancel);
        worldEl.removeEventListener('wheel', handleWheel);
        worldEl.removeEventListener('contextmenu', handleContextMenu);
      }
    },
  };
}
