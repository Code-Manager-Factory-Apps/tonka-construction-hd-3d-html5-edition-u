/** Quarry job rules, expressed as serializable state for both renderers. */
export type QuarryLoad = 'black' | 'red' | 'stone' | 'gold' | null;
export type QuarryAction = 'scoop-black' | 'scoop-red' | 'strike-wall' | 'deliver-hopper' | 'explore-cave';

export interface QuarryState {
  blackDelivered: number;
  redDelivered: number;
  wallStrikes: number;
  goldCollected: boolean;
  load: QuarryLoad;
  caveProgress: number;
  caveFound: boolean;
  complete: boolean;
}

export type QuarryCue = 'THUDSTON' | 'THUDMTL' | 'TIMECLOK' | 'LATCH' | 'bat-cave' | 'job-complete';
export interface QuarryTransition { state: QuarryState; cues: QuarryCue[]; changed: boolean }

export const quarryTargets = {
  blackPile: { x: 613, y: 255 },
  redPile: { x: 844, y: 228 },
  wall: { x: 538, y: 97 },
  hopper: { x: 149, y: 269 },
  cave: { x: 1110, y: 305 },
} as const;

export const initialQuarryState = (): QuarryState => ({
  blackDelivered: 0, redDelivered: 0, wallStrikes: 0, goldCollected: false,
  load: null, caveProgress: 0, caveFound: false, complete: false,
});

/** One bucket load at a time; delivery, rather than scooping, advances inventory. */
export function quarryAction(state: QuarryState, action: QuarryAction): QuarryTransition {
  if (state.complete) return { state, cues: [], changed: false };
  const next = { ...state };
  let cues: QuarryCue[] = [];
  switch (action) {
    case 'scoop-black':
      if (next.load || next.blackDelivered >= 3) break;
      next.load = 'black'; cues = ['THUDSTON']; break;
    case 'scoop-red':
      if (next.load || next.redDelivered >= 3) break;
      next.load = 'red'; cues = ['THUDSTON']; break;
    case 'strike-wall':
      if (next.load || next.goldCollected) break;
      if (next.wallStrikes < 3) {
        next.wallStrikes += 1;
        next.load = 'stone';
        cues = next.wallStrikes === 3 ? ['THUDSTON', 'LATCH'] : ['THUDSTON'];
      } else {
        next.load = 'gold'; next.goldCollected = true; cues = ['THUDSTON', 'TIMECLOK'];
      }
      break;
    case 'deliver-hopper':
      if (!next.load) break;
      cues = ['THUDMTL'];
      if (next.load === 'black') next.blackDelivered += 1;
      else if (next.load === 'red') next.redDelivered += 1;
      else if (next.load === 'stone') { /* wall debris clears the bucket, without adding inventory */ }
      else { next.goldCollected = true; cues.push('TIMECLOK'); }
      next.load = null;
      break;
    case 'explore-cave':
      if (next.caveFound) break;
      next.caveProgress = Math.min(5, next.caveProgress + 1);
      cues = ['THUDSTON'];
      if (next.caveProgress === 5) { next.caveFound = true; cues.push('bat-cave'); }
      break;
  }
  next.complete = next.blackDelivered === 3 && next.redDelivered === 3 && next.goldCollected;
  if (next.complete) cues.push('job-complete');
  return { state: next, cues, changed: next !== state && JSON.stringify(next) !== JSON.stringify(state) };
}

