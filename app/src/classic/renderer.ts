import type { GameSnapshot, WorldRenderer } from '../contracts.ts';
import { routeHeight } from '../jobs/routes/roads.ts';
import { preloadClassicSceneSheets, renderClassicScene } from './scenes.ts';
import type { ClassicDrawContext } from './sprites.ts';
import type {
  ClassicHotTarget,
  ClassicPointer,
  ClassicPresentationState,
  ClassicRendererOptions,
  ClassicSceneId,
  ClassicViewport,
} from './types.ts';
import {
  computeCameraX,
  computeLetterboxViewport,
  getLogicalWidth,
  getWorldWidth,
  LOGICAL_HEIGHT,
  mapClientToLogical,
  mapLogicalToWorld,
} from './viewport.ts';

/** Default projection from `contracts.ts` `GameSnapshot` to `ClassicPresentationState`. */
export function projectGameSnapshot(snapshot: GameSnapshot): ClassicPresentationState {
  const scene: ClassicSceneId = snapshot.scene;
  const logicalW = getLogicalWidth(scene);
  const worldW = getWorldWidth(scene);

  // Map logical meters from `contracts.ts` into the Classic 96 playfield coordinates.
  const normX = (snapshot.truck.position.x + 10) / 20;
  const normY = (snapshot.truck.position.z + 8) / 16;
  const truckX = Math.max(42, Math.min(worldW - 45, normX * worldW));
  const truckY =
    scene === 'mountain' || scene === 'desert'
      ? routeHeight(scene, truckX)
      : Math.max(107, Math.min(438, normY * LOGICAL_HEIGHT));

  const dir = (Math.round((snapshot.truck.heading * 6) / Math.PI) + 12) % 12;

  return {
    scene,
    elapsedSeconds: snapshot.elapsedSeconds,
    camX: computeCameraX(truckX, logicalW, worldW),
    selectedTarget: snapshot.selectedTarget,
    won: {},
    truck: {
      toolId: 0,
      x: truckX,
      y: truckY,
      dir,
      state: snapshot.truck.working ? 2 : 0,
      scale: 1,
    },
  };
}

export function hitTestClassicTargets(
  hot: readonly ClassicHotTarget[],
  pointer: ClassicPointer,
): ClassicHotTarget | null {
  if (!pointer.inside) return null;
  for (let i = hot.length - 1; i >= 0; i--) {
    const t = hot[i];
    if (pointer.x >= t.x && pointer.x < t.x + t.w && pointer.y >= t.y && pointer.y < t.y + t.h) {
      return t;
    }
  }
  return null;
}

export class ClassicCanvasRenderer implements WorldRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly options: ClassicRendererOptions;

  private hostWidth = 640;
  private hostHeight = 480;
  private pixelRatio = 1;
  private viewport: ClassicViewport = computeLetterboxViewport(640, 480, 640, LOGICAL_HEIGHT);
  private pointer: ClassicPointer = { x: -1, y: -1, inside: false };
  private hot: ClassicHotTarget[] = [];
  private lastState: ClassicPresentationState;
  private preloadedScene: ClassicSceneId | null = null;

  private readonly handlePointerMove = (e: PointerEvent) => {
    this.updatePointer(e);
    this.drawClassic(this.lastState);
  };

  private readonly handlePointerLeave = () => {
    this.pointer = { x: -1, y: -1, inside: false };
    this.drawClassic(this.lastState);
  };

  private readonly handlePointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const p = this.updatePointer(e);
    if (!p.inside) return;
    const hit = hitTestClassicTargets(this.hot, p);
    if (!hit) return;
    if (hit.targetId) this.options.onPick(hit.targetId);
    if (hit.kind === 'drive') {
      const world = mapLogicalToWorld(p.x, p.y, this.lastState.camX);
      this.options.onDrive?.(world.x, world.y);
    }
    this.options.onHit?.(hit, p);
  };

  constructor(options: ClassicRendererOptions) {
    this.options = options;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'world-canvas';
    options.host.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.lastState = (options.projectSnapshot ?? projectGameSnapshot)(options.initial);

    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
  }

  private updatePointer(e: PointerEvent): ClassicPointer {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer = mapClientToLogical(e.clientX, e.clientY, rect, this.viewport);
    return this.pointer;
  }

  getViewport(): ClassicViewport {
    return this.viewport;
  }

  getLogicalPointer(): ClassicPointer {
    return this.pointer;
  }

  getHotTargets(): readonly ClassicHotTarget[] {
    return this.hot;
  }

  pickAt(clientX: number, clientY: number): ClassicHotTarget | null {
    const rect = this.canvas.getBoundingClientRect();
    const p = mapClientToLogical(clientX, clientY, rect, this.viewport);
    return hitTestClassicTargets(this.hot, p);
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.hostWidth = Math.max(1, width);
    this.hostHeight = Math.max(1, height);
    this.pixelRatio = Math.max(1, pixelRatio);
    this.canvas.width = Math.round(this.hostWidth * this.pixelRatio);
    this.canvas.height = Math.round(this.hostHeight * this.pixelRatio);
    this.canvas.style.width = `${this.hostWidth}px`;
    this.canvas.style.height = `${this.hostHeight}px`;

    const logicalW = getLogicalWidth(this.lastState.scene);
    this.viewport = computeLetterboxViewport(this.hostWidth, this.hostHeight, logicalW, LOGICAL_HEIGHT);
  }

  draw(snapshot: GameSnapshot): void {
    const state = (this.options.projectSnapshot ?? projectGameSnapshot)(snapshot);
    this.drawClassic(state);
  }

  drawClassic(state: ClassicPresentationState): void {
    this.lastState = state;
    if (this.preloadedScene !== state.scene) {
      this.preloadedScene = state.scene;
      void preloadClassicSceneSheets(this.options.atlas, state.scene);
    }

    const logicalW = getLogicalWidth(state.scene);
    if (this.viewport.logicalWidth !== logicalW) {
      this.viewport = computeLetterboxViewport(this.hostWidth, this.hostHeight, logicalW, LOGICAL_HEIGHT);
    }

    const ctx = this.ctx;
    if (!ctx) return;

    const dpr = this.pixelRatio;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#122235';
    ctx.fillRect(0, 0, this.hostWidth, this.hostHeight);

    ctx.save();
    ctx.setTransform(
      dpr * this.viewport.scale,
      0,
      0,
      dpr * this.viewport.scale,
      dpr * this.viewport.offsetX,
      dpr * this.viewport.offsetY,
    );
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.rect(0, 0, logicalW, LOGICAL_HEIGHT);
    ctx.clip();

    this.hot = renderClassicScene(ctx as unknown as ClassicDrawContext, this.options.atlas, state, this.pointer);
    ctx.restore();
  }

  dispose(): void {
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.remove();
    this.hot = [];
  }
}

export function createClassicRenderer(options: ClassicRendererOptions): ClassicCanvasRenderer {
  return new ClassicCanvasRenderer(options);
}
