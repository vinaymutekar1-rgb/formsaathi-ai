import type { EditorialCharacterKind, SceneCharacterPlacement } from "./scenes";

interface FloatingCharacterProps {
  placement: SceneCharacterPlacement;
  isDark: boolean;
}

function renderCharacterSvg(kind: EditorialCharacterKind, isDark: boolean) {
  const halo = isDark ? "rgba(255,255,255,0.12)" : "#FFFFFF";
  const skinWarm = "#F2B896";
  const skinDeep = "#C98D69";
  const hairDark = isDark ? "#2D3138" : "#202124";
  const ink = isDark ? "#E8EAED" : "#202124";
  const blue = isDark ? "#669DF6" : "#4285F4";
  const blueDeep = "#174EA6";
  const red = isDark ? "#F28B82" : "#EA4335";
  const yellow = isDark ? "#FDD663" : "#FBBC04";
  const green = isDark ? "#81C995" : "#34A853";

  switch (kind) {
    case "explorer":
      return (
        <svg viewBox="0 0 180 180" fill="none" className="w-full h-full">
          {/* Paper-cut halo silhouette */}
          <g stroke={halo} strokeWidth="9" strokeLinejoin="round" strokeLinecap="round">
            <path d="M36 176 L50 112 C56 96 74 90 92 90 C112 90 128 96 134 114 L144 176Z" fill={halo} />
            <circle cx="92" cy="64" r="24" fill={halo} />
          </g>
          {/* Jacket body */}
          <path d="M40 176 L54 112 C60 98 76 92 92 92 C110 92 124 98 130 114 L140 176Z" fill={blue} />
          <path d="M74 94 L92 118 L110 94" stroke={blueDeep} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          {/* Raised arm shielding eyes looking forward */}
          <path d="M126 114 L146 72 L120 62" stroke={skinWarm} strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
          {/* Hair & head */}
          <circle cx="92" cy="66" r="22" fill={skinWarm} />
          <path d="M68 62 C68 42 84 36 102 38 C114 40 118 52 116 62 C104 54 80 54 68 62Z" fill="#C99728" />
          {/* Bucket hat inspired by reference */}
          <path d="M58 58 Q92 44 128 56 Q104 68 58 58Z" fill="#F8C8D4" stroke={ink} strokeWidth="1.2" strokeOpacity="0.2" />
          <path d="M68 54 C70 36 112 34 116 53 Z" fill="#F8C8D4" />
          {/* Floating blue sparkle beside explorer */}
          <path
            d="M148 28 C148 39 152 43 163 43 C152 43 148 47 148 58 C148 47 144 43 133 43 C144 43 148 39 148 28Z"
            fill={yellow}
            stroke={halo}
            strokeWidth="3"
          />
          <circle cx="34" cy="60" r="6" fill={green} />
        </svg>
      );

    case "creator":
      return (
        <svg viewBox="0 0 180 165" fill="none" className="w-full h-full">
          {/* Paper-cut halo */}
          <g stroke={halo} strokeWidth="9" strokeLinejoin="round">
            <path d="M36 158 C36 116 58 92 92 92 C126 92 146 116 148 158Z" fill={halo} />
            <circle cx="88" cy="58" r="24" fill={halo} />
          </g>
          {/* Red hoodie */}
          <path d="M38 160 C40 116 60 94 92 94 C124 94 144 116 146 160Z" fill={red} />
          {/* Drawstrings */}
          <line x1="78" y1="112" x2="78" y2="132" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="100" y1="112" x2="100" y2="132" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="78" cy="134" r="2.6" fill="#FFFFFF" />
          <circle cx="100" cy="134" r="2.6" fill="#FFFFFF" />
          {/* Neck & head */}
          <rect x="80" y="76" width="18" height="22" rx="8" fill={skinWarm} />
          <circle cx="89" cy="60" r="21" fill={skinWarm} />
          {/* Curly dark hair */}
          <path d="M62 58 C58 38 72 24 92 26 C112 24 122 38 116 56 C112 66 104 68 98 62 C90 52 72 52 62 58Z" fill={hairDark} />
          {/* Rounded headphones */}
          <circle cx="67" cy="60" r="7" fill={green} stroke={halo} strokeWidth="2.5" />
          {/* Minimalist open laptop */}
          <path d="M18 118 L86 118 L100 160 L26 160 Z" fill={isDark ? "#2D3138" : "#E8EAED"} stroke={halo} strokeWidth="4" strokeLinejoin="round" />
          <circle cx="60" cy="139" r="5" fill={blue} />
        </svg>
      );

    case "guardian":
      return (
        <svg viewBox="0 0 165 178" fill="none" className="w-full h-full">
          <g stroke={halo} strokeWidth="8" strokeLinejoin="round">
            <path d="M36 172 C38 122 58 98 84 98 C110 98 128 122 132 172Z" fill={halo} />
            <circle cx="84" cy="64" r="22" fill={halo} />
          </g>
          {/* Emerald sweater */}
          <path d="M38 172 C40 124 58 100 84 100 C110 100 126 124 130 172Z" fill={green} />
          <path d="M70 102 L84 122 L98 102" fill="#FFFFFF" opacity="0.28" />
          {/* Head & glasses */}
          <circle cx="84" cy="64" r="21" fill={skinDeep} />
          <path d="M62 58 C62 36 80 30 98 34 C110 38 110 52 106 58 C94 48 74 48 62 58Z" fill={hairDark} />
          <rect x="70" y="59" width="11" height="8" rx="3" stroke={hairDark} strokeWidth="2.4" fill="rgba(255,255,255,0.28)" />
          <rect x="86" y="59" width="11" height="8" rx="3" stroke={hairDark} strokeWidth="2.4" fill="rgba(255,255,255,0.28)" />
          <line x1="81" y1="63" x2="86" y2="63" stroke={hairDark} strokeWidth="2" />
          {/* Shield held in front */}
          <path
            d="M118 96 L146 105 L146 130 C146 146 134 156 118 162 C102 156 90 146 90 130 L90 105 Z"
            fill={blue}
            stroke={halo}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path d="M108 130 L115 137 L129 122" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "learner":
      return (
        <svg viewBox="0 0 165 178" fill="none" className="w-full h-full">
          <g stroke={halo} strokeWidth="8" strokeLinejoin="round">
            <path d="M36 172 L46 108 C52 94 68 88 86 88 C104 88 118 96 124 112 L134 172Z" fill={halo} />
            <circle cx="84" cy="60" r="22" fill={halo} />
          </g>
          {/* Yellow coat */}
          <path d="M38 172 L48 110 C54 96 68 90 86 90 C104 90 118 98 122 112 L132 172Z" fill={yellow} />
          {/* Hair ponytail */}
          <circle cx="62" cy="58" r="14" fill="#3C2A21" />
          <circle cx="84" cy="60" r="21" fill={skinWarm} />
          <path d="M63 54 C63 36 80 30 98 36 C106 38 108 48 104 54 C92 48 76 48 63 54Z" fill="#3C2A21" />
          {/* Open notebook */}
          <rect x="94" y="106" width="42" height="52" rx="7" transform="rotate(-12 115 132)" fill={blue} stroke={halo} strokeWidth="4" />
          <rect x="103" y="120" width="22" height="4" rx="2" transform="rotate(-12 114 122)" fill="#FFFFFF" opacity="0.86" />
          <rect x="105" y="130" width="16" height="4" rx="2" transform="rotate(-12 113 132)" fill={yellow} />
          {/* Sparkle */}
          <path
            d="M36 42 C36 50 39 53 47 53 C39 53 36 56 36 64 C36 56 33 53 25 53 C33 53 36 50 36 42Z"
            fill={green}
          />
        </svg>
      );

    case "traveler":
      return (
        <svg viewBox="0 0 160 176" fill="none" className="w-full h-full">
          <g stroke={halo} strokeWidth="8" strokeLinejoin="round">
            <path d="M40 172 L46 108 C52 94 68 88 84 88 C100 88 114 96 120 112 L126 172Z" fill={halo} />
            <circle cx="84" cy="58" r="22" fill={halo} />
          </g>
          {/* Red trousers peak + green tee */}
          <path d="M44 134 H122 L126 172 H40 Z" fill={red} />
          <path d="M42 134 L48 106 C54 94 68 88 84 88 C100 88 114 94 120 108 L124 134 Z" fill={green} />
          <circle cx="84" cy="58" r="21" fill={skinWarm} />
          {/* Blue editorial bob hair */}
          <path d="M60 66 C56 44 68 30 88 32 C104 34 114 48 108 68 C102 64 96 54 88 52 C74 52 66 58 60 66Z" fill={blue} />
          {/* Compass/Checklist card held in hand */}
          <rect x="96" y="106" width="38" height="44" rx="8" fill={isDark ? "#232A38" : "#FFFFFF"} stroke={ink} strokeWidth="1.6" strokeOpacity="0.28" />
          <circle cx="115" cy="122" r="8" fill={yellow} />
          <rect x="104" y="136" width="22" height="4" rx="2" fill={blue} />
        </svg>
      );
  }
}

/**
 * Layer 3 — Editorial flat-geometric FormSaathi AI characters positioned in corners
 * behind all workspace content with calm idle breathing/bobbing motion.
 */
export function FloatingCharacter({ placement, isDark }: FloatingCharacterProps) {
  const opacity = isDark
    ? placement.opacityDark ?? 0.42
    : placement.opacityLight ?? 0.54;

  return (
    <div
      className={`absolute pointer-events-none select-none ${
        placement.hideOnMobile ? "hidden xl:block" : ""
      } ${placement.className}`}
      style={{
        opacity,
        transform: `${placement.flipX ? "scaleX(-1) " : ""}scale(${placement.scale ?? 1})`,
      }}
      aria-hidden="true"
    >
      <div className="w-full h-full fs-char-breathe">
        {renderCharacterSvg(placement.kind, isDark)}
      </div>
    </div>
  );
}
