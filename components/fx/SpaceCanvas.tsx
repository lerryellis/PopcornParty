'use client';

import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from './Fx';

export type Phase = 'idle' | 'out' | 'in';

interface Props {
  phase: Phase;
  light: boolean;
  calm: boolean;
}

const STAR_COUNT = 170;
const SHARD_COUNT = 96;
const IDLE_SPEED = 0.012;
const WARP_SPEED = 1.5;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Drifting particles that stretch into streaks, and radial shards that swallow the page. */
export default function SpaceCanvas(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef(props);
  useEffect(() => { propsRef.current = props; });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const still = prefersReducedMotion();
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();
    let speed = IDLE_SPEED;
    let cover = 0; // 0 → 1 as shards grow out from the centre
    let clear = 0; // 0 → 1 as they retreat past the edges
    let mx = 0;
    let my = 0;
    let px = 0;
    let py = 0;

    const stars = Array.from({ length: STAR_COUNT }, () => ({
      x: Math.random() * 2 - 1,
      y: Math.random() * 2 - 1,
      z: 0.1 + Math.random() * 0.9,
      red: Math.random() < 0.08,
    }));
    const shards = Array.from({ length: SHARD_COUNT }, () => ({
      delay: Math.random() * 0.45,
      width: 0.7 + Math.random() * 1.1,
    }));

    const draw = (dt: number) => {
      const { phase, light } = propsRef.current;
      const warping = phase === 'out';
      speed += ((warping ? WARP_SPEED : IDLE_SPEED) - speed) * Math.min(1, dt * (warping ? 3 : 4.5));
      px += (mx - px) * Math.min(1, dt * 3);
      py += (my - py) * Math.min(1, dt * 3);

      if (warping) {
        cover = Math.min(1, cover + dt / 0.75);
        clear = 0;
      } else if (cover > 0) {
        clear = Math.min(1, clear + dt / 0.8);
        if (clear === 1) cover = 0;
      }

      ctx.clearRect(0, 0, w, h);
      const cx = w / 2 + px * 24;
      const cy = h / 2 + py * 24;
      const radius = Math.hypot(w, h) * 0.62;

      if (cover > 0) {
        ctx.fillStyle = '#06060d';
        const step = (Math.PI * 2) / SHARD_COUNT;
        shards.forEach((s, i) => {
          const grow = clamp01((cover - s.delay) / 0.55);
          const shrink = clamp01((clear - s.delay) / 0.55);
          const outer = grow * grow * radius;
          const inner = shrink * shrink * radius;
          if (outer <= inner) return;
          const a = i * step;
          const half = step * s.width * (1 - shrink * 0.85); // thin out into slivers as they leave
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a - half) * inner, cy + Math.sin(a - half) * inner);
          ctx.lineTo(cx + Math.cos(a - half) * outer, cy + Math.sin(a - half) * outer);
          ctx.lineTo(cx + Math.cos(a + half) * outer, cy + Math.sin(a + half) * outer);
          ctx.lineTo(cx + Math.cos(a + half) * inner, cy + Math.sin(a + half) * inner);
          ctx.fill();
        });
      }

      // Dark dust on the light theme, but white streaks while the shards are up
      const dust = light && cover === 0 ? '51,55,58' : '255,255,255';
      const streak = speed * 0.09;
      ctx.lineCap = 'butt';
      for (const s of stars) {
        s.z -= speed * dt;
        if (s.z <= 0.05) {
          s.x = Math.random() * 2 - 1;
          s.y = Math.random() * 2 - 1;
          s.z = 1;
        }
        const k = 0.5 / s.z;
        const tail = 0.5 / (s.z + streak);
        const x = cx + s.x * k * w;
        const y = cy + s.y * k * h;
        if (x < -80 || x > w + 80 || y < -80 || y > h + 80) continue;
        const size = Math.min(4, 0.5 + (1 - s.z) * 1.3 + speed * (1 - s.z) * 2);
        const alpha = clamp01((1 - s.z) * 0.8 + 0.1);
        ctx.strokeStyle = s.red ? `rgba(230,30,30,${alpha})` : `rgba(${dust},${alpha})`;
        ctx.lineWidth = size;
        const tx = cx + s.x * tail * w;
        const ty = cy + s.y * tail * h;
        const len = Math.hypot(x - tx, y - ty) || 1;
        const min = Math.max(1, size / len); // never shorter than a dot
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (tx - x) * min, y + (ty - y) * min);
        ctx.stroke();
      }
    };

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (still) draw(0);
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const { calm, phase } = propsRef.current;
      if (calm && phase === 'idle' && cover === 0 && now - last < 60) return;
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      draw(dt);
    };

    const onMove = (e: PointerEvent) => {
      mx = e.clientX / w - 0.5;
      my = e.clientY / h - 0.5;
    };

    resize();
    window.addEventListener('resize', resize);
    if (!still) {
      window.addEventListener('pointermove', onMove);
      raf = requestAnimationFrame(loop);
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return <canvas ref={canvasRef} className="fx-canvas" aria-hidden />;
}
