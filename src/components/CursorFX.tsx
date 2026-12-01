// Glowing halo that follows the mouse, and a small firecracker burst on every click.
import { useEffect, useRef } from 'react';
import { useApp } from '../state';

const COLORS_LIGHT = ['#3b6ef5', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];
const COLORS_DARK = ['#93c5fd', '#6ee7b7', '#fcd34d', '#f9a8d4', '#c4b5fd', '#67e8f9'];

interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number }

export default function CursorFX() {
  const glow = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { theme } = useApp();
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = window.matchMedia('(pointer: fine)').matches;
    const cv = canvas.current!;
    const ctx = cv.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio, 2);
    const resize = () => {
      cv.width = window.innerWidth * dpr; cv.height = window.innerHeight * dpr;
      cv.style.width = window.innerWidth + 'px'; cv.style.height = window.innerHeight + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let gx = -500, gy = -500, tx = -500, ty = -500;
    const onMove = (e: PointerEvent) => { tx = e.clientX; ty = e.clientY; };
    window.addEventListener('pointermove', onMove);

    const sparks: Spark[] = [];
    const onDown = (e: PointerEvent) => {
      if (reduced) return;
      const palette = themeRef.current === 'dark' ? COLORS_DARK : COLORS_LIGHT;
      const n = 22;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
        const sp = 1.6 + Math.random() * 2.6;
        sparks.push({ x: e.clientX, y: e.clientY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6, life: 0, max: 34 + Math.random() * 18, color: palette[i % palette.length], size: 1.4 + Math.random() * 1.6 });
      }
      if (sparks.length > 400) sparks.splice(0, sparks.length - 400);
      if (!raf) raf = requestAnimationFrame(loop);
    };
    window.addEventListener('pointerdown', onDown);

    let raf = 0;
    const loop = () => {
      gx += (tx - gx) * 0.18; gy += (ty - gy) * 0.18;
      if (glow.current) glow.current.style.transform = `translate3d(${gx - 160}px, ${gy - 160}px, 0)`;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life++;
        s.vx *= 0.96; s.vy = s.vy * 0.96 + 0.08; // drag + gravity
        s.x += s.vx; s.y += s.vy;
        const k = 1 - s.life / s.max;
        if (k <= 0) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = k;
        ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.size * (0.6 + k * 0.6), 0, Math.PI * 2); ctx.fill();
        // short trail
        ctx.globalAlpha = k * 0.35;
        ctx.beginPath(); ctx.arc(s.x - s.vx * 2, s.y - s.vy * 2, s.size * 0.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(loop);
    };
    if (fine) raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
    };
  }, []);

  return (
    <>
      <div
        ref={glow}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-0 h-80 w-80 rounded-full"
        style={{
          background: theme === 'dark'
            ? 'radial-gradient(circle, rgba(103,232,249,.16) 0%, rgba(111,149,255,.08) 35%, transparent 70%)'
            : 'radial-gradient(circle, rgba(59,110,245,.14) 0%, rgba(139,92,246,.06) 35%, transparent 70%)',
          transform: 'translate3d(-500px,-500px,0)',
        }}
      />
      <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-[100]" />
    </>
  );
}
