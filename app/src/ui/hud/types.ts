import type { ReactNode } from 'react';
import type { SceneId, TargetId, ViewMode } from '../../contracts.ts';
import type { MoveVector, OrbitEvent, TapEvent, ZoomEvent } from '../../input/types.ts';

export interface SignItem {
  readonly id: TargetId;
  readonly label: string;
  readonly detail: string;
  readonly color: string;
}

export interface TrayItem {
  readonly id: string;
  readonly label: string;
  readonly icon?: string;
  readonly active?: boolean;
  readonly disabled?: boolean;
}

export interface MeterReadout {
  readonly id: string;
  readonly label: string;
  readonly valueText?: string;
  readonly percent: number;
}

export interface HudShellProps {
  scene: SceneId;
  view: ViewMode;
  elapsedSeconds: number;
  truckName: string;
  truckIcon?: string;
  working: boolean;
  workSeconds: number;
  selectedTarget: TargetId | null;
  joeMessage: string;
  hintText?: string;
  muted: boolean;
  fullscreen?: boolean;
  modalOpen?: boolean;
  showVirtualStick?: boolean;
  signs?: readonly SignItem[];
  trayItems?: readonly TrayItem[];
  meters?: readonly MeterReadout[];
  worldRef?: React.RefObject<HTMLDivElement | null>;
  children?: ReactNode;
  onSelectTarget: (target: TargetId) => void;
  onReturnHome: () => void;
  onSetView: (view: ViewMode) => void;
  onToggleMute: () => void;
  onToggleFullscreen?: () => void;
  onWork: () => void;
  onHorn: () => void;
  onSelectTrayItem?: (id: string) => void;
  onMoveChange?: (move: MoveVector) => void;
  onGroundTap?: (tap: TapEvent) => void;
  onCameraOrbit?: (orbit: OrbitEvent) => void;
  onCameraZoom?: (zoom: ZoomEvent) => void;
  onBack?: () => void;
}

export interface ViewportRect {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface HudLayoutReport {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly regions: readonly ViewportRect[];
  readonly overlaps: readonly [string, string][];
  readonly outOfBounds: readonly string[];
}
