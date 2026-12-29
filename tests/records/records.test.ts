import { CERTIFICATES, certificateCue, certificateUnlocked, freshRecords, pageTruck, readRecords, saveRecords, wrapBookPage, type RecordsSave } from '../../src/ui/records/model.ts';

function assert(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }

export function runRecordsAcceptance(): void {
  for (let page = 0; page < 42; page += 1) {
    assert(pageTruck(page) === Math.floor(page / 3), `page ${page} belongs to truck ${Math.floor(page / 3)}`);
    assert(wrapBookPage(page) === page, `page ${page} is stable`);
  }
  assert(pageTruck(0) === 0 && pageTruck(2) === 0 && pageTruck(3) === 1 && pageTruck(41) === 13, 'three pages map to each of fourteen trucks');
  assert(wrapBookPage(41 + 1) === 0 && wrapBookPage(0 - 1) === 41, 'book wraps in both directions');
  const expected = ['61.3','62.3','63.3','64.3','65.3','66.3','67.3','68.3'];
  expected.forEach((cue, index) => assert(certificateCue((index + 1) as 1|2|3|4|5|6|7|8) === cue, `award ${index + 1} uses ${cue}`));
  const empty = freshRecords();
  assert(CERTIFICATES.slice(0, 7).every((_, index) => !certificateUnlocked((index + 1) as 1|2|3|4|5|6|7|8, empty.earnedCertificates)), 'unearned job awards stay locked');
  assert(!certificateUnlocked(8, empty.earnedCertificates), 'Master Builder stays locked without all seven');
  const all: RecordsSave = { ...empty, builderName: 'Ada', earnedCertificates: [...CERTIFICATES.slice(0, 7)] };
  assert(certificateUnlocked(1, all.earnedCertificates) && certificateUnlocked(7, all.earnedCertificates), 'earned job awards unlock');
  assert(certificateUnlocked(8, all.earnedCertificates), 'Master Builder unlocks after seven awards');
  const map = new Map<string, string>();
  const storage = { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => { map.set(key, value); } };
  saveRecords(all, storage);
  const loaded = readRecords(storage);
  assert(loaded.builderName === 'Ada' && loaded.earnedCertificates.length === 7, 'builder name and award progress persist under the shared save key');
  const legacy = { getItem: () => JSON.stringify({ name: 'Casey', won: { 1: true, 4: true }, mute: true }) };
  const migrated = readRecords(legacy);
  assert(migrated.builderName === 'Casey' && migrated.earnedCertificates.includes(CERTIFICATES[0]) && migrated.earnedCertificates.includes(CERTIFICATES[3]) && migrated.muted, 'legacy builder saves retain name, awards, and mute state');
}
