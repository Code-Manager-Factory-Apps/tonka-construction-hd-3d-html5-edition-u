import type { OrbitEvent, PointerKind, TapEvent, ZoomEvent } from './types.ts';

export interface GesturePointerEvent {
  pointerId: number;
  pointerType: string;
  button: number;
  clientX: number;
  clientY: number;
}

export interface GestureWheelEvent {
  deltaY: number;
  deltaMode?: number;
}

export interface GestureBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface GestureOptions {
  dragThresholdPx?: number;
  orbitSensitivity?: number;
  wheelSensitivity?: number;
  pinchSensitivity?: number;
  onTap?: (tap: TapEvent) => void;
  onOrbit?: (orbit: OrbitEvent) => void;
  onZoom?: (zoom: ZoomEvent) => void;
}

interface TrackedPointer {
  id: number;
  pointerType: PointerKind;
  button: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  dragged: boolean;
}

function toPointerKind(raw: string): PointerKind {
  if (raw === 'touch' || raw === 'pen') return raw;
  return 'mouse';
}

function distanceBetween(a: TrackedPointer, b: TrackedPointer): number {
  const dx = a.lastX - b.lastX;
  const dy = a.lastY - b.lastY;
  return Math.hypot(dx, dy);
}

export interface GestureRecognizer {
  onPointerDown(event: GesturePointerEvent, modalOpen: boolean): void;
  onPointerMove(event: GesturePointerEvent, modalOpen: boolean): void;
  onPointerUp(event: GesturePointerEvent, bounds: GestureBounds, modalOpen: boolean): void;
  onPointerCancel(pointerId: number): void;
  onWheel(event: GestureWheelEvent, modalOpen: boolean): void;
  clear(): void;
  isDragging(): boolean;
}

/**
 * Disambiguates ground taps/clicks from camera orbit drags and wheel/pinch zoom.
 * Camera gestures (orbit drag, wheel, pinch) never dispatch tap or work actions.
 */
export function createGestureRecognizer(options: GestureOptions = {}): GestureRecognizer {
  const dragThresholdPx = options.dragThresholdPx ?? 6;
  const orbitSensitivity = options.orbitSensitivity ?? 0.006;
  const wheelSensitivity = options.wheelSensitivity ?? 0.025;
  const pinchSensitivity = options.pinchSensitivity ?? 0.04;

  const pointers = new Map<number, TrackedPointer>();
  let pinchDistance: number | null = null;
  let multiTouchActive = false;

  const getPinchPair = (): [TrackedPointer, TrackedPointer] | null => {
    if (pointers.size < 2) return null;
    const iter = pointers.values();
    const first = iter.next().value;
    const second = iter.next().value;
    if (!first || !second) return null;
    return [first, second];
  };

  return {
    onPointerDown(event, modalOpen) {
      if (modalOpen) return;
      // Ignore non-primary mouse buttons except right/middle which can orbit camera
      const pointerType = toPointerKind(event.pointerType);
      const isSecondaryOrbit = pointerType === 'mouse' && (event.button === 1 || event.button === 2);
      pointers.set(event.pointerId, {
        id: event.pointerId,
        pointerType,
        button: event.button,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        dragged: isSecondaryOrbit,
      });

      const pair = getPinchPair();
      if (pair) {
        multiTouchActive = true;
        pair[0].dragged = true;
        pair[1].dragged = true;
        pinchDistance = distanceBetween(pair[0], pair[1]);
      }
    },

    onPointerMove(event, modalOpen) {
      const tracked = pointers.get(event.pointerId);
      if (!tracked) return;

      const dx = event.clientX - tracked.lastX;
      const dy = event.clientY - tracked.lastY;
      tracked.lastX = event.clientX;
      tracked.lastY = event.clientY;

      if (modalOpen) return;

      const pair = getPinchPair();
      if (pair) {
        const nextDist = distanceBetween(pair[0], pair[1]);
        if (pinchDistance !== null) {
          const delta = pinchDistance - nextDist;
          if (Math.abs(delta) > 0.25) {
            options.onZoom?.({
              deltaDistance: delta * pinchSensitivity,
              source: 'pinch',
            });
          }
        }
        pinchDistance = nextDist;
        return;
      }

      if (!tracked.dragged) {
        const totalDist = Math.hypot(event.clientX - tracked.startX, event.clientY - tracked.startY);
        if (totalDist > dragThresholdPx) {
          tracked.dragged = true;
        }
      }

      if (tracked.dragged && (dx !== 0 || dy !== 0)) {
        options.onOrbit?.({
          deltaX: dx,
          deltaY: dy,
          deltaYaw: -dx * orbitSensitivity,
          deltaPitch: -dy * orbitSensitivity,
          pointerType: tracked.pointerType,
        });
      }
    },

    onPointerUp(event, bounds, modalOpen) {
      const tracked = pointers.get(event.pointerId);
      pointers.delete(event.pointerId);

      if (pointers.size < 2) {
        pinchDistance = null;
      }

      if (!tracked) {
        if (pointers.size === 0) multiTouchActive = false;
        return;
      }

      const wasMultiTouch = multiTouchActive;
      if (pointers.size === 0) {
        multiTouchActive = false;
      }

      if (modalOpen || wasMultiTouch || tracked.dragged) {
        return;
      }

      // Only primary button (0) or touch/pen taps dispatch ground tap
      if (tracked.pointerType === 'mouse' && tracked.button !== 0) {
        return;
      }

      options.onTap?.({
        clientX: event.clientX,
        clientY: event.clientY,
        localX: event.clientX - bounds.left,
        localY: event.clientY - bounds.top,
        width: Math.max(1, bounds.width),
        height: Math.max(1, bounds.height),
        pointerType: tracked.pointerType,
      });
    },

    onPointerCancel(pointerId) {
      pointers.delete(pointerId);
      if (pointers.size < 2) pinchDistance = null;
      if (pointers.size === 0) multiTouchActive = false;
    },

    onWheel(event, modalOpen) {
      if (modalOpen) return;
      if (event.deltaY === 0) return;
      const scale = event.deltaMode === 1 ? 16 : 1;
      options.onZoom?.({
        deltaDistance: event.deltaY * scale * wheelSensitivity,
        source: 'wheel',
      });
    },

    clear() {
      pointers.clear();
      pinchDistance = null;
      multiTouchActive = false;
    },

    isDragging() {
      for (const ptr of pointers.values()) {
        if (ptr.dragged) return true;
      }
      return multiTouchActive;
    },
  };
}
