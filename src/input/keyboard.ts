import type { HotkeyAction, MoveVector } from './types.ts';

const UP_KEYS = new Set(['w', 'W', 'ArrowUp']);
const DOWN_KEYS = new Set(['s', 'S', 'ArrowDown']);
const LEFT_KEYS = new Set(['a', 'A', 'ArrowLeft']);
const RIGHT_KEYS = new Set(['d', 'D', 'ArrowRight']);

export interface KeyLikeEvent {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  repeat?: boolean;
  target?: EventTarget | null;
}

/** Returns true when keyboard focus is inside a text-editing control. */
export function isTextEditingTarget(target: EventTarget | null | undefined): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean; readOnly?: boolean };
  if (el.isContentEditable) return true;
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const inputEl = target as { type?: string };
    const type = typeof inputEl.type === 'string' ? inputEl.type.toLowerCase() : 'text';
    return type !== 'button' && type !== 'submit' && type !== 'reset' && type !== 'checkbox' && type !== 'radio';
  }
  return false;
}

/**
 * Computes a non-inverted, unit-normalized ground-plane direction from pressed keys.
 * W / ArrowUp -> z = -1 (forward/north)
 * S / ArrowDown -> z = +1 (backward/south)
 * A / ArrowLeft -> x = -1 (west/left)
 * D / ArrowRight -> x = +1 (east/right)
 */
export function normalizeKeyDirection(pressedKeys: ReadonlySet<string>): MoveVector {
  let x = 0;
  let z = 0;

  for (const key of pressedKeys) {
    if (UP_KEYS.has(key)) z -= 1;
    if (DOWN_KEYS.has(key)) z += 1;
    if (LEFT_KEYS.has(key)) x -= 1;
    if (RIGHT_KEYS.has(key)) x += 1;
  }

  x = Math.max(-1, Math.min(1, x));
  z = Math.max(-1, Math.min(1, z));

  if (x !== 0 && z !== 0) {
    const inv = 1 / Math.SQRT2;
    return { x: x * inv, z: z * inv };
  }

  return { x, z };
}

/** Returns true if the key is a directional driving key. */
export function isMovementKey(key: string): boolean {
  return UP_KEYS.has(key) || DOWN_KEYS.has(key) || LEFT_KEYS.has(key) || RIGHT_KEYS.has(key);
}

/** Maps non-movement hotkeys (Space, H, ?, Esc) to semantic actions. */
export function mapKeyToCommand(event: KeyLikeEvent): HotkeyAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;

  if (event.key === 'Escape') return 'back';
  if (event.key === ' ' || event.code === 'Space') return 'work';
  if (event.key === 'h' || event.key === 'H') return 'horn';
  if (event.key === '?' || (event.key === '/' && event.shiftKey)) return 'guide';

  return null;
}

export interface KeyboardTracker {
  onKeyDown(event: KeyLikeEvent, modalOpen: boolean): { moveChanged: boolean; command: HotkeyAction | null; handled: boolean };
  onKeyUp(event: KeyLikeEvent): { moveChanged: boolean };
  clear(): boolean;
  getMoveVector(): MoveVector;
  getPressedKeys(): ReadonlySet<string>;
}

/** Stateful keyboard tracker with text-input suppression, modal priority, and stuck-key clearing. */
export function createKeyboardTracker(): KeyboardTracker {
  const pressed = new Set<string>();
  let lastMove: MoveVector = { x: 0, z: 0 };

  const syncMove = (): boolean => {
    const next = normalizeKeyDirection(pressed);
    const changed = next.x !== lastMove.x || next.z !== lastMove.z;
    lastMove = next;
    return changed;
  };

  return {
    onKeyDown(event, modalOpen) {
      const editing = isTextEditingTarget(event.target);
      const cmd = mapKeyToCommand(event);

      // Escape always works to close modals or go back, even from text inputs.
      if (cmd === 'back') {
        return { moveChanged: false, command: event.repeat ? null : 'back', handled: true };
      }

      // Suppress driving & world hotkeys while editing text.
      if (editing) {
        return { moveChanged: false, command: null, handled: false };
      }

      // When a modal is open, only guide toggle (?) and Esc are active; driving & work/horn are suppressed.
      if (modalOpen) {
        if (cmd === 'guide' && !event.repeat) {
          return { moveChanged: false, command: 'guide', handled: true };
        }
        return { moveChanged: false, command: null, handled: false };
      }

      if (isMovementKey(event.key)) {
        pressed.add(event.key);
        const moveChanged = syncMove();
        return { moveChanged, command: null, handled: true };
      }

      if (cmd) {
        return {
          moveChanged: false,
          command: event.repeat ? null : cmd,
          handled: true,
        };
      }

      return { moveChanged: false, command: null, handled: false };
    },

    onKeyUp(event) {
      if (!pressed.has(event.key)) {
        // Handle case where Shift changed key casing between keydown and keyup
        const lower = event.key.toLowerCase();
        const upper = event.key.toUpperCase();
        const removed = pressed.delete(lower) || pressed.delete(upper);
        if (!removed) return { moveChanged: false };
        return { moveChanged: syncMove() };
      }
      pressed.delete(event.key);
      return { moveChanged: syncMove() };
    },

    clear() {
      if (pressed.size === 0 && lastMove.x === 0 && lastMove.z === 0) return false;
      pressed.clear();
      lastMove = { x: 0, z: 0 };
      return true;
    },

    getMoveVector() {
      return lastMove;
    },

    getPressedKeys() {
      return pressed;
    },
  };
}
