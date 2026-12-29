import type { StorageAdapter } from '../../src/contracts';
import {
  GARAGE_BAYS, GARAGE_COMPONENT_IDS, GarageStore, createGarageSave,
  installGaragePart, isGarageSave, paintGarage, tightenGarageBolt,
  useGarageCab, washGarage, type GarageSave,
} from '../../src/jobs/garage';

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Garage acceptance failed: ${message}`);
}

/** Small dependency-free acceptance suite, callable by the integration harness. */
export async function runGarageAcceptanceChecks(): Promise<void> {
  let state = createGarageSave();
  const wrong = installGaragePart(state, 'monster-truck', 'dozer-blade');
  check(!wrong.ok && wrong.save === state && /does not fit/.test(wrong.message), 'wrong parts must be rejected with feedback');

  for (const bayId of GARAGE_BAYS) {
    for (const componentId of GARAGE_COMPONENT_IDS[bayId]) {
      const fitted = installGaragePart(state, bayId, componentId);
      check(fitted.ok, `${bayId} accepts its correct part ${componentId}`);
      state = fitted.save;
    }
    check(state.bays[bayId].installed.length === 4, `${bayId} requires four parts`);
    for (const componentId of GARAGE_COMPONENT_IDS[bayId]) {
      const bolted = tightenGarageBolt(state, bayId, componentId);
      check(bolted.ok, `${bayId} bolt tightens after part fit`);
      state = bolted.save;
    }
    check(state.bays[bayId].repaired, `${bayId} repairs after four bolts`);
  }
  check(state.awarded, 'third repair earns award 7');
  const monsterPart = GARAGE_COMPONENT_IDS['monster-truck'][0];
  state = paintGarage(state, 'monster-truck', '#3366cc', monsterPart).save;
  state = paintGarage(state, 'monster-truck', '#d94732').save;
  state = washGarage(state, 'monster-truck').save;
  state = useGarageCab(state, 'monster-truck', 'horn').save;
  state = useGarageCab(state, 'monster-truck', 'throttle', 0.65).save;
  check(state.bays['monster-truck'].componentColors[monsterPart] === '#3366cc', 'component paint is retained');
  check(state.bays['monster-truck'].bodyColor === '#d94732', 'whole-body paint is retained');
  check(state.bays['monster-truck'].washed && state.bays['monster-truck'].hornCount === 1 && state.bays['monster-truck'].throttle === 0.65, 'wash and cab controls update saved state');

  let persisted: GarageSave | null = null;
  const adapter: StorageAdapter<GarageSave> = {
    async load() { return persisted; },
    async save(_key, value) { persisted = value; },
    async remove() { persisted = null; },
  };
  const store = new GarageStore(adapter);
  await store.save(state);
  const reloaded = await store.load();
  check(isGarageSave(reloaded), 'saved data validates after reload');
  check(reloaded.bays['monster-truck'].bodyColor === '#d94732', 'body color survives reload');
  check(reloaded.bays['monster-truck'].componentColors[monsterPart] === '#3366cc', 'component color survives reload');
}
