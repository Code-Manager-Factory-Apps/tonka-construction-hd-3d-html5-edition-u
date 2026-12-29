/** Snowy Mountain and Desert route scripts from the standalone game. */
export type RoadSite = 'mountain' | 'desert';
export type RoadCue = 'BLADE' | 'LATCH' | 'THUDSTON' | 'SPRAY' | 'THUDMTL' | 'HORN' | 'stage-change' | 'job-complete';
export interface RoadStage {
  readonly tool: number;
  readonly name: string;
  readonly instruction: string;
  readonly points: readonly number[];
  readonly cue: RoadCue;
  readonly kind: 'clear-snow' | 'tow' | 'dig-snow' | 'scrape-ice' | 'clear-rocks' | 'tunnel' | 'grade' | 'pave' | 'roll' | 'paint' | 'helicopter-bridge';
}
export interface RoadState { stage: number; step: number; complete: boolean }
export interface RoadTransition { state: RoadState; cues: RoadCue[]; completedStage: boolean; completedJob: boolean }

export const snowPath: readonly (readonly [number, number])[] = [[0,425],[115,371],[170,330],[205,248],[267,213],[344,203],[570,262],[650,260],[820,205],[940,183],[1010,190],[1180,266],[1375,257],[1570,285],[1670,287],[1920,272]];
export const sandPath: readonly (readonly [number, number])[] = [[0,359],[164,299],[327,282],[534,244],[674,248],[840,275],[1390,282],[1610,278],[1850,238],[1908,240]];

export const mountainStages: readonly RoadStage[] = [
  { tool:2, name:'Bulldozer', instruction:'Push the snow off the road.', points:[345,463,588,719,822], cue:'BLADE', kind:'clear-snow' },
  { tool:3, name:'Tow Truck', instruction:'Hook the red car and tow it to safety.', points:[798,915], cue:'LATCH', kind:'tow' },
  { tool:0, name:'Front Loader', instruction:'Dig through the deep snow.', points:[1052,1155,1252,1350,1450,1553], cue:'BLADE', kind:'dig-snow' },
  { tool:3, name:'Tow Truck', instruction:'Tow the blue car out of the snow.', points:[1443,1570], cue:'LATCH', kind:'tow' },
  { tool:4, name:'Grader', instruction:'Scrape the last ice off the pass.', points:[1645,1730,1810,1870], cue:'BLADE', kind:'scrape-ice' },
  { tool:3, name:'Tow Truck', instruction:'Rescue the last car by the lodge.', points:[1740,1870], cue:'LATCH', kind:'tow' },
];
export const desertStages: readonly RoadStage[] = [
  { tool:2, name:'Bulldozer', instruction:'Clear the rocks and brush from the road.', points:[176,335,455,596,735], cue:'THUDSTON', kind:'clear-rocks' },
  { tool:0, name:'Front Loader', instruction:'Dig a tunnel through the canyon.', points:[975,1118,1240], cue:'THUDSTON', kind:'tunnel' },
  { tool:4, name:'Grader', instruction:'Grade the dirt road up to the canyon.', points:[236,464,690,922,1154,1370], cue:'THUDSTON', kind:'grade' },
  { tool:12, name:'Paver', instruction:'Lay a fresh strip of asphalt.', points:[226,450,685,921,1140,1370], cue:'THUDSTON', kind:'pave' },
  { tool:8, name:'Roller', instruction:'Roll the asphalt smooth.', points:[235,465,695,928,1150,1370], cue:'THUDSTON', kind:'roll' },
  { tool:7, name:'Paint Truck', instruction:'Paint the center line.', points:[226,450,680,920,1140,1370], cue:'SPRAY', kind:'paint' },
  { tool:14, name:'Helicopter', instruction:'Lower both bridge sections into the gap.', points:[1465,1555], cue:'THUDMTL', kind:'helicopter-bridge' },
];

export function routeHeight(site: RoadSite, x: number): number {
  const path = site === 'mountain' ? snowPath : sandPath;
  if (x <= path[0][0]) return path[0][1];
  for (let i=1; i<path.length; i++) {
    const [x1,y1] = path[i-1], [x2,y2] = path[i];
    if (x <= x2) return y1 + (y2-y1) * (x-x1) / (x2-x1);
  }
  return path[path.length-1][1];
}
export const roadStages = (site: RoadSite): readonly RoadStage[] => site === 'mountain' ? mountainStages : desertStages;
export const initialRoadState = (): RoadState => ({ stage:0, step:0, complete:false });

/** Completes the current marker. Tow stages intentionally have two markers: hook, then rescue. */
export function advanceRoad(site: RoadSite, state: RoadState): RoadTransition {
  const stages = roadStages(site), stage = stages[state.stage];
  if (!stage || state.complete) return { state, cues:[], completedStage:false, completedJob:state.complete };
  const nextStep = state.step + 1;
  if (nextStep < stage.points.length) return { state:{ ...state, step:nextStep }, cues:[stage.cue], completedStage:false, completedJob:false };
  const last = state.stage + 1 >= stages.length;
  const next = last ? { stage:state.stage, step:0, complete:true } : { stage:state.stage+1, step:0, complete:false };
  return { state:next, cues:last ? [stage.cue,'job-complete'] : [stage.cue,'HORN','stage-change'], completedStage:true, completedJob:last };
}

