import { cityJobs, citySetupStages } from './jobs';
import type { CityActionResult, CityProgress, CitySiteId, CitySiteProgress, CityTarget, CityToolId } from './types';

const emptySite = (): CitySiteProgress => ({ lotPhase: 0, phase: 0, placed: [], done: false, facade: 0, decorations: [] });
export const initialCityProgress = (): CityProgress => ({ sites: { 4: emptySite(), 5: emptySite(), 6: emptySite() } });

export interface CitySession {
  readonly progress: CityProgress;
  readonly selectedTool: CityToolId | null;
  readonly heldPayload: number | null;
}

export function createCitySession(progress: CityProgress = initialCityProgress()): CitySession {
  return { progress, selectedTool: null, heldPayload: null };
}

function replaceSite(session: CitySession, site: CitySiteId, next: CitySiteProgress): CitySession {
  return { ...session, progress: { ...session.progress, sites: { ...session.progress.sites, [site]: next } } };
}

export function selectCityTool(session: CitySession, site: CitySiteId, tool: CityToolId): CitySession {
  const current = session.progress.sites[site];
  const expected = current.lotPhase < 2 ? citySetupStages[Math.min(current.lotPhase, 1)]?.tool : cityJobs[site][current.phase]?.tool;
  if (current.done || expected !== tool) return session;
  return { ...session, selectedTool: tool, heldPayload: null };
}

export function pickCityPayload(session: CitySession, site: CitySiteId, payload: number): CitySession {
  const phase = cityJobs[site][session.progress.sites[site].phase];
  if (phase?.tool !== 5 || !phase.targets.some(t => t.payload === payload)) return session;
  return { ...session, heldPayload: payload };
}

/** Tap a target or drop a held crane payload on it. Every target can succeed once. */
export function workCityTarget(
  session: CitySession,
  site: CitySiteId,
  targetId: string,
  tool: CityToolId | null,
  payload?: number,
  facade?: 0 | 1 | 2,
): { session: CitySession; result: CityActionResult } {
  const saved = session.progress.sites[site];
  if (saved.done) return { session, result: { ok: false, reason: 'site-complete' } };
  const setup = saved.lotPhase < 2 ? citySetupStages[saved.lotPhase] : undefined;
  const phase = setup ? undefined : cityJobs[site][saved.phase];
  const targets = setup
    ? (saved.lotPhase === 0 ? setup.targets as readonly CityTarget[] : (setup.targets as Readonly<Record<CitySiteId, readonly CityTarget[]>>)[site])
    : phase?.targets;
  const target = targets?.find(t => t.id === targetId);
  if (!target) return { session, result: { ok: false, reason: 'invalid-target' } };
  if (saved.placed.includes(targetId)) return { session, result: { ok: false, reason: 'already-placed' } };
  if ((setup ? setup.tool : phase?.tool) !== tool) return { session, result: { ok: false, reason: 'wrong-tool' } };
  if (tool === 5 && target.payload !== undefined) {
    const carried = payload ?? session.heldPayload;
    if (carried === null || carried === undefined) return { session, result: { ok: false, reason: 'missing-load' } };
    if (carried !== target.payload) return { session, result: { ok: false, reason: 'wrong-payload' } };
  }
  const placed = [...saved.placed, targetId];
  const completedPhase = placed.length === targets!.length;
  if (setup) {
    const updated: CitySiteProgress = completedPhase
      ? { ...saved, lotPhase: (saved.lotPhase + 1) as 1 | 2, placed: [] }
      : { ...saved, placed };
    return { session: replaceSite({ ...session, heldPayload: null, selectedTool: null }, site, updated), result: { ok: true, completedPhase, completedSite: false } };
  }
  const nextPhase = completedPhase ? saved.phase + 1 : saved.phase;
  const completedSite = nextPhase >= cityJobs[site].length;
  const updated: CitySiteProgress = {
    ...saved,
    phase: completedSite ? saved.phase : nextPhase,
    placed: completedPhase ? [] : placed,
    done: completedSite,
    facade: phase?.kind === 'facade' ? (facade ?? saved.facade) : saved.facade,
  };
  const nextSession = replaceSite({ ...session, heldPayload: null, selectedTool: completedPhase ? null : session.selectedTool }, site, updated);
  return { session: nextSession, result: { ok: true, completedPhase, completedSite } };
}

/** Restart only this site's construction. Its placed decorations remain available. */
export function restartCitySite(session: CitySession, site: CitySiteId): CitySession {
  return replaceSite({ ...session, selectedTool: null, heldPayload: null }, site, { ...emptySite(), decorations: session.progress.sites[site].decorations });
}

export function addCityDecoration(session: CitySession, site: CitySiteId, decoration: string, x: number, y: number): CitySession {
  if (!session.progress.sites[site].done || !Number.isFinite(x) || !Number.isFinite(y)) return session;
  const saved = session.progress.sites[site];
  const decorations = saved.decorations.length >= 40 ? [...saved.decorations.slice(1), { decoration, x, y }] : [...saved.decorations, { decoration, x, y }];
  return replaceSite(session, site, { ...saved, decorations });
}

export function undoCityDecoration(session: CitySession, site: CitySiteId): CitySession {
  const saved = session.progress.sites[site];
  return replaceSite(session, site, { ...saved, decorations: saved.decorations.slice(0, -1) });
}

/** Validates persisted progress and fills absent sites, so each site reloads independently. */
export function hydrateCityProgress(value: unknown): CityProgress {
  const defaults = initialCityProgress();
  if (!value || typeof value !== 'object' || !('sites' in value)) return defaults;
  const raw = (value as { sites?: unknown }).sites;
  if (!raw || typeof raw !== 'object') return defaults;
  const sites = { ...defaults.sites };
  for (const id of [4, 5, 6] as const) {
    const candidate = (raw as Record<string, unknown>)[id];
    if (!candidate || typeof candidate !== 'object') continue;
    const item = candidate as Partial<CitySiteProgress>;
    const phase = Number.isInteger(item.phase) ? Math.max(0, Math.min(cityJobs[id].length, item.phase!)) : 0;
    const lotPhase = item.lotPhase === 1 || item.lotPhase === 2 ? item.lotPhase : 0;
    const decorations = Array.isArray(item.decorations) ? item.decorations.filter(d => d && typeof d.decoration === 'string' && Number.isFinite(d.x) && Number.isFinite(d.y)).slice(-40) : [];
    sites[id] = { lotPhase, phase: phase === cityJobs[id].length ? phase - 1 : phase, placed: Array.isArray(item.placed) ? item.placed.filter(p => typeof p === 'string') : [], done: item.done === true || phase === cityJobs[id].length, facade: item.facade === 1 || item.facade === 2 ? item.facade : 0, decorations };
  }
  return { sites };
}
