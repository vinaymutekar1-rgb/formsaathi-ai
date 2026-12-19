import type { EditorialObjectKind, SceneObjectPlacement } from "./scenes";

interface FloatingObjectProps {
  placement: SceneObjectPlacement;
  isDark: boolean;
  isBusy?: boolean;
}

function renderObjectSvg(kind: EditorialObjectKind, isDark: boolean, isBusy: boolean) {
  const ink = isDark ? "#E8EAED" : "#202124";
  const halo = isDark ? "rgba(255,255,255,0.14)" : "#FFFFFF";
  const surface = isDark ? "#1E222A" : "#FFFFFF";
  const blue = isDark ? "#8AB4F8" : "#4285F4";
  const blueDeep = isDark ? "#4285F4" : "#1A73E8";
  const green = isDark ? "#81C995" : "#34A853";
  const greenDeep = isDark ? "#34A853" : "#188038";
  const yellow = isDark ? "#FDD663" : "#FBBC04";
  const red = isDark ? "#F28B82" : "#EA4335";

  switch (kind) {
    case "isoCube":
      return (
        <svg viewBox="0 0 110 110" fill="none" className="w-full h-full">
          {/* Paper-cut halo */}
          <polygon
            points="55,10 96,31 96,76 55,98 14,76 14,31"
            fill={halo}
            stroke={halo}
            strokeWidth="8"
            strokeLinejoin="round"
          />
          {/* Top yellow face */}
          <polygon points="55,14 91,33 55,52 19,33" fill={yellow} />
          {/* Left green face */}
          <polygon points="19,33 55,52 55,92 19,73" fill={green} />
          {/* Right coral/orange face */}
          <polygon points="91,33 55,52 55,92 91,73" fill={red} />
          {/* 4-point star emblem on left face */}
          <path
            d="M37 51 C37 59 41 62 47 63 C41 64 37 67 37 75 C37 67 33 64 27 63 C33 62 37 59 37 51Z"
            fill={yellow}
          />
          {/* Minimal checkerboard highlight on top face */}
          <circle cx="55" cy="33" r="6" fill={halo} opacity="0.72" />
          <polygon
            points="55,14 91,33 91,73 55,92 19,73 19,33"
            stroke={ink}
            strokeWidth="1.2"
            strokeOpacity={isDark ? 0.3 : 0.18}
            strokeLinejoin="round"
          />
        </svg>
      );

    case "docRibbon":
      return (
        <svg viewBox="0 0 130 140" fill="none" className="w-full h-full">
          {/* Back sheet */}
          <rect
            x="22"
            y="18"
            width="80"
            height="100"
            rx="16"
            transform="rotate(-8 62 68)"
            fill={isDark ? "#1C2E4A" : "#E8F0FE"}
            stroke={halo}
            strokeWidth="6"
          />
          {/* Main document sheet */}
          <rect
            x="30"
            y="22"
            width="78"
            height="98"
            rx="14"
            fill={surface}
            stroke={ink}
            strokeWidth="1.6"
            strokeOpacity={isDark ? 0.35 : 0.22}
          />
          {/* 4-color header stripe */}
          <rect x="42" y="36" width="24" height="6" rx="3" fill={blue} />
          <rect x="70" y="36" width="14" height="6" rx="3" fill={yellow} />
          <rect x="42" y="52" width="54" height="5" rx="2.5" fill={ink} opacity="0.22" />
          <rect x="42" y="64" width="44" height="5" rx="2.5" fill={ink} opacity="0.18" />
          <rect x="42" y="76" width="50" height="5" rx="2.5" fill={green} opacity="0.65" />
          <rect x="42" y="88" width="32" height="5" rx="2.5" fill={ink} opacity="0.16" />
          {/* Check badge */}
          <circle cx="96" cy="96" r="15" fill={green} stroke={halo} strokeWidth="4" />
          <path d="M89.5 96 L94 100.5 L103 91.5" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "starCluster":
      return (
        <svg viewBox="0 0 120 120" fill="none" className="w-full h-full">
          {/* Primary Blue 4-point star */}
          <path
            d="M48 16 C48 38 56 46 78 46 C56 46 48 54 48 76 C48 54 40 46 18 46 C40 46 48 38 48 16Z"
            fill={blue}
            stroke={halo}
            strokeWidth="3.5"
            strokeLinejoin="round"
            className="fs-twinkle"
          />
          {/* Small Green 4-point star */}
          <path
            d="M90 56 C90 67 94 71 105 71 C94 71 90 75 90 86 C90 75 86 71 75 71 C86 71 90 67 90 56Z"
            fill={green}
            className="fs-twinkle-alt"
          />
          {/* Mini Yellow star */}
          <path
            d="M32 82 C32 89 35 92 42 92 C35 92 32 95 32 102 C32 95 29 92 22 92 C29 92 32 89 32 82Z"
            fill={yellow}
          />
          {/* Tiny Coral dot & hollow ring */}
          <circle cx="88" cy="30" r="5" fill={red} />
          <circle cx="64" cy="96" r="4.5" stroke={ink} strokeWidth="1.6" strokeOpacity="0.45" />
        </svg>
      );

    case "orbitRing":
      return (
        <svg viewBox="0 0 340 250" fill="none" className="w-full h-full">
          {/* Soft spectrum aura ring behind orbits */}
          <ellipse
            cx="170"
            cy="125"
            rx="126"
            ry="76"
            stroke={blue}
            strokeWidth="12"
            opacity={isDark ? 0.14 : 0.1}
          />
          {/* Concentric crisp orbital paths */}
          <g stroke={ink} strokeWidth="1.4" strokeOpacity={isDark ? 0.28 : 0.2}>
            <ellipse cx="170" cy="125" rx="146" ry="62" transform="rotate(-14 170 125)" />
            <ellipse cx="170" cy="125" rx="124" ry="92" transform="rotate(24 170 125)" strokeDasharray="7 6" />
            <ellipse cx="170" cy="125" rx="96" ry="52" transform="rotate(-38 170 125)" />
          </g>
          {/* Animated orbiting pure FormSaathi chips (zero third-party logos) */}
          <g className={isBusy ? "fs-orbit-spin-fast" : "fs-orbit-spin"} style={{ transformOrigin: "170px 125px" }}>
            <circle cx="38" cy="108" r="14" fill={surface} stroke={blue} strokeWidth="2.5" />
            <rect x="32" y="102" width="12" height="3" rx="1.5" fill={blue} />
            <rect x="32" y="107.5" width="9" height="2.5" rx="1.2" fill={blue} opacity="0.55" />
            <rect x="32" y="112" width="11" height="2.5" rx="1.2" fill={green} />
          </g>
          <g className={isBusy ? "fs-orbit-spin-rev-fast" : "fs-orbit-spin-rev"} style={{ transformOrigin: "170px 125px" }}>
            <rect x="272" y="128" width="26" height="26" rx="8" fill={green} stroke={halo} strokeWidth="3.5" />
            <path d="M279 141 L283 145 L292 136" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <circle cx="170" cy="36" r="10" fill={yellow} stroke={halo} strokeWidth="3" />
          <circle cx="122" cy="196" r="8" fill={red} stroke={halo} strokeWidth="2.5" />
          {/* Center pulsing FormSaathi spark */}
          <path
            d="M170 105 C170 119 175 125 190 125 C175 125 170 131 170 145 C170 131 165 125 150 125 C165 125 170 119 170 105Z"
            fill={blueDeep}
            opacity="0.82"
          />
        </svg>
      );

    case "shieldKey":
      return (
        <svg viewBox="0 0 150 130" fill="none" className="w-full h-full">
          {/* Paper-cut Shield */}
          <path
            d="M54 14 L98 28 L98 66 C98 92 78 109 54 117 C30 109 10 92 10 66 L10 28 Z"
            fill={isDark ? "#1C2E4A" : "#E8F0FE"}
            stroke={halo}
            strokeWidth="6"
            strokeLinejoin="round"
          />
          <path
            d="M54 20 L92 32 L92 65 C92 88 75 103 54 110 C33 103 16 88 16 65 L16 32 Z"
            fill={surface}
            stroke={ink}
            strokeWidth="1.6"
            strokeOpacity={isDark ? 0.36 : 0.25}
            strokeLinejoin="round"
          />
          {/* Mini 3-color bar chart inside shield */}
          <rect x="31" y="70" width="12" height="22" rx="3" fill={blue} />
          <rect x="48" y="56" width="12" height="36" rx="3" fill={yellow} />
          <rect x="65" y="42" width="12" height="50" rx="3" fill={green} />
          {/* Golden floating key badge */}
          <circle cx="114" cy="48" r="20" fill={yellow} stroke={halo} strokeWidth="5" />
          <circle cx="114" cy="44" r="6" stroke="#202124" strokeWidth="2.4" />
          <path d="M114 50 V60 M114 56 H119" stroke="#202124" strokeWidth="2.4" strokeLinecap="round" />
          {/* Sparkle */}
          <path
            d="M124 88 C124 94 127 97 133 97 C127 97 124 100 124 106 C124 100 121 97 115 97 C121 97 124 94 124 88Z"
            fill={green}
          />
        </svg>
      );

    case "pieEasel":
      return (
        <svg viewBox="0 0 126 126" fill="none" className="w-full h-full">
          {/* Board halo & frame */}
          <rect x="14" y="16" width="98" height="82" rx="14" fill={halo} stroke={halo} strokeWidth="6" />
          <rect
            x="16"
            y="18"
            width="94"
            height="78"
            rx="12"
            fill={surface}
            stroke={ink}
            strokeWidth="1.8"
            strokeOpacity={isDark ? 0.35 : 0.25}
          />
          <line x1="63" y1="96" x2="63" y2="116" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.45" />
          {/* Pie chart segments */}
          <circle cx="52" cy="57" r="24" fill={blue} />
          <path d="M52 57 L52 33 A24 24 0 0 1 75 64 Z" fill={yellow} />
          <path d="M52 57 L75 64 A24 24 0 0 1 44 80 Z" fill={green} />
          {/* Legend bars */}
          <rect x="84" y="39" width="16" height="5" rx="2.5" fill={red} />
          <rect x="84" y="52" width="14" height="5" rx="2.5" fill={yellow} />
          <rect x="84" y="65" width="18" height="5" rx="2.5" fill={green} />
          <rect x="84" y="78" width="12" height="5" rx="2.5" fill={blue} />
        </svg>
      );

    case "magnifier":
      return (
        <svg viewBox="0 0 120 120" fill="none" className="w-full h-full">
          <rect x="16" y="18" width="60" height="72" rx="10" fill={isDark ? "#232A38" : "#FEF7E0"} stroke={halo} strokeWidth="5" />
          <rect x="28" y="34" width="36" height="5" rx="2.5" fill={yellow} />
          <rect x="28" y="46" width="28" height="4" rx="2" fill={ink} opacity="0.24" />
          <rect x="28" y="56" width="32" height="4" rx="2" fill={green} opacity="0.65" />
          <circle cx="68" cy="62" r="26" fill={isDark ? "rgba(138,180,248,0.18)" : "rgba(66,133,244,0.14)"} stroke={halo} strokeWidth="6" />
          <circle cx="68" cy="62" r="24" stroke={red} strokeWidth="6" />
          <line x1="86" y1="80" x2="105" y2="99" stroke={red} strokeWidth="9" strokeLinecap="round" />
          <path d="M56 54 A15 15 0 0 1 70 46" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
        </svg>
      );

    case "hourglass":
      return (
        <svg viewBox="0 0 100 120" fill="none" className="w-full h-full">
          <rect x="20" y="12" width="60" height="10" rx="5" fill={blue} stroke={halo} strokeWidth="3" />
          <rect x="20" y="98" width="60" height="10" rx="5" fill={blue} stroke={halo} strokeWidth="3" />
          <path
            d="M28 22 H72 C72 44 58 54 54 60 C58 66 72 76 72 98 H28 C28 76 42 66 46 60 C42 54 28 44 28 22Z"
            fill={surface}
            stroke={ink}
            strokeWidth="1.8"
            strokeOpacity={isDark ? 0.35 : 0.25}
          />
          <path d="M36 34 H64 C62 45 55 52 50 55 C45 52 38 45 36 34Z" fill={yellow} />
          <path d="M34 94 H66 C64 81 56 76 50 72 C44 76 36 81 34 94Z" fill={yellow} opacity="0.92" />
          <line x1="50" y1="56" x2="50" y2="74" stroke={yellow} strokeWidth="2.4" strokeDasharray="3 3" />
        </svg>
      );

    case "chatPill":
      return (
        <svg viewBox="0 0 130 62" fill="none" className="w-full h-full">
          <rect x="8" y="8" width="114" height="44" rx="22" fill={red} stroke={halo} strokeWidth="5" />
          <polygon points="26,21 26,39 40,30" fill="#FFFFFF" />
          <path
            d="M50 30 Q56 18 62 30 T74 30 T86 30 T98 30 T108 30"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
            className={isBusy ? "fs-pulse-fast" : ""}
          />
        </svg>
      );

    case "rocket":
      return (
        <svg viewBox="0 0 140 120" fill="none" className="w-full h-full">
          <g transform="rotate(-18 70 60)">
            {/* Flame puff */}
            <path d="M18 52 C8 56 8 64 18 68 C26 70 34 65 34 60 C34 55 26 50 18 52Z" fill={yellow} />
            <path d="M22 55 C16 58 16 62 22 65 C28 66 32 63 32 60 C32 57 28 54 22 55Z" fill={red} />
            {/* Body halo */}
            <path d="M38 42 H88 C108 42 122 52 128 60 C122 68 108 78 88 78 H38 Z" fill={halo} stroke={halo} strokeWidth="7" strokeLinejoin="round" />
            {/* Fins */}
            <polygon points="44,42 32,26 58,42" fill={red} />
            <polygon points="44,78 32,94 58,78" fill={green} />
            {/* Main shell */}
            <path d="M38 42 H88 C108 42 122 52 128 60 C122 68 108 78 88 78 H38 Z" fill={surface} stroke={ink} strokeWidth="1.5" strokeOpacity="0.24" />
            {/* Nose stripe */}
            <path d="M98 44 C112 46 122 53 127 60 C122 67 112 74 98 76 Z" fill={blueDeep} />
            {/* Window */}
            <circle cx="72" cy="60" r="10" fill={blue} stroke={halo} strokeWidth="3" />
          </g>
        </svg>
      );

    case "dataArc":
      return (
        <svg viewBox="0 0 420 110" fill="none" className="w-full h-full">
          <path
            d="M12 84 C94 14 166 96 244 44 C304 4 360 66 408 32"
            stroke={ink}
            strokeWidth="1.6"
            strokeOpacity={isDark ? 0.28 : 0.22}
            strokeDasharray="6 6"
          />
          <path
            d="M12 84 C94 14 166 96 244 44 C304 4 360 66 408 32"
            stroke={blue}
            strokeWidth="2.4"
            strokeDasharray="56 360"
            strokeLinecap="round"
            className="fs-path-flow"
          />
          <circle cx="12" cy="84" r="6" fill={green} stroke={halo} strokeWidth="2.5" />
          <circle cx="244" cy="44" r="7" fill={red} stroke={halo} strokeWidth="3" />
          <circle cx="408" cy="32" r="6" fill={yellow} stroke={halo} strokeWidth="2.5" />
        </svg>
      );

    case "squircleCluster":
      return (
        <svg viewBox="0 0 140 76" fill="none" className="w-full h-full">
          <rect x="8" y="18" width="38" height="38" rx="13" fill={yellow} stroke={halo} strokeWidth="4" />
          <circle cx="68" cy="40" r="18" fill={green} stroke={halo} strokeWidth="4" />
          <polygon points="108,12 132,30 124,58 94,58 86,30" fill={blue} stroke={halo} strokeWidth="4" strokeLinejoin="round" />
          <circle cx="44" cy="14" r="6" fill={red} />
        </svg>
      );

    case "memoryCapsule":
      return (
        <svg viewBox="0 0 130 70" fill="none" className="w-full h-full">
          <rect x="8" y="10" width="114" height="50" rx="25" fill={surface} stroke={halo} strokeWidth="5" />
          <rect x="10" y="12" width="110" height="46" rx="23" stroke={greenDeep} strokeWidth="2" />
          <circle cx="34" cy="35" r="14" fill={green} />
          <path d="M28 35 L32 39 L40 31" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="58" y="26" width="46" height="6" rx="3" fill={blue} opacity="0.82" />
          <rect x="58" y="38" width="30" height="5" rx="2.5" fill={yellow} />
        </svg>
      );

    case "leafSprig":
      return (
        <svg viewBox="0 0 100 124" fill="none" className="w-full h-full">
          <path d="M50 112 C48 80 48 52 54 18" stroke={greenDeep} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M50 92 C28 90 16 74 22 58 C38 58 48 70 50 92Z" fill={green} stroke={halo} strokeWidth="3" />
          <path d="M50 68 C74 68 86 52 80 34 C62 34 52 46 50 68Z" fill={isDark ? "#4DB6AC" : "#34A853"} stroke={halo} strokeWidth="3" />
          <path d="M52 44 C34 40 24 26 30 12 C46 14 54 26 52 44Z" fill={yellow} stroke={halo} strokeWidth="3" />
        </svg>
      );
  }
}

/**
 * Layer 2 — Floating editorial & 3D-inspired visual objects.
 */
export function FloatingObject({ placement, isDark, isBusy = false }: FloatingObjectProps) {
  const animClass =
    placement.anim === "sway"
      ? "fs-float-sway"
      : placement.anim === "spin"
      ? "fs-float-gentle-rot"
      : placement.anim === "pulse"
      ? "fs-twinkle"
      : placement.anim === "drift"
      ? "fs-drift-x"
      : "fs-float-bob";

  const opacity = isDark
    ? placement.opacityDark ?? 0.48
    : placement.opacityLight ?? 0.62;

  return (
    <div
      className={`absolute pointer-events-none select-none ${
        placement.hideOnMobile ? "hidden md:block" : ""
      } ${placement.className}`}
      style={{
        opacity,
        transform: `rotate(${placement.rotate ?? 0}deg) scale(${placement.scale ?? 1})`,
      }}
      aria-hidden="true"
    >
      <div
        className={`w-full h-full ${animClass}`}
        style={{
          animationDelay: placement.delay ? `${placement.delay}s` : undefined,
        }}
      >
        {renderObjectSvg(placement.kind, isDark, isBusy)}
      </div>
    </div>
  );
}
