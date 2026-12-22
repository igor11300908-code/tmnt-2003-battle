import React, { useEffect, useRef } from 'react';

/**
 * Lightweight 60fps nocturnal NY rain + drifting mutagen fireflies ambient overlay.
 */
export const AmbientCanvas: React.FC = () => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w;
      canvas.height = h;
    };
    resize();
    window.addEventListener('resize', resize);

    const drops = Array.from({ length: 42 }).map(() => ({
      x: Math.random() * w,
      y: Math.random() * h,
      len: 10 + Math.random() * 14,
      speed: 5 + Math.random() * 5,
      alpha: 0.06 + Math.random() * 0.1,
    }));

    const motes = Array.from({ length: 18 }).map(() => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.5 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -0.25 - Math.random() * 0.4,
      phase: Math.random() * Math.PI * 2,
      color: Math.random() < 0.7 ? '#4ade80' : '#38bdf8',
    }));

    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, w, h);

      // Subtle nocturnal diagonal rain
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 1;
      for (const d of drops) {
        ctx.globalAlpha = d.alpha;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 2, d.y + d.len);
        ctx.stroke();
        d.y += d.speed;
        d.x -= 0.7;
        if (d.y > h) {
          d.y = -20;
          d.x = Math.random() * (w + 60);
        }
      }

      // Drifting glowing mutagen fireflies
      for (const m of motes) {
        m.phase += 0.025;
        m.x += m.vx + Math.sin(m.phase) * 0.25;
        m.y += m.vy;
        if (m.y < -10) {
          m.y = h + 10;
          m.x = Math.random() * w;
        }
        ctx.globalAlpha = 0.2 + Math.sin(m.phase) * 0.16;
        ctx.fillStyle = m.color;
        ctx.shadowColor = m.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={ref} className="ambient-overlay-canvas" />;
};
