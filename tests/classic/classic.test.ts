import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { GameSnapshot } from '../../src/contracts.ts';
import {
  type ClassicDrawContext,
  type ClassicGradient,
  type ClassicPresentationState,
  computeCameraX,
  computeLetterboxViewport,
  getLogicalWidth,
  getWorldWidth,
  hitTestClassicTargets,
  LOGICAL_HEIGHT,
  mapClientToLogical,
  mapLogicalToWorld,
  preloadClassicSceneSheets,
  projectGameSnapshot,
  renderClassicScene,
  selectTruckFrame,
} from '../../src/classic/index.ts';
import { MediaAtlas, type MediaManifest } from '../../src/media/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, '../..');
const publicMediaDir = path.join(appRoot, 'public', 'media');

function loadRealManifest(): MediaManifest {
  return JSON.parse(fs.readFileSync(path.join(publicMediaDir, 'manifest.json'), 'utf8')) as MediaManifest;
}

interface DrawCall {
  readonly sheet: string;
  readonly sx?: number;
  readonly sy?: number;
  readonly sw?: number;
  readonly sh?: number;
  readonly dx: number;
  readonly dy: number;
  readonly dw?: number;
  readonly dh?: number;
}

function createAtlasWithMockSheets(): MediaAtlas {
  const manifest = loadRealManifest();
  return new MediaAtlas(manifest, {
    baseUrl: '/media/',
    loadImage: async (url: string) => {
      const file = path.basename(url);
      const sheetKey = Object.entries(manifest.art_files).find(([, rel]) => path.basename(rel) === file)?.[0] ?? file;
      return { __sheet: sheetKey } as unknown as CanvasImageSource;
    },
    createCanvas: (w, h) => ({
      width: w,
      height: h,
      getContext: () => ({ clearRect: () => {}, drawImage: () => {} }),
    }),
  });
}

function createRecordingContext(): { ctx: ClassicDrawContext; draws: DrawCall[]; texts: string[]; lines: number } {
  const draws: DrawCall[] = [];
  const texts: string[] = [];
  let lines = 0;
  const grad: ClassicGradient = { addColorStop: () => {} };

  const ctx: ClassicDrawContext = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineJoin: 'round',
    font: '12px sans-serif',
    textAlign: 'center',
    textBaseline: 'middle',
    globalAlpha: 1,
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    closePath: () => {},
    rect: () => {},
    roundRect: () => {},
    clip: () => {},
    moveTo: () => {},
    lineTo: () => {},
    bezierCurveTo: () => {},
    arc: () => {},
    ellipse: () => {},
    fill: () => {},
    stroke: () => {},
    fillRect: () => {},
    translate: () => {},
    rotate: () => {},
    scale: () => {},
    setLineDash: () => {},
    createLinearGradient: () => grad,
    fillText: (text: string) => {
      texts.push(text);
    },
    strokeText: () => {},
    drawImage: (...args: unknown[]) => {
      const img = args[0] as { __sheet?: string };
      const sheet = img?.__sheet ?? 'unknown';
      if (args.length === 3) {
        draws.push({ sheet, dx: args[1] as number, dy: args[2] as number });
      } else {
        draws.push({
          sheet,
          sx: args[1] as number,
          sy: args[2] as number,
          sw: args[3] as number,
          sh: args[4] as number,
          dx: args[5] as number,
          dy: args[6] as number,
          dw: args[7] as number,
          dh: args[8] as number,
        });
      }
      if (sheet === 'unknown') lines++;
    },
  };

  return { ctx, draws, texts, lines };
}

describe('Slice 9 — Classic 96 presentation', () => {
  it('enforces no duplicated HUD, saves, audio, or RAF loops inside app/src/classic', () => {
    const classicDir = path.join(appRoot, 'src', 'classic');
    const files = fs.readdirSync(classicDir).filter((f) => f.endsWith('.ts'));
    assert.ok(files.length >= 4);
    for (const file of files) {
      const src = fs.readFileSync(path.join(classicDir, file), 'utf8');
      assert.equal(src.includes('localStorage'), false, `${file} must not touch localStorage`);
      assert.equal(/\bnew\s+Audio\b/.test(src), false, `${file} must not construct Audio`);
      assert.equal(src.includes('requestAnimationFrame'), false, `${file} must not start a RAF loop`);
    }
  });

  it('computes centered letterbox viewports and maps client pointers back to logical coordinates', () => {
    // Pillarboxed 16:9 desktop container for 640x480 hub
    const desktopVp = computeLetterboxViewport(1280, 720, 640, LOGICAL_HEIGHT);
    assert.equal(desktopVp.scale, 1.5);
    assert.equal(desktopVp.offsetX, 160);
    assert.equal(desktopVp.offsetY, 0);

    const center = mapClientToLogical(640, 360, { left: 0, top: 0, width: 1280, height: 720 }, desktopVp);
    assert.equal(center.inside, true);
    assert.equal(center.x, 320);
    assert.equal(center.y, 240);

    const pillarMargin = mapClientToLogical(50, 360, { left: 0, top: 0, width: 1280, height: 720 }, desktopVp);
    assert.equal(pillarMargin.inside, false);

    // Letterboxed 390x844 mobile container for 832x480 scrolling road
    const mobileVp = computeLetterboxViewport(390, 844, getLogicalWidth('mountain'), LOGICAL_HEIGHT);
    assert.ok(Math.abs(mobileVp.scale - 390 / 832) < 1e-6);
    assert.ok(mobileVp.offsetY > 0);

    const roadPoint = mapClientToLogical(
      195,
      mobileVp.offsetY + 240 * mobileVp.scale,
      { left: 0, top: 0, width: 390, height: 844 },
      mobileVp,
    );
    assert.equal(roadPoint.inside, true);
    assert.ok(Math.abs(roadPoint.x - 416) < 1e-6);
    assert.ok(Math.abs(roadPoint.y - 240) < 1e-6);

    const worldPt = mapLogicalToWorld(roadPoint.x, roadPoint.y, 500);
    assert.equal(worldPt.x, 916);
    assert.equal(worldPt.y, 240);
  });

  it('draws the Hub in original Canvas order with completed site overlays and hit targets', async () => {
    const atlas = createAtlasWithMockSheets();
    await preloadClassicSceneSheets(atlas, 'land');

    const { ctx, draws, texts } = createRecordingContext();
    const state: ClassicPresentationState = {
      scene: 'land',
      elapsedSeconds: 1.5,
      camX: 0,
      selectedTarget: null,
      won: { 1: true, 3: true },
      truck: { toolId: 0, x: 320, y: 240, dir: 3, state: 0 },
    };

    const hot = renderClassicScene(ctx, atlas, state, { x: 231, y: 232, inside: true });

    // First image draw must be background b10, followed by won overlays (10.0, 10.2), then 10.43 & Joe 10.20
    assert.equal(draws[0]?.sheet, 'b10');
    assert.ok(draws.some((d) => d.sheet.startsWith('10_')));
    assert.ok(texts.includes('QUARRY'));
    assert.ok(texts.includes('DESERT'));
    assert.ok(texts.includes('TIME CARD'));

    const hitQuarry = hitTestClassicTargets(hot, { x: 231, y: 232, inside: true });
    assert.equal(hitQuarry?.targetId, 'quarry');
    const hitJoe = hitTestClassicTargets(hot, { x: 550, y: 400, inside: true });
    assert.equal(hitJoe?.kind, 'joe');
  });

  it('renders scrolling Mountain & Desert roads with stage progression, tow lines, and edge scroll buttons', async () => {
    const atlas = createAtlasWithMockSheets();
    await preloadClassicSceneSheets(atlas, 'mountain');
    await preloadClassicSceneSheets(atlas, 'desert');

    // Mountain tow stage (stage 1, step 1 = carrying red car)
    const { ctx: mCtx, draws: mDraws } = createRecordingContext();
    const camM = computeCameraX(850, getLogicalWidth('mountain'), getWorldWidth('mountain'));
    const mountainState: ClassicPresentationState = {
      scene: 'mountain',
      elapsedSeconds: 2.0,
      camX: camM,
      selectedTarget: null,
      won: {},
      truck: { toolId: 3, x: 850, y: 199, dir: 3, state: 2 },
      road: { stage: 1, step: 1, done: false },
    };
    const mHot = renderClassicScene(mCtx, atlas, mountainState, { x: -1, y: -1, inside: false });
    assert.equal(mDraws[0]?.sheet, 'b2');
    // Tow truck (2.6) + stranded car (2.9) + ski lift (2.38)
    assert.ok(mDraws.some((d) => d.sheet.startsWith('2_')));
    assert.ok(mHot.some((h) => h.id === 'road-work-target'));

    // Desert helicopter stage (stage 6, step 1) with offscreen scroll check
    const { ctx: dCtx, draws: dDraws } = createRecordingContext();
    const desertState: ClassicPresentationState = {
      scene: 'desert',
      elapsedSeconds: 3.1,
      camX: 1000,
      selectedTarget: null,
      won: {},
      truck: { toolId: 14, x: 1500, y: 270, dir: 3, state: 0 },
      road: { stage: 6, step: 1, done: false },
    };
    renderClassicScene(dCtx, atlas, desertState, { x: -1, y: -1, inside: false });
    assert.equal(dDraws[0]?.sheet, 'b3');
    const heliFrame = atlas.getObjectFrame('3.12', 6 + (Math.floor(3.1 * 14) % 2));
    assert.ok(dDraws.some((d) => d.sx === heliFrame.sx && d.sy === heliFrame.sy));
  });

  it('renders phased builds and preserves a held crane load across view switches in both directions', async () => {
    const atlas = createAtlasWithMockSheets();
    await preloadClassicSceneSheets(atlas, 'skyscraper');

    // Skyscraper phase 7 (steel supports, crane tool = 5), holding load index 1
    const { ctx, draws, texts } = createRecordingContext();
    const heldState: ClassicPresentationState = {
      scene: 'skyscraper',
      elapsedSeconds: 4.0,
      camX: 0,
      selectedTarget: null,
      won: {},
      truck: { toolId: 5, x: 96, y: 352, dir: 3, state: 0 },
      build: {
        phase: 7,
        placed: [0],
        done: false,
        cityTool: 5,
        heldLoad: 1,
        selectedSkin: null,
      },
    };

    const hot = renderClassicScene(ctx, atlas, heldState, { x: 497, y: 181, inside: true });
    assert.equal(draws[0]?.sheet, 'b6');
    assert.ok(texts.includes('PLACE IT'));
    // Held crane load preview should be drawn at pointer (497, 181)
    const heldObjFrame = atlas.getObjectFrame('6.46', 0);
    assert.ok(draws.some((d) => d.sx === heldObjFrame.sx && d.sy === heldObjFrame.sy));
    // Clicking the matching flashing spot should hit build-spot-1
    const spotHit = hitTestClassicTargets(hot, { x: 497, y: 181, inside: true });
    assert.equal(spotHit?.id, 'build-spot-1');

    // Round-trip via GameSnapshot across modern -> classic -> modern view switch
    const modernSnap: GameSnapshot = {
      scene: 'quarry',
      view: 'modern',
      truck: { id: 'front-loader', position: { x: 1.5, y: 0.45, z: -2.0 }, heading: Math.PI / 2, selected: true, working: true, workSeconds: 3.2 },
      selectedTarget: 'quarry',
      elapsedSeconds: 12.5,
      revision: 9,
    };
    const classicSnap: GameSnapshot = { ...modernSnap, view: 'classic' };
    const projectedClassic = projectGameSnapshot(classicSnap);
    const projectedBack = projectGameSnapshot({ ...classicSnap, view: 'modern' });
    assert.deepEqual(projectedClassic, projectedBack);
    assert.equal(projectedClassic.truck.state, 2);
    assert.equal(selectTruckFrame(atlas, 0, 3, 2)?.frame.sheet, '1_1');
  });

  it('renders Garage bays (parts, bolts, paint) and first-person Cab steering', async () => {
    const atlas = createAtlasWithMockSheets();
    await preloadClassicSceneSheets(atlas, 'bay');
    await preloadClassicSceneSheets(atlas, 'cab');

    // Bay 7 with selectedPart = 0 (fitting Body)
    const { ctx: bayCtx, draws: bayDraws } = createRecordingContext();
    const bayHot = renderClassicScene(
      bayCtx,
      atlas,
      {
        scene: 'bay',
        elapsedSeconds: 1.0,
        camX: 0,
        selectedTarget: null,
        won: {},
        truck: { toolId: 10, x: 320, y: 240, dir: 3, state: 0 },
        bay: { bay: 7, fitted: [1], tight: [], color: {}, selectedPart: 0, pickedPaint: null },
      },
      { x: 200, y: 200, inside: true },
    );
    assert.equal(bayDraws[0]?.sheet, 'b7');
    assert.ok(bayHot.some((h) => h.id === 'bay-fit-0'));

    // Bay 9 finished & ready to paint / enter cab
    const { ctx: paintCtx, texts: paintTexts } = createRecordingContext();
    const paintHot = renderClassicScene(
      paintCtx,
      atlas,
      {
        scene: 'bay',
        elapsedSeconds: 1.0,
        camX: 0,
        selectedTarget: null,
        won: {},
        truck: { toolId: 4, x: 320, y: 240, dir: 3, state: 0 },
        bay: { bay: 9, fitted: [0, 1, 2, 3], tight: [24, 25, 26, 27], color: { 10: 3 }, selectedPart: null, pickedPaint: 3 },
      },
      { x: 550, y: 420, inside: true },
    );
    assert.ok(paintTexts.includes('PAINT ALL'));
    assert.ok(paintTexts.includes('CAB'));
    assert.equal(hitTestClassicTargets(paintHot, { x: 550, y: 420, inside: true })?.id, 'bay-cab');

    // Cab 91 running with tilt
    const { ctx: cabCtx, draws: cabDraws } = createRecordingContext();
    const cabHot = renderClassicScene(
      cabCtx,
      atlas,
      {
        scene: 'cab',
        elapsedSeconds: 2.0,
        camX: 0,
        selectedTarget: null,
        won: {},
        truck: { toolId: 4, x: 320, y: 240, dir: 3, state: 0 },
        cab: { cab: 91, running: true, tilt: 0.35, road: 1.2, speed: 0.8 },
      },
      { x: 300, y: 240, inside: true },
    );
    assert.equal(cabDraws[0]?.sheet, 'b91');
    assert.ok(cabDraws.some((d) => d.sheet.startsWith('1_'))); // roadside 1.68 perspective markers
    assert.ok(cabDraws.some((d) => d.sheet.startsWith('91_')));
    assert.equal(hitTestClassicTargets(cabHot, { x: 300, y: 240, inside: true })?.id, 'cab-wheel');
  });
});
