export const RECORDS_KEY = 'tc96-builder-v1';
export const TRUCKS = [
  'Front Loader', 'Dump Truck', 'Bulldozer', 'Tow Truck', 'Grader', 'Crane', 'Excavator',
  'Paint Truck', 'Roller', 'Cement Truck', 'Monster Truck', 'Big Dump Truck', 'Paver', 'Pile Driver',
] as const;
export const CERTIFICATES = [
  'Quarry', 'Snowy Mountain', 'Desert Highway', 'City Park', 'Castle', 'Skyscraper', 'Garage', 'Master Builder',
] as const;
export type CertificateId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export interface RecordsSave {
  version: 1;
  builderName: string;
  completedJobs: string[];
  earnedCertificates: string[];
  muted: boolean;
}
export const freshRecords = (): RecordsSave => ({ version: 1, builderName: 'Builder', completedJobs: [], earnedCertificates: [], muted: false });
export function readRecords(storage: Pick<Storage, 'getItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): RecordsSave {
  if (!storage) return freshRecords();
  try {
    const raw: unknown = JSON.parse(storage.getItem(RECORDS_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return freshRecords();
    const data = raw as Partial<RecordsSave> & { name?: unknown; mute?: unknown; won?: unknown; jobs?: unknown };
    const legacyWins = data.won && typeof data.won === 'object' ? data.won as Record<string, unknown> : {};
    const migratedAwards = CERTIFICATES.slice(0, 7).filter((_, index) => legacyWins[String(index + 1)] === true);
    const earnedCertificates = Array.isArray(data.earnedCertificates) ? data.earnedCertificates.filter((x): x is string => typeof x === 'string') : migratedAwards;
    return { version: 1, builderName: typeof data.builderName === 'string' && data.builderName.trim() ? data.builderName.trim().slice(0, 40) : typeof data.name === 'string' && data.name.trim() ? data.name.trim().slice(0, 40) : 'Builder', completedJobs: Array.isArray(data.completedJobs) ? data.completedJobs.filter((x): x is string => typeof x === 'string') : migratedAwards, earnedCertificates, muted: data.muted === true || data.mute === true };
  } catch { return freshRecords(); }
}
export function saveRecords(save: RecordsSave, storage: Pick<Storage, 'setItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): void {
  try { storage?.setItem(RECORDS_KEY, JSON.stringify(save)); } catch { /* Browser storage can be disabled or full. */ }
}
export function pageTruck(page: number): number { return Math.floor((((page % 42) + 42) % 42) / 3); }
export function wrapBookPage(page: number): number { return ((page % 42) + 42) % 42; }
export function certificateCue(id: CertificateId): string { return `${60 + id}.3`; }
export function certificateUnlocked(id: CertificateId, earned: readonly string[]): boolean {
  return id === 8 ? CERTIFICATES.slice(0, 7).every((name) => earned.includes(name)) : earned.includes(CERTIFICATES[id - 1]);
}
