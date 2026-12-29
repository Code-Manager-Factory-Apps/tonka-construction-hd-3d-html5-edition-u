import type { TargetId } from '../contracts.ts';
import type { MediaAtlas } from '../media/index.ts';
import { desertStages, mountainStages, routeHeight } from '../jobs/routes/roads.ts';
import {
  type ClassicDrawContext,
  drawBg,
  drawButtonPlate,
  drawFrameRect,
  drawGrad,
  drawGroup,
  drawLine,
  drawMovie,
  drawObject,
  drawOval,
  drawPlate,
  drawPointerArrow,
  drawPoly,
  drawPreview,
  drawRect,
  drawSign,
  drawTonkaLogo,
  drawTruck,
  drawTxt,
  drawWorkMarker,
  REGULAR_FONT,
} from './sprites.ts';
import type {
  ClassicBayId,
  ClassicHotTarget,
  ClassicPointer,
  ClassicPresentationState,
  ClassicSceneId,
} from './types.ts';
import { clamp, getLogicalWidth, getWorldWidth, LOGICAL_HEIGHT } from './viewport.ts';

const SITE_LABELS: Readonly<Record<number, string>> = {
  0: 'Tonka Land',
  1: 'Quarry',
  2: 'Snowy Mountain',
  3: 'Desert',
  4: 'Park',
  5: 'Castle',
  6: 'Skyscraper',
  7: 'Garage',
  9: 'Tonka City',
};

const CITY_WORK: Readonly<Record<4 | 5 | 6, readonly (readonly [number, string, readonly (readonly number[])[]])[]>> = {
  4: [
    [6, 'Dig the pond.', [[529, 116], [466, 207]]],
    [9, 'Fill the pond with water.', [[466, 200]]],
    [5, 'Set the footbridge across the pond.', [[506, 150, 31]]],
    [5, 'Install the play equipment.', [[142, 173, 16], [352, 272, 18], [501, 333, 20]]],
    [5, 'Finish the park.', [[158, 311, 24], [332, 115, 28], [396, 360, 55]]],
  ],
  5: [
    [6, 'Dig out the foundation.', [[298, 196], [446, 243], [308, 300], [428, 352]]],
    [9, 'Pour the castle footings.', [[303, 197], [506, 252], [222, 279], [432, 364]]],
    [5, 'Lift the towers into place.', [[293, 141, 33], [539, 177, 36], [203, 214, 39], [452, 302, 42]]],
    [5, 'Join the castle walls.', [[370, 166, 48], [448, 199, 50], [252, 192, 53], [493, 249, 56], [289, 259, 64], [364, 310, 66]]],
    [5, 'Lift the keep and roof into place.', [[365, 144, 69]]],
    [5, 'Lower the drawbridge.', [[301, 354, 73]]],
    [5, 'Fly the flags!', [[190, 124, 121], [536, 91, 123]]],
  ],
  6: [
    [6, 'Excavate the foundation.', [[313, 179], [243, 227], [392, 207], [329, 267], [482, 221], [421, 291]]],
    [5, 'Set the pilings in the four holes.', [[306, 187, 20], [444, 226, 22], [252, 232, 24], [391, 270, 26]]],
    [13, 'Drive the pilings down.', [[306, 187], [444, 226], [252, 232], [391, 270]]],
    [9, 'Pour the concrete floor.', [[351, 233]]],
    [9, 'Pour the foundation walls.', [[241, 183], [428, 171], [486, 270], [310, 291]]],
    [5, 'Erect the steel supports.', [[319, 133, 43], [497, 181, 46], [240, 199, 49], [430, 259, 52]]],
    [5, 'Connect the steel beams.', [[399, 168, 55], [295, 174, 57], [444, 223, 59], [334, 236, 61]]],
    [5, 'Stack three floors.', [[352, 219, 162], [352, 141, 162], [352, 66, 162]]],
    [5, 'Choose a facade and fit the windows.', [[356, 187, 96]]],
  ],
};

const BUILD_DEBRIS = [32, 30, 40, 50] as const;

export const GARAGE_BAYS: Readonly<
  Record<
    ClassicBayId,
    {
      readonly name: string;
      readonly truck: number;
      readonly base: readonly number[];
      readonly bits: readonly (readonly number[])[];
      readonly names: readonly string[];
      readonly bolts: readonly number[];
      readonly cab: 71 | 81 | 91;
    }
  >
> = {
  7: {
    name: 'Monster Truck',
    truck: 10,
    base: [12],
    bits: [[10, 11], [18], [20], [14, 16]],
    names: ['Body', 'Roll bar', 'Grille', 'Tires'],
    bolts: [30, 31, 34, 35],
    cab: 71,
  },
  8: {
    name: 'Bulldozer',
    truck: 2,
    base: [10],
    bits: [[11, 13], [12], [17, 19], [15]],
    names: ['Engine', 'Roll cage', 'Tracks', 'Blade'],
    bolts: [33, 34, 35, 37],
    cab: 81,
  },
  9: {
    name: 'Grader',
    truck: 4,
    base: [10, 13],
    bits: [[11, 12], [15, 17, 18], [21, 23], [19]],
    names: ['Rear wheels', 'Cab', 'Front wheels', 'Blade'],
    bolts: [24, 25, 26, 27],
    cab: 91,
  },
};

function isInside(pointer: ClassicPointer, x: number, y: number, w: number, h: number): boolean {
  return pointer.inside && pointer.x >= x && pointer.x < x + w && pointer.y >= y && pointer.y < y + h;
}

function registerHit(
  hot: ClassicHotTarget[],
  pointer: ClassicPointer,
  target: ClassicHotTarget,
): boolean {
  hot.push(target);
  return isInside(pointer, target.x, target.y, target.w, target.h);
}

function siteNumberForBuild(scene: ClassicSceneId): 4 | 5 | 6 {
  if (scene === 'castle') return 5;
  if (scene === 'skyscraper') return 6;
  return 4;
}

function getBuildJobPlan(site: 4 | 5 | 6) {
  const surveySpots =
    site === 4
      ? [[510, 70], [596, 92], [510, 274], [363, 231]]
      : site === 5
        ? [[280, 107], [573, 210], [422, 389], [170, 273]]
        : [[300, 112], [527, 190], [417, 324], [181, 243]];

  return [
    [0, 'Clear the old lot.', [[500, 144], [505, 339], [184, 204], [326, 269]]] as const,
    [-1, 'Survey the building site.', surveySpots] as const,
    ...CITY_WORK[site],
  ];
}

function drawDecorations(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  state: ClassicPresentationState,
  pointer: ClassicPointer,
  hot: ClassicHotTarget[],
  camOffset: number,
): void {
  for (const [id, x, y] of state.decor ?? []) {
    drawObject(ctx, atlas, id, 0, x, y, 1, true);
  }
  if (state.selectedDecor) {
    const w = getLogicalWidth(state.scene);
    registerHit(hot, pointer, {
      id: 'place-decor',
      kind: 'decor',
      x: 0,
      y: 0,
      w,
      h: LOGICAL_HEIGHT,
      payload: { decorId: state.selectedDecor },
    });
    if (pointer.inside && pointer.y < LOGICAL_HEIGHT) {
      ctx.globalAlpha = 0.7;
      drawObject(ctx, atlas, state.selectedDecor, 0, pointer.x + camOffset, pointer.y, 1, true);
      ctx.globalAlpha = 1;
    }
  }
}

function drawScrollingOverlay(
  ctx: ClassicDrawContext,
  pointer: ClassicPointer,
  hot: ClassicHotTarget[],
  logicalWidth: number,
  worldWidth: number,
  camX: number,
  truckX: number,
  markers: readonly { readonly name: string; readonly x: number; readonly y: number; readonly payload?: unknown }[],
): void {
  const prevTarget = markers.filter((t) => t.x < camX + 14).at(-1);
  const nextTarget = markers.find((t) => t.x > camX + logicalWidth - 14);
  if (prevTarget) {
    const hover = registerHit(hot, pointer, {
      id: `scroll-prev-${prevTarget.name}`,
      kind: 'scroll',
      x: 9,
      y: 190,
      w: 115,
      h: 34,
      payload: prevTarget.payload ?? prevTarget,
    });
    drawButtonPlate(ctx, `‹ ${prevTarget.name.toUpperCase()}`, 9, 190, 115, 34, true, hover, 14);
  }
  if (nextTarget) {
    const hover = registerHit(hot, pointer, {
      id: `scroll-next-${nextTarget.name}`,
      kind: 'scroll',
      x: logicalWidth - 124,
      y: 190,
      w: 115,
      h: 34,
      payload: nextTarget.payload ?? nextTarget,
    });
    drawButtonPlate(ctx, `${nextTarget.name.toUpperCase()} ›`, logicalWidth - 124, 190, 115, 34, true, hover, 14);
  }

  const left = logicalWidth / 2 - 97;
  drawRect(ctx, left - 5, 11, 204, 15, '#10243bea', 7);
  for (const q of markers) {
    drawOval(ctx, left + (q.x / worldWidth) * 194, 18.5, 2.4, 2.4, '#ffe128');
  }
  drawRect(
    ctx,
    left + (camX / worldWidth) * 194,
    13,
    (194 * logicalWidth) / worldWidth,
    11,
    '#fff2',
    3,
    '#efefda',
    1.2,
  );
  drawOval(ctx, left + (truckX / worldWidth) * 194, 18.5, 3.4, 3.4, '#ff5834');
}

function drawSpeechClip(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  state: ClassicPresentationState,
  logicalWidth: number,
): void {
  const clip = state.speechClip;
  if (!clip || !atlas.hasClip(clip.id)) return;
  const frames = atlas.getClip(clip.id);
  const t = state.elapsedSeconds - clip.start;
  if (t < 0 || t > frames.length / 8 + 0.25) return;
  const idx = Math.min(Math.floor(t * 8), frames.length - 1);
  const x = state.scene === 'land' ? 555 : logicalWidth - 98;
  drawFrameRect(ctx, atlas, frames[idx], x, 481, 0.89, false);
}

/** Hub (`land` / `map`) drawing order matching `game.js:map()`. */
export function drawHubScene(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  state: ClassicPresentationState,
  pointer: ClassicPointer,
  hot: ClassicHotTarget[],
): void {
  const T = state.elapsedSeconds;
  drawRect(ctx, 0, 0, 640, LOGICAL_HEIGHT, drawGrad(ctx, 0, 125, '#1696df', '#65d7f8', '#ffedbe'));
  for (let i = 0; i < 4; i++) {
    const x = ((T * 4 + i * 257) % 1040) - 190;
    for (let j = 0; j < 6; j++) {
      drawOval(ctx, x + j * 21, 76 - i * 18, 28, 8 + Math.sin(j * 0.77) * 6, '#ffefce');
    }
  }
  drawBg(ctx, atlas, 10);

  for (const j of [0, 1, 2, 3, 4, 5]) {
    const siteIdx = j + 1;
    if (state.won[siteIdx]) drawObject(ctx, atlas, `10.${j}`);
  }

  for (let i = 0; i < 11; i++) {
    const p = (T * 1.45 + i * 0.371) % 1;
    drawOval(ctx, 360 - p * 22 + 2 * Math.sin(p * 16 + i), 110 + p * 79, 1.6, 2.9, '#eaffff99');
  }

  const z = T % 22;
  for (const [id, delay] of [
    [21, 0],
    [22, 9],
    [23, 5],
    [24, 14],
  ] as const) {
    const clipId = `10.${id}`;
    if (!atlas.hasClip(clipId)) continue;
    const frames = atlas.getClip(clipId);
    const k = Math.floor((z - delay) * 8);
    if (k >= 0 && k < frames.length) {
      drawFrameRect(ctx, atlas, frames[k], 0, 0, 1, false);
    }
  }

  drawTonkaLogo(ctx, 115, 32);

  const zones: readonly (readonly [number, TargetId, number, number, number, number])[] = [
    [3, 'desert', 83, 160, 150, 150],
    [2, 'mountain', 454, 82, 315, 159],
    [9, 'city', 514, 193, 194, 162],
    [1, 'quarry', 235, 279, 195, 122],
    [7, 'garage', 407, 385, 180, 112],
  ];
  for (const [siteIdx, targetId, x, y, w, h] of zones) {
    registerHit(hot, pointer, {
      id: `zone-${targetId}`,
      kind: 'zone',
      x: x - w / 2,
      y: y - h / 2,
      w,
      h,
      targetId,
      payload: { site: siteIdx },
    });
  }

  const cityDone = Boolean(state.won[4] && state.won[5] && state.won[6]);
  const totalWon = [1, 2, 3, 4, 5, 6, 7].filter((k) => Boolean(state.won[k])).length;

  const hubSigns: readonly {
    readonly id: TargetId;
    readonly label: string;
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly done: boolean;
  }[] = [
    { id: 'desert', label: 'DESERT', x: 76, y: 185, w: 78, done: Boolean(state.won[3]) },
    { id: 'mountain', label: 'SNOWY MOUNTAIN', x: 446, y: 49, w: 148, done: Boolean(state.won[2]) },
    { id: 'city', label: 'TONKA CITY', x: 529, y: 128, w: 108, done: cityDone },
    { id: 'quarry', label: 'QUARRY', x: 231, y: 232, w: 84, done: Boolean(state.won[1]) },
    { id: 'garage', label: 'GARAGE', x: 408, y: 315, w: 83, done: Boolean(state.won[7]) },
  ];

  for (const s of hubSigns) {
    const hover = registerHit(hot, pointer, {
      id: `sign-${s.id}`,
      kind: 'sign',
      x: s.x - s.w / 2,
      y: s.y - 16,
      w: s.w,
      h: 40,
      targetId: s.id,
    });
    drawSign(ctx, s.label, s.x, s.y, s.w, hover || state.selectedTarget === s.id, s.done);
  }

  drawObject(ctx, atlas, '10.43', 0, 70, 415, 0.87);
  const tcHover = registerHit(hot, pointer, {
    id: 'sign-time-card',
    kind: 'sign',
    x: 70 - 49,
    y: 356 - 16,
    w: 98,
    h: 40,
    targetId: 'time-card',
  });
  drawSign(ctx, 'TIME CARD', 70, 356, 98, tcHover || state.selectedTarget === 'time-card', totalWon === 7);
  registerHit(hot, pointer, {
    id: 'zone-time-card',
    kind: 'zone',
    x: 30,
    y: 375,
    w: 84,
    h: 105,
    targetId: 'time-card',
  });

  if (!state.speechClip && atlas.hasClip('10.20')) {
    const idleFrame = atlas.getClipFrame('10.20', 0, 8);
    drawFrameRect(ctx, atlas, idleFrame, 555, 481, 0.89, false);
    registerHit(hot, pointer, {
      id: 'tonka-joe',
      kind: 'joe',
      x: 492,
      y: 310,
      w: 148,
      h: 170,
    });
  }
}

/** Tonka City hub (`city`) matching `game.js:city()`. */
export function drawCityScene(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  state: ClassicPresentationState,
  pointer: ClassicPointer,
  hot: ClassicHotTarget[],
): void {
  drawBg(ctx, atlas, 11);
  const lots: readonly (readonly [4 | 5 | 6, number, number, number])[] = [
    [4, 0, 105, 88],
    [5, 4, 193, 349],
    [6, 8, 472, 194],
  ];
  for (const [siteIdx, offset, x, y] of lots) {
    const won = Boolean(state.won[siteIdx]);
    drawObject(ctx, atlas, `11.${offset + (won ? siteIdx - 4 : 3)}`, won ? 1 : 0);
    const label = SITE_LABELS[siteIdx];
    registerHit(hot, pointer, {
      id: `city-lot-${siteIdx}`,
      kind: 'zone',
      x: x - 94,
      y: y - 90,
      w: 188,
      h: 168,
      payload: { site: siteIdx },
    });
    const signW = siteIdx === 6 ? 115 : 80;
    const hover = registerHit(hot, pointer, {
      id: `city-sign-${siteIdx}`,
      kind: 'sign',
      x: x - signW / 2,
      y: y - 30 - 16,
      w: signW,
      h: 40,
      payload: { site: siteIdx },
    });
    drawSign(ctx, label.toUpperCase(), x, y - 30, signW, hover, won);
  }
  registerHit(hot, pointer, {
    id: 'city-back-sign',
    kind: 'back',
    x: 6,
    y: 409,
    w: 77,
    h: 71,
  });
}

/** Quarry (`quarry`) matching `game.js:drawQuarry()`. */
export function drawQuarryScene(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  state: ClassicPresentationState,
  pointer: ClassicPointer,
  hot: ClassicHotTarget[],
): void {
  const W = getLogicalWidth('quarry');
  const world = getWorldWidth('quarry');
  const cam = clamp(state.camX, 0, world - W);
  const T = state.elapsedSeconds;
  const q = state.quarry ?? {
    piles: [0, 0, 0],
    rock: 0,
    cave: 0,
    cargo: '',
    gold: false,
    done: false,
    stones: [
      [291, 360],
      [446, 205],
    ],
    crusherTime: -50,
  };

  registerHit(hot, pointer, { id: 'drive', kind: 'drive', x: 0, y: 0, w: W, h: LOGICAL_HEIGHT });

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, LOGICAL_HEIGHT);
  ctx.clip();
  ctx.translate(-cam, 0);

  drawBg(ctx, atlas, 1);
  drawGroup(ctx, atlas, 1, [30, 31, 32]);

  if (atlas.hasClip('1.1')) {
    const crusherFrames = atlas.getClip('1.1');
    const crusherTime = q.crusherTime ?? -50;
    const crusherIdx = Math.min(49, Math.max(0, Math.floor((T - crusherTime) * 8)));
    drawFrameRect(ctx, atlas, crusherFrames[crusherIdx % crusherFrames.length], 1, 161, 1, false);
  }

  drawObject(ctx, atlas, '1.11', Math.min(4, q.cave));
  if (q.cave >= 5) drawMovie(ctx, atlas, '1.14', T, 1117, 211, 0.72, 9);

  const spots: readonly (readonly [number, number])[] = [
    [455, 411],
    [613, 255],
    [844, 228],
  ];
  spots.forEach((_pos, i) => {
    if (q.piles[i] < 3) drawObject(ctx, atlas, `1.${4 + i}`, q.piles[i]);
  });

  drawObject(ctx, atlas, '1.9', Math.min(q.rock, 3));
  if (q.rock === 3 && !q.gold) drawObject(ctx, atlas, '1.27');
  if (q.gold) drawObject(ctx, atlas, '10.0', 0, 124, 283, 1.4);

  for (const [sx, sy] of q.stones ?? [
    [291, 360],
    [446, 205],
  ]) {
    drawObject(ctx, atlas, '1.40', 0, sx, sy);
  }

  const scrollMarkers: { name: string; x: number; y: number; payload?: unknown }[] = [];
  const addWorkTarget = (
    id: string,
    name: string,
    x: number,
    y: number,
    r: number,
    payload: unknown,
  ) => {
    scrollMarkers.push({ name, x, y, payload });
    if (x < cam + 12 || x > cam + W - 12) return;
    const hover = registerHit(hot, pointer, {
      id,
      kind: 'work',
      x: x - cam - r,
      y: y - r - 12,
      w: 2 * r,
      h: 2 * r + 12,
      payload,
    });
    if (hover) drawOval(ctx, x, y + r * 0.51, r * 0.84, 9, '#fff9b666');
    drawPointerArrow(ctx, x, y - r * 0.52, T, false, false);
  };

  if (!q.done) {
    if (q.cargo) {
      addWorkTarget('quarry-hopper', 'Hopper', 153, 286, 75, { action: 'deliver-hopper' });
    } else {
      for (const i of [1, 2, 0] as const) {
        if (q.piles[i] >= 3) continue;
        const [x, y] = spots[i];
        addWorkTarget(
          `quarry-pile-${i}`,
          ['Dirt', 'Black rocks', 'Red rocks'][i],
          x,
          y,
          57,
          { action: i === 1 ? 'scoop-black' : i === 2 ? 'scoop-red' : 'scoop-dirt', pile: i },
        );
      }
      if (!q.gold) {
        addWorkTarget(
          'quarry-wall',
          q.rock === 3 ? 'Gold' : 'Rock wall',
          538,
          88,
          45,
          { action: 'strike-wall' },
        );
      }
      if (q.cave < 5) {
        addWorkTarget('quarry-cave', 'Cave', 1132, 304, 56, { action: 'explore-cave' });
      }
    }
  }

  const truckState = state.anim ? 2 : q.cargo ? 1 : state.truck.state;
  drawTruck(ctx, atlas, 0, state.truck.x, state.truck.y, state.truck.dir, truckState, state.truck.scale ?? 1);

  for (const [bx, by] of [
    [454, 92],
    [861, 53],
  ] as const) {
    registerHit(hot, pointer, {
      id: `quarry-back-${bx}`,
      kind: 'back',
      x: bx - cam - 28,
      y: by - 27,
      w: 56,
      h: 56,
    });
  }

  if (q.done) drawDecorations(ctx, atlas, state, pointer, hot, cam);
  ctx.restore();

  drawScrollingOverlay(ctx, pointer, hot, W, world, cam, state.truck.x, scrollMarkers);
}

function drawSnowArt(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  state: ClassicPresentationState,
  phase: number,
  step: number,
  world: number,
): void {
  const T = state.elapsedSeconds;
  for (const [start, end, n, steps] of [
    [13, 20, 0, 5],
    [26, 37, 2, 6],
    [21, 25, 4, 4],
  ] as const) {
    for (let j = start; j <= end; j++) {
      const order = n === 4 ? j - start : end - j;
      if (phase < n || (phase === n && order >= Math.floor(((end - start + 1) * step) / steps))) {
        drawObject(ctx, atlas, `2.${j}`);
      }
    }
  }
  for (const [n, x, id] of [
    [1, 798, '2.9'],
    [3, 1443, '2.11'],
    [5, 1740, '2.10'],
  ] as const) {
    if (phase <= n) {
      const carrying = phase === n && step === 1;
      const xx = carrying ? state.truck.x - (state.truck.dir === 9 ? -93 : 93) : x;
      if (atlas.hasClip(id)) {
        const frames = atlas.getClip(id);
        drawFrameRect(
          ctx,
          atlas,
          frames[Math.floor(frames.length * 0.5)],
          xx,
          carrying ? state.truck.y + 1 : routeHeight('mountain', xx) + 18,
          0.75,
          true,
        );
      }
      if (carrying) drawLine(ctx, xx, state.truck.y, state.truck.x, state.truck.y, '#161b2a', 2.3);
    }
  }
  drawMovie(ctx, atlas, '2.38', T, 984, 103, 0.6);
  for (let i = 0; i < 125; i++) {
    drawOval(ctx, (i * 223 + T * 23) % world, (i * 77 + T * (30 + (i % 32))) % LOGICAL_HEIGHT, 1.55, 1.55, '#fff9');
  }
}

function drawSandArt(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  state: ClassicPresentationState,
  pointer: ClassicPointer,
  hot: ClassicHotTarget[],
  phase: number,
  step: number,
  cam: number,
): void {
  const T = state.elapsedSeconds;
  drawGroup(ctx, atlas, 3, [1, 3, 5, 7, 9, 11]);
  if (phase !== 6) drawObject(ctx, atlas, '3.13');
  if (phase < 7) {
    const trainX = [181, 279, 375, 465, 561, 656, 1334][phase];
    drawPointerArrow(ctx, trainX, 55, T, true, true);
    registerHit(hot, pointer, {
      id: 'desert-train-horn',
      kind: 'train',
      x: trainX - cam - 40,
      y: 48,
      w: 80,
      h: 72,
    });
  }
  if (phase <= 5) {
    for (let z = 0; z < 44; z++) {
      const j = z + 114;
      if (!atlas.hasObject(`3.${j}`)) continue;
      const x = atlas.getObject(`3.${j}`).cx;
      let stage = phase;
      if (phase >= 2 && step > 0 && x < desertStages[phase].points[step - 1] + 45) stage++;
      if (stage <= 2) drawObject(ctx, atlas, `3.${j}`);
      else if (stage === 3) drawObject(ctx, atlas, `3.${j - 44}`);
      else if (stage === 4) drawObject(ctx, atlas, `3.${j - 88}`);
    }
    for (let j = 18; j < 26; j++) {
      if (!atlas.hasObject(`3.${j}`)) continue;
      const x = atlas.getObject(`3.${j}`).cx;
      if (phase === 5 && (!step || x > desertStages[5].points[step - 1] + 45)) {
        drawObject(ctx, atlas, `3.${j}`);
      }
    }
  }
  if (phase === 0) {
    desertStages[0].points.forEach((x, i) => {
      if (i >= step) {
        drawObject(ctx, atlas, `3.${[203, 204, 206, 202, 203][i]}`, 0, x, routeHeight('desert', x), 1.17, true);
      }
    });
  }
  if (phase <= 1) {
    for (const [i, list] of [
      [0, [168, 169, 170, 173, 174]],
      [1, [163, 164, 165]],
      [2, [158, 159, 160]],
    ] as const) {
      if (phase === 0 || i >= step) drawGroup(ctx, atlas, 3, list);
    }
  }
  if (phase > 6 || (phase === 6 && step > 0)) drawObject(ctx, atlas, '3.178');
  if (phase > 6) {
    drawPoly(
      ctx,
      [
        [1396, 248],
        [1554, 244],
        [1663, 300],
        [1447, 322],
      ],
      '#463d36',
      '#776859',
      3,
    );
    for (let i = 0; i < 3; i++) drawLine(ctx, 1440 + i * 66, 280 - i * 3, 1470 + i * 66, 279 - i * 3, '#ebdac7', 5);
    drawObject(ctx, atlas, '3.180');
  }
  drawMovie(ctx, atlas, '3.198', T, 1747, 119, 0.68);
}

/** Snowy Mountain (`mountain`) & Desert (`desert`) matching `game.js:drawRoad()`. */
export function drawRoadScene(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  state: ClassicPresentationState,
  pointer: ClassicPointer,
  hot: ClassicHotTarget[],
): void {
  const siteKey = state.scene === 'mountain' ? 'mountain' : 'desert';
  const siteNum = siteKey === 'mountain' ? 2 : 3;
  const W = getLogicalWidth(siteKey);
  const world = getWorldWidth(siteKey);
  const cam = clamp(state.camX, 0, world - W);
  const T = state.elapsedSeconds;

  const stages = siteKey === 'mountain' ? mountainStages : desertStages;
  const roadState = state.road ?? { stage: 0, step: 0, done: false };
  const activeStage = stages[roadState.stage] ?? stages[0];
  const tool = activeStage.tool;

  registerHit(hot, pointer, { id: 'drive', kind: 'drive', x: 0, y: 0, w: W, h: LOGICAL_HEIGHT });

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, LOGICAL_HEIGHT);
  ctx.clip();
  ctx.translate(-cam, 0);

  drawBg(ctx, atlas, siteNum);
  if (siteKey === 'mountain') {
    drawSnowArt(ctx, atlas, state, roadState.stage, roadState.step, world);
  } else {
    drawSandArt(ctx, atlas, state, pointer, hot, roadState.stage, roadState.step, cam);
  }

  const scrollMarkers: { name: string; x: number; y: number; payload?: unknown }[] = [];
  if (!roadState.done) {
    const x = activeStage.points[roadState.step] ?? activeStage.points[0];
    const y = routeHeight(siteKey, x);
    const label = tool === 3 ? (roadState.step ? 'Rescue' : 'Tow car') : tool === 14 ? 'Bridge' : 'Work here';
    scrollMarkers.push({ name: label, x, y, payload: { stage: roadState.stage, step: roadState.step } });
    if (x >= cam + 12 && x <= cam + W - 12) {
      const hover = registerHit(hot, pointer, {
        id: 'road-work-target',
        kind: 'work',
        x: x - cam - 56,
        y: y - 56 - 12,
        w: 112,
        h: 124,
        payload: { stage: roadState.stage, step: roadState.step },
      });
      if (hover) drawOval(ctx, x, y + 56 * 0.51, 56 * 0.84, 9, '#fff9b666');
      drawPointerArrow(ctx, x, y - 56 * 0.52, T, false, false);
    }
  }

  if (tool === 14) {
    const y = state.truck.y - 128;
    const lower = state.anim
      ? clamp((T - state.anim.start) / Math.max(0.01, state.anim.until - state.anim.start), 0, 1)
      : 0;
    drawObject(ctx, atlas, '3.12', 6 + (Math.floor(T * 14) % 2), state.truck.x, y, 0.78, true);
    const ly = y + 76 + lower * 61;
    drawLine(ctx, state.truck.x - 20, y + 23, state.truck.x - 39, ly, '#202731', 1.5);
    drawLine(ctx, state.truck.x + 18, y + 23, state.truck.x + 37, ly, '#202731', 1.5);
    drawObject(ctx, atlas, roadState.step ? '3.181' : '3.179', 0, state.truck.x, ly, 0.8, true);
  } else {
    const truckState = tool === 3 && roadState.step ? 2 : state.anim ? 1 : state.truck.state;
    drawTruck(ctx, atlas, tool, state.truck.x, state.truck.y, state.truck.dir, truckState, 0.91);
  }

  const backSigns =
    siteKey === 'mountain'
      ? [
          [601, 152],
          [1274, 86],
          [1872, 175],
        ]
      : [
          [602, 148],
          [1179, 154],
          [1696, 171],
        ];
  for (const [bx, by] of backSigns) {
    registerHit(hot, pointer, {
      id: `road-back-${bx}`,
      kind: 'back',
      x: bx - cam - 24,
      y: by - 26,
      w: 48,
      h: 52,
    });
  }

  if (roadState.done) drawDecorations(ctx, atlas, state, pointer, hot, cam);
  ctx.restore();

  drawScrollingOverlay(ctx, pointer, hot, W, world, cam, state.truck.x, scrollMarkers);
}

function drawPondBuild(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  T: number,
  phase: number,
  placed: readonly number[],
): void {
  const past = (i: number, k: number) => phase > i || (phase === i && placed.includes(k));
  drawObject(ctx, atlas, '4.4');
  if (phase === 2) {
    if (!past(2, 0)) drawObject(ctx, atlas, '4.6');
    if (!past(2, 1)) drawObject(ctx, atlas, '4.8');
    drawObject(ctx, atlas, '4.33');
  }
  if (phase >= 4) {
    ctx.save();
    ctx.translate(478, 171);
    ctx.scale(1.03, 1.03);
    ctx.translate(-478, -171);
    ctx.beginPath();
    ctx.moveTo(490, 89);
    ctx.bezierCurveTo(552, 63, 625, 95, 562, 137);
    ctx.bezierCurveTo(486, 179, 577, 212, 513, 246);
    ctx.bezierCurveTo(452, 280, 347, 233, 389, 187);
    ctx.bezierCurveTo(418, 153, 509, 179, 490, 89);
    ctx.fillStyle = drawGrad(ctx, 90, 170, '#6fd3f9', '#2180ae', '#3cabc4');
    ctx.fill();
    ctx.strokeStyle = '#804618';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.clip();
    for (let j = 0; j < 60; j++) {
      const x = 398 + ((j * 37) % 167) + Math.sin(T + j * 4) * 5;
      const y = 89 + ((j * 49) % 176);
      drawLine(ctx, x, y, x + 11, y - 1, '#c4f5ff99', 1.6);
    }
    ctx.restore();
  } else if (phase === 3) {
    drawObject(ctx, atlas, '4.5');
  }
  if (past(4, 0)) drawObject(ctx, atlas, '4.31', 0, 500, 164, 1.04, true);
  if (past(5, 0)) drawMovie(ctx, atlas, '4.15', T, 142, 173, 0.95);
  if (past(5, 1)) drawMovie(ctx, atlas, '4.17', T, 352, 272, 0.92);
  if (past(5, 2)) drawMovie(ctx, atlas, '4.19', T, 501, 333, 0.95);
  if (past(6, 0)) drawObject(ctx, atlas, '4.24', 0, 158, 311, 1.23, true);
  if (past(6, 1)) drawMovie(ctx, atlas, '4.25', T, 332, 115, 0.91);
  if (past(6, 2)) drawObject(ctx, atlas, '4.55', 0, 396, 373, 0.85, true);
}

function drawCastleBuild(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  T: number,
  phase: number,
  placed: readonly number[],
): void {
  const past = (i: number, k: number) => phase > i || (phase === i && placed.includes(k));
  if (phase === 2) {
    for (let j = 0; j < 4; j++) if (!past(2, j)) drawObject(ctx, atlas, `5.${j + 7}`);
    return;
  }
  drawObject(ctx, atlas, '5.5');
  if (past(6, 0)) {
    drawObject(ctx, atlas, '5.140');
    if (past(7, 0)) drawObject(ctx, atlas, '5.73');
    if (past(8, 0)) drawMovie(ctx, atlas, '5.120', T, 231, 113, 0.96);
    if (past(8, 1)) drawMovie(ctx, atlas, '5.122', T, 560, 92, 0.96);
    return;
  }
  for (const [p, i, j] of [
    [5, 0, 48],
    [5, 1, 50],
    [3, 0, 25],
    [4, 0, 33],
    [5, 2, 53],
    [3, 1, 27],
    [4, 1, 36],
    [5, 3, 56],
    [3, 2, 29],
    [5, 4, 64],
    [5, 5, 66],
    [4, 2, 39],
    [3, 3, 31],
    [4, 3, 42],
  ] as const) {
    if (past(p, i)) drawObject(ctx, atlas, `5.${j}`);
  }
}

function drawTowerBuild(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  phase: number,
  placed: readonly number[],
  done: boolean,
  skin: number,
  jobPlan: ReturnType<typeof getBuildJobPlan>,
): void {
  const past = (i: number, k: number) => phase > i || (phase === i && placed.includes(k));
  if (done) {
    drawObject(ctx, atlas, '6.6');
    drawObject(ctx, atlas, '6.96', skin);
    return;
  }
  if (phase === 2) {
    for (let k = 0; k < 6; k++) if (!past(2, k)) drawObject(ctx, atlas, `6.${13 + k}`);
    return;
  }
  const base: readonly (readonly [number, number])[] = [
    [300, 125],
    [548, 196],
    [430, 348],
    [172, 271],
  ];
  if (phase >= 6) drawPoly(ctx, base, drawGrad(ctx, 150, 195, '#eee7cb', '#aaa69d'), '#635b4e', 3);
  if (phase < 6) {
    jobPlan[3][2].forEach(([x, y, j], k) => {
      if (past(3, k)) {
        const driven = past(4, k);
        drawObject(ctx, atlas, `6.${j}`, 0, x, y - (driven ? 0 : 27), driven ? 0.38 : 0.85, true);
      }
    });
  }
  for (const [p, list] of [
    [6, [34, 35, 36, 37]],
    [7, [43, 46, 49, 52]],
    [8, [55, 57, 59, 61]],
  ] as const) {
    list.forEach((j, k) => {
      if (past(p, k)) drawObject(ctx, atlas, `6.${j}`);
    });
  }
  if (phase >= 9) {
    const levels = phase === 9 ? placed.length : 3;
    for (let j = 0; j < levels; j++) drawObject(ctx, atlas, '6.162', 0, 356, 241 - j * 76, 1, true);
  }
}

/** Phased City Builds (`park`, `castle`, `skyscraper`) matching `game.js:drawBuild()`. */
export function drawBuildScene(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  state: ClassicPresentationState,
  pointer: ClassicPointer,
  hot: ClassicHotTarget[],
): void {
  const site = siteNumberForBuild(state.scene);
  const T = state.elapsedSeconds;
  const b = state.build ?? {
    phase: 0,
    placed: [],
    done: false,
    skin: 0,
    cityTool: -1,
    heldLoad: null,
    selectedSkin: null,
  };
  const jobPlan = getBuildJobPlan(site);

  drawBg(ctx, atlas, b.phase === 0 ? 16 : site);

  if (b.phase === 0) {
    jobPlan[0][2].forEach(([x, y], k) => {
      if (!b.placed.includes(k)) drawObject(ctx, atlas, `16.${BUILD_DEBRIS[k]}`, 0, x, y, 1, true);
    });
  } else if (b.phase === 1) {
    jobPlan[1][2].forEach(([x, y], k) => {
      if (b.placed.includes(k)) drawObject(ctx, atlas, '4.34', 0, x, y, 1.6, true);
    });
  } else if (site === 4) {
    drawPondBuild(ctx, atlas, T, b.phase, b.placed);
  } else if (site === 5) {
    drawCastleBuild(ctx, atlas, T, b.phase, b.placed);
  } else {
    drawTowerBuild(ctx, atlas, b.phase, b.placed, Boolean(b.done), b.skin ?? 0, jobPlan);
  }

  if (b.phase > 0) {
    registerHit(hot, pointer, {
      id: 'build-back-sign',
      kind: 'back',
      x: 13,
      y: 238,
      w: 68,
      h: 60,
    });
  }

  if (b.done) {
    drawDecorations(ctx, atlas, state, pointer, hot, 0);
    return;
  }

  const stage = jobPlan[b.phase] ?? jobPlan[0];
  const [tool, _msg, list] = stage;
  const ready = tool === -1 || b.cityTool === tool;
  const left = list.map((_, i) => i).filter((i) => !b.placed.includes(i));

  if (!state.anim) {
    if (tool !== -1) {
      drawTruck(ctx, atlas, b.cityTool < 0 ? tool : b.cityTool, 96, 352, 3, 0, 0.72);
    }
    for (const i of left) {
      const [x, y, j] = list[i];
      const active = ready && (tool !== 5 || (b.heldLoad !== null && j === list[b.heldLoad]?.[2]));
      if (active) {
        drawWorkMarker(ctx, x, y, T, 16);
      } else {
        drawOval(ctx, x, y, 12, 12, '#193042bb');
        drawTxt(ctx, '×', x, y, 19, '#fff', 20, '', REGULAR_FONT);
      }
      registerHit(hot, pointer, {
        id: `build-spot-${i}`,
        kind: 'work',
        x: x - 27,
        y: y - 37,
        w: 54,
        h: 66,
        payload: { index: i, x, y, j },
      });
    }
  } else if (state.anim.kind === 'build') {
    const a = state.anim;
    const r = clamp((T - a.start) / Math.max(0.01, a.until - a.start), 0, 1);
    const ease = 1 - Math.pow(1 - r, 3);
    const ax = a.x ?? 320;
    const ay = a.y ?? 240;
    const atool = a.tool ?? tool;
    if (atool === 5) {
      const xx = 95 + (ax - 95) * ease;
      const yy = 344 + (ay - 344) * r - Math.sin(Math.PI * r) * 110;
      const candidateKey = `${site}.${a.j ?? 0}`;
      const key = atlas.hasObject(candidateKey) ? candidateKey : `6.${a.j ?? 0}`;
      drawLine(ctx, xx, 0, xx, yy, '#230f02', 2);
      drawPreview(ctx, atlas, key, site === 6 && a.j === 96 ? b.selectedSkin ?? 0 : 0, xx, yy, 115, 110);
      drawOval(ctx, xx, yy - 8, 6, 5, '#ffcb27');
    } else if (atool !== -1) {
      const tx = 109 + (ax - 165) * ease;
      const ty = 368 + (ay - 360) * ease;
      drawTruck(ctx, atlas, atool, tx, ty, 3, Math.floor(r * 5), 0.85);
      if (atool === 9) drawLine(ctx, tx + 44, ty, ax, ay, site === 4 ? '#7fd4ff' : '#c3bcb2', 6);
    }
  }

  if (!ready) {
    const options = [0, 6, 9, 13, 5] as const;
    drawRect(ctx, 134, 384, 482, 89, '#122034dd', 8, '#88a0ae', 1.5);
    options.forEach((id, i) => {
      const x = 141 + i * 94;
      const hover = registerHit(hot, pointer, {
        id: `build-tool-${id}`,
        kind: 'part',
        x,
        y: 390,
        w: 89,
        h: 77,
        payload: { toolId: id },
      });
      drawPlate(ctx, x, 390, 89, 75, id === tool, hover);
      drawPreview(ctx, atlas, `14.${id}`, 0, x + 44, 427, hover ? 86 : 80, 70);
    });
  } else if (tool === 5 && !state.anim) {
    const facade = site === 6 && b.phase === 10;
    const options = facade ? [0, 1, 2] : left;
    drawRect(ctx, 114, 393, 517, 79, '#13283eed', 6, '#99b2be', 1.5);
    options.forEach((i, k) => {
      const x = 123 + k * 83;
      const key = `${site}.${list[facade ? 0 : i][2]}`;
      const active = facade ? b.selectedSkin === i : b.heldLoad === i;
      const hover = registerHit(hot, pointer, {
        id: `crane-payload-${i}`,
        kind: 'part',
        x,
        y: 399,
        w: 77,
        h: 65,
        payload: { load: facade ? 0 : i, selectedSkin: facade ? i : null },
      });
      drawPlate(ctx, x, 399, 77, 64, active, hover);
      drawPreview(ctx, atlas, key, facade ? i : 0, x + 38, 431, 70, 57);
    });
    if (options.length <= 4) {
      drawTxt(ctx, b.heldLoad === null ? 'PICK A PART' : 'PLACE IT', 547, 423, 18, '#ffdb36', 118);
      drawTxt(ctx, b.heldLoad === null ? 'Click or drag' : 'Click the circle', 547, 445, 13, '#fff', 119, '', REGULAR_FONT);
    }
    if (b.heldLoad !== null && pointer.inside && pointer.y < 390 && pointer.y > 0) {
      const heldEntry = list[b.heldLoad];
      if (heldEntry) {
        const key = `${site}.${heldEntry[2]}`;
        ctx.globalAlpha = 0.65;
        drawLine(ctx, pointer.x, 0, pointer.x, pointer.y, '#081520', 1.6);
        drawPreview(ctx, atlas, key, facade ? b.selectedSkin ?? 0 : 0, pointer.x, pointer.y, 78, 70);
        ctx.globalAlpha = 1;
      }
    }
  }
}

/** Garage shop hub (`garage`) matching `game.js:drawShop()`. */
export function drawShopScene(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  state: ClassicPresentationState,
  pointer: ClassicPointer,
  hot: ClassicHotTarget[],
): void {
  drawBg(ctx, atlas, 12);
  drawGroup(ctx, atlas, 12, [0, 1, 2]);
  const fixed = state.garageFixed ?? {};
  for (const [bayId, x, y, sx, sy] of [
    [7, 144, 128, 138, 223],
    [8, 298, 235, 293, 350],
    [9, 496, 235, 507, 322],
  ] as const) {
    const info = GARAGE_BAYS[bayId];
    registerHit(hot, pointer, {
      id: `garage-zone-${bayId}`,
      kind: 'bay',
      x: x - 97,
      y: y - 87,
      w: 194,
      h: 170,
      payload: { bay: bayId },
    });
    const signW = bayId === 7 ? 139 : 107;
    const hover = registerHit(hot, pointer, {
      id: `garage-sign-${bayId}`,
      kind: 'bay',
      x: sx - signW / 2,
      y: sy - 16,
      w: signW,
      h: 40,
      payload: { bay: bayId },
    });
    drawSign(ctx, info.name.toUpperCase(), sx, sy, signW, hover, Boolean(fixed[bayId]));
  }
  registerHit(hot, pointer, {
    id: 'garage-back-sign',
    kind: 'back',
    x: 420,
    y: 86,
    w: 70,
    h: 65,
  });
}

function drawBayComponent(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  bay: ClassicBayId,
  j: number,
  color: Readonly<Record<number, number>>,
): void {
  const id = `${bay}.${j}`;
  if (!atlas.hasObject(id)) return;
  const obj = atlas.getObject(id);
  let frame = color[j] ?? 1;
  if (obj.frames.length === 1 || (j === 18 && bay === 7 && color[j] == null)) {
    frame = 0;
  }
  drawObject(ctx, atlas, id, frame);
}

/** Garage Bay (`bay`) matching `game.js:drawBay()`. */
export function drawBayScene(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  state: ClassicPresentationState,
  pointer: ClassicPointer,
  hot: ClassicHotTarget[],
): void {
  const bayState = state.bay ?? {
    bay: 7,
    fitted: [],
    tight: [],
    color: {},
    selectedPart: null,
    pickedPaint: null,
  };
  const bay = bayState.bay;
  const B = GARAGE_BAYS[bay];
  const T = state.elapsedSeconds;

  drawBg(ctx, atlas, bay);
  for (const j of B.base) drawBayComponent(ctx, atlas, bay, j, bayState.color);
  for (let k = 0; k < 4; k++) {
    if (bayState.fitted.includes(k)) {
      for (const j of B.bits[k]) drawBayComponent(ctx, atlas, bay, j, bayState.color);
    }
  }

  const fitted = bayState.fitted.length === 4;
  const done = bayState.tight.length === 4;

  if (!fitted) {
    drawRect(ctx, 7, 383, 626, 93, '#0b192bcf', 8, '#b5cad6', 1.4);
    B.bits.forEach((group, i) => {
      const x = 18 + i * 154;
      const j = group[0];
      const id = `${bay}.${j}`;
      if (bayState.fitted.includes(i)) {
        drawTxt(ctx, '✓', x + 69, 427, 38, '#8ef685', 58, '', REGULAR_FONT);
        return;
      }
      const hover = registerHit(hot, pointer, {
        id: `bay-part-${i}`,
        kind: 'part',
        x,
        y: 389,
        w: 139,
        h: 80,
        payload: { partIndex: i },
      });
      drawPlate(ctx, x, 389, 139, 78, bayState.selectedPart === i, hover);
      const frameCount = atlas.hasObject(id) ? atlas.getObject(id).frames.length : 1;
      drawPreview(ctx, atlas, id, bay === 7 && j === 18 ? 0 : Math.min(1, frameCount - 1), x + 69, 417, 119, 47);
      drawTxt(ctx, B.names[i].toUpperCase(), x + 69, 454, 15, bayState.selectedPart === i ? '#18293a' : 'white', 130);
    });

    if (bayState.selectedPart !== null) {
      const i = bayState.selectedPart;
      const j = B.bits[i][0];
      const id = `${bay}.${j}`;
      if (atlas.hasObject(id)) {
        const obj = atlas.getObject(id);
        ctx.globalAlpha = 0.36;
        for (const bit of B.bits[i]) drawBayComponent(ctx, atlas, bay, bit, bayState.color);
        ctx.globalAlpha = 1;
        drawWorkMarker(ctx, obj.cx, obj.cy, T);
        registerHit(hot, pointer, {
          id: `bay-fit-${i}`,
          kind: 'work',
          x: obj.cx - Math.max(39, obj.w * 0.42),
          y: Math.max(0, obj.cy - Math.max(39, obj.h * 0.39)),
          w: Math.max(78, obj.w * 0.84),
          h: Math.max(78, obj.h * 0.78),
          payload: { fitPart: i, x: obj.cx, y: obj.cy },
        });
        if (pointer.inside && pointer.y < 380) {
          ctx.globalAlpha = 0.7;
          drawPreview(ctx, atlas, id, 0, pointer.x, pointer.y, 118, 84);
          ctx.globalAlpha = 1;
        }
      }
    }
  } else if (!done) {
    for (const j of B.bolts) {
      const id = `${bay}.${j}`;
      if (!atlas.hasObject(id)) continue;
      const obj = atlas.getObject(id);
      const locked = bayState.tight.includes(j);
      if (!locked) drawWorkMarker(ctx, obj.cx, obj.cy, T, 12);
      drawObject(ctx, atlas, id, locked ? 1 : 0, obj.cx, obj.cy, 1.3, true);
      if (!locked) {
        registerHit(hot, pointer, {
          id: `bay-bolt-${j}`,
          kind: 'bolt',
          x: obj.cx - 20,
          y: obj.cy - 25,
          w: 40,
          h: 48,
          payload: { bolt: j, x: obj.cx, y: obj.cy },
        });
      }
    }
  } else {
    registerHit(hot, pointer, {
      id: 'bay-paint-truck',
      kind: 'paint',
      x: 0,
      y: 0,
      w: 640,
      h: 383,
    });
    drawRect(ctx, 10, 388, 620, 82, '#0f2035e8', 8, '#8e9fac', 1.4);
    for (let i = 0; i < 6; i++) {
      const x = 44 + 51 * i;
      const hover = registerHit(hot, pointer, {
        id: `bay-paint-swatch-${i}`,
        kind: 'paint',
        x: x - 23,
        y: 391,
        w: 46,
        h: 76,
        payload: { paint: i + 2 },
      });
      if (hover || bayState.pickedPaint === i + 2) {
        drawRect(ctx, x - 22, 393, 44, 72, '#ffdb40', 5, '#fff3a1', 1.5);
      }
      drawPreview(ctx, atlas, `7.${i + 2}`, 0, x, 429, 36, 65);
    }
    const paintAllHover = registerHit(hot, pointer, {
      id: 'bay-paint-all',
      kind: 'paint',
      x: 339,
      y: 408,
      w: 93,
      h: 40,
      payload: { action: 'paint-all' },
    });
    drawButtonPlate(ctx, 'PAINT ALL', 339, 408, 93, 40, false, paintAllHover);
    const washHover = registerHit(hot, pointer, {
      id: 'bay-wash',
      kind: 'paint',
      x: 442,
      y: 408,
      w: 66,
      h: 40,
      payload: { action: 'wash' },
    });
    drawButtonPlate(ctx, 'WASH', 442, 408, 66, 40, false, washHover);
    const cabHover = registerHit(hot, pointer, {
      id: 'bay-cab',
      kind: 'bay',
      x: 518,
      y: 408,
      w: 103,
      h: 40,
      payload: { action: 'open-cab', cab: B.cab },
    });
    drawButtonPlate(ctx, 'CAB ›', 518, 408, 103, 40, true, cabHover, 19);
  }

  const [bx, by] = bay === 7 ? [599, 106] : bay === 8 ? [589, 111] : [571, 151];
  registerHit(hot, pointer, {
    id: 'bay-back-sign',
    kind: 'back',
    x: bx - 25,
    y: by - 27,
    w: 50,
    h: 54,
  });
}

/** First-person Cab (`cab`) matching `game.js:drawCab()`. */
export function drawCabScene(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  state: ClassicPresentationState,
  pointer: ClassicPointer,
  hot: ClassicHotTarget[],
): void {
  const cab = state.cab ?? { cab: 71, running: false, tilt: 0, road: 0, speed: 0 };
  const id = cab.cab;
  drawBg(ctx, atlas, id);

  if (cab.running) {
    for (let j = 0; j < 12; j++) {
      const t = (j / 12 + cab.road * 0.77) % 1;
      const v = t * t;
      const y = 47 + v * 256;
      const x = 320 - cab.tilt * 95 * v;
      for (const i of [-1, 1] as const) {
        const dx = i * (13 + v * 329);
        drawObject(ctx, atlas, '1.68', 0, x + dx, y, Math.max(0.07, v * 2.25), true);
      }
      drawLine(ctx, x, y, x, y + v * 22, '#fff2ae', 0.6 + v * 7);
    }
  }

  drawObject(ctx, atlas, `${id}.0`, 0);

  if (id === 71 || id === 91) {
    const x = id === 71 ? 242 : 320;
    const y = id === 71 ? 228 : 260;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(cab.tilt * 0.97);
    if (id === 91) {
      drawObject(ctx, atlas, '91.41', 0, 0, 0);
    } else {
      for (const j of [13, 14, 16] as const) {
        if (atlas.hasObject(`71.${j}`)) {
          const obj = atlas.getObject(`71.${j}`);
          drawObject(ctx, atlas, `71.${j}`, 0, obj.cx - x, obj.cy - y);
        }
      }
      for (const j of [-1, 1] as const) drawLine(ctx, 0, 0, 63 * j, -13, '#24252b', 12);
      drawRect(ctx, -31, -16, 62, 32, '#292b30', 7, '#111', 2);
      drawTxt(ctx, 'Tonka', 0, 0, 15, '#ffca28', 53);
    }
    ctx.restore();
  } else {
    for (const i of [-1, 1] as const) {
      const x = 321 + 200 * i;
      drawLine(ctx, x, 402, x + 20 * cab.tilt, 283, '#30363c', 13);
      drawOval(ctx, x + 20 * cab.tilt, 283, 17, 25, '#141c26');
    }
  }

  registerHit(hot, pointer, { id: 'cab-wheel', kind: 'wheel', x: 161, y: 140, w: 312, h: 202 });
  registerHit(hot, pointer, {
    id: 'cab-back-sign',
    kind: 'back',
    x: 1,
    y: id === 91 ? 281 : 43,
    w: 64,
    h: 90,
  });
}

/** Render any Classic 96 playfield scene into `ctx`, returning its active hot targets. */
export function renderClassicScene(
  ctx: ClassicDrawContext,
  atlas: MediaAtlas,
  state: ClassicPresentationState,
  pointer: ClassicPointer,
): ClassicHotTarget[] {
  const hot: ClassicHotTarget[] = [];
  const W = getLogicalWidth(state.scene);

  switch (state.scene) {
    case 'land':
      drawHubScene(ctx, atlas, state, pointer, hot);
      break;
    case 'city':
      drawCityScene(ctx, atlas, state, pointer, hot);
      break;
    case 'quarry':
      drawQuarryScene(ctx, atlas, state, pointer, hot);
      break;
    case 'mountain':
    case 'desert':
      drawRoadScene(ctx, atlas, state, pointer, hot);
      break;
    case 'park':
    case 'castle':
    case 'skyscraper':
      drawBuildScene(ctx, atlas, state, pointer, hot);
      break;
    case 'garage':
      drawShopScene(ctx, atlas, state, pointer, hot);
      break;
    case 'bay':
      drawBayScene(ctx, atlas, state, pointer, hot);
      break;
    case 'cab':
      drawCabScene(ctx, atlas, state, pointer, hot);
      break;
  }

  drawSpeechClip(ctx, atlas, state, W);
  return hot;
}

const SCENE_SHEETS: Readonly<Record<ClassicSceneId, readonly string[]>> = {
  land: ['b10', '10_0', '10_1', '10_2', '10_3', '14_0', '14_1', '14_2', '14_3'],
  city: ['b11', '11_0'],
  quarry: ['b1', '1_0', '1_1', '10_0', '10_1', '10_2', '10_3'],
  mountain: ['b2', '2_0', '3_0'],
  desert: ['b3', '3_0'],
  park: ['b4', 'b16', '4_0', '4_1', '4_2', '14_0', '14_1', '14_2', '14_3', '16_0'],
  castle: ['b5', 'b16', '5_0', '14_0', '14_1', '14_2', '14_3', '16_0'],
  skyscraper: ['b6', 'b16', '6_0', '14_0', '14_1', '14_2', '14_3', '16_0'],
  garage: ['b12', '12_0'],
  bay: ['b7', 'b8', 'b9', '7_0', '8_0', '9_0'],
  cab: ['b71', 'b81', 'b91', '71_0', '81_0', '91_0', '1_0', '1_1'],
};

/** Preload all sprite sheets and backgrounds needed for a Classic scene through the shared atlas. */
export async function preloadClassicSceneSheets(atlas: MediaAtlas, scene: ClassicSceneId): Promise<void> {
  const keys = SCENE_SHEETS[scene].filter((k) => atlas.hasSheet(k));
  await Promise.all(keys.map((k) => atlas.loadSheet(k)));
}
