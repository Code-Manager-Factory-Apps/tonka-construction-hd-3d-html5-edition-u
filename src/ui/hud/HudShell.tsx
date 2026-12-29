import { useEffect, useRef, useState } from 'react';
import { createInputController } from '../../input/controller.ts';
import type { InputController } from '../../input/types.ts';
import { BlueprintFrame } from './BlueprintFrame.tsx';
import { ContextualTray } from './ContextualTray.tsx';
import { ControlBar } from './ControlBar.tsx';
import { ForemanJoeCard } from './ForemanJoeCard.tsx';
import { JobGuideModal } from './JobGuideModal.tsx';
import { SignMenu } from './SignMenu.tsx';
import type { HudShellProps } from './types.ts';
import { VirtualStick } from './VirtualStick.tsx';

export function HudShell({
  scene,
  view,
  elapsedSeconds,
  truckName,
  truckIcon,
  working,
  workSeconds,
  selectedTarget,
  joeMessage,
  hintText,
  muted,
  fullscreen = false,
  modalOpen = false,
  showVirtualStick = false,
  signs,
  trayItems = [],
  meters,
  worldRef: externalWorldRef,
  children,
  onSelectTarget,
  onReturnHome,
  onSetView,
  onToggleMute,
  onToggleFullscreen,
  onWork,
  onHorn,
  onSelectTrayItem,
  onMoveChange,
  onGroundTap,
  onCameraOrbit,
  onCameraZoom,
  onBack,
}: HudShellProps) {
  const internalWorldRef = useRef<HTMLDivElement | null>(null);
  const worldRef = externalWorldRef ?? internalWorldRef;
  const inputRef = useRef<InputController | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const effectiveModalOpen = modalOpen || guideOpen;

  const callbacksRef = useRef({
    onWork,
    onHorn,
    onMoveChange,
    onGroundTap,
    onCameraOrbit,
    onCameraZoom,
    onBack,
    onReturnHome,
  });
  callbacksRef.current = {
    onWork,
    onHorn,
    onMoveChange,
    onGroundTap,
    onCameraOrbit,
    onCameraZoom,
    onBack,
    onReturnHome,
  };

  useEffect(() => {
    const controller = createInputController({
      worldElement: worldRef.current,
      initialFocus: { modalOpen: effectiveModalOpen },
      callbacks: {
        onMoveChange: (move) => callbacksRef.current.onMoveChange?.(move),
        onWork: () => callbacksRef.current.onWork(),
        onHorn: () => callbacksRef.current.onHorn(),
        onToggleGuide: () => setGuideOpen((prev) => !prev),
        onBack: () => {
          if (guideOpen) {
            setGuideOpen(false);
            return;
          }
          if (callbacksRef.current.onBack) {
            callbacksRef.current.onBack();
          } else {
            callbacksRef.current.onReturnHome();
          }
        },
        onGroundTap: (tap) => callbacksRef.current.onGroundTap?.(tap),
        onCameraOrbit: (orbit) => callbacksRef.current.onCameraOrbit?.(orbit),
        onCameraZoom: (zoom) => callbacksRef.current.onCameraZoom?.(zoom),
      },
    });
    inputRef.current = controller;
    return () => {
      controller.dispose();
      inputRef.current = null;
    };
  }, [worldRef]);

  useEffect(() => {
    inputRef.current?.setFocusContext({ modalOpen: effectiveModalOpen });
  }, [effectiveModalOpen]);

  const resolvedHint = hintText ?? (view === 'modern' ? 'TAP GROUND TO DRIVE · DRAG TO ORBIT' : 'CLICK PLAYFIELD TO DRIVE');

  return (
    <BlueprintFrame
      scene={scene}
      view={view}
      elapsedSeconds={elapsedSeconds}
      muted={muted}
      fullscreen={fullscreen}
      onSetView={onSetView}
      onToggleMute={onToggleMute}
      onToggleFullscreen={onToggleFullscreen}
      onOpenGuide={() => setGuideOpen(true)}
    >
      <section className="blueprint-playfield" aria-label="Tonka construction playfield">
        <div className="world-host" ref={worldRef}>
          {children}
        </div>

        <SignMenu
          scene={scene}
          selectedTarget={selectedTarget}
          signs={signs}
          onSelectTarget={onSelectTarget}
          onReturnHome={onReturnHome}
        />

        <ForemanJoeCard message={joeMessage} />

        <div className="world-hint">{resolvedHint}</div>

        {showVirtualStick && (
          <VirtualStick onVectorChange={(vec) => inputRef.current?.setVirtualStickVector(vec)} />
        )}

        <ContextualTray items={trayItems} onSelectItem={onSelectTrayItem} />
      </section>

      <ControlBar
        truckName={truckName}
        truckIcon={truckIcon}
        working={working}
        workSeconds={workSeconds}
        meters={meters}
        onMap={onReturnHome}
        onBook={() => onSelectTarget('book')}
        onTimeCard={() => onSelectTarget('time-card')}
        onWork={onWork}
        onHorn={onHorn}
      />

      <JobGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </BlueprintFrame>
  );
}
