import { useEffect, useRef } from "react";

interface AmbientParticlesProps {
  colors: string[];
  count: number;
  links?: boolean;
  speed?: number;
  isBusy?: boolean;
  isDark?: boolean;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  shape: "dot" | "diamond" | "ring";
  phase: number;
}

/**
 * Layer 4 — Lightweight HTML5 Canvas particle & soft-glow field.
 * Automatically pauses when the browser tab is hidden, scales cleanly for DPR,
 * reacts subtly to pointer proximity on desktop, and renders a calm static frame
 * when prefers-reduced-motion is enabled.
 */
export function AmbientParticles({
  colors,
  count,
  links = false,
  speed = 0.25,
  isBusy = false,
  isDark = false,
  className = "",
}: AmbientParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -999,
    y: -999,
    active: false,
  });

  const colorKey = colors.join(",");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isCoarse = window.matchMedia("(pointer: coarse)").matches;
    const isSmall = window.innerWidth < 768;

    const palette = colorKey.split(",").filter(Boolean);
    const effectiveCount = Math.max(
      10,
      Math.round(count * (isSmall ? 0.55 : 1) * (isBusy ? 1.15 : 1))
    );
    const speedFactor = speed * (isBusy ? 1.75 : 1);

    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles: Particle[] = [];

    const resize = () => {
      const parent = canvas.parentElement;
      width = parent ? parent.clientWidth : window.innerWidth;
      height = parent ? parent.clientHeight : window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const seed = () => {
      particles = Array.from({ length: effectiveCount }, (_, i) => {
        const angle = (Math.PI * 2 * i) / effectiveCount + Math.random() * 0.8;
        const mag = (0.35 + Math.random() * 0.85) * speedFactor;
        const r = Math.random();
        return {
          x: Math.random() * Math.max(width, 320),
          y: Math.random() * Math.max(height, 320),
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag,
          radius: r > 0.82 ? 3.8 : r > 0.45 ? 2.6 : 1.9,
          color: palette[i % palette.length] || "#4285F4",
          alpha: isDark ? 0.28 + Math.random() * 0.34 : 0.22 + Math.random() * 0.3,
          shape: r > 0.84 ? "diamond" : r > 0.68 ? "ring" : "dot",
          phase: Math.random() * Math.PI * 2,
        };
      });
    };

    resize();
    seed();

    const drawFrame = (time: number) => {
      ctx.clearRect(0, 0, width, height);

      // Optional soft constellation connectors
      if (links && !isSmall) {
        const maxDist = isBusy ? 148 : 122;
        ctx.lineWidth = 0.85;
        for (let i = 0; i < particles.length; i++) {
          const a = particles[i];
          for (let j = i + 1; j < particles.length; j++) {
            const b = particles[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < maxDist * maxDist) {
              const dist = Math.sqrt(d2);
              const lineAlpha = (1 - dist / maxDist) * (isDark ? 0.14 : 0.11);
              ctx.strokeStyle = isDark
                ? `rgba(138, 180, 248, ${lineAlpha.toFixed(3)})`
                : `rgba(66, 133, 244, ${lineAlpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }

      const ptr = pointerRef.current;

      for (const p of particles) {
        if (!reducedMotion) {
          p.x += p.vx;
          p.y += p.vy;

          // Gentle pointer repulsion on desktop
          if (!isCoarse && ptr.active) {
            const dx = p.x - ptr.x;
            const dy = p.y - ptr.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > 1 && dist < 115) {
              const force = (1 - dist / 115) * 0.4;
              p.x += (dx / dist) * force;
              p.y += (dy / dist) * force;
            }
          }

          if (p.x < -12) p.x = width + 12;
          else if (p.x > width + 12) p.x = -12;
          if (p.y < -12) p.y = height + 12;
          else if (p.y > height + 12) p.y = -12;
        }

        const pulse = reducedMotion ? 1 : 0.78 + 0.22 * Math.sin(time * 0.0018 + p.phase);
        ctx.save();
        ctx.globalAlpha = p.alpha * pulse;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;

        if (p.shape === "diamond") {
          const s = p.radius * 1.45;
          ctx.translate(p.x, p.y);
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.quadraticCurveTo(0, 0, s, 0);
          ctx.quadraticCurveTo(0, 0, 0, s);
          ctx.quadraticCurveTo(0, 0, -s, 0);
          ctx.quadraticCurveTo(0, 0, 0, -s);
          ctx.fill();
        } else if (p.shape === "ring") {
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 1.1, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    let rafId = 0;
    let paused = document.hidden;

    const loop = (t: number) => {
      if (paused) return;
      drawFrame(t);
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const onVisibility = () => {
      paused = document.hidden;
      if (!paused && !reducedMotion) {
        rafId = window.requestAnimationFrame(loop);
      } else if (paused && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (isCoarse) return;
      const rect = canvas.getBoundingClientRect();
      pointerRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        active: true,
      };
    };

    const onMouseLeave = () => {
      pointerRef.current.active = false;
    };

    const onResize = () => {
      resize();
    };

    drawFrame(0);
    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(loop);
    }

    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    if (!isCoarse) {
      window.addEventListener("mousemove", onMouseMove, { passive: true });
      window.addEventListener("mouseleave", onMouseLeave);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      if (!isCoarse) {
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseleave", onMouseLeave);
      }
    };
  }, [colorKey, count, links, speed, isBusy, isDark]);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none block ${className}`}
      aria-hidden="true"
    />
  );
}
