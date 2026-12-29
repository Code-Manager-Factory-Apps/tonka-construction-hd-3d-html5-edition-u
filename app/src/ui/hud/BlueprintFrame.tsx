import type { ReactNode } from 'react';
import type { SceneId, ViewMode } from '../../contracts.ts';

export interface BlueprintFrameProps {
  scene: SceneId;
  view: ViewMode;
  elapsedSeconds: number;
  muted: boolean;
  fullscreen?: boolean;
  onSetView: (view: ViewMode) => void;
  onToggleMute: () => void;
  onToggleFullscreen?: () => void;
  onOpenGuide: () => void;
  children: ReactNode;
}

export function BlueprintFrame({
  scene,
  view,
  elapsedSeconds,
  muted,
  fullscreen = false,
  onSetView,
  onToggleMute,
  onToggleFullscreen,
  onOpenGuide,
  children,
}: BlueprintFrameProps) {
  const destinationName = scene === 'land' ? 'TONKA LAND' : scene.toUpperCase();

  return (
    <main className="blueprint-shell">
      <span className="blueprint-rivet blueprint-rivet--tl" aria-hidden="true" />
      <span className="blueprint-rivet blueprint-rivet--tr" aria-hidden="true" />
      <span className="blueprint-rivet blueprint-rivet--bl" aria-hidden="true" />
      <span className="blueprint-rivet blueprint-rivet--br" aria-hidden="true" />

      <header className="blueprint-topbar">
        <div className="blueprint-brand">
          <div className="tonka-badge" aria-hidden="true">T</div>
          <div>
            <strong>TONKA CONSTRUCTION</strong>
            <small>HD · BUILDER&apos;S EDITION</small>
          </div>
        </div>

        <div className="top-status" aria-live="polite">
          <span className="bolt" aria-hidden="true">✦</span>
          <span>{destinationName}</span>
          <span className="dot" aria-hidden="true" />
          <span>{Math.floor(elapsedSeconds)}s</span>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className={`hud-icon-btn ${muted ? 'is-muted' : ''}`}
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? '🔇' : '🔊'}
          </button>

          {onToggleFullscreen && (
            <button
              type="button"
              className="hud-icon-btn"
              onClick={onToggleFullscreen}
              aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            >
              {fullscreen ? '⤢' : '⛶'}
            </button>
          )}

          <button
            type="button"
            className="hud-icon-btn"
            onClick={onOpenGuide}
            aria-label="Job guide and controls (?)"
            title="Job guide (?)"
          >
            ?
          </button>

          <div className="view-toggle" role="group" aria-label="View mode">
            <button
              type="button"
              className={view === 'modern' ? 'active' : ''}
              onClick={() => onSetView('modern')}
            >
              3D MODERN
            </button>
            <button
              type="button"
              className={view === 'classic' ? 'active' : ''}
              onClick={() => onSetView('classic')}
            >
              CLASSIC 96
            </button>
          </div>
        </div>
      </header>

      {children}
    </main>
  );
}
