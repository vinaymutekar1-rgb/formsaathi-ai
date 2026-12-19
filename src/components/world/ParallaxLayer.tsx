import { useEffect, useState } from "react";
import type { ReactNode } from "react";

interface ParallaxLayerProps {
  /** Depth strength factor; higher moves slightly more on pointer/scroll */
  depth: "far" | "mid" | "near";
  className?: string;
  children: ReactNode;
}

const DEPTH_FACTOR = {
  far: { mouse: 8, scroll: 0.03 },
  mid: { mouse: 16, scroll: 0.06 },
  near: { mouse: 26, scroll: 0.09 },
};

/**
 * Lightweight GPU-only parallax wrapper.
 * Automatically disables pointer drift on touch devices and respects prefers-reduced-motion.
 */
export function ParallaxLayer({ depth, className = "", children }: ParallaxLayerProps) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const canHover = window.matchMedia("(pointer: fine)").matches;
    const factor = DEPTH_FACTOR[depth];

    let targetMouseX = 0;
    let targetMouseY = 0;
    let scrollY = window.scrollY || 0;
    let rafId = 0;

    const flush = () => {
      rafId = 0;
      const clampedScroll = Math.max(-24, Math.min(24, -scrollY * factor.scroll));
      setOffset({
        x: Math.round(targetMouseX * factor.mouse * 10) / 10,
        y: Math.round((targetMouseY * factor.mouse + clampedScroll) * 10) / 10,
      });
    };

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(flush);
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!canHover) return;
      targetMouseX = e.clientX / Math.max(window.innerWidth, 1) - 0.5;
      targetMouseY = e.clientY / Math.max(window.innerHeight, 1) - 0.5;
      schedule();
    };

    const onScroll = () => {
      scrollY = window.scrollY || 0;
      schedule();
    };

    if (canHover) {
      window.addEventListener("mousemove", onMouseMove, { passive: true });
    }
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      if (canHover) window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [depth]);

  return (
    <div
      className={`pointer-events-none will-change-transform ${className}`}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition: "transform 360ms cubic-bezier(0.2, 0.7, 0.2, 1)",
      }}
    >
      {children}
    </div>
  );
}
