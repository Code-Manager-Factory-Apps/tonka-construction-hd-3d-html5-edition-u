import type { CityPhase, CitySiteId, CityTarget } from './types';

const points = (rows: readonly (readonly [number, number, number?])[], prefix: string): CityTarget[] =>
  rows.map(([x, y, payload], i) => ({ id: `${prefix}-${i}`, x, y, ...(payload === undefined ? {} : { payload }) }));

/** Main construction stages from the standalone reference: 5, 7 and 9 phases. */
export const cityJobs: Readonly<Record<CitySiteId, readonly CityPhase[]>> = {
  4: [
    { tool: 6, instruction: 'Dig the pond.', targets: points([[529, 116], [466, 207]], 'pond') },
    { tool: 9, instruction: 'Fill the pond with water.', targets: points([[466, 200]], 'water') },
    { tool: 5, instruction: 'Set the footbridge across the pond.', targets: points([[506, 150, 31]], 'bridge') },
    { tool: 5, instruction: 'Install the play equipment.', targets: points([[142, 173, 16], [352, 272, 18], [501, 333, 20]], 'play') },
    { tool: 5, instruction: 'Finish the park.', targets: points([[158, 311, 24], [332, 115, 28], [396, 360, 55]], 'finish') },
  ],
  5: [
    { tool: 6, instruction: 'Dig out the foundation.', targets: points([[298, 196], [446, 243], [308, 300], [428, 352]], 'foundation') },
    { tool: 9, instruction: 'Pour the castle footings.', targets: points([[303, 197], [506, 252], [222, 279], [432, 364]], 'footing') },
    { tool: 5, instruction: 'Lift the towers into place.', targets: points([[293, 141, 33], [539, 177, 36], [203, 214, 39], [452, 302, 42]], 'tower') },
    { tool: 5, instruction: 'Join the castle walls.', targets: points([[370, 166, 48], [448, 199, 50], [252, 192, 53], [493, 249, 56], [289, 259, 64], [364, 310, 66]], 'wall') },
    { tool: 5, instruction: 'Lift the keep and roof into place.', targets: points([[365, 144, 69]], 'keep') },
    { tool: 5, instruction: 'Lower the drawbridge.', targets: points([[301, 354, 73]], 'drawbridge') },
    { tool: 5, instruction: 'Fly the flags!', targets: points([[190, 124, 121], [536, 91, 123]], 'flag') },
  ],
  6: [
    { tool: 6, instruction: 'Excavate the foundation.', targets: points([[313, 179], [243, 227], [392, 207], [329, 267], [482, 221], [421, 291]], 'excavate') },
    { tool: 5, instruction: 'Set the pilings in the four holes.', targets: points([[306, 187, 20], [444, 226, 22], [252, 232, 24], [391, 270, 26]], 'pile') },
    { tool: 13, instruction: 'Drive the pilings down.', targets: points([[306, 187], [444, 226], [252, 232], [391, 270]], 'drive') },
    { tool: 9, instruction: 'Pour the concrete floor.', targets: points([[351, 233]], 'floor') },
    { tool: 9, instruction: 'Pour the foundation walls.', targets: points([[241, 183], [428, 171], [486, 270], [310, 291]], 'walls') },
    { tool: 5, instruction: 'Erect the steel supports.', targets: points([[319, 133, 43], [497, 181, 46], [240, 199, 49], [430, 259, 52]], 'support') },
    { tool: 5, instruction: 'Connect the steel beams.', targets: points([[399, 168, 55], [295, 174, 57], [444, 223, 59], [334, 236, 61]], 'beam') },
    { tool: 5, instruction: 'Stack three floors.', targets: points([[352, 219, 162], [352, 141, 162], [352, 66, 162]], 'floor-stack') },
    { tool: 5, instruction: 'Choose a facade and fit the windows.', kind: 'facade', targets: points([[356, 187, 96]], 'facade') },
  ],
};

export const cityDebrisPayloads = [32, 30, 40, 50] as const;
export const citySetupStages: readonly { tool: 0 | null; instruction: string; targets: readonly CityTarget[] | Readonly<Record<CitySiteId, readonly CityTarget[]>> }[] = [
  { tool: 0, instruction: 'Clear the old lot.', targets: points([[500, 144], [505, 339], [184, 204], [326, 269]], 'debris') },
  { tool: null, instruction: 'Survey the building site.', targets: {
    4: points([[510, 70], [596, 92], [510, 274], [363, 231]], 'survey-park'),
    5: points([[280, 107], [573, 210], [422, 389], [170, 273]], 'survey-castle'),
    6: points([[300, 112], [527, 190], [417, 324], [181, 243]], 'survey-tower'),
  } },
];
export const toolTrayIds = [0, 6, 9, 13, 5] as const;

export function cityPhaseCount(site: CitySiteId): number { return cityJobs[site].length; }
export function cityTarget(site: CitySiteId, phase: number, targetId: string): CityTarget | undefined {
  return cityJobs[site][phase]?.targets.find(target => target.id === targetId);
}
