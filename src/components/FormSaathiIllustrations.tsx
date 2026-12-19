// Original FormSaathi AI geometric & Material-inspired vector illustration system.
// Uses signature 4-color gradation (Blue, Red, Yellow, Green) with zero third-party logos.

export function HeroDocumentIllustration({
  className = "w-full max-w-[320px]",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 340 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fsHeroCardGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="100%" stopColor="#F1F5FE" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="fsHeroBackGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4285F4" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#34A853" stopOpacity="0.32" />
        </linearGradient>
        <linearGradient id="fsOrbGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FBBC04" stopOpacity="0.36" />
          <stop offset="50%" stopColor="#4285F4" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#34A853" stopOpacity="0.24" />
        </linearGradient>
        <linearGradient id="fsProgGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#4285F4" />
          <stop offset="35%" stopColor="#34A853" />
          <stop offset="70%" stopColor="#FBBC04" />
          <stop offset="100%" stopColor="#EA4335" />
        </linearGradient>
      </defs>

      {/* Soft orbital halo & glow */}
      <circle cx="176" cy="122" r="98" fill="url(#fsOrbGrad)" className="animate-fs-pulse-soft" />
      <ellipse
        cx="176"
        cy="126"
        rx="126"
        ry="58"
        transform="rotate(-14 176 126)"
        stroke="#FFFFFF"
        strokeOpacity="0.42"
        strokeWidth="1.4"
        strokeDasharray="6 6"
      />
      <ellipse
        cx="176"
        cy="126"
        rx="114"
        ry="46"
        transform="rotate(18 176 126)"
        stroke="#FBBC04"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />

      {/* Connected 4-color dots */}
      <line x1="66" y1="68" x2="122" y2="86" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.5" />
      <line x1="256" y1="62" x2="218" y2="82" stroke="#FBBC04" strokeOpacity="0.6" strokeWidth="1.5" />
      <line x1="286" y1="162" x2="232" y2="148" stroke="#34A853" strokeOpacity="0.65" strokeWidth="1.5" />

      <circle cx="66" cy="68" r="8" fill="#4285F4" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="258" cy="60" r="7.5" fill="#FBBC04" />
      <circle cx="288" cy="162" r="6.5" fill="#EA4335" />
      <rect
        x="48"
        y="128"
        width="16"
        height="16"
        rx="5"
        transform="rotate(-18 48 128)"
        fill="#34A853"
        fillOpacity="0.92"
      />

      {/* Back tilted glass sheet */}
      <g className="animate-fs-float-alt" style={{ transformOrigin: "136px 124px" }}>
        <rect
          x="84"
          y="42"
          width="116"
          height="150"
          rx="18"
          transform="rotate(-11 84 42)"
          fill="url(#fsHeroBackGrad)"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="1.4"
        />
        <rect
          x="104"
          y="66"
          width="56"
          height="8"
          rx="4"
          transform="rotate(-11 104 66)"
          fill="#FFFFFF"
          fillOpacity="0.55"
        />
        <rect
          x="108"
          y="86"
          width="74"
          height="5.5"
          rx="2.75"
          transform="rotate(-11 108 86)"
          fill="#FFFFFF"
          fillOpacity="0.32"
        />
      </g>

      {/* Main crisp floating document card */}
      <g className="animate-fs-float" style={{ transformOrigin: "184px 118px" }}>
        <rect
          x="118"
          y="30"
          width="132"
          height="166"
          rx="20"
          fill="url(#fsHeroCardGrad)"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        {/* 4-color header stripe inside document card */}
        <rect x="136" y="42" width="22" height="3.5" rx="1.75" fill="#4285F4" />
        <rect x="160" y="42" width="22" height="3.5" rx="1.75" fill="#EA4335" />
        <rect x="184" y="42" width="22" height="3.5" rx="1.75" fill="#FBBC04" />
        <rect x="208" y="42" width="24" height="3.5" rx="1.75" fill="#34A853" />

        <rect x="136" y="56" width="32" height="32" rx="10" fill="#E8F0FE" />
        <rect x="144" y="65" width="16" height="4" rx="2" fill="#4285F4" />
        <rect x="144" y="73" width="11" height="4" rx="2" fill="#34A853" />

        <rect x="176" y="59" width="54" height="8" rx="4" fill="#202124" fillOpacity="0.88" />
        <rect x="176" y="72" width="38" height="5" rx="2.5" fill="#5F6368" fillOpacity="0.55" />

        {/* Verified line items */}
        <circle cx="144" cy="109" r="7" fill="#E6F4EA" />
        <path
          d="M140.8 109L143.2 111.4L147.6 106.6"
          stroke="#137333"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="158" y="105.5" width="72" height="7" rx="3.5" fill="#E8EAED" />

        <circle cx="144" cy="131" r="7" fill="#E6F4EA" />
        <path
          d="M140.8 131L143.2 133.4L147.6 128.6"
          stroke="#137333"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="158" y="127.5" width="58" height="7" rx="3.5" fill="#E8EAED" />

        <circle cx="144" cy="153" r="7" fill="#FEF7E0" />
        <circle cx="144" cy="153" r="2.6" fill="#E37400" />
        <rect x="158" y="149.5" width="64" height="7" rx="3.5" fill="#E8EAED" />

        {/* 4-color gradation progress bar */}
        <rect x="136" y="172" width="96" height="8" rx="4" fill="#E8EAED" />
        <rect x="136" y="172" width="76" height="8" rx="4" fill="url(#fsProgGrad)" />
      </g>

      {/* Floating Green Shield Badge */}
      <g className="animate-fs-float-alt" style={{ transformOrigin: "252px 140px" }}>
        <path
          d="M254 96L286 109V132C286 151.5 272.2 168 254 174C235.8 168 222 151.5 222 132V109L254 96Z"
          fill="#FFFFFF"
          stroke="#34A853"
          strokeWidth="2.5"
        />
        <path
          d="M254 104L278 113.5V131C278 146 267.8 159.2 254 164.4C240.2 159.2 230 146 230 131V113.5L254 104Z"
          fill="#E6F4EA"
        />
        <path
          d="M244 133.5L251 140.5L265 125.5"
          stroke="#137333"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Floating Bottom-Left Intelligence Chip */}
      <g className="animate-fs-float">
        <rect
          x="44"
          y="162"
          width="102"
          height="42"
          rx="14"
          fill="#202124"
          fillOpacity="0.94"
          stroke="#8AB4F8"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
        <rect x="57" y="175" width="16" height="16" rx="5" fill="#4285F4" />
        <circle cx="65" cy="183" r="3" fill="#FFFFFF" />
        <rect x="81" y="176" width="50" height="5.5" rx="2.75" fill="#FFFFFF" fillOpacity="0.92" />
        <rect x="81" y="185" width="34" height="4.5" rx="2.25" fill="#81C995" />
      </g>
    </svg>
  );
}

/** Expressive Material-inspired illustration for the split-screen Auth & Welcome screen. */
export function AuthHeroIllustration({
  className = "w-full max-w-[380px]",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 380 280"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fsAuthRing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4285F4" />
          <stop offset="33%" stopColor="#34A853" />
          <stop offset="66%" stopColor="#FBBC04" />
          <stop offset="100%" stopColor="#EA4335" />
        </linearGradient>
        <linearGradient id="fsAuthCard" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="100%" stopColor="#F1F5FE" stopOpacity="0.95" />
        </linearGradient>
      </defs>

      <circle cx="190" cy="142" r="112" stroke="url(#fsAuthRing)" strokeWidth="2.2" strokeDasharray="8 8" />
      <circle cx="190" cy="142" r="82" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="1.2" />

      <circle cx="72" cy="82" r="16" fill="#4285F4" fillOpacity="0.32" />
      <circle cx="72" cy="82" r="8" fill="#4285F4" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="312" cy="96" r="14" fill="#FBBC04" fillOpacity="0.32" />
      <circle cx="312" cy="96" r="7" fill="#FBBC04" />
      <circle cx="298" cy="212" r="12" fill="#EA4335" fillOpacity="0.32" />
      <circle cx="298" cy="212" r="6" fill="#EA4335" />

      <g className="animate-fs-float-alt" style={{ transformOrigin: "120px 145px" }}>
        <rect
          x="64"
          y="96"
          width="112"
          height="136"
          rx="18"
          transform="rotate(-12 64 96)"
          fill="#34A853"
          fillOpacity="0.3"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <rect x="84" y="120" width="52" height="7" rx="3.5" transform="rotate(-12 84 120)" fill="#FFFFFF" fillOpacity="0.6" />
        <rect x="88" y="138" width="70" height="5" rx="2.5" transform="rotate(-12 88 138)" fill="#FFFFFF" fillOpacity="0.35" />
      </g>

      <g className="animate-fs-float" style={{ transformOrigin: "194px 136px" }}>
        <rect
          x="122"
          y="46"
          width="148"
          height="182"
          rx="22"
          fill="url(#fsAuthCard)"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        <rect x="142" y="58" width="26" height="4" rx="2" fill="#4285F4" />
        <rect x="170" y="58" width="26" height="4" rx="2" fill="#EA4335" />
        <rect x="198" y="58" width="26" height="4" rx="2" fill="#FBBC04" />
        <rect x="226" y="58" width="24" height="4" rx="2" fill="#34A853" />

        <rect x="142" y="74" width="38" height="38" rx="12" fill="#E8F0FE" />
        <rect x="151" y="85" width="20" height="4.5" rx="2.25" fill="#4285F4" />
        <rect x="151" y="94" width="13" height="4.5" rx="2.25" fill="#34A853" />

        <rect x="190" y="78" width="60" height="8.5" rx="4.25" fill="#202124" />
        <rect x="190" y="92" width="42" height="5.5" rx="2.75" fill="#5F6368" fillOpacity="0.55" />

        <rect x="142" y="128" width="108" height="10" rx="5" fill="#E8EAED" />
        <rect x="142" y="148" width="88" height="10" rx="5" fill="#E8EAED" />
        <rect x="142" y="168" width="98" height="10" rx="5" fill="#E8EAED" />

        <rect x="142" y="194" width="108" height="11" rx="5.5" fill="#E8EAED" />
        <rect x="142" y="194" width="84" height="11" rx="5.5" fill="url(#fsAuthRing)" />
      </g>

      <g className="animate-fs-float-alt">
        <rect
          x="244"
          y="138"
          width="88"
          height="46"
          rx="14"
          fill="#202124"
          fillOpacity="0.94"
          stroke="#81C995"
          strokeOpacity="0.65"
          strokeWidth="1.6"
        />
        <rect x="256" y="150" width="22" height="22" rx="7" fill="#34A853" fillOpacity="0.24" />
        <path
          d="M262 162V159.5C262 157.5 263.8 156 267 156C270.2 156 272 157.5 272 159.5V162M260.5 162H273.5V168.5H260.5V162Z"
          stroke="#81C995"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="285" y="154" width="34" height="5.5" rx="2.75" fill="#FFFFFF" fillOpacity="0.92" />
        <rect x="285" y="164" width="24" height="4.5" rx="2.25" fill="#81C995" />
      </g>
    </svg>
  );
}

// Original friendly abstract document-assistant mascot (distinct from BrandMark logo).
export function SaathiMascotMini({ className = "w-12 h-12" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <line x1="32" y1="10" x2="32" y2="17" stroke="var(--fs-gblue-dark)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="32" cy="8.5" r="3.6" fill="var(--fs-gyellow)" />
      <rect x="7" y="27" width="6" height="12" rx="3" fill="var(--fs-gblue)" opacity="0.68" />
      <rect x="51" y="27" width="6" height="12" rx="3" fill="var(--fs-ggreen)" opacity="0.72" />
      <rect
        x="12"
        y="17"
        width="40"
        height="34"
        rx="14"
        fill="var(--fs-card)"
        stroke="var(--fs-gblue-dark)"
        strokeWidth="2.2"
      />
      <rect x="18" y="25" width="28" height="16" rx="8" fill="var(--fs-gblue-soft)" />
      <circle cx="26.5" cy="33" r="2.9" fill="var(--fs-gblue-btn)" />
      <circle cx="37.5" cy="33" r="2.9" fill="var(--fs-gblue-btn)" />
      <path d="M27.5 45.2C29 46.8 35 46.8 36.5 45.2" stroke="var(--fs-gred)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="48" cy="49" r="7" fill="var(--fs-ggreen-btn)" stroke="var(--fs-card)" strokeWidth="2" />
      <path d="M45 49L47.2 51.2L51.2 46.8" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SidebarBotCard({ onExplore }: { onExplore: () => void }) {
  return (
    <div className="rounded-2xl fs-tile-blue p-3.5 space-y-2.5 text-center relative overflow-hidden">
      <div className="absolute top-0 inset-x-0 h-[3px] fs-spectrum-bar" aria-hidden="true" />
      <SaathiMascotMini className="w-11 h-11 mx-auto relative z-10 mt-1" />
      <div className="space-y-0.5 relative z-10">
        <p className="text-xs font-bold text-charcoal leading-tight">
          FormSaathi Guide
        </p>
        <p className="text-[10.5px] text-muted leading-snug">
          Understand • Plan • Complete • Protect
        </p>
      </div>
      <button
        type="button"
        onClick={onExplore}
        className="relative z-10 w-full py-1.5 rounded-xl text-[11px] font-semibold fs-btn-gradient cursor-pointer"
      >
        Explore Features
      </button>
    </div>
  );
}

export function EmptyStateIllustration({ className = "w-20 h-16" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <ellipse cx="48" cy="42" rx="36" ry="26" fill="var(--fs-gblue-soft)" opacity="0.85" />
      <rect x="24" y="14" width="42" height="50" rx="10" fill="var(--fs-card)" stroke="var(--fs-line-strong)" strokeWidth="1.6" />
      <rect x="33" y="25" width="18" height="4" rx="2" fill="var(--fs-gblue)" opacity="0.58" />
      <rect x="33" y="34" width="24" height="3.5" rx="1.75" fill="var(--fs-line-strong)" />
      <rect x="33" y="42" width="20" height="3.5" rx="1.75" fill="var(--fs-gyellow)" opacity="0.65" />
      <circle cx="66" cy="52" r="11" fill="var(--fs-card)" stroke="var(--fs-ggreen)" strokeWidth="1.8" />
      <path d="M62 52H70M66 48V56" stroke="var(--fs-ggreen-dark)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
