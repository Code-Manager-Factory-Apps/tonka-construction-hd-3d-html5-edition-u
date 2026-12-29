import type { MoveVector, VirtualStickState } from './types.ts';

export interface VirtualStickOptions {
  maxRadiusPx?: number;
  deadzone?: number;
  onChange?: (state: VirtualStickState) => void;
}

const ZERO_VECTOR: MoveVector = { x: 0, z: 0 };

/** Computes normalized, deadzone-filtered, unit-clamped stick vector from pixel offset. */
export function computeStickVector(
  dx: number,
  dy: number,
  maxRadiusPx = 42,
  deadzone = 0.14
): { vector: MoveVector; knobX: number; knobY: number } {
  const radius = Math.max(1, maxRadiusPx);
  const dist = Math.hypot(dx, dy);

  if (dist === 0) {
    return { vector: ZERO_VECTOR, knobX: 0, knobY: 0 };
  }

  const clampedDist = Math.min(dist, radius);
  const scale = clampedDist / dist;
  const knobX = dx * scale;
  const knobY = dy * scale;

  const normMag = clampedDist / radius;
  if (normMag <= deadzone) {
    return { vector: ZERO_VECTOR, knobX, knobY };
  }

  const adjustedMag = (normMag - deadzone) / (1 - deadzone);
  const ux = dx / dist;
  const uy = dy / dist;

  return {
    vector: {
      x: Math.max(-1, Math.min(1, ux * adjustedMag)),
      z: Math.max(-1, Math.min(1, uy * adjustedMag)),
    },
    knobX,
    knobY,
  };
}

export interface VirtualStickController {
  getState(): VirtualStickState;
  start(pointerId: number, clientX: number, clientY: number): VirtualStickState;
  move(pointerId: number, clientX: number, clientY: number): VirtualStickState;
  end(pointerId: number): VirtualStickState;
  reset(): VirtualStickState;
}

export function createVirtualStickController(options: VirtualStickOptions = {}): VirtualStickController {
  const maxRadiusPx = options.maxRadiusPx ?? 42;
  const deadzone = options.deadzone ?? 0.14;

  let state: VirtualStickState = {
    active: false,
    pointerId: null,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
    vector: ZERO_VECTOR,
  };

  const emit = (next: VirtualStickState): VirtualStickState => {
    state = next;
    options.onChange?.(state);
    return state;
  };

  return {
    getState: () => state,

    start(pointerId, clientX, clientY) {
      return emit({
        active: true,
        pointerId,
        originX: clientX,
        originY: clientY,
        knobX: 0,
        knobY: 0,
        vector: ZERO_VECTOR,
      });
    },

    move(pointerId, clientX, clientY) {
      if (!state.active || state.pointerId !== pointerId) return state;
      const dx = clientX - state.originX;
      const dy = clientY - state.originY;
      const { vector, knobX, knobY } = computeStickVector(dx, dy, maxRadiusPx, deadzone);
      return emit({
        ...state,
        knobX,
        knobY,
        vector,
      });
    },

    end(pointerId) {
      if (!state.active || state.pointerId !== pointerId) return state;
      return this.reset();
    },

    reset() {
      if (!state.active && state.vector.x === 0 && state.vector.z === 0) return state;
      return emit({
        active: false,
        pointerId: null,
        originX: 0,
        originY: 0,
        knobX: 0,
        knobY: 0,
        vector: ZERO_VECTOR,
      });
    },
  };
}
