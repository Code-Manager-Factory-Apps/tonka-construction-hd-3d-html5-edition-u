import type { StorageAdapter } from '../../contracts';

// Namespaced beneath the shared save key so garage progress cannot replace the builder record.
export const GARAGE_SAVE_KEY = 'tc96-builder-v1:garage';
export const GARAGE_AWARD_ID = '7';
export const GARAGE_BAYS = ['monster-truck', 'bulldozer', 'grader'] as const;
export type GarageBayId = (typeof GARAGE_BAYS)[number];
export const GARAGE_BAY_LABELS: Record<GarageBayId, string> = {
  'monster-truck': 'Monster Truck', bulldozer: 'Bulldozer', grader: 'Grader',
};

export const GARAGE_COMPONENT_IDS = {
  'monster-truck': ['monster-engine', 'monster-axle', 'monster-cab', 'monster-tires'],
  bulldozer: ['dozer-engine', 'dozer-track-left', 'dozer-track-right', 'dozer-blade'],
  grader: ['grader-engine', 'grader-cab', 'grader-moldboard', 'grader-tires'],
} as const satisfies Record<GarageBayId, readonly string[]>;
export type GarageComponentId = (typeof GARAGE_COMPONENT_IDS)[GarageBayId][number];

export interface GarageBayState {
  readonly installed: readonly GarageComponentId[];
  readonly tightened: readonly GarageComponentId[];
  readonly repaired: boolean;
  readonly componentColors: Readonly<Partial<Record<GarageComponentId, string>>>;
  readonly bodyColor: string;
  readonly washed: boolean;
  readonly throttle: number;
  readonly hornCount: number;
}
export interface GarageSave {
  readonly version: 1;
  readonly bays: Readonly<Record<GarageBayId, GarageBayState>>;
  readonly awarded: boolean;
}
export interface GarageResult { readonly save: GarageSave; readonly message: string; readonly ok: boolean }

const DEFAULT_COLOR = '#f2b918';
const blankBay = (): GarageBayState => ({ installed: [], tightened: [], repaired: false, componentColors: {}, bodyColor: DEFAULT_COLOR, washed: false, throttle: 0, hornCount: 0 });
export const createGarageSave = (): GarageSave => ({ version: 1, bays: { 'monster-truck': blankBay(), bulldozer: blankBay(), grader: blankBay() }, awarded: false });
const includes = (ids: readonly string[], id: string) => ids.includes(id);
const isBay = (id: string): id is GarageBayId => (GARAGE_BAYS as readonly string[]).includes(id);
const isComponent = (bay: GarageBayId, id: string): id is GarageComponentId => (GARAGE_COMPONENT_IDS[bay] as readonly string[]).includes(id);

/** Stable component IDs are shared by Modern and Classic views. */
export function installGaragePart(save: GarageSave, bayId: GarageBayId, componentId: string): GarageResult {
  if (!isBay(bayId) || !isComponent(bayId, componentId)) return { save, ok: false, message: `That part does not fit the ${GARAGE_BAY_LABELS[bayId] ?? 'selected'} bay. Try a highlighted matching part.` };
  const bay = save.bays[bayId];
  if (bay.repaired) return { save, ok: false, message: 'This truck is already repaired. Choose paint, wash, or cab controls.' };
  if (includes(bay.installed, componentId)) return { save, ok: false, message: 'That part is already installed. Find the next matching part.' };
  const installed = [...bay.installed, componentId];
  return { save: replaceBay(save, bayId, { ...bay, installed }), ok: true, message: `${installed.length} of 4 correct parts fitted. Tighten each matching bolt when all parts are in place.` };
}

export function tightenGarageBolt(save: GarageSave, bayId: GarageBayId, componentId: string): GarageResult {
  if (!isComponent(bayId, componentId)) return { save, ok: false, message: 'That bolt does not belong to this truck.' };
  const bay = save.bays[bayId];
  if (!includes(bay.installed, componentId)) return { save, ok: false, message: 'Fit the matching part before tightening its bolt.' };
  if (includes(bay.tightened, componentId)) return { save, ok: false, message: 'That bolt is already tight.' };
  const tightened = [...bay.tightened, componentId];
  if (tightened.length < 4) return { save: replaceBay(save, bayId, { ...bay, tightened }), ok: true, message: `${tightened.length} of 4 bolts tight. Keep going!` };
  const repaired = { ...bay, tightened, repaired: true };
  const next = replaceBay(save, bayId, repaired);
  const repairCount = GARAGE_BAYS.filter((id) => next.bays[id].repaired).length;
  const awarded = save.awarded || repairCount >= 3;
  return { save: { ...next, awarded }, ok: true, message: awarded && !save.awarded ? 'All three trucks repaired! You earned Award 7.' : `${GARAGE_BAY_LABELS[bayId]} repaired! Choose paint, wash, or climb into the cab.` };
}

export function paintGarage(save: GarageSave, bayId: GarageBayId, color: string, componentId?: string): GarageResult {
  if (!save.bays[bayId].repaired) return { save, ok: false, message: 'Repair this truck before painting it.' };
  if (!/^#[\da-f]{6}$/i.test(color)) return { save, ok: false, message: 'Choose a valid paint color.' };
  const bay = save.bays[bayId];
  if (componentId) {
    if (!isComponent(bayId, componentId) || !includes(bay.installed, componentId)) return { save, ok: false, message: 'Choose an installed component to paint.' };
    return { save: replaceBay(save, bayId, { ...bay, componentColors: { ...bay.componentColors, [componentId]: color } }), ok: true, message: `${componentId} painted. Color saved.` };
  }
  return { save: replaceBay(save, bayId, { ...bay, bodyColor: color }), ok: true, message: 'Whole body painted. Color saved.' };
}

export function washGarage(save: GarageSave, bayId: GarageBayId): GarageResult {
  if (!save.bays[bayId].repaired) return { save, ok: false, message: 'Repair this truck before using the foam wash.' };
  return { save: replaceBay(save, bayId, { ...save.bays[bayId], washed: true }), ok: true, message: 'Foam wash complete. Looking shiny!' };
}
export function useGarageCab(save: GarageSave, bayId: GarageBayId, action: 'horn' | 'throttle', amount = 0): GarageResult {
  const bay = save.bays[bayId];
  if (!bay.repaired) return { save, ok: false, message: 'Repair this truck before climbing into the cab.' };
  return action === 'horn'
    ? { save: replaceBay(save, bayId, { ...bay, hornCount: bay.hornCount + 1 }), ok: true, message: 'BEEP BEEP! The garage echoes!' }
    : { save: replaceBay(save, bayId, { ...bay, throttle: Math.max(0, Math.min(1, amount)) }), ok: true, message: amount > 0 ? 'Engine rumbles. Throttle up!' : 'Engine idling.' };
}
function replaceBay(save: GarageSave, id: GarageBayId, bay: GarageBayState): GarageSave { return { ...save, bays: { ...save.bays, [id]: bay } }; }

export function isGarageSave(value: unknown): value is GarageSave {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<GarageSave>;
  if (candidate.version !== 1 || typeof candidate.awarded !== 'boolean' || !candidate.bays) return false;
  return GARAGE_BAYS.every((id) => {
    const bay = candidate.bays?.[id] as GarageBayState | undefined;
    return !!bay && Array.isArray(bay.installed) && Array.isArray(bay.tightened) && typeof bay.repaired === 'boolean' &&
      /^#[\da-f]{6}$/i.test(bay.bodyColor) && !!bay.componentColors && typeof bay.componentColors === 'object' &&
      typeof bay.washed === 'boolean' && Number.isFinite(bay.throttle) && Number.isFinite(bay.hornCount);
  });
}

export class GarageStore {
  constructor(private readonly adapter?: StorageAdapter<GarageSave>) {}
  async load(): Promise<GarageSave> {
    try {
      const saved = this.adapter ? await this.adapter.load(GARAGE_SAVE_KEY) : this.readBrowser();
      return isGarageSave(saved) ? saved : createGarageSave();
    } catch { return createGarageSave(); }
  }
  async save(save: GarageSave): Promise<void> {
    if (this.adapter) { await this.adapter.save(GARAGE_SAVE_KEY, save); return; }
    if (typeof window !== 'undefined') window.localStorage.setItem(GARAGE_SAVE_KEY, JSON.stringify(save));
  }
  private readBrowser(): GarageSave | null {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(GARAGE_SAVE_KEY);
    if (!raw) return null;
    try { return JSON.parse(raw) as GarageSave; } catch { return null; }
  }
}
