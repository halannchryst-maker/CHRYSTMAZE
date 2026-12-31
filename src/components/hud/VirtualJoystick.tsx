import { useRef, useState } from 'react';

export function VirtualJoystick({ onChange }: { onChange: (dx: number, dy: number) => void }) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.34;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy, active: true });

    const normDist = dist / maxR;
    if (normDist < 0.2) {
      onChange(0, 0);
    } else {
      onChange(dx / maxR, dy / maxR);
    }
  };

  const reset = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onChange(0, 0);
  };

  return (
    <div
      ref={padRef}
      role="application"
      aria-label="Joystick de déplacement"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (pointerIdRef.current !== null) return;
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        reset();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        reset();
      }}
      onLostPointerCapture={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        reset();
      }}
      className="pointer-events-auto relative w-28 h-28 sm:w-32 sm:h-32 [@media(max-height:460px)]:w-24 [@media(max-height:460px)]:h-24 rounded-full bg-slate-950/55 ring-2 ring-slate-400/35 backdrop-blur-xs flex items-center justify-center touch-none-pad shadow-xl"
    >
      <div className="absolute inset-3 rounded-full ring-1 ring-slate-500/20 pointer-events-none" />
      <div
        className={`w-12 h-12 sm:w-14 sm:h-14 [@media(max-height:460px)]:w-10 [@media(max-height:460px)]:h-10 rounded-full pointer-events-none transition-colors shadow-lg ${
          knob.active
            ? 'bg-amber-400/90 ring-2 ring-amber-200/90'
            : 'bg-slate-200/35 ring-2 ring-slate-200/55'
        }`}
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
      />
    </div>
  );
}
