import type { ClassicPointer, ClassicSceneId, ClassicViewport } from './types.ts';

export const LOGICAL_HEIGHT = 480;
export const WIDE_LOGICAL_WIDTH = 832;
export const STANDARD_LOGICAL_WIDTH = 640;

/** Logical playfield width matching `game.js` (`832` for Quarry & Roads, `640` otherwise). */
export function getLogicalWidth(scene: ClassicSceneId): number {
  return scene === 'quarry' || scene === 'mountain' || scene === 'desert'
    ? WIDE_LOGICAL_WIDTH
    : STANDARD_LOGICAL_WIDTH;
}

/** Logical world width matching `game.js` (`1280` Quarry, `1920` Mountain, `1908` Desert). */
export function getWorldWidth(scene: ClassicSceneId): number {
  if (scene === 'quarry') return 1280;
  if (scene === 'mountain') return 1920;
  if (scene === 'desert') return 1908;
  return STANDARD_LOGICAL_WIDTH;
}

/** Compute centered, aspect-ratio-preserving letterbox viewport inside the host container. */
export function computeLetterboxViewport(
  hostWidth: number,
  hostHeight: number,
  logicalWidth: number,
  logicalHeight = LOGICAL_HEIGHT,
): ClassicViewport {
  const safeHostW = Math.max(1, hostWidth);
  const safeHostH = Math.max(1, hostHeight);
  const safeLogicalW = Math.max(1, logicalWidth);
  const safeLogicalH = Math.max(1, logicalHeight);

  const scale = Math.min(safeHostW / safeLogicalW, safeHostH / safeLogicalH);
  const drawWidth = safeLogicalW * scale;
  const drawHeight = safeLogicalH * scale;
  const offsetX = (safeHostW - drawWidth) / 2;
  const offsetY = (safeHostH - drawHeight) / 2;

  return {
    hostWidth: safeHostW,
    hostHeight: safeHostH,
    logicalWidth: safeLogicalW,
    logicalHeight: safeLogicalH,
    scale,
    offsetX,
    offsetY,
    drawWidth,
    drawHeight,
  };
}

export interface ClientRectLike {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Map client pointer coordinates through the letterbox transform back into logical playfield coordinates. */
export function mapClientToLogical(
  clientX: number,
  clientY: number,
  rect: ClientRectLike,
  viewport: ClassicViewport,
): ClassicPointer {
  const scaleX = rect.width > 0 ? viewport.hostWidth / rect.width : 1;
  const scaleY = rect.height > 0 ? viewport.hostHeight / rect.height : 1;
  const localX = (clientX - rect.left) * scaleX;
  const localY = (clientY - rect.top) * scaleY;

  const logicalX = (localX - viewport.offsetX) / viewport.scale;
  const logicalY = (localY - viewport.offsetY) / viewport.scale;
  const inside =
    logicalX >= 0 &&
    logicalX < viewport.logicalWidth &&
    logicalY >= 0 &&
    logicalY < viewport.logicalHeight;

  return { x: logicalX, y: logicalY, inside };
}

/** Convert logical playfield coordinates into world coordinates using horizontal camera scroll. */
export function mapLogicalToWorld(
  logicalX: number,
  logicalY: number,
  camX: number,
): { x: number; y: number } {
  return { x: logicalX + camX, y: logicalY };
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/** Compute target or smoothed horizontal camera scroll matching `game.js` (`x - W * 0.45`). */
export function computeCameraX(
  truckX: number,
  logicalWidth: number,
  worldWidth: number,
  currentCamX?: number,
  dt?: number,
): number {
  const maxCam = Math.max(0, worldWidth - logicalWidth);
  const ideal = clamp(truckX - logicalWidth * 0.45, 0, maxCam);
  if (currentCamX === undefined || dt === undefined) return ideal;
  return clamp(currentCamX + (ideal - currentCamX) * Math.min(1, dt * 7.5), 0, maxCam);
}
