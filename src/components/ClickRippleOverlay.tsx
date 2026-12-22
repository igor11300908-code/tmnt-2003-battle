import React, { useEffect, useState } from 'react';

interface ClickBurst {
  id: number;
  x: number;
  y: number;
  color: string;
}

const PALETTE = ['#4ade80', '#fde047', '#38bdf8', '#c084fc'];

/**
 * Lightweight global tactile click ripple + 6 radial micro-sparks (like Marvel Snap / Clash Royale)
 * Triggers on interactive clicks anywhere across all screens with zero layout impact.
 */
export const ClickRippleOverlay: React.FC = () => {
  const [bursts, setBursts] = useState<ClickBurst[]>([]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      // Trigger on buttons, cards, sleeves, tabs, or interactive elements
      const interactive = target.closest(
        'button, .tmnt-card, .deal-slot, .binder-sleeve, .hub-deck-bar, .mtb-art-wrap, .pack-body'
      );
      if (!interactive) return;

      const id = Date.now() + Math.floor(Math.random() * 10000);
      const color = PALETTE[id % PALETTE.length];
      setBursts((prev) => [...prev.slice(-4), { id, x: e.clientX, y: e.clientY, color }]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 520);
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, []);

  if (bursts.length === 0) return null;

  return (
    <div className="global-click-vfx-layer" aria-hidden="true">
      {bursts.map((b) => (
        <div
          key={b.id}
          className="click-vfx-ring"
          style={{
            left: b.x,
            top: b.y,
            ['--vfx-col' as string]: b.color,
          }}
        >
          <span className="cv-s s1" />
          <span className="cv-s s2" />
          <span className="cv-s s3" />
          <span className="cv-s s4" />
          <span className="cv-s s5" />
          <span className="cv-s s6" />
        </div>
      ))}
    </div>
  );
};
