import type { FrameRect, MediaAtlas } from '../media/index.ts';

export interface ClassicGradient {
  addColorStop(offset: number, color: string): void;
}

export interface ClassicDrawContext {
  fillStyle: string | ClassicGradient;
  strokeStyle: string | ClassicGradient;
  lineWidth: number;
  lineJoin: CanvasLineJoin;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  globalAlpha: number;
  imageSmoothingEnabled?: boolean;
  imageSmoothingQuality?: ImageSmoothingQuality;
  save(): void;
  restore(): void;
  beginPath(): void;
  closePath(): void;
  rect(x: number, y: number, w: number, h: number): void;
  roundRect?(x: number, y: number, w: number, h: number, radii?: number | number[]): void;
  clip(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void;
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number, counterclockwise?: boolean): void;
  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    rotation: number,
    startAngle: number,
    endAngle: number,
    counterclockwise?: boolean,
  ): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  translate(x: number, y: number): void;
  rotate(angle: number): void;
  scale(x: number, y: number): void;
  setLineDash(segments: number[]): void;
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): ClassicGradient;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  strokeText(text: string, x: number, y: number, maxWidth?: number): void;
  drawImage(image: CanvasImageSource, dx: number, dy: number): void;
  drawImage(
    image: CanvasImageSource,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void;
}

export const HEAVY_FONT = 'Impact, "Arial Black", sans-serif';
export const REGULAR_FONT = 'Arial, sans-serif';

/** Exact `wheels` table from `game.js`: `[objectId, statesPerDir, scale]`. */
export const TRUCK_WHEEL_SPECS: Readonly<Record<number, readonly [objectId: string, statesPerDir: number, scale: number]>> = {
  0: ['1.0', 4, 0.82],
  2: ['3.10', 1, 1],
  3: ['2.6', 3, 0.94],
  4: ['3.2', 1, 1],
  5: ['4.1', 4, 0.72],
  6: ['4.0', 5, 0.73],
  7: ['3.4', 1, 1],
  8: ['3.8', 1, 1],
  9: ['6.3', 2, 0.76],
  12: ['3.6', 1, 0.97],
  13: ['6.2', 1, 0.75],
};

function requestSheet(atlas: MediaAtlas, sheetKey: string): CanvasImageSource | null {
  const loaded = atlas.getLoadedSheet(sheetKey);
  if (loaded) return loaded;
  if (atlas.hasSheet(sheetKey)) {
    void atlas.loadSheet(sheetKey).catch(() => undefined);
  }
  return null;
}

export function drawLine(
  ctx: ClassicDrawContext,
  x: number,
  y: number,
  u: number,
  v: number,
  col: string,
  w = 1,
): void {
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(u, v);
  ctx.stroke();
}

export function drawGrad(
  ctx: ClassicDrawContext,
  y: number,
  h: number,
  ...colors: string[]
): ClassicGradient {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  colors.forEach((s, i) => g.addColorStop(i / Math.max(1, colors.length - 1), s));
  return g;
}

export function drawRect(
  ctx: ClassicDrawContext,
  x: number,
  y: number,
  w: number,
  h: number,
  col: string | ClassicGradient,
  r = 0,
  stroke?: string,
  b = 1,
): void {
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
  ctx.fillStyle = col;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = b;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function drawPoly(
  ctx: ClassicDrawContext,
  points: readonly (readonly [number, number])[],
  col: string | ClassicGradient,
  stroke?: string,
  b = 1,
): void {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = b;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function drawOval(
  ctx: ClassicDrawContext,
  x: number,
  y: number,
  rx: number,
  ry: number,
  col: string | ClassicGradient,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = col;
  ctx.fill();
}

export function drawTxt(
  ctx: ClassicDrawContext,
  s: string,
  x: number,
  y: number,
  sz = 15,
  col = '#fff',
  max = 620,
  stroke = '',
  font = HEAVY_FONT,
  align: CanvasTextAlign = 'center',
  sw = 3,
): void {
  ctx.font = `${font === REGULAR_FONT ? 'bold ' : ''}${sz}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = sw;
    ctx.strokeText(s, x, y, max);
  }
  ctx.fillStyle = col;
  ctx.fillText(s, x, y, max);
}

/** Draw a single `FrameRect` using `game.js` half-pixel-aligned math (`tile()`). */
export function drawFrameRect(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  rec: FrameRect | undefined,
  x: number,
  y: number,
  scale = 1,
  center = false,
): boolean {
  if (!rec) return false;
  const img = requestSheet(atlas, rec.sheet);
  if (!img) return false;
  const dx = Math.round(x * 2 + (center ? -rec.sw : 2 * rec.dx) * scale) / 2;
  const dy = Math.round(y * 2 + (center ? -rec.sh : 2 * rec.dy) * scale) / 2;
  ctx.drawImage(img, rec.sx, rec.sy, rec.sw, rec.sh, dx, dy, rec.sw * scale, rec.sh * scale);
  return true;
}

/** Draw an atlas object (`obj(id, k, x, y, s, mid)`). */
export function drawObject(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  id: string,
  k = 0,
  x?: number,
  y?: number,
  scale = 1,
  center = false,
): boolean {
  if (!atlas.hasObject(id)) return false;
  const obj = atlas.getObject(id);
  const frame = atlas.getObjectFrame(id, k);
  return drawFrameRect(ctx, atlas, frame, x ?? obj.cx, y ?? obj.cy, scale, center);
}

/** Draw a list of sub-objects (`group(i, ids)`). */
export function drawGroup(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  prefix: number | string,
  ids: readonly number[],
): void {
  for (const j of ids) {
    drawObject(ctx, atlas, `${prefix}.${j}`);
  }
}

/** Draw a centered thumbnail fitted inside `w x h` (`preview()`). */
export function drawPreview(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  id: string,
  k: number,
  x: number,
  y: number,
  w: number,
  h: number,
): boolean {
  if (!atlas.hasObject(id)) return false;
  const frame = atlas.getObjectFrame(id, k);
  const scale = Math.min(w / frame.sw, h / frame.sh);
  return drawFrameRect(ctx, atlas, frame, x, y, scale, true);
}

/** Draw an animated clip (`movie(id, x, y, s, rate)`). */
export function drawMovie(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  id: string,
  timeSeconds: number,
  x: number,
  y: number,
  scale = 1,
  rate = 8,
): boolean {
  if (!atlas.hasClip(id)) return false;
  const frame = atlas.getClipFrame(id, timeSeconds, rate);
  const center = id[0] !== '4' && id[0] !== '5';
  return drawFrameRect(ctx, atlas, frame, x, y, scale, center);
}

/** Draw a scene background sheet (`bg(n, x)`). */
export function drawBg(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  n: number,
  x = 0,
): boolean {
  const img = requestSheet(atlas, `b${n}`);
  if (!img) return false;
  ctx.drawImage(img, x, 0);
  return true;
}

export function selectTruckFrame(
  atlas: MediaAtlas,
  toolId: number,
  dir = 3,
  state = 0,
): { frame: FrameRect; scale: number } | null {
  const spec = TRUCK_WHEEL_SPECS[toolId];
  if (!spec) return null;
  const [objectId, statesPerDir, scale] = spec;
  if (!atlas.hasObject(objectId)) return null;
  const index = dir * statesPerDir + Math.min(statesPerDir - 1, Math.max(0, state));
  return {
    frame: atlas.getObjectFrame(objectId, index),
    scale,
  };
}

/** Draw a truck with its ground shadow (`truck(id, x, y, dir, state, scale)`). */
export function drawTruck(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  toolId: number,
  x: number,
  y: number,
  dir = 3,
  state = 0,
  scale = 1,
): boolean {
  const selected = selectTruckFrame(atlas, toolId, dir, state);
  if (!selected) return false;
  const { frame, scale: baseScale } = selected;
  drawOval(ctx, x, y + (frame.sh * baseScale * 0.44 - 10) * scale, 44 * scale, 8 * scale, '#24170855');
  return drawFrameRect(ctx, atlas, frame, x, y - 10 * scale, baseScale * scale, true);
}

export function drawPlate(
  ctx: ClassicDrawContext,
  x: number,
  y: number,
  w: number,
  h: number,
  gold = false,
  hover = false,
): void {
  drawRect(ctx, x, y + 2, w, h, '#060e15', 5, '#080e17', 1);
  drawRect(
    ctx,
    x,
    y,
    w,
    h,
    gold
      ? drawGrad(ctx, y, h, hover ? '#fff8a1' : '#ffeb5c', '#ffce10', '#f5a117')
      : drawGrad(ctx, y, h, hover ? '#7697ae' : '#49657e', hover ? '#3e617f' : '#30435c', hover ? '#305073' : '#1b2838'),
    5,
    '#101824',
    1.4,
  );
  drawRect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 'transparent', 4, gold ? '#fff29b' : '#99b3bf80', 1);
}

export function drawButtonPlate(
  ctx: ClassicDrawContext,
  label: string,
  x: number,
  y: number,
  w: number,
  h: number,
  gold = false,
  hover = false,
  sz = 15,
): void {
  const yy = y - (hover ? 1 : 0);
  drawPlate(ctx, x, yy, w, h, gold, hover);
  if (label.startsWith('‹') || label.endsWith('›')) {
    const right = label.endsWith('›');
    const cx = right ? x + w - 11 : x + 11;
    const cy = yy + h / 2 + 0.5;
    const d = right ? 1 : -1;
    drawPoly(
      ctx,
      [
        [cx - 3 * d, cy - 6],
        [cx + 4 * d, cy],
        [cx - 3 * d, cy + 6],
      ],
      gold ? '#102032' : '#fff',
    );
    drawTxt(
      ctx,
      label.replace(/[‹›]/g, '').trim(),
      x + w / 2 - 6 * d,
      yy + h / 2 + 0.6,
      sz,
      gold ? '#14202c' : '#fff',
      w - 25,
    );
    return;
  }
  drawTxt(
    ctx,
    label,
    x + w / 2,
    yy + h / 2 + 0.6,
    sz,
    gold ? '#14202c' : '#f9fdff',
    w - 8,
    gold ? '' : '#172331',
    HEAVY_FONT,
    'center',
    2,
  );
}

export function drawSign(
  ctx: ClassicDrawContext,
  name: string,
  x: number,
  y: number,
  w: number,
  hover = false,
  done = false,
): void {
  const yy = y - (hover ? 4 : 0);
  drawPoly(ctx, [[x - 8, yy + 12], [x + 8, yy + 12], [x, yy + 24]], '#121921', '#151c26', 2);
  drawPlate(ctx, x - w / 2, yy - 15, w, 29, true, hover);
  drawPoly(ctx, [[x - 6, yy + 12], [x + 6, yy + 12], [x, yy + 20]], '#f4a318');
  drawTxt(ctx, name, x, yy + 0.25, 17, '#122237', w - 17);
  if (done) {
    drawOval(ctx, x + w / 2 - 2, yy - 12, 11, 11, '#fff');
    drawOval(ctx, x + w / 2 - 2, yy - 12, 9.5, 9.5, '#118149');
    drawTxt(ctx, '✓', x + w / 2 - 2, yy - 12, 14, 'white', 20, '', REGULAR_FONT);
  }
}

export function drawPointerArrow(
  ctx: ClassicDrawContext,
  x: number,
  y: number,
  timeSeconds: number,
  good = false,
  small = false,
): void {
  ctx.save();
  ctx.translate(x, y + Math.sin(timeSeconds * 5) * 3);
  if (small) ctx.scale(0.76, 0.76);
  drawPoly(
    ctx,
    [[-6, -28], [6, -28], [6, -16], [13, -16], [0, 0], [-13, -16], [-6, -16]],
    good ? '#89ff67' : drawGrad(ctx, -28, 26, '#fff779', '#ffc400'),
    '#101821',
    2.3,
  );
  drawLine(ctx, -4, -26, 4, -26, 'white', 1.4);
  ctx.restore();
}

export function drawWorkMarker(
  ctx: ClassicDrawContext,
  x: number,
  y: number,
  timeSeconds: number,
  r = 15,
): void {
  ctx.beginPath();
  ctx.arc(x, y, r + Math.sin(5 * timeSeconds) * 1.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffcd1a44';
  ctx.fill();
  ctx.strokeStyle = '#102336';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.setLineDash([6, 3]);
  ctx.strokeStyle = '#ffe348';
  ctx.lineWidth = 2.7;
  ctx.stroke();
  ctx.setLineDash([]);
  drawPointerArrow(ctx, x, y - r - 4, timeSeconds, false, true);
}

export function drawStripes(
  ctx: ClassicDrawContext,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  drawRect(ctx, x, y, w, h, '#ffcb16');
  for (let j = x - 20; j < x + w + h; j += 20) {
    drawPoly(ctx, [[j, y], [j + 10, y], [j + 10 - h, y + h], [j - h, y + h]], '#17212b');
  }
  ctx.restore();
}

export function drawTonkaLogo(ctx: ClassicDrawContext, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.052);
  drawRect(ctx, -61, -18, 122, 42, '#111c26', 5, '#111c26', 4);
  drawRect(ctx, -61, -20, 122, 41, '#fff6cc', 5, '#182131', 2);
  drawRect(ctx, -58, -17, 116, 35, drawGrad(ctx, -17, 35, '#fe422b', '#c70b0c'), 3);
  drawTxt(ctx, 'Tonka', 0, 1, 38, 'white', 104, '#8d0c0e', '"Cooper Black",Georgia,serif', 'center', 1.3);
  drawRect(ctx, -101, 19, 202, 32, '#07101e', 4, '#07101e', 3);
  drawRect(ctx, -100, 18, 200, 30, '#ffca16', 3, '#fff388', 1.5);
  drawStripes(ctx, -100, 20, 16, 26);
  drawStripes(ctx, 84, 20, 16, 26);
  drawTxt(ctx, 'CONSTRUCTION', 0, 34, 24, '#101a28', 160);
  ctx.restore();
}
