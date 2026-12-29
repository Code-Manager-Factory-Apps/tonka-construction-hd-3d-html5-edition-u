import { useEffect, useRef, useState } from 'react';
import type { MoveVector } from '../../input/types.ts';
import { createVirtualStickController } from '../../input/virtualStick.ts';

export interface VirtualStickProps {
  onVectorChange: (vector: MoveVector) => void;
}

export function VirtualStick({ onVectorChange }: VirtualStickProps) {
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const controllerRef = useRef<ReturnType<typeof createVirtualStickController> | null>(null);

  if (!controllerRef.current) {
    controllerRef.current = createVirtualStickController({
      maxRadiusPx: 36,
      deadzone: 0.14,
      onChange(next) {
        setKnob({ x: next.knobX, y: next.knobY });
        onVectorChange(next.vector);
      },
    });
  }

  useEffect(() => {
    const clear = () => controllerRef.current?.reset();
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('blur', clear);
      clear();
    };
  }, []);

  return (
    <div
      className="virtual-stick"
      role="slider"
      aria-label="Virtual driving thumbstick"
      aria-valuetext="Drive direction"
      onPointerDown={(event) => {
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        controllerRef.current?.start(event.pointerId, event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        event.stopPropagation();
        controllerRef.current?.move(event.pointerId, event.clientX, event.clientY);
      }}
      onPointerUp={(event) => {
        event.stopPropagation();
        controllerRef.current?.end(event.pointerId);
      }}
      onPointerCancel={(event) => {
        event.stopPropagation();
        controllerRef.current?.end(event.pointerId);
      }}
    >
      <div
        className="virtual-stick__knob"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}
