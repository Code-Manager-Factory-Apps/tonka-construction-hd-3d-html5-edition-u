import type { BuilderSave } from '../contracts';

export interface PersistedSave extends BuilderSave {
  jobs: Record<string, unknown>;
  activeJob?: { scene: string; targetId: string; remainingSeconds: number; totalSeconds: number; phase?: 'driving' | 'working'; position: { x: number; z: number } };
}
export const EMPTY_SAVE: PersistedSave = { version: 1, builderName: 'Builder', completedJobs: [], earnedCertificates: [], muted: false, jobs: {} };
const MAX_NAME_LENGTH = 48;
const validId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 100;

/** Validate untrusted persisted data and migrate the shapes used by older builds. */
export function validateSave(value: unknown): PersistedSave {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return EMPTY_SAVE;
  const raw = value as Record<string, unknown>;
  const name = typeof raw.builderName === 'string' ? raw.builderName : typeof raw.name === 'string' ? raw.name : EMPTY_SAVE.builderName;
  const legacyWinIds = raw.won && typeof raw.won === 'object' && !Array.isArray(raw.won)
    ? Object.entries(raw.won as Record<string, unknown>).filter(([, won]) => won === true).map(([id]) => id)
    : Array.isArray(raw.won) ? raw.won.filter(validId) : [];
  const legacyCertificateById: Record<string, string> = { '1': 'quarry', '2': 'mountain', '3': 'desert', '4': 'park', '5': 'castle', '6': 'skyscraper', '7': 'garage' };
  const legacyWins = legacyWinIds.map((id) => legacyCertificateById[id] ?? id);
  const completed = Array.isArray(raw.completedJobs) ? raw.completedJobs.filter(validId) : legacyWins;
  const certs = Array.isArray(raw.earnedCertificates) ? raw.earnedCertificates.filter(validId) : legacyWins;
  return {
    version: 1,
    builderName: name.trim().slice(0, MAX_NAME_LENGTH) || EMPTY_SAVE.builderName,
    completedJobs: [...new Set(completed)].slice(0, 500),
    earnedCertificates: [...new Set(certs)].slice(0, 32),
    muted: typeof raw.muted === 'boolean' ? raw.muted : typeof raw.mute === 'boolean' ? raw.mute : false,
    jobs: raw.jobs && typeof raw.jobs === 'object' && !Array.isArray(raw.jobs) ? sanitizeObject(raw.jobs as Record<string, unknown>) : {},
    ...(isActiveJob(raw.activeJob) ? { activeJob: raw.activeJob } : {}),
  };
}

function sanitizeObject(value: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value).slice(0, 100)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    const safe = sanitizeValue(item, 0);
    if (safe !== undefined) result[key.slice(0, 100)] = safe;
  }
  return result;
}
function sanitizeValue(value: unknown, depth: number): unknown {
  if (depth > 8) return undefined;
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return typeof value === 'string' ? value.slice(0, 500) : value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (Array.isArray(value)) return value.slice(0, 500).map((item) => sanitizeValue(item, depth + 1)).filter((item) => item !== undefined);
  if (value && typeof value === 'object') return sanitizeObjectDepth(value as Record<string, unknown>, depth + 1);
  return undefined;
}
function sanitizeObjectDepth(value: Record<string, unknown>, depth: number): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value).slice(0, 100)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    const safe = sanitizeValue(item, depth);
    if (safe !== undefined) result[key.slice(0, 100)] = safe;
  }
  return result;
}

function isActiveJob(value: unknown): value is PersistedSave['activeJob'] {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  const pos = item.position as Record<string, unknown> | undefined;
  return typeof item.scene === 'string' && validId(item.targetId) && typeof item.remainingSeconds === 'number' && Number.isFinite(item.remainingSeconds) && item.remainingSeconds >= 0 && typeof item.totalSeconds === 'number' && Number.isFinite(item.totalSeconds) && item.totalSeconds > 0 && (item.phase === undefined || item.phase === 'driving' || item.phase === 'working') && !!pos && typeof pos.x === 'number' && Number.isFinite(pos.x) && typeof pos.z === 'number' && Number.isFinite(pos.z);
}

export function isBrowserStorageAvailable(): boolean {
  try { return typeof window !== 'undefined' && !!window.localStorage; } catch { return false; }
}
