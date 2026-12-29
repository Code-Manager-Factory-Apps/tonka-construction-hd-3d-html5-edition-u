import type { SceneId } from '../../contracts';
import type { SiteDefinition, WorkTarget } from '../types';

const target = (id: string, label: string, x: number, z: number, duration: number, jobId: string): WorkTarget => ({ id, label, position: { x, y: 0.45, z }, duration, jobId });

/** Stable logical targets keep interaction and progress identical in both renderers. */
export const SITE_DEFINITIONS: Readonly<Record<SceneId, SiteDefinition>> = {
  land: { scene: 'land', targets: [] },
  quarry: { scene: 'quarry', targets: [
    target('quarry-red-pile', 'Scoop red gravel', -4, 0, 4, 'quarry-red-gravel'),
    target('quarry-black-pile', 'Scoop black gravel', -1, -2, 4, 'quarry-black-gravel'),
    target('quarry-hopper', 'Unload hopper', 4, 0, 5, 'quarry-hopper'),
    target('quarry-rock-wall', 'Break rock wall', 6, -3, 5, 'quarry-gold'),
  ] },
  mountain: { scene: 'mountain', targets: [
    target('mountain-drift-east', 'Clear east drift', -3, -2, 5, 'mountain-east-drift'),
    target('mountain-drift-west', 'Clear west drift', 2, -3, 5, 'mountain-west-drift'),
    target('mountain-car', 'Tow stranded car', 5, 1, 6, 'mountain-tow-car'),
  ] },
  desert: { scene: 'desert', targets: [
    target('desert-tunnel', 'Dig canyon tunnel', -3, -1, 6, 'desert-tunnel'),
    target('desert-road-bed', 'Grade the road bed', 1, 1, 5, 'desert-road-bed'),
    target('desert-pave', 'Pave the highway', 5, -2, 6, 'desert-highway'),
  ] },
  city: { scene: 'city', targets: [] },
  park: { scene: 'park', targets: [target('park-bridge', 'Build park bridge', 1, 0, 6, 'park-bridge')] },
  castle: { scene: 'castle', targets: [target('castle-tower', 'Lift castle tower', 2, -1, 7, 'castle-tower')] },
  skyscraper: { scene: 'skyscraper', targets: [target('skyscraper-beam', 'Place steel beam', 3, -2, 7, 'skyscraper-beam')] },
  garage: { scene: 'garage', targets: [
    target('garage-front-loader', 'Fit front loader parts', -2, 0, 6, 'garage-front-loader'),
    target('garage-dump-truck', 'Fit dump truck parts', 2, 0, 6, 'garage-dump-truck'),
  ] },
};

export function targetsForScene(scene: SceneId): readonly WorkTarget[] { return SITE_DEFINITIONS[scene].targets; }
export function findTarget(scene: SceneId, id: string): WorkTarget | undefined { return targetsForScene(scene).find((candidate) => candidate.id === id); }
