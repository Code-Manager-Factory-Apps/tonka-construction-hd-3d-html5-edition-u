import type { SceneId, TargetId } from '../../contracts.ts';
import type { SignItem } from './types.ts';

export const DEFAULT_TONKA_SIGNS: readonly SignItem[] = [
  { id: 'quarry', label: 'QUARRY', detail: 'Dig and haul', color: '#cf6b37' },
  { id: 'mountain', label: 'SNOWY MOUNTAIN', detail: 'Clear the pass', color: '#78aabd' },
  { id: 'desert', label: 'DESERT ROAD', detail: 'Build the highway', color: '#d8a44e' },
  { id: 'city', label: 'TONKA CITY', detail: 'Choose a site', color: '#5e8d9c' },
  { id: 'garage', label: 'GARAGE', detail: 'Build your truck', color: '#bd5941' },
  { id: 'book', label: 'TRUCK BOOK', detail: 'Meet the fleet', color: '#6f7a9a' },
  { id: 'time-card', label: 'TIME CARD', detail: 'Builder progress', color: '#98753a' },
];

export interface SignMenuProps {
  scene: SceneId;
  selectedTarget: TargetId | null;
  signs?: readonly SignItem[];
  onSelectTarget: (target: TargetId) => void;
  onReturnHome: () => void;
}

export function SignMenu({
  scene,
  selectedTarget,
  signs = DEFAULT_TONKA_SIGNS,
  onSelectTarget,
  onReturnHome,
}: SignMenuProps) {
  if (scene === 'land') {
    return (
      <nav className="sign-menu" aria-label="Choose an adventure">
        {signs.map((sign) => (
          <button
            key={sign.id}
            type="button"
            className={`sign-button ${selectedTarget === sign.id ? 'is-selected' : ''}`}
            style={{ '--sign-color': sign.color } as React.CSSProperties}
            onClick={(event) => {
              event.stopPropagation();
              onSelectTarget(sign.id);
            }}
          >
            <span>{sign.label}</span>
            <small>{sign.detail}</small>
          </button>
        ))}
      </nav>
    );
  }

  return (
    <div className="site-banner">
      <span>WORK SITE</span>
      <strong>{scene.toUpperCase()}</strong>
      <button type="button" onClick={onReturnHome}>
        ← MAP
      </button>
    </div>
  );
}
