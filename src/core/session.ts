import type { GameAction, SceneId, SimulationSession, TargetId, Vec3 } from '../contracts';
import { BrowserStorageAdapter } from '../storage/browser';
import { EMPTY_SAVE, validateSave } from '../storage/save';
import type { PersistedSave } from '../storage/save';
import type { StorageAdapter } from '../contracts';
import { findTarget, targetsForScene } from './sites/definitions';
import type { CoreAction, CoreSession, CoreSnapshot, PendingAction, ScreenId } from './types';
import { SAVE_KEY } from './types';

const HOME: Vec3 = { x: 0, y: 0.45, z: 2 };
const SPEED = 4.2;
const WORK_RADIUS = 1.25;
const CERTIFICATE_SCENES: readonly SceneId[] = ['quarry', 'mountain', 'desert', 'park', 'castle', 'skyscraper', 'garage'];
const DESTINATIONS: Partial<Record<TargetId, SceneId>> = { quarry: 'quarry', mountain: 'mountain', desert: 'desert', city: 'city', garage: 'garage' };
const FIXED_STEP = 1 / 60;

function cloneSnapshot(snapshot: CoreSnapshot): CoreSnapshot { return { ...snapshot, navigation: [...snapshot.navigation], completedJobs: [...snapshot.completedJobs], earnedCertificates: [...snapshot.earnedCertificates], truck: { ...snapshot.truck, position: { ...snapshot.truck.position } }, pendingAction: snapshot.pendingAction ? { ...snapshot.pendingAction } : null }; }

/** Create the deterministic, renderer-independent gameplay authority. */
export function createCoreSession(adapter: StorageAdapter<unknown> = new BrowserStorageAdapter<unknown>()): CoreSession {
  const listeners = new Set<(snapshot: CoreSnapshot) => void>();
  let save: PersistedSave = EMPTY_SAVE;
  let hydrated = false;
  let queuedSave = Promise.resolve();
  let accumulator = 0;
  let checkpointSeconds = 0;
  let current: CoreSnapshot = { scene: 'land', view: 'modern', truck: { id: 'front-loader', position: { ...HOME }, heading: 0, selected: true, working: false, workSeconds: 0 }, selectedTarget: null, elapsedSeconds: 0, revision: 0, navigation: ['land'], pendingAction: null, completedJobs: [], earnedCertificates: [], builderName: save.builderName, masterUnlocked: false, lastCompletedJob: null, saveWarning: null };
  const publish = () => { current = { ...current, revision: current.revision + 1 }; const snapshot = cloneSnapshot(current); listeners.forEach((listener) => listener(snapshot)); };
  const persist = () => {
    if (!hydrated) return;
    save = { ...save, version: 1, builderName: current.builderName, completedJobs: [...current.completedJobs], earnedCertificates: [...current.earnedCertificates], muted: save.muted,
      ...(current.pendingAction ? { activeJob: { scene: current.scene, targetId: current.pendingAction.targetId, remainingSeconds: current.pendingAction.remainingSeconds, totalSeconds: current.pendingAction.totalSeconds, phase: current.pendingAction.phase, position: { x: current.truck.position.x, z: current.truck.position.z } } } : { activeJob: undefined }) };
    const payload = save;
    queuedSave = queuedSave.then(() => adapter.save(SAVE_KEY, payload)).catch(() => { current = { ...current, saveWarning: 'Progress could not be saved on this device.' }; });
  };
  const nav = (screen: ScreenId, replace = false) => {
    destination = null;
    if (screen === 'master-award' && current.earnedCertificates.length < CERTIFICATE_SCENES.length) return;
    const base = replace ? current.navigation.slice(0, -1) : [...current.navigation];
    if (base[base.length - 1] !== screen) base.push(screen);
    const scene = isScene(screen) ? screen : current.scene;
    current = { ...current, navigation: base, scene, selectedTarget: null, pendingAction: null, truck: { ...current.truck, working: false } };
    persist();
  };
  const finishTarget = (jobId: string) => {
    if (current.completedJobs.includes(jobId)) return;
    const completedJobs = [...current.completedJobs, jobId];
    const allDone = targetsForScene(current.scene).every((target) => completedJobs.includes(target.jobId));
    const certs = allDone && CERTIFICATE_SCENES.includes(current.scene) && !current.earnedCertificates.includes(current.scene) ? [...current.earnedCertificates, current.scene] : [...current.earnedCertificates];
    current = { ...current, completedJobs, earnedCertificates: certs, masterUnlocked: certs.length >= CERTIFICATE_SCENES.length, lastCompletedJob: jobId, pendingAction: null, truck: { ...current.truck, working: false, workSeconds: 0 } };
    persist();
  };
  const doWork = () => {
    destination = null;
    if (current.pendingAction) { current = { ...current, pendingAction: null, truck: { ...current.truck, working: false } }; persist(); return; }
    const available = targetsForScene(current.scene).filter((t) => !current.completedJobs.includes(t.jobId));
    if (!available.length) return;
    const here = current.truck.position;
    const nearest = available.reduce((best, candidate) => distanceSq(candidate.position, here) < distanceSq(best.position, here) ? candidate : best);
    const pending: PendingAction = { targetId: nearest.id, jobId: nearest.jobId, totalSeconds: nearest.duration, remainingSeconds: nearest.duration, phase: distanceSq(nearest.position, here) <= WORK_RADIUS ** 2 ? 'working' : 'driving' };
    current = { ...current, pendingAction: pending, truck: { ...current.truck, working: pending.phase === 'working' } };
    persist();
  };
  const dispatch = (action: CoreAction | GameAction) => {
    switch (action.type) {
      case 'set-view': current = { ...current, view: action.view }; break;
      case 'navigate': destination = null; nav(action.screen); break;
      case 'back': if (current.navigation.length > 1) nav(current.navigation[current.navigation.length - 2], true); else nav('land'); break;
      case 'select-target': {
        const scene = DESTINATIONS[action.target];
        destination = null;
        if (scene) nav(scene);
        else if (action.target === 'book') nav('book');
        else if (action.target === 'time-card') nav('time-card');
        else break;
        if (scene) {
          const target = targetsForScene(scene)[0];
          current = { ...current, selectedTarget: action.target, truck: { ...current.truck, position: action.position ? { ...action.position } : target ? { x: target.position.x, y: 0.45, z: target.position.z + 2 } : { ...HOME }, heading: 0 } };
        }
        break;
      }
      case 'drive': {
        const x = clamp(action.x, -30, 30); const z = clamp(action.z, -30, 30);
        current = { ...current, pendingAction: null, truck: { ...current.truck, working: false, position: { ...current.truck.position } } };
        // Destination is private simulation state; action coordinates are reached at fixed speed in step().
        destination = { x, y: 0.45, z };
        persist();
        break;
      }
      case 'work': doWork(); break;
      case 'restart-job': {
        const siteJobs = new Set(targetsForScene(current.scene).map((target) => target.jobId));
        current = { ...current, completedJobs: current.completedJobs.filter((id) => !siteJobs.has(id)), pendingAction: null, lastCompletedJob: null, truck: { ...current.truck, working: false, workSeconds: 0 } };
        persist(); break;
      }
      case 'return-home': destination = null; current = { ...current, scene: 'land', navigation: ['land'], selectedTarget: null, pendingAction: null, truck: { ...current.truck, position: { ...HOME }, heading: 0, working: false, workSeconds: 0 } }; persist(); break;
      case 'set-builder-name': current = { ...current, builderName: action.name.trim().slice(0, 48) || 'Builder' }; persist(); break;
      case 'set-muted': save = { ...save, muted: action.muted }; persist(); break;
    }
    publish();
  };
  let destination: Vec3 | null = null;
  const step = (deltaSeconds: number) => {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
    accumulator = Math.min(accumulator + deltaSeconds, 0.5);
    let changed = false;
    while (accumulator >= FIXED_STEP) {
      accumulator -= FIXED_STEP;
      let position = current.truck.position;
      let pending = current.pendingAction;
      if (pending?.phase === 'driving') {
        const target = findTarget(current.scene, pending.targetId);
        if (!target) pending = null;
        else {
          position = moveToward(position, target.position, SPEED * FIXED_STEP);
          if (distanceSq(position, target.position) <= WORK_RADIUS ** 2) pending = { ...pending, phase: 'working' };
        }
      } else if (destination) {
        position = moveToward(position, destination, SPEED * FIXED_STEP);
        if (distanceSq(position, destination) < 0.0001) destination = null;
      }
      const active = pending?.phase === 'working';
      let nextWorkSeconds = current.truck.workSeconds + (active ? FIXED_STEP : 0);
      current = { ...current, elapsedSeconds: current.elapsedSeconds + FIXED_STEP, pendingAction: pending, truck: { ...current.truck, position, heading: heading(current.truck.position, position, current.truck.heading), working: active, workSeconds: nextWorkSeconds } };
      if (active && pending) {
        const remaining = pending.remainingSeconds - FIXED_STEP;
        if (remaining <= 0) { finishTarget(pending.jobId); nextWorkSeconds = 0; }
        else current = { ...current, pendingAction: { ...pending, remainingSeconds: remaining } };
      }
      if (current.pendingAction) {
        checkpointSeconds += FIXED_STEP;
        if (checkpointSeconds >= 1) { checkpointSeconds = 0; persist(); }
      }
      changed = true;
    }
    if (changed) publish();
  };
  const ready = adapter.load(SAVE_KEY).then((raw) => {
    save = validateSave(raw);
    hydrated = true;
    const earned = save.earnedCertificates.filter((scene) => CERTIFICATE_SCENES.includes(scene as SceneId));
    const completed = [...save.completedJobs];
    // Legacy standalone saves stored seven wins as won: {1:true, ...}; map those to site actions.
    for (const scene of earned) if (isScene(scene as ScreenId)) for (const target of targetsForScene(scene as SceneId)) if (!completed.includes(target.jobId)) completed.push(target.jobId);
    const active = save.activeJob && isScene(save.activeJob.scene as ScreenId) && findTarget(save.activeJob.scene as SceneId, save.activeJob.targetId);
    current = { ...current, scene: active ? save.activeJob!.scene as SceneId : 'land', navigation: active ? ['land', save.activeJob!.scene as SceneId] : ['land'], builderName: save.builderName, completedJobs: completed, earnedCertificates: earned, masterUnlocked: earned.length >= CERTIFICATE_SCENES.length,
      ...(active ? { pendingAction: { targetId: active.id, jobId: active.jobId, totalSeconds: save.activeJob!.totalSeconds, remainingSeconds: Math.min(save.activeJob!.remainingSeconds, save.activeJob!.totalSeconds), phase: save.activeJob!.phase ?? 'working' }, truck: { ...current.truck, position: { x: save.activeJob!.position.x, y: 0.45, z: save.activeJob!.position.z }, working: save.activeJob!.phase !== 'driving' } } : {}) };
    publish();
  }).catch(() => { hydrated = true; current = { ...current, saveWarning: 'Saved progress could not be loaded. This session can still be played.' }; publish(); });
  return { snapshot: () => cloneSnapshot(current), subscribe(listener) { listeners.add(listener); listener(cloneSnapshot(current)); return () => listeners.delete(listener); }, dispatch, step, ready };
}

/** Compatibility entry point for the initial shared renderer contract. */
export function createSession(): SimulationSession { return createCoreSession() as CoreSession & SimulationSession; }

function isScene(value: ScreenId): value is SceneId { return value !== 'book' && value !== 'time-card' && value !== 'master-award'; }
function distanceSq(a: Vec3, b: Vec3): number { return (a.x - b.x) ** 2 + (a.z - b.z) ** 2; }
function moveToward(from: Vec3, to: Vec3, maxDistance: number): Vec3 { const dx = to.x - from.x; const dz = to.z - from.z; const distance = Math.hypot(dx, dz); if (distance <= maxDistance || distance === 0) return { x: to.x, y: 0.45, z: to.z }; return { x: from.x + dx / distance * maxDistance, y: 0.45, z: from.z + dz / distance * maxDistance }; }
function heading(from: Vec3, to: Vec3, previous: number): number { const dx = to.x - from.x; const dz = to.z - from.z; return Math.abs(dx) + Math.abs(dz) > 0.0001 ? Math.atan2(dx, dz) : previous; }
function clamp(value: number, min: number, max: number): number { return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : 0; }
