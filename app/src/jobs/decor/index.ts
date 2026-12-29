import type { CitySiteId } from '../city/types';
import type { CitySession } from '../city/session';
import { addCityDecoration, undoCityDecoration } from '../city/session';

/** Reference prop palettes, in the same order as the original site's decoration bar. */
export const decorationPalettes: Readonly<Record<1 | 2 | 3 | CitySiteId, readonly string[]>> = {
  1: ['1.68', '1.73', '1.74', '1.75', '1.71'],
  2: ['2.82', '2.84', '2.85', '2.87', '2.88'],
  3: ['3.200', '3.188', '3.190', '3.185', '3.257', '3.260'],
  4: ['4.24', '4.50', '4.53', '4.55', '4.54'],
  5: ['5.128', '5.129', '5.131', '5.133', '5.79'],
  6: ['6.173', '6.174', '6.177', '6.105', '6.101'],
};

export const placeDecoration = addCityDecoration;
export const undoDecoration = undoCityDecoration;
export function decorationsFor(session: CitySession, site: CitySiteId) { return session.progress.sites[site].decorations; }
export function paletteFor(site: 1 | 2 | 3 | CitySiteId) { return decorationPalettes[site]; }
