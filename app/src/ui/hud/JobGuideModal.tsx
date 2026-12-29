export interface JobGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function JobGuideModal({ open, onClose }: JobGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="guide-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Job guide and controls"
      onClick={onClose}
    >
      <div className="guide-modal" onClick={(e) => e.stopPropagation()}>
        <div className="guide-modal__header">
          <h2>JOB GUIDE &amp; CONTROLS</h2>
          <button type="button" className="hud-icon-btn" onClick={onClose} aria-label="Close job guide">
            ESC ✕
          </button>
        </div>

        <ul className="guide-list">
          <li><span>Drive truck (non-inverted)</span><kbd>W A S D / Arrows</kbd></li>
          <li><span>Drive to ground point</span><kbd>Click / Tap Ground</kbd></li>
          <li><span>Work / send truck to job</span><kbd>Space</kbd></li>
          <li><span>Sound truck horn</span><kbd>H</kbd></li>
          <li><span>Orbit 3D camera</span><kbd>Drag Canvas</kbd></li>
          <li><span>Zoom 3D camera</span><kbd>Wheel / Pinch</kbd></li>
          <li><span>Toggle this guide</span><kbd>?</kbd></li>
          <li><span>Back / close overlay</span><kbd>Esc</kbd></li>
        </ul>
      </div>
    </div>
  );
}
