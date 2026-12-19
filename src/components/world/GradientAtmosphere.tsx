import type { CornerGridStyle, SceneConfig } from "./scenes";

interface GradientAtmosphereProps {
  scene: SceneConfig;
  isDark: boolean;
  isBusy?: boolean;
  intensity?: "subtle" | "normal" | "rich";
}

function CornerGrid({
  style,
  position,
  isDark,
}: {
  style: CornerGridStyle;
  position: "top-left" | "bottom-right";
  isDark: boolean;
}) {
  const posClass =
    position === "top-left"
      ? "top-0 left-0 w-[260px] h-[220px] sm:w-[340px] sm:h-[260px]"
      : "bottom-0 right-0 w-[260px] h-[220px] sm:w-[360px] sm:h-[270px]";

  const mask =
    position === "top-left"
      ? "radial-gradient(ellipse at 0% 0%, black 22%, transparent 72%)"
      : "radial-gradient(ellipse at 100% 100%, black 22%, transparent 72%)";

  if (style === "arch-green") {
    const stroke = isDark ? "rgba(129, 201, 149, 0.24)" : "rgba(30, 142, 62, 0.22)";
    return (
      <svg
        viewBox="0 0 240 180"
        fill="none"
        className={`absolute pointer-events-none ${posClass}`}
        style={{ maskImage: mask, WebkitMaskImage: mask }}
        aria-hidden="true"
      >
        <g stroke={stroke} strokeWidth="1.2">
          <path d="M0 45 H240 M0 90 H240 M0 135 H240" />
          <path d="M48 0 V180 M96 0 V180 M144 0 V180 M192 0 V180" />
          <circle cx="96" cy="90" r="45" />
          <circle cx="192" cy="90" r="45" />
          <circle cx="144" cy="135" r="45" />
        </g>
      </svg>
    );
  }

  if (style === "orbit-lines") {
    const stroke = isDark ? "rgba(138, 180, 248, 0.22)" : "rgba(26, 115, 232, 0.18)";
    return (
      <svg
        viewBox="0 0 260 200"
        fill="none"
        className={`absolute pointer-events-none ${posClass}`}
        style={{ maskImage: mask, WebkitMaskImage: mask }}
        aria-hidden="true"
      >
        <g stroke={stroke} strokeWidth="1.25">
          <circle cx={position === "top-left" ? 20 : 240} cy={position === "top-left" ? 20 : 180} r="64" />
          <circle
            cx={position === "top-left" ? 20 : 240}
            cy={position === "top-left" ? 20 : 180}
            r="108"
            strokeDasharray="6 6"
          />
          <circle cx={position === "top-left" ? 20 : 240} cy={position === "top-left" ? 20 : 180} r="154" />
        </g>
      </svg>
    );
  }

  if (style === "dots-yellow") {
    return (
      <div
        className={`absolute pointer-events-none ${posClass}`}
        style={{
          backgroundImage: `radial-gradient(${
            isDark ? "rgba(253, 214, 99, 0.28)" : "rgba(249, 171, 0, 0.34)"
          } 2px, transparent 2px)`,
          backgroundSize: "18px 18px",
          maskImage: mask,
          WebkitMaskImage: mask,
        }}
        aria-hidden="true"
      />
    );
  }

  if (style === "grid-blue") {
    const stroke = isDark ? "rgba(138, 180, 248, 0.16)" : "rgba(66, 133, 244, 0.14)";
    return (
      <div
        className={`absolute pointer-events-none ${posClass}`}
        style={{
          backgroundImage: `linear-gradient(to right, ${stroke} 1px, transparent 1px), linear-gradient(to bottom, ${stroke} 1px, transparent 1px)`,
          backgroundSize: "30px 30px",
          maskImage: mask,
          WebkitMaskImage: mask,
        }}
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      className={`absolute pointer-events-none ${posClass}`}
      style={{
        backgroundImage: `radial-gradient(${
          isDark ? "rgba(120, 217, 236, 0.26)" : "rgba(66, 133, 244, 0.26)"
        } 1.8px, transparent 1.8px)`,
        backgroundSize: "20px 20px",
        maskImage: mask,
        WebkitMaskImage: mask,
      }}
      aria-hidden="true"
    />
  );
}

/**
 * Layer 1 — Atmospheric Environment
 * Shifting multi-color gradient field, breathing blurred orbs, morphing organic shapes,
 * subtle light streaks, and corner architectural grid/dot-matrix overlays.
 */
export function GradientAtmosphere({
  scene,
  isDark,
  isBusy = false,
  intensity = "normal",
}: GradientAtmosphereProps) {
  const orbs = isDark ? scene.orbsDark : scene.orbsLight;
  const orbScale = intensity === "rich" ? 1.15 : intensity === "subtle" ? 0.72 : 1;
  const orbOpacity = isDark
    ? intensity === "rich"
      ? 0.28
      : intensity === "subtle"
      ? 0.15
      : 0.22
    : intensity === "rich"
    ? 0.24
    : intensity === "subtle"
    ? 0.12
    : 0.18;

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      {/* Base multi-radial editorial gradient canvas */}
      <div
        className="absolute inset-0 transition-all duration-700 ease-out"
        style={{ background: isDark ? scene.baseDark : scene.baseLight }}
      />

      {/* Drifting soft atmospheric color orbs */}
      <div
        className="absolute -top-28 -left-24 w-[420px] h-[420px] sm:w-[540px] sm:h-[540px] rounded-full blur-3xl fs-orb-drift-a"
        style={{
          background: orbs[0],
          opacity: orbOpacity * orbScale,
          animationDuration: isBusy ? "10s" : "18s",
        }}
      />
      <div
        className="absolute -top-24 -right-28 w-[380px] h-[380px] sm:w-[500px] sm:h-[500px] rounded-full blur-3xl fs-orb-drift-b"
        style={{
          background: orbs[1],
          opacity: orbOpacity * 0.95 * orbScale,
          animationDuration: isBusy ? "12s" : "22s",
        }}
      />
      <div
        className="absolute -bottom-32 left-[8%] w-[400px] h-[400px] sm:w-[520px] sm:h-[520px] rounded-full blur-3xl fs-orb-drift-c"
        style={{
          background: orbs[2],
          opacity: orbOpacity * 0.9 * orbScale,
          animationDuration: isBusy ? "11s" : "20s",
        }}
      />
      <div
        className="absolute -bottom-24 -right-20 w-[340px] h-[340px] sm:w-[440px] sm:h-[440px] rounded-full blur-3xl fs-orb-drift-a"
        style={{
          background: orbs[3],
          opacity: orbOpacity * 0.72 * orbScale,
          animationDelay: "-7s",
          animationDuration: isBusy ? "9s" : "24s",
        }}
      />

      {/* Subtle morphing organic wave hill along the lower horizon */}
      <svg
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        className="absolute bottom-0 inset-x-0 w-full h-[120px] sm:h-[175px] opacity-60"
        aria-hidden="true"
      >
        <path
          d="M0,128 C210,72 410,168 680,126 C950,84 1180,152 1440,98 L1440,220 L0,220 Z"
          fill={isDark ? "rgba(66,133,244,0.08)" : "rgba(66,133,244,0.065)"}
          className="fs-wave-drift"
        />
        <path
          d="M0,158 C260,118 490,188 790,144 C1090,100 1280,164 1440,132 L1440,220 L0,220 Z"
          fill={isDark ? "rgba(52,168,83,0.075)" : "rgba(52,168,83,0.06)"}
          className="fs-wave-drift-alt"
        />
      </svg>

      {/* Subtle diagonal soft light sheen */}
      <div
        className={`absolute inset-0 fs-light-streak ${isBusy ? "opacity-75" : "opacity-45"}`}
        style={{
          background: isDark
            ? "linear-gradient(115deg, transparent 32%, rgba(138,180,248,0.08) 48%, rgba(129,201,149,0.05) 54%, transparent 68%)"
            : "linear-gradient(115deg, transparent 32%, rgba(255,255,255,0.55) 48%, rgba(254,247,224,0.35) 54%, transparent 68%)",
        }}
      />

      {/* Corner architectural grid & dot-matrix accents inspired by editorial references */}
      <CornerGrid style={scene.topLeftGrid} position="top-left" isDark={isDark} />
      <CornerGrid style={scene.bottomRightGrid} position="bottom-right" isDark={isDark} />
    </div>
  );
}
