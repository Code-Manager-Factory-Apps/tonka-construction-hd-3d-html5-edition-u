import { cityJobs, cityPhaseCount, citySetupStages } from '../../src/jobs/city/jobs';
import { addCityDecoration, createCitySession, hydrateCityProgress, pickCityPayload, restartCitySite, selectCityTool, workCityTarget } from '../../src/jobs/city/session';
import type { CitySiteId, CityTarget, CityToolId } from '../../src/jobs/city/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

/** Small dependency-free acceptance suite; call from a TS runner or browser harness. */
export function runCityAcceptanceTests(): void {
  assert(cityPhaseCount(4) === 5 && cityPhaseCount(5) === 7 && cityPhaseCount(6) === 9, 'site stage counts');
  let session = createCitySession();
  const sites: CitySiteId[] = [4, 5, 6];
  for (const site of sites) {
    session = selectCityTool(session, site, 0);
    for (const target of citySetupStages[0].targets as readonly CityTarget[]) {
      const cleared = workCityTarget(session, site, target.id, 0);
      assert(cleared.result.ok, 'bulldozer clears each debris target');
      session = cleared.session;
    }
    for (const target of (citySetupStages[1].targets as Readonly<Record<CitySiteId, readonly CityTarget[]>>)[site]) {
      const surveyed = workCityTarget(session, site, target.id, null);
      assert(surveyed.result.ok, 'survey tap accepted');
      session = surveyed.session;
    }
    for (const phase of cityJobs[site]) {
      const tool = phase.tool as CityToolId;
      session = selectCityTool(session, site, tool);
      if (tool === 5) {
        for (const target of phase.targets) {
          if (target.payload === undefined) continue;
          session = pickCityPayload(session, site, target.payload);
          const dropped = workCityTarget(session, site, target.id, tool, undefined, phase.kind === 'facade' ? 2 : undefined);
          assert(dropped.result.ok, `matching crane drop accepted at ${site}/${target.id}`);
          session = dropped.session;
        }
        // Most target rows are payloads; non-payload crane targets are tap work.
        for (const target of phase.targets.filter(t => t.payload === undefined)) {
          const tapped = workCityTarget(session, site, target.id, tool);
          assert(tapped.result.ok, `matching crane tap accepted at ${site}/${target.id}`);
          session = tapped.session;
        }
      } else {
        for (const target of phase.targets) {
          const wrong = workCityTarget(session, site, target.id, tool === 6 ? 9 : 6);
          assert(!wrong.result.ok && wrong.result.reason === 'wrong-tool', 'wrong truck rejected');
          const tapped = workCityTarget(session, site, target.id, tool);
          assert(tapped.result.ok, `matching tap accepted at ${site}/${target.id}`);
          session = tapped.session;
        }
      }
    }
    assert(session.progress.sites[site].done, `site ${site} completes`);
  }
  const facadePhase = cityJobs[6].at(-1)!;
  let tower = createCitySession();
  // An explicitly wrong crane payload is rejected, and a later correct drag succeeds once.
  tower = { ...tower, progress: { ...tower.progress, sites: { ...tower.progress.sites, 6: { ...tower.progress.sites[6], lotPhase: 2, phase: 8 } } } };
  tower = selectCityTool(tower, 6, 5);
  const facadeTarget = facadePhase.targets[0];
  const bad = workCityTarget(tower, 6, facadeTarget.id, 5, 95);
  assert(!bad.result.ok && bad.result.reason === 'wrong-payload', 'wrong crane drop rejected');
  const good = workCityTarget(tower, 6, facadeTarget.id, 5, 96, 1);
  assert(good.result.ok, 'matching drag payload accepted');
  const duplicate = workCityTarget(good.session, 6, facadeTarget.id, 5, 96, 1);
  assert(!duplicate.result.ok && duplicate.result.reason === 'site-complete', 'finished site cannot accept a second drop');

  let decorated = addCityDecoration(session, 4, '4.24', 20, 30);
  decorated = addCityDecoration(decorated, 5, '5.128', 40, 50);
  const reloaded = createCitySession(hydrateCityProgress(decorated.progress));
  assert(reloaded.progress.sites[4].decorations.length === 1 && reloaded.progress.sites[5].decorations.length === 1, 'decoration placements reload');
  const restarted = restartCitySite(reloaded, 4);
  assert(restarted.progress.sites[4].phase === 0 && restarted.progress.sites[4].decorations.length === 1, 'restart resets selected site and retains its props');
  assert(restarted.progress.sites[5].done, 'restart leaves other sites untouched');
}
