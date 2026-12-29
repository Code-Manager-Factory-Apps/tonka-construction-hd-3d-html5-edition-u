import type { CertificateId } from '../ui/records/model';

export const CERTIFICATE_TITLES = ['Quarry', 'Snowy Mountain', 'Desert Highway', 'City Park', 'Castle', 'Skyscraper', 'Garage', 'Master Builder'] as const;
export const CERTIFICATE_THEMES = [ ['#f5c53a','#17354b'], ['#d9eef4','#335e72'], ['#e8b353','#704324'], ['#8cc6a0','#1b543d'], ['#e3cf9c','#5a3d27'], ['#b8d5e4','#25445a'], ['#d7e2da','#254e50'], ['#f2ce48','#53351c'] ] as const;

/** Printable, original landscape certificate artwork. The SVG contains no game HUD. */
export function AwardCertificate({ id, name }: { id: CertificateId; name: string }) {
  const [gold, ink] = CERTIFICATE_THEMES[id - 1];
  return <svg className="cert-art" viewBox="0 0 1600 1080" aria-label={`${CERTIFICATE_TITLES[id - 1]} certificate artwork`}>
    <rect width="1600" height="1080" fill="#fff9e9"/><rect x="30" y="30" width="1540" height="1020" rx="28" fill="none" stroke={ink} strokeWidth="12"/><rect x="51" y="51" width="1498" height="978" rx="19" fill="none" stroke={gold} strokeWidth="5"/>
    <path d="M72 180h1456M72 930h1456" stroke={gold} strokeWidth="7"/><circle cx="800" cy="545" r="295" fill={gold} opacity=".1"/><circle cx="800" cy="545" r="255" fill="none" stroke={gold} strokeWidth="4" strokeDasharray="10 12"/>
    <text x="800" y="130" textAnchor="middle" fill={ink} fontFamily="Georgia,serif" fontSize="49" letterSpacing="8">TONKA CONSTRUCTION CLUB</text>
    <text x="800" y="270" textAnchor="middle" fill={ink} fontFamily="Georgia,serif" fontWeight="bold" fontSize="81">{id === 8 ? 'MASTER BUILDER' : 'CERTIFICATE OF ACHIEVEMENT'}</text>
    <text x="800" y="365" textAnchor="middle" fill="#4c514d" fontFamily="Arial,sans-serif" fontSize="36">This award is proudly presented to</text>
    <text x="800" y="470" textAnchor="middle" fill={ink} fontFamily="Georgia,serif" fontStyle="italic" fontSize="74">{name || 'Builder'}</text>
    <g transform="translate(690 575)"><ellipse cx="111" cy="112" rx="86" ry="10" fill="#17262c24"/><circle cx="57" cy="105" r="18" fill="#20292c"/><circle cx="151" cy="105" r="18" fill="#20292c"/><path d="M34 68h111v29H37z" fill="#efb719" stroke="#805a11" strokeWidth="4"/><path d="M124 45h39l20 25v27h-61z" fill="#f5c52c" stroke="#805a11" strokeWidth="4"/><path d="M137 52h22l14 18h-36z" fill="#9ec7cc" stroke="#344b50" strokeWidth="3"/><circle cx="57" cy="105" r="7" fill="#a5a79a"/><circle cx="151" cy="105" r="7" fill="#a5a79a"/></g>
    <text x="800" y="770" textAnchor="middle" fill="#394342" fontFamily="Arial,sans-serif" fontSize="40">for outstanding work in</text>
    <text x="800" y="845" textAnchor="middle" fill={ink} fontFamily="Georgia,serif" fontWeight="bold" fontSize="54">{CERTIFICATE_TITLES[id - 1].toUpperCase()}</text>
    <path d="M250 955h310m480 0h310" stroke={ink} strokeWidth="3"/><text x="405" y="995" textAnchor="middle" fill="#394342" fontFamily="Arial,sans-serif" fontSize="25">FOREMAN JOE</text><text x="1195" y="995" textAnchor="middle" fill="#394342" fontFamily="Arial,sans-serif" fontSize="25">TONKA LAND</text>
  </svg>;
}
