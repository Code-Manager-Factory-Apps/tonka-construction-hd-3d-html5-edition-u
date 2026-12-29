import type { HudLayoutReport, ViewportRect } from './types.ts';

export function rectsOverlap(a: ViewportRect, b: ViewportRect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function isWithinViewport(rect: ViewportRect, width: number, height: number): boolean {
  return (
    rect.x >= 0 &&
    rect.y >= 0 &&
    rect.x + rect.width <= width &&
    rect.y + rect.height <= height
  );
}

/**
 * Computes the expected HUD layout regions matching `blueprint.css` at a given viewport size
 * and verifies that no HUD controls overlap or exceed viewport bounds.
 */
export function evaluateHudLayout(
  viewportWidth: number,
  viewportHeight: number,
  options: { showSigns?: boolean; showVirtualStick?: boolean; showTray?: boolean } = {}
): HudLayoutReport {
  const isMobile = viewportWidth <= 760;
  const showSigns = options.showSigns ?? true;
  const showVirtualStick = options.showVirtualStick ?? isMobile;
  const showTray = options.showTray ?? true;

  const topbarHeight = isMobile ? 58 : 68;
  const controlbarHeight = isMobile ? 106 : 88;
  const playfieldTop = topbarHeight;
  const playfieldHeight = Math.max(0, viewportHeight - topbarHeight - controlbarHeight);

  const regions: ViewportRect[] = [
    { id: 'topbar', x: 0, y: 0, width: viewportWidth, height: topbarHeight },
    { id: 'controlbar', x: 0, y: viewportHeight - controlbarHeight, width: viewportWidth, height: controlbarHeight },
  ];

  // Joe card & hint inside playfield
  const joeWidth = isMobile ? viewportWidth - 20 : Math.min(390, Math.round(viewportWidth * 0.42));
  const joeHeight = isMobile ? 50 : 58;
  const joeX = isMobile ? 10 : 16;
  const joeY = playfieldTop + (isMobile ? 8 : 12);
  regions.push({ id: 'joe-card', x: joeX, y: joeY, width: joeWidth, height: joeHeight });

  const hintWidth = isMobile ? 170 : 196;
  const hintHeight = isMobile ? 22 : 26;
  const hintX = viewportWidth - hintWidth - (isMobile ? 10 : 16);
  const hintY = playfieldTop + (isMobile ? 66 : 12);
  regions.push({ id: 'world-hint', x: hintX, y: hintY, width: hintWidth, height: hintHeight });

  // Contextual tray at bottom of playfield
  const trayHeight = showTray ? (isMobile ? 46 : 48) : 0;
  const trayBottomMargin = isMobile ? 8 : 10;
  if (showTray) {
    const trayWidth = Math.min(540, viewportWidth - (isMobile ? 20 : 28));
    regions.push({
      id: 'contextual-tray',
      x: Math.round((viewportWidth - trayWidth) / 2),
      y: playfieldTop + playfieldHeight - trayHeight - trayBottomMargin,
      width: trayWidth,
      height: trayHeight,
    });
  }

  // Virtual stick above tray on mobile
  if (showVirtualStick) {
    const stickSize = isMobile ? 82 : 96;
    const stickBottom = isMobile ? 62 : 14;
    regions.push({
      id: 'virtual-stick',
      x: isMobile ? 10 : 16,
      y: playfieldTop + playfieldHeight - stickSize - stickBottom,
      width: stickSize,
      height: stickSize,
    });
  }

  // 7 construction signs in Tonka Land
  if (showSigns) {
    const signW = isMobile ? Math.max(96, Math.min(134, Math.round(viewportWidth * 0.28))) : Math.max(118, Math.min(172, Math.round(viewportWidth * 0.135)));
    const signH = isMobile ? 46 : 54;
    const coords: ReadonlyArray<readonly [number, number]> = isMobile
      ? [
          [0.2, 0.32],
          [0.5, 0.25],
          [0.8, 0.32],
          [0.22, 0.48],
          [0.78, 0.48],
          [0.3, 0.63],
          [0.7, 0.63],
        ]
      : [
          [0.2, 0.36],
          [0.38, 0.24],
          [0.6, 0.24],
          [0.8, 0.36],
          [0.72, 0.63],
          [0.28, 0.63],
          [0.5, 0.72],
        ];

    coords.forEach(([px, py], idx) => {
      const cx = Math.round(viewportWidth * px);
      const cy = Math.round(playfieldTop + playfieldHeight * py);
      regions.push({
        id: `sign-${idx + 1}`,
        x: cx - Math.round(signW / 2),
        y: cy - Math.round(signH / 2),
        width: signW,
        height: signH,
      });
    });
  }

  const overlaps: [string, string][] = [];
  for (let i = 0; i < regions.length; i++) {
    for (let j = i + 1; j < regions.length; j++) {
      if (rectsOverlap(regions[i], regions[j])) {
        overlaps.push([regions[i].id, regions[j].id]);
      }
    }
  }

  const outOfBounds: string[] = [];
  for (const r of regions) {
    if (!isWithinViewport(r, viewportWidth, viewportHeight)) {
      outOfBounds.push(r.id);
    }
  }

  return {
    viewportWidth,
    viewportHeight,
    regions,
    overlaps,
    outOfBounds,
  };
}
