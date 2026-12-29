import type { StorageAdapter } from '../../src/contracts';
import { createCoreSession } from '../../src/core/session';
import { validateSave } from '../../src/storage/save';

class MemoryStorage implements StorageAdapter<unknown> {
  value: unknown = null;
  async load(): Promise<unknown> { return this.value; }
  async save(_key: string, value: unknown): Promise<void> { this.value = value; }
  async remove(): Promise<void> { this.value = null; }
}
function assert(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
function advance(session: ReturnType<typeof createCoreSession>, seconds: number): void { for (let t = 0; t < seconds; t += 1 / 30) session.step(1 / 30); }

/** Small dependency-free acceptance checks; callable from a browser or Node TS harness. */
export async function runCoreAcceptanceChecks(): Promise<void> {
  const legacy = validateSave({ name: 'Old Builder', won: { '1': true, '2': true }, jobs: { '1': { stage: 2 } }, mute: true });
  assert(legacy.builderName === 'Old Builder' && legacy.earnedCertificates.includes('quarry'), 'legacy name and wins migrate');
  assert(legacy.jobs['1'] !== undefined && legacy.muted, 'legacy jobs and mute migrate');
  const storage = new MemoryStorage();
  const session = createCoreSession(storage); await session.ready;
  session.dispatch({ type: 'select-target', target: 'quarry' });
  session.dispatch({ type: 'work' });
  advance(session, 1);
  const saved = storage.value as { activeJob?: unknown };
  assert(!!saved.activeJob, 'active work checkpoints for reload');
  const reloaded = createCoreSession(storage); await reloaded.ready;
  assert(reloaded.snapshot().pendingAction !== null, 'mid-job action resumes after reload');
  reloaded.dispatch({ type: 'return-home' });
  assert(reloaded.snapshot().pendingAction === null, 'leaving a site cancels its pending action');
  reloaded.dispatch({ type: 'navigate', screen: 'book' });
  reloaded.dispatch({ type: 'back' });
  assert(reloaded.snapshot().scene === 'land', 'navigation returns through the stack');
  const winStorage = new MemoryStorage();
  winStorage.value = { earnedCertificates: ['quarry'], completedJobs: [] };
  const winSession = createCoreSession(winStorage); await winSession.ready;
  winSession.dispatch({ type: 'restart-job' });
  assert(winSession.snapshot().earnedCertificates.includes('quarry'), 'restart preserves earned certificates');
}
