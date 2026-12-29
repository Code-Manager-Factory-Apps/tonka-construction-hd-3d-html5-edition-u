import type { MeterReadout } from './types.ts';

export interface ControlBarProps {
  truckName: string;
  truckIcon?: string;
  working: boolean;
  workSeconds: number;
  meters?: readonly MeterReadout[];
  showMapButton?: boolean;
  onMap: () => void;
  onBook: () => void;
  onTimeCard: () => void;
  onWork: () => void;
  onHorn: () => void;
}

export function ControlBar({
  truckName,
  truckIcon = '🚜',
  working,
  workSeconds,
  meters,
  showMapButton = true,
  onMap,
  onBook,
  onTimeCard,
  onWork,
  onHorn,
}: ControlBarProps) {
  const activeMeters: readonly MeterReadout[] = meters && meters.length > 0
    ? meters
    : [
        {
          id: 'clock',
          label: 'ON THE CLOCK',
          valueText: `${workSeconds.toFixed(1)}s`,
          percent: Math.min(workSeconds * 3, 100),
        },
      ];

  return (
    <footer className="blueprint-controlbar">
      <div className="truck-readout">
        <div className="mini-truck" aria-hidden="true">{truckIcon}</div>
        <div>
          <b>{truckName}</b>
          <small>{working ? `WORKING · ${workSeconds.toFixed(1)}s` : 'READY FOR ACTION'}</small>
        </div>
      </div>

      <div className="controls">
        {showMapButton && (
          <button type="button" className="control-button secondary" onClick={onMap}>
            <span aria-hidden="true">🗺</span>MAP
          </button>
        )}
        <button type="button" className="control-button secondary" onClick={onBook}>
          <span aria-hidden="true">▤</span>BOOK
        </button>
        <button type="button" className="control-button secondary" onClick={onTimeCard}>
          <span aria-hidden="true">◷</span>TIME CARD
        </button>
        <button
          type="button"
          className={`control-button work ${working ? 'is-working' : ''}`}
          onClick={onWork}
        >
          <span aria-hidden="true">⚒</span>{working ? 'PAUSE' : 'WORK'}
        </button>
        <button type="button" className="control-button horn" onClick={onHorn}>
          <span aria-hidden="true">◖</span>HORN
        </button>
      </div>

      <div className="meters-group">
        {activeMeters.map((meter) => (
          <div key={meter.id} className="job-progress">
            <span>
              <b>{meter.label}</b>
              {meter.valueText && <em>{meter.valueText}</em>}
            </span>
            <div className="progress-track">
              <div style={{ width: `${Math.max(0, Math.min(100, meter.percent))}%` }} />
            </div>
          </div>
        ))}
      </div>
    </footer>
  );
}
