import { initialQuarryState, quarryAction } from '../../src/jobs/routes/quarry.ts';
import { advanceRoad, desertStages, initialRoadState, mountainStages, routeHeight } from '../../src/jobs/routes/roads.ts';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

/** Small dependency-free acceptance suite; call runRouteAcceptance() in a TS runner. */
export function runRouteAcceptance(): void {
  let quarry = initialQuarryState();
  for (let load = 0; load < 3; load++) {
    quarry = quarryAction(quarry, 'scoop-red').state;
    quarry = quarryAction(quarry, 'deliver-hopper').state;
    quarry = quarryAction(quarry, 'scoop-black').state;
    quarry = quarryAction(quarry, 'deliver-hopper').state;
  }
  for (let strike = 0; strike < 3; strike++) {
    quarry = quarryAction(quarry, 'strike-wall').state;
    quarry = quarryAction(quarry, 'deliver-hopper').state;
  }
  quarry = quarryAction(quarry, 'strike-wall').state;
  assert(quarry.load === 'gold', 'three wall strikes should expose a gold load');
  assert(quarry.complete && quarry.goldCollected, 'three red and black loads plus delivered gold complete quarry');

  let cave = initialQuarryState();
  for (let i=0; i<5; i++) cave = quarryAction(cave, 'explore-cave').state;
  assert(cave.caveFound && cave.caveProgress === 5, 'optional Bat Cave should be discoverable');

  assert(mountainStages.length === 6 && mountainStages.filter(s => s.kind === 'tow').length === 3, 'mountain has six stages and three tows');
  let mountain = initialRoadState();
  while (!mountain.complete) mountain = JSON.parse(JSON.stringify(advanceRoad('mountain', mountain).state)) as typeof mountain;
  assert(mountain.stage === 5, 'mountain reload state can resume through its final stage');

  assert(desertStages.length === 7, 'desert has seven stages');
  assert(desertStages[6].tool === 14 && desertStages[6].points.length === 2, 'helicopter drops both bridge sections');
  let desert = initialRoadState();
  while (!desert.complete) desert = JSON.parse(JSON.stringify(advanceRoad('desert', desert).state)) as typeof desert;
  assert(desert.stage === 6, 'desert state completes after both helicopter bridge drops');
  assert(routeHeight('mountain', 0) === 425 && routeHeight('desert', 1908) === 240, 'route endpoints match the reference');
}
