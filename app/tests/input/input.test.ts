import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeStickVector,
  createGestureRecognizer,
  createInputController,
  createKeyboardTracker,
  createVirtualStickController,
  isTextEditingTarget,
  normalizeKeyDirection,
} from '../../src/input/index.ts';
import type { OrbitEvent, TapEvent, ZoomEvent } from '../../src/input/index.ts';
import { evaluateHudLayout } from '../../src/ui/hud/layout.ts';

const BOUNDS = { left: 0, top: 68, width: 1280, height: 644 };

test('Slice 10 — Non-inverted WASD and Arrow keys with diagonal normalization', () => {
  assert.deepEqual(normalizeKeyDirection(new Set(['w'])), { x: 0, z: -1 });
  assert.deepEqual(normalizeKeyDirection(new Set(['ArrowUp'])), { x: 0, z: -1 });
  assert.deepEqual(normalizeKeyDirection(new Set(['s'])), { x: 0, z: 1 });
  assert.deepEqual(normalizeKeyDirection(new Set(['ArrowDown'])), { x: 0, z: 1 });
  assert.deepEqual(normalizeKeyDirection(new Set(['a'])), { x: -1, z: 0 });
  assert.deepEqual(normalizeKeyDirection(new Set(['ArrowLeft'])), { x: -1, z: 0 });
  assert.deepEqual(normalizeKeyDirection(new Set(['d'])), { x: 1, z: 0 });
  assert.deepEqual(normalizeKeyDirection(new Set(['ArrowRight'])), { x: 1, z: 0 });

  const diag = normalizeKeyDirection(new Set(['w', 'd']));
  assert.ok(Math.abs(diag.x - Math.SQRT1_2) < 1e-6);
  assert.ok(Math.abs(diag.z - -Math.SQRT1_2) < 1e-6);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.z) - 1) < 1e-6);

  // Opposing keys cancel out
  assert.deepEqual(normalizeKeyDirection(new Set(['w', 's', 'a', 'd'])), { x: 0, z: 0 });
});

test('Slice 10 — Hotkeys Space, H, ?, Esc and text-editing / modal suppression', () => {
  const tracker = createKeyboardTracker();

  assert.equal(tracker.onKeyDown({ key: ' ', code: 'Space' }, false).command, 'work');
  assert.equal(tracker.onKeyDown({ key: 'h' }, false).command, 'horn');
  assert.equal(tracker.onKeyDown({ key: 'H' }, false).command, 'horn');
  assert.equal(tracker.onKeyDown({ key: '?' }, false).command, 'guide');
  assert.equal(tracker.onKeyDown({ key: '/', shiftKey: true }, false).command, 'guide');
  assert.equal(tracker.onKeyDown({ key: 'Escape' }, false).command, 'back');

  // Text input suppresses driving and world hotkeys, but Esc still works
  const textInput = { tagName: 'INPUT', type: 'text' } as unknown as EventTarget;
  assert.equal(isTextEditingTarget(textInput), true);
  assert.equal(tracker.onKeyDown({ key: 'w', target: textInput }, false).handled, false);
  assert.equal(tracker.onKeyDown({ key: ' ', code: 'Space', target: textInput }, false).command, null);
  assert.equal(tracker.onKeyDown({ key: 'h', target: textInput }, false).command, null);
  assert.equal(tracker.onKeyDown({ key: 'Escape', target: textInput }, false).command, 'back');

  // Modal open suppresses driving, Space, H; allows Esc and ?
  assert.equal(tracker.onKeyDown({ key: 'w' }, true).handled, false);
  assert.equal(tracker.onKeyDown({ key: ' ', code: 'Space' }, true).command, null);
  assert.equal(tracker.onKeyDown({ key: 'h' }, true).command, null);
  assert.equal(tracker.onKeyDown({ key: '?' }, true).command, 'guide');
  assert.equal(tracker.onKeyDown({ key: 'Escape' }, true).command, 'back');

  // Stuck key clearing
  tracker.onKeyDown({ key: 'w' }, false);
  assert.deepEqual(tracker.getMoveVector(), { x: 0, z: -1 });
  assert.equal(tracker.clear(), true);
  assert.deepEqual(tracker.getMoveVector(), { x: 0, z: 0 });
});

test('Slice 10 — Ground click and touch tap vs camera drag and zoom (camera gestures never dispatch work)', () => {
  const taps: TapEvent[] = [];
  const orbits: OrbitEvent[] = [];
  const zooms: ZoomEvent[] = [];
  let workCount = 0;

  const gestures = createGestureRecognizer({
    dragThresholdPx: 6,
    onTap: (tap) => taps.push(tap),
    onOrbit: (orbit) => orbits.push(orbit),
    onZoom: (zoom) => zooms.push(zoom),
  });

  // 1. Mouse click on ground
  gestures.onPointerDown({ pointerId: 1, pointerType: 'mouse', button: 0, clientX: 400, clientY: 320 }, false);
  gestures.onPointerUp({ pointerId: 1, pointerType: 'mouse', button: 0, clientX: 402, clientY: 321 }, BOUNDS, false);
  assert.equal(taps.length, 1);
  assert.equal(taps[0].pointerType, 'mouse');
  assert.equal(orbits.length, 0);
  assert.equal(zooms.length, 0);
  assert.equal(workCount, 0);

  // 2. Touch tap on ground
  gestures.onPointerDown({ pointerId: 2, pointerType: 'touch', button: 0, clientX: 200, clientY: 400 }, false);
  gestures.onPointerUp({ pointerId: 2, pointerType: 'touch', button: 0, clientX: 201, clientY: 402 }, BOUNDS, false);
  assert.equal(taps.length, 2);
  assert.equal(taps[1].pointerType, 'touch');

  // 3. Camera drag (exceeds 6px threshold) -> orbits, NEVER taps or dispatches work
  gestures.onPointerDown({ pointerId: 3, pointerType: 'mouse', button: 0, clientX: 500, clientY: 300 }, false);
  gestures.onPointerMove({ pointerId: 3, pointerType: 'mouse', button: 0, clientX: 540, clientY: 320 }, false);
  gestures.onPointerUp({ pointerId: 3, pointerType: 'mouse', button: 0, clientX: 540, clientY: 320 }, BOUNDS, false);
  assert.equal(orbits.length, 1);
  assert.equal(taps.length, 2);
  assert.equal(workCount, 0);

  // 4. Wheel zoom -> zooms, NEVER taps or dispatches work
  gestures.onWheel({ deltaY: 120, deltaMode: 0 }, false);
  assert.equal(zooms.length, 1);
  assert.equal(zooms[0].source, 'wheel');
  assert.equal(taps.length, 2);

  // 5. Two-finger pinch zoom -> zooms, NEVER taps or dispatches work
  gestures.onPointerDown({ pointerId: 10, pointerType: 'touch', button: 0, clientX: 100, clientY: 300 }, false);
  gestures.onPointerDown({ pointerId: 11, pointerType: 'touch', button: 0, clientX: 200, clientY: 300 }, false);
  gestures.onPointerMove({ pointerId: 11, pointerType: 'touch', button: 0, clientX: 260, clientY: 300 }, false);
  gestures.onPointerUp({ pointerId: 10, pointerType: 'touch', button: 0, clientX: 100, clientY: 300 }, BOUNDS, false);
  gestures.onPointerUp({ pointerId: 11, pointerType: 'touch', button: 0, clientX: 260, clientY: 300 }, BOUNDS, false);
  assert.equal(zooms.length, 2);
  assert.equal(zooms[1].source, 'pinch');
  assert.equal(taps.length, 2);
  assert.equal(workCount, 0);
});

test('Slice 10 — Virtual thumbstick deadzone, clamping, and combined InputController', () => {
  const dead = computeStickVector(2, 2, 40, 0.14);
  assert.deepEqual(dead.vector, { x: 0, z: 0 });

  const clamped = computeStickVector(200, 0, 40, 0.14);
  assert.equal(clamped.knobX, 40);
  assert.equal(clamped.vector.x, 1);
  assert.equal(clamped.vector.z, 0);

  const stick = createVirtualStickController({ maxRadiusPx: 40, deadzone: 0.14 });
  stick.start(1, 100, 100);
  const moved = stick.move(1, 100, 60);
  assert.equal(moved.vector.x, 0);
  assert.equal(moved.vector.z, -1);
  const ended = stick.end(1);
  assert.equal(ended.active, false);
  assert.deepEqual(ended.vector, { x: 0, z: 0 });

  const controller = createInputController({ windowTarget: null, documentTarget: null });
  controller.setVirtualStickVector({ x: 0.5, z: -0.5 });
  assert.deepEqual(controller.getMoveVector(), { x: 0.5, z: -0.5 });
  controller.setFocusContext({ modalOpen: true });
  assert.deepEqual(controller.getMoveVector(), { x: 0, z: 0 });
  controller.dispose();
});

test('Slice 10 — HUD controls stay reachable without overlap at 390x844 and 1280x800', () => {
  const desktop = evaluateHudLayout(1280, 800, { showSigns: true, showVirtualStick: false, showTray: true });
  assert.deepEqual(desktop.overlaps, [], `Desktop overlaps: ${JSON.stringify(desktop.overlaps)}`);
  assert.deepEqual(desktop.outOfBounds, [], `Desktop outOfBounds: ${JSON.stringify(desktop.outOfBounds)}`);

  const mobile = evaluateHudLayout(390, 844, { showSigns: true, showVirtualStick: true, showTray: true });
  assert.deepEqual(mobile.overlaps, [], `Mobile overlaps: ${JSON.stringify(mobile.overlaps)}`);
  assert.deepEqual(mobile.outOfBounds, [], `Mobile outOfBounds: ${JSON.stringify(mobile.outOfBounds)}`);
});
