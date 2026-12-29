import { useEffect, useMemo, useState } from 'react';
import {
  GARAGE_BAYS, GARAGE_BAY_LABELS, GARAGE_COMPONENT_IDS, GarageStore,
  createGarageSave, installGaragePart, isGarageSave, paintGarage,
  tightenGarageBolt, useGarageCab, washGarage,
  type GarageBayId, type GarageComponentId, type GarageSave,
} from '../../jobs/garage';

const WRONG_PARTS = ['loader-bucket', 'crane-hook', 'dump-bed'];
const COLORS = ['#f2b918', '#e23d2b', '#2678b8', '#39a65a', '#f4f0dc', '#252b30'];

/** Shared garage interaction surface. Stable data-component-id values also identify view targets. */
export function GaragePanel({ store = defaultStore, onAward }: { store?: GarageStore; onAward?: (awardId: '7') => void }) {
  const [save, setSave] = useState<GarageSave>(createGarageSave);
  const [bayId, setBayId] = useState<GarageBayId>('monster-truck');
  const [message, setMessage] = useState('Choose a bay and fit its four matching parts.');
  const [mode, setMode] = useState<'repair' | 'customize' | 'cab'>('repair');
  const [paintTarget, setPaintTarget] = useState<string>('body');
  const [ready, setReady] = useState(false);
  const bay = save.bays[bayId];
  const partIds = GARAGE_COMPONENT_IDS[bayId] as readonly GarageComponentId[];
  const componentLabels = useMemo(() => partIds.map((id) => ({ id, label: id.replace(/^(monster|dozer|grader)-/, '').replaceAll('-', ' ') })), [partIds]);

  useEffect(() => {
    let active = true;
    void store.load().then((loaded) => { if (active) { setSave(loaded); setReady(true); } });
    return () => { active = false; };
  }, [store]);

  function apply(result: { save: GarageSave; message: string; ok: boolean }) {
    setMessage(result.message);
    if (!result.ok) return;
    const earned = !save.awarded && result.save.awarded;
    setSave(result.save);
    void store.save(result.save).catch(() => setMessage('Could not save garage progress. Check browser storage and try again.'));
    if (earned) onAward?.('7');
  }

  return <section className="garage-panel" aria-label="Garage">
    <header className="garage-heading"><div><span className="garage-kicker">TONKA SERVICE BAY</span><h2>Garage</h2></div><div className="garage-award" aria-live="polite">{save.awarded ? '🏆 AWARD 7 EARNED' : `${GARAGE_BAYS.filter((id) => save.bays[id].repaired).length} / 3 TRUCKS REPAIRED`}</div></header>
    <nav className="garage-bays" aria-label="Choose truck bay">{GARAGE_BAYS.map((id) => <button key={id} type="button" className={id === bayId ? 'selected' : ''} onClick={() => { setBayId(id); setMode(save.bays[id].repaired ? 'customize' : 'repair'); }} data-bay-id={id}>{GARAGE_BAY_LABELS[id]}{save.bays[id].repaired ? ' ✓' : ''}</button>)}</nav>
    <div className="garage-status" aria-live="polite">{message}</div>
    <div className="garage-modes" role="tablist" aria-label="Garage activity">
      <button type="button" role="tab" aria-selected={mode === 'repair'} onClick={() => setMode('repair')} disabled={bay.repaired}>Parts &amp; bolts</button>
      <button type="button" role="tab" aria-selected={mode === 'customize'} onClick={() => setMode('customize')} disabled={!bay.repaired}>Paint &amp; wash</button>
      <button type="button" role="tab" aria-selected={mode === 'cab'} onClick={() => setMode('cab')} disabled={!bay.repaired}>Cab controls</button>
    </div>

    {mode === 'repair' && !bay.repaired && <div className="garage-workbench">
      <div className="garage-parts"><h3>Parts tray <small>{bay.installed.length} / 4 fitted</small></h3><div className="garage-part-grid">
        {componentLabels.map(({ id, label }) => <button type="button" key={id} data-component-id={id} disabled={bay.installed.includes(id)} onClick={() => apply(installGaragePart(save, bayId, id))} className={bay.installed.includes(id) ? 'done' : ''}>🧰 {label}<small>{bay.installed.includes(id) ? 'FITTED' : 'CORRECT PART'}</small></button>)}
        {WRONG_PARTS.map((id) => <button type="button" key={id} data-component-id={id} className="wrong-part" onClick={() => apply(installGaragePart(save, bayId, id))}>🧰 {id.replace('-', ' ')}<small>CHECK FIT</small></button>)}
      </div></div>
      <div className="garage-bolts"><h3>Tighten bolts <small>{bay.tightened.length} / 4 tight</small></h3><div className="garage-bolt-grid">
        {componentLabels.map(({ id, label }) => <button type="button" key={id} data-component-id={`${id}-bolt`} disabled={!bay.installed.includes(id) || bay.tightened.includes(id)} onClick={() => apply(tightenGarageBolt(save, bayId, id))}><span>{bay.tightened.includes(id) ? '🔩✓' : '🔩'}</span>{label}</button>)}
      </div></div>
    </div>}

    {mode === 'customize' && bay.repaired && <div className="garage-customize">
      <div className="garage-paint"><h3>Spray paint</h3><label>Paint target<select value={paintTarget} onChange={(event) => setPaintTarget(event.target.value)}><option value="body">Whole body</option>{componentLabels.map(({ id, label }) => <option value={id} key={id}>{label}</option>)}</select></label>
        <div className="garage-swatches" aria-label="Paint colors">{COLORS.map((color) => <button type="button" key={color} aria-label={`Paint ${color}`} title={color} style={{ backgroundColor: color }} onClick={() => apply(paintGarage(save, bayId, color, paintTarget === 'body' ? undefined : paintTarget))} />)}</div>
        <label className="garage-picker">Custom color<input type="color" value={paintTarget === 'body' ? bay.bodyColor : bay.componentColors[paintTarget as keyof typeof bay.componentColors] ?? bay.bodyColor} onChange={(event) => apply(paintGarage(save, bayId, event.target.value, paintTarget === 'body' ? undefined : paintTarget))} /></label>
        <p>Body: <span className="garage-color-chip" style={{ backgroundColor: bay.bodyColor }} /> {bay.bodyColor.toUpperCase()}</p>
      </div>
      <div className="garage-wash"><h3>Foam wash</h3><div className={`garage-wash-truck ${bay.washed ? 'washed' : ''}`}>🚚 {bay.washed ? '✨' : ''}</div><p>{bay.washed ? 'Clean and shiny!' : 'Roll into the suds and rinse off.'}</p><button type="button" onClick={() => apply(washGarage(save, bayId))}>🫧 {bay.washed ? 'WASH AGAIN' : 'START FOAM WASH'}</button></div>
    </div>}

    {mode === 'cab' && bay.repaired && <div className="garage-cab"><div className="garage-windshield">CAB VIEW · {GARAGE_BAY_LABELS[bayId].toUpperCase()}</div><div className="garage-dashboard"><button type="button" className="garage-horn" onClick={() => apply(useGarageCab(save, bayId, 'horn'))}>📣 HORN</button><label>ENGINE THROTTLE <input type="range" min="0" max="100" value={Math.round(bay.throttle * 100)} onChange={(event) => apply(useGarageCab(save, bayId, 'throttle', Number(event.target.value) / 100))} /></label><strong>{bay.throttle > 0 ? 'BRRROOOM!' : 'IDLE'}</strong></div></div>}
    {!ready && <div className="garage-loading">Loading saved garage colors…</div>}
    <footer className="garage-component-ids" aria-label="Active components">View component IDs: {partIds.map((id) => <code key={id} data-component-id={id}>{id}</code>)}</footer>
    <style>{styles}</style>
  </section>;
}

const defaultStore = new GarageStore();
const styles = `
.garage-panel{--ink:#17262c;--gold:#eab323;box-sizing:border-box;width:min(960px,calc(100% - 24px));max-height:calc(100% - 24px);overflow:auto;margin:auto;padding:clamp(14px,2.4vw,25px);border:2px solid #d5b66e;border-radius:12px;color:#f8f2df;background:linear-gradient(145deg,#293b40,#17262c 72%);box-shadow:0 12px 40px #17262c65;font:500 14px/1.35 system-ui,sans-serif}.garage-panel *{box-sizing:border-box}.garage-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}.garage-kicker{font-size:9px;letter-spacing:2px;color:#d9bd73;font-weight:900}.garage-heading h2{margin:2px 0 0;font-size:clamp(22px,4vw,32px);letter-spacing:1px}.garage-award{color:#ffdc63;font-weight:900;font-size:11px;letter-spacing:.6px}.garage-bays,.garage-modes{display:flex;gap:8px;flex-wrap:wrap;margin:15px 0}.garage-panel button,.garage-panel select{font:inherit}.garage-panel button{cursor:pointer}.garage-bays button,.garage-modes button,.garage-wash button,.garage-horn{color:#f6f1dc;background:#34474c;border:1px solid #75817b;border-radius:6px;padding:10px 13px;font-size:11px;font-weight:900;letter-spacing:.45px}.garage-bays button.selected,.garage-modes button[aria-selected=true]{background:#e5ad1e;border-color:#ffe07a;color:#19272b}.garage-panel button:disabled{opacity:.48;cursor:default}.garage-status{min-height:40px;padding:10px 12px;border-left:4px solid var(--gold);border-radius:4px;background:#102026;color:#ffe8a6;font-weight:700}.garage-modes{margin:12px 0}.garage-workbench,.garage-customize{display:grid;grid-template-columns:1fr 1fr;gap:15px}.garage-parts,.garage-bolts,.garage-paint,.garage-wash,.garage-cab{padding:14px;border:1px solid #58686a;border-radius:8px;background:#1e3036}.garage-panel h3{margin:0 0 12px;color:#f4c643;font-size:14px}.garage-panel h3 small{float:right;color:#bbc4b6;font-size:10px}.garage-part-grid,.garage-bolt-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.garage-part-grid button,.garage-bolt-grid button{min-height:52px;padding:8px;border:1px solid #768078;border-radius:5px;background:#3c4e51;color:#fff4d1;text-align:left;text-transform:capitalize;font-size:11px;font-weight:800}.garage-part-grid button small{display:block;color:#dcc479;font-size:8px;letter-spacing:.7px;margin:3px 0 0 25px}.garage-part-grid button.done{background:#34533f}.garage-part-grid button.wrong-part{border-style:dashed;color:#d6d4ca}.garage-bolt-grid button{display:flex;align-items:center;gap:7px}.garage-bolt-grid button span{font-size:17px}.garage-bolt-grid button:disabled{background:#2b3c3e}.garage-paint label,.garage-picker{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:10px 0;color:#e5e2d4;font-size:11px;font-weight:700}.garage-paint select{max-width:62%;padding:7px;background:#34474c;color:#fff;border:1px solid #80908c;border-radius:4px;text-transform:capitalize}.garage-swatches{display:flex;gap:9px;flex-wrap:wrap;margin:18px 0}.garage-swatches button{width:37px;height:37px;border:2px solid #fff2c7;border-radius:50%;box-shadow:0 2px 5px #0008}.garage-picker input{width:44px;height:34px;padding:2px;border:1px solid #b8b8a8;background:#28383c;border-radius:4px}.garage-paint p,.garage-wash p{color:#bfc7bd;font-size:11px}.garage-color-chip{display:inline-block;width:15px;height:15px;vertical-align:middle;border:1px solid white;border-radius:3px}.garage-wash{text-align:center}.garage-wash-truck{font-size:58px;min-height:85px;filter:grayscale(.45)}.garage-wash-truck.washed{filter:none}.garage-wash button{background:#348ca0;border-color:#a1e5eb}.garage-cab{max-width:620px;margin:0 auto;padding:0;overflow:hidden;background:linear-gradient(#6f9fa9 0 53%,#263439 54%);border:3px solid #8a7950}.garage-windshield{height:160px;display:grid;place-items:center;color:#fff1b7;text-shadow:0 2px 5px #1a3033;font-size:clamp(14px,3vw,23px);font-weight:1000;letter-spacing:2px}.garage-dashboard{display:flex;align-items:center;justify-content:space-around;gap:15px;min-height:105px;padding:16px;background:#263439}.garage-dashboard label{display:grid;gap:8px;font-size:10px;letter-spacing:.7px}.garage-dashboard input{width:clamp(100px,25vw,220px);accent-color:#eab323}.garage-dashboard strong{color:#f4c643}.garage-horn{background:#a83d30;border-color:#ee9e67}.garage-loading{margin-top:9px;color:#c5cebf;font-size:10px}.garage-component-ids{display:flex;gap:5px;flex-wrap:wrap;margin-top:12px;color:#96a49e;font-size:9px}.garage-component-ids code{padding:2px 5px;border:1px solid #46595a;border-radius:3px;color:#c8d1c5;font:9px ui-monospace,monospace}.garage-panel:has(.garage-workbench) .garage-component-ids{display:none}@media(max-width:620px){.garage-workbench,.garage-customize{grid-template-columns:1fr}.garage-part-grid,.garage-bolt-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.garage-dashboard{flex-wrap:wrap}.garage-award{font-size:9px}}
`;

export { isGarageSave };
