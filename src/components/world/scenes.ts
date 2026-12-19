export type BackgroundSceneId =
  | "overview"
  | "documents"
  | "mission"
  | "applications"
  | "history"
  | "radar"
  | "vault"
  | "knowledge"
  | "locker"
  | "quest"
  | "profile"
  | "settings"
  | "verify"
  | "auth";

export type EditorialObjectKind =
  | "isoCube"
  | "docRibbon"
  | "starCluster"
  | "orbitRing"
  | "shieldKey"
  | "pieEasel"
  | "magnifier"
  | "hourglass"
  | "chatPill"
  | "rocket"
  | "dataArc"
  | "squircleCluster"
  | "memoryCapsule"
  | "leafSprig";

export type EditorialCharacterKind =
  | "explorer"
  | "creator"
  | "guardian"
  | "learner"
  | "traveler";

export type CornerGridStyle =
  | "dots-yellow"
  | "arch-green"
  | "grid-blue"
  | "dots-mixed"
  | "orbit-lines";

export interface SceneObjectPlacement {
  id: string;
  kind: EditorialObjectKind;
  /** CSS position classes inside the fixed viewport */
  className: string;
  /** Base visual scale */
  scale?: number;
  /** Initial rotation in degrees */
  rotate?: number;
  /** Depth bucket for parallax */
  depth: "far" | "mid" | "near";
  /** Opacity multiplier tuned for readability */
  opacityLight?: number;
  opacityDark?: number;
  /** Optional animation variant */
  anim?: "bob" | "sway" | "spin" | "pulse" | "drift";
  delay?: number;
  hideOnMobile?: boolean;
}

export interface SceneCharacterPlacement {
  id: string;
  kind: EditorialCharacterKind;
  className: string;
  scale?: number;
  flipX?: boolean;
  depth: "mid" | "near";
  opacityLight?: number;
  opacityDark?: number;
  hideOnMobile?: boolean;
}

export interface SceneConfig {
  id: BackgroundSceneId;
  label: string;
  /** Light-mode background wash gradient */
  baseLight: string;
  /** Dark-mode background wash gradient */
  baseDark: string;
  /** 3 drifting large blurred orb colors (Light & Dark) */
  orbsLight: [string, string, string, string];
  orbsDark: [string, string, string, string];
  /** Corner geometric texture overlays */
  topLeftGrid: CornerGridStyle;
  bottomRightGrid: CornerGridStyle;
  /** Ambient canvas particles */
  particleColorsLight: string[];
  particleColorsDark: string[];
  particleCount: number;
  particleLinks: boolean;
  particleSpeed: number;
  /** Decorative objects positioned across full viewport */
  objects: SceneObjectPlacement[];
  /** Editorial characters placed cleanly near edges/corners */
  characters: SceneCharacterPlacement[];
}

export const SCENE_CONFIGS: Record<BackgroundSceneId, SceneConfig> = {
  overview: {
    id: "overview",
    label: "Workspace Command World",
    baseLight:
      "radial-gradient(circle at 12% 14%, rgba(254,247,224,0.88) 0%, transparent 45%), radial-gradient(circle at 88% 12%, rgba(232,240,254,0.92) 0%, transparent 48%), radial-gradient(circle at 18% 88%, rgba(230,244,234,0.85) 0%, transparent 44%), radial-gradient(circle at 86% 86%, rgba(252,232,230,0.75) 0%, transparent 45%), #F8F9FA",
    baseDark:
      "radial-gradient(circle at 14% 16%, rgba(26,58,114,0.52) 0%, transparent 46%), radial-gradient(circle at 86% 18%, rgba(18,62,53,0.45) 0%, transparent 46%), radial-gradient(circle at 22% 86%, rgba(66,46,16,0.34) 0%, transparent 42%), radial-gradient(circle at 84% 84%, rgba(74,28,36,0.32) 0%, transparent 44%), #111317",
    orbsLight: ["#4285F4", "#FBBC04", "#34A853", "#EA4335"],
    orbsDark: ["#1A73E8", "#34A853", "#FBBC04", "#EA4335"],
    topLeftGrid: "dots-yellow",
    bottomRightGrid: "arch-green",
    particleColorsLight: ["#4285F4", "#34A853", "#FBBC04", "#EA4335"],
    particleColorsDark: ["#8AB4F8", "#81C995", "#FDD663", "#F28B82"],
    particleCount: 34,
    particleLinks: true,
    particleSpeed: 0.28,
    objects: [
      { id: "ov-orbit", kind: "orbitRing", className: "top-[-4%] right-[-5%] w-[340px] h-[250px]", scale: 1, rotate: -6, depth: "far", opacityLight: 0.5, opacityDark: 0.44, anim: "spin", hideOnMobile: false },
      { id: "ov-stars-tl", kind: "starCluster", className: "top-[10%] left-[3%] w-[110px] h-[110px]", scale: 0.95, rotate: 0, depth: "near", opacityLight: 0.72, opacityDark: 0.6, anim: "bob", delay: 0.4 },
      { id: "ov-iso-ml", kind: "isoCube", className: "top-[42%] left-[1%] w-[92px] h-[92px]", scale: 0.9, rotate: -8, depth: "mid", opacityLight: 0.66, opacityDark: 0.55, anim: "sway", delay: 1.1, hideOnMobile: true },
      { id: "ov-doc-mr", kind: "docRibbon", className: "top-[38%] right-[1.5%] w-[116px] h-[126px]", scale: 0.95, rotate: 6, depth: "mid", opacityLight: 0.68, opacityDark: 0.52, anim: "bob", delay: 1.7, hideOnMobile: true },
      { id: "ov-arc-mid", kind: "dataArc", className: "bottom-[26%] left-[22%] w-[420px] h-[110px]", scale: 1, rotate: 0, depth: "far", opacityLight: 0.34, opacityDark: 0.32, anim: "drift", hideOnMobile: true },
      { id: "ov-pie-br", kind: "pieEasel", className: "bottom-[16%] right-[3%] w-[108px] h-[108px]", scale: 0.92, rotate: -4, depth: "mid", opacityLight: 0.62, opacityDark: 0.48, anim: "bob", delay: 0.9, hideOnMobile: true },
      { id: "ov-squircle-tc", kind: "squircleCluster", className: "top-[6%] left-[44%] w-[130px] h-[72px]", scale: 0.85, rotate: 4, depth: "far", opacityLight: 0.42, opacityDark: 0.34, anim: "sway", delay: 2.2, hideOnMobile: true },
    ],
    characters: [
      { id: "ov-explorer", kind: "explorer", className: "bottom-[1%] right-[1%] w-[165px] h-[165px]", scale: 1, depth: "near", opacityLight: 0.58, opacityDark: 0.46, hideOnMobile: true },
      { id: "ov-traveler", kind: "traveler", className: "bottom-[1%] left-[1.5%] w-[142px] h-[155px]", scale: 0.95, flipX: true, depth: "mid", opacityLight: 0.48, opacityDark: 0.38, hideOnMobile: true },
    ],
  },

  documents: {
    id: "documents",
    label: "Document Intelligence Studio",
    baseLight:
      "radial-gradient(circle at 15% 18%, rgba(232,240,254,0.95) 0%, transparent 50%), radial-gradient(circle at 86% 24%, rgba(228,247,251,0.92) 0%, transparent 45%), radial-gradient(circle at 14% 85%, rgba(254,247,224,0.72) 0%, transparent 44%), #F8FAFE",
    baseDark:
      "radial-gradient(circle at 14% 16%, rgba(26,58,114,0.58) 0%, transparent 48%), radial-gradient(circle at 86% 22%, rgba(18,74,88,0.48) 0%, transparent 46%), radial-gradient(circle at 18% 86%, rgba(26,58,114,0.34) 0%, transparent 45%), #111419",
    orbsLight: ["#1A73E8", "#24C1E0", "#34A853", "#FBBC04"],
    orbsDark: ["#4285F4", "#24C1E0", "#1A73E8", "#81C995"],
    topLeftGrid: "grid-blue",
    bottomRightGrid: "dots-mixed",
    particleColorsLight: ["#1A73E8", "#4285F4", "#129EAF", "#34A853"],
    particleColorsDark: ["#8AB4F8", "#78D9EC", "#AECBFA", "#81C995"],
    particleCount: 30,
    particleLinks: true,
    particleSpeed: 0.25,
    objects: [
      { id: "doc-rib-tr", kind: "docRibbon", className: "top-[9%] right-[2%] w-[132px] h-[142px]", scale: 1, rotate: -6, depth: "mid", opacityLight: 0.64, opacityDark: 0.5, anim: "bob" },
      { id: "doc-mag-bl", kind: "magnifier", className: "bottom-[14%] left-[2%] w-[108px] h-[108px]", scale: 0.95, rotate: -10, depth: "near", opacityLight: 0.6, opacityDark: 0.48, anim: "sway", delay: 0.6 },
      { id: "doc-stars-tl", kind: "starCluster", className: "top-[12%] left-[4%] w-[96px] h-[96px]", scale: 0.88, depth: "far", opacityLight: 0.58, opacityDark: 0.48, anim: "pulse" },
      { id: "doc-arc-mid", kind: "dataArc", className: "top-[54%] right-[8%] w-[360px] h-[96px]", scale: 0.95, rotate: -4, depth: "far", opacityLight: 0.36, opacityDark: 0.34, anim: "drift", hideOnMobile: true },
      { id: "doc-cube-mr", kind: "isoCube", className: "bottom-[34%] right-[1.5%] w-[86px] h-[86px]", scale: 0.86, rotate: 10, depth: "mid", opacityLight: 0.56, opacityDark: 0.44, anim: "bob", delay: 1.5, hideOnMobile: true },
    ],
    characters: [
      { id: "doc-creator", kind: "creator", className: "bottom-[0.5%] right-[1.5%] w-[160px] h-[145px]", scale: 0.96, depth: "near", opacityLight: 0.52, opacityDark: 0.42, hideOnMobile: true },
    ],
  },

  mission: {
    id: "mission",
    label: "Multi-Agent Mission Control",
    baseLight:
      "radial-gradient(circle at 18% 12%, rgba(232,240,254,0.92) 0%, transparent 48%), radial-gradient(circle at 84% 16%, rgba(230,244,234,0.88) 0%, transparent 48%), radial-gradient(circle at 50% 90%, rgba(254,247,224,0.72) 0%, transparent 44%), #F6F8FC",
    baseDark:
      "radial-gradient(circle at 18% 16%, rgba(24,54,116,0.62) 0%, transparent 48%), radial-gradient(circle at 82% 20%, rgba(16,66,54,0.52) 0%, transparent 46%), radial-gradient(circle at 50% 88%, rgba(44,34,92,0.44) 0%, transparent 46%), #0F1218",
    orbsLight: ["#4285F4", "#34A853", "#FBBC04", "#24C1E0"],
    orbsDark: ["#4285F4", "#34A853", "#78D9EC", "#FDD663"],
    topLeftGrid: "orbit-lines",
    bottomRightGrid: "arch-green",
    particleColorsLight: ["#4285F4", "#1E8E3E", "#F9AB00", "#EA4335"],
    particleColorsDark: ["#8AB4F8", "#81C995", "#FDD663", "#F28B82"],
    particleCount: 40,
    particleLinks: true,
    particleSpeed: 0.36,
    objects: [
      { id: "ms-orbit-tl", kind: "orbitRing", className: "top-[-2%] left-[-4%] w-[330px] h-[240px]", scale: 1, rotate: 10, depth: "far", opacityLight: 0.56, opacityDark: 0.5, anim: "spin" },
      { id: "ms-arc-tr", kind: "dataArc", className: "top-[22%] right-[1%] w-[340px] h-[100px]", scale: 0.95, rotate: 6, depth: "mid", opacityLight: 0.48, opacityDark: 0.45, anim: "drift", hideOnMobile: true },
      { id: "ms-iso-bl", kind: "isoCube", className: "bottom-[16%] left-[2%] w-[94px] h-[94px]", scale: 0.92, rotate: -6, depth: "mid", opacityLight: 0.62, opacityDark: 0.52, anim: "sway" },
      { id: "ms-pill-mr", kind: "chatPill", className: "top-[48%] right-[2%] w-[112px] h-[56px]", scale: 0.95, rotate: -5, depth: "near", opacityLight: 0.62, opacityDark: 0.54, anim: "bob", delay: 0.7, hideOnMobile: true },
      { id: "ms-stars-br", kind: "starCluster", className: "bottom-[10%] right-[3%] w-[108px] h-[108px]", scale: 0.9, depth: "near", opacityLight: 0.66, opacityDark: 0.58, anim: "pulse", delay: 1.2 },
    ],
    characters: [
      { id: "ms-explorer", kind: "explorer", className: "bottom-[0.5%] right-[1%] w-[154px] h-[154px]", scale: 0.95, depth: "mid", opacityLight: 0.44, opacityDark: 0.36, hideOnMobile: true },
    ],
  },

  applications: {
    id: "applications",
    label: "Applications Journey World",
    baseLight:
      "radial-gradient(circle at 12% 20%, rgba(230,244,234,0.85) 0%, transparent 46%), radial-gradient(circle at 86% 18%, rgba(254,247,224,0.88) 0%, transparent 48%), radial-gradient(circle at 82% 84%, rgba(232,240,254,0.85) 0%, transparent 44%), #F9FAF7",
    baseDark:
      "radial-gradient(circle at 12% 20%, rgba(18,62,53,0.48) 0%, transparent 46%), radial-gradient(circle at 86% 18%, rgba(68,48,14,0.34) 0%, transparent 46%), radial-gradient(circle at 82% 84%, rgba(24,52,102,0.46) 0%, transparent 46%), #121416",
    orbsLight: ["#34A853", "#FBBC04", "#4285F4", "#EA4335"],
    orbsDark: ["#34A853", "#FDD663", "#8AB4F8", "#F28B82"],
    topLeftGrid: "arch-green",
    bottomRightGrid: "dots-yellow",
    particleColorsLight: ["#34A853", "#FBBC04", "#1A73E8"],
    particleColorsDark: ["#81C995", "#FDD663", "#8AB4F8"],
    particleCount: 28,
    particleLinks: false,
    particleSpeed: 0.24,
    objects: [
      { id: "ap-arc-top", kind: "dataArc", className: "top-[12%] right-[5%] w-[380px] h-[100px]", scale: 0.96, rotate: -3, depth: "far", opacityLight: 0.44, opacityDark: 0.36, anim: "drift" },
      { id: "ap-easel-tr", kind: "pieEasel", className: "top-[28%] right-[2%] w-[108px] h-[108px]", scale: 0.92, rotate: 4, depth: "mid", opacityLight: 0.56, opacityDark: 0.46, anim: "bob", hideOnMobile: true },
      { id: "ap-doc-bl", kind: "docRibbon", className: "bottom-[16%] left-[2%] w-[104px] h-[112px]", scale: 0.9, rotate: -8, depth: "mid", opacityLight: 0.58, opacityDark: 0.44, anim: "sway", delay: 0.9 },
      { id: "ap-stars-tl", kind: "starCluster", className: "top-[14%] left-[3%] w-[94px] h-[94px]", scale: 0.85, depth: "near", opacityLight: 0.62, opacityDark: 0.5, anim: "pulse" },
    ],
    characters: [
      { id: "ap-traveler", kind: "traveler", className: "bottom-[1%] right-[1.5%] w-[150px] h-[160px]", scale: 0.98, depth: "near", opacityLight: 0.54, opacityDark: 0.42, hideOnMobile: true },
    ],
  },

  history: {
    id: "history",
    label: "Continuity & Timeline World",
    baseLight:
      "radial-gradient(circle at 15% 15%, rgba(254,247,224,0.88) 0%, transparent 46%), radial-gradient(circle at 86% 24%, rgba(232,240,254,0.9) 0%, transparent 48%), radial-gradient(circle at 20% 88%, rgba(230,244,234,0.75) 0%, transparent 42%), #FAF9F5",
    baseDark:
      "radial-gradient(circle at 15% 18%, rgba(62,46,16,0.38) 0%, transparent 46%), radial-gradient(circle at 84% 22%, rgba(24,52,102,0.48) 0%, transparent 46%), radial-gradient(circle at 18% 86%, rgba(18,62,53,0.36) 0%, transparent 44%), #121315",
    orbsLight: ["#FBBC04", "#4285F4", "#34A853", "#EA4335"],
    orbsDark: ["#FDD663", "#8AB4F8", "#81C995", "#F28B82"],
    topLeftGrid: "dots-yellow",
    bottomRightGrid: "grid-blue",
    particleColorsLight: ["#F9AB00", "#4285F4", "#34A853"],
    particleColorsDark: ["#FDD663", "#8AB4F8", "#81C995"],
    particleCount: 26,
    particleLinks: false,
    particleSpeed: 0.22,
    objects: [
      { id: "hi-hg-tr", kind: "hourglass", className: "top-[12%] right-[2.5%] w-[98px] h-[118px]", scale: 0.96, rotate: 8, depth: "mid", opacityLight: 0.6, opacityDark: 0.48, anim: "sway" },
      { id: "hi-arc-bl", kind: "dataArc", className: "bottom-[18%] left-[4%] w-[360px] h-[95px]", scale: 0.92, rotate: 4, depth: "far", opacityLight: 0.42, opacityDark: 0.36, anim: "drift", hideOnMobile: true },
      { id: "hi-cap-mr", kind: "memoryCapsule", className: "top-[52%] right-[2%] w-[112px] h-[64px]", scale: 0.9, rotate: -6, depth: "near", opacityLight: 0.56, opacityDark: 0.46, anim: "bob", delay: 0.8, hideOnMobile: true },
      { id: "hi-stars-tl", kind: "starCluster", className: "top-[16%] left-[3%] w-[96px] h-[96px]", scale: 0.88, depth: "far", opacityLight: 0.58, opacityDark: 0.46, anim: "pulse" },
    ],
    characters: [
      { id: "hi-traveler", kind: "traveler", className: "bottom-[1%] right-[1.5%] w-[144px] h-[155px]", scale: 0.94, depth: "near", opacityLight: 0.48, opacityDark: 0.38, hideOnMobile: true },
    ],
  },

  radar: {
    id: "radar",
    label: "Life Event Horizon",
    baseLight:
      "radial-gradient(circle at 80% 15%, rgba(252,232,230,0.82) 0%, transparent 44%), radial-gradient(circle at 18% 20%, rgba(254,247,224,0.86) 0%, transparent 46%), radial-gradient(circle at 82% 84%, rgba(232,240,254,0.86) 0%, transparent 46%), #FAF8F6",
    baseDark:
      "radial-gradient(circle at 80% 16%, rgba(76,30,36,0.44) 0%, transparent 46%), radial-gradient(circle at 16% 22%, rgba(68,48,14,0.36) 0%, transparent 45%), radial-gradient(circle at 82% 84%, rgba(24,52,102,0.44) 0%, transparent 45%), #131214",
    orbsLight: ["#EA4335", "#FBBC04", "#4285F4", "#34A853"],
    orbsDark: ["#EA4335", "#FDD663", "#8AB4F8", "#81C995"],
    topLeftGrid: "orbit-lines",
    bottomRightGrid: "dots-yellow",
    particleColorsLight: ["#EA4335", "#FBBC04", "#4285F4"],
    particleColorsDark: ["#F28B82", "#FDD663", "#8AB4F8"],
    particleCount: 28,
    particleLinks: false,
    particleSpeed: 0.25,
    objects: [
      { id: "rd-orbit", kind: "orbitRing", className: "top-[-2%] right-[-4%] w-[320px] h-[230px]", scale: 1, rotate: 6, depth: "far", opacityLight: 0.5, opacityDark: 0.44, anim: "spin" },
      { id: "rd-hg-bl", kind: "hourglass", className: "bottom-[16%] left-[2.5%] w-[94px] h-[112px]", scale: 0.92, rotate: -6, depth: "mid", opacityLight: 0.62, opacityDark: 0.48, anim: "bob" },
      { id: "rd-stars-tl", kind: "starCluster", className: "top-[14%] left-[4%] w-[96px] h-[96px]", scale: 0.9, depth: "near", opacityLight: 0.64, opacityDark: 0.5, anim: "pulse" },
      { id: "rd-pill-mr", kind: "chatPill", className: "bottom-[36%] right-[2%] w-[108px] h-[54px]", scale: 0.9, rotate: 5, depth: "mid", opacityLight: 0.52, opacityDark: 0.42, anim: "sway", hideOnMobile: true },
    ],
    characters: [
      { id: "rd-explorer", kind: "explorer", className: "bottom-[1%] right-[1.5%] w-[150px] h-[150px]", scale: 0.94, depth: "mid", opacityLight: 0.46, opacityDark: 0.36, hideOnMobile: true },
    ],
  },

  vault: {
    id: "vault",
    label: "Memory Vault Sanctuary",
    baseLight:
      "radial-gradient(circle at 14% 16%, rgba(230,244,234,0.92) 0%, transparent 48%), radial-gradient(circle at 86% 20%, rgba(232,240,254,0.88) 0%, transparent 46%), radial-gradient(circle at 84% 85%, rgba(228,247,251,0.85) 0%, transparent 44%), #F6FAF7",
    baseDark:
      "radial-gradient(circle at 14% 16%, rgba(16,66,54,0.56) 0%, transparent 48%), radial-gradient(circle at 86% 20%, rgba(20,56,88,0.48) 0%, transparent 46%), radial-gradient(circle at 84% 85%, rgba(18,74,88,0.4) 0%, transparent 44%), #101514",
    orbsLight: ["#34A853", "#1A73E8", "#24C1E0", "#FBBC04"],
    orbsDark: ["#34A853", "#78D9EC", "#8AB4F8", "#FDD663"],
    topLeftGrid: "arch-green",
    bottomRightGrid: "grid-blue",
    particleColorsLight: ["#1E8E3E", "#1A73E8", "#129EAF"],
    particleColorsDark: ["#81C995", "#78D9EC", "#8AB4F8"],
    particleCount: 28,
    particleLinks: true,
    particleSpeed: 0.2,
    objects: [
      { id: "vt-shield-tr", kind: "shieldKey", className: "top-[10%] right-[2%] w-[132px] h-[116px]", scale: 1, rotate: -4, depth: "mid", opacityLight: 0.62, opacityDark: 0.52, anim: "bob" },
      { id: "vt-cap-ml", kind: "memoryCapsule", className: "top-[44%] left-[1.5%] w-[116px] h-[64px]", scale: 0.92, rotate: -6, depth: "near", opacityLight: 0.6, opacityDark: 0.5, anim: "sway", hideOnMobile: true },
      { id: "vt-stars-bl", kind: "starCluster", className: "bottom-[14%] left-[3%] w-[98px] h-[98px]", scale: 0.88, depth: "far", opacityLight: 0.6, opacityDark: 0.48, anim: "pulse" },
      { id: "vt-leaf-br", kind: "leafSprig", className: "bottom-[22%] right-[12%] w-[90px] h-[110px]", scale: 0.88, rotate: -14, depth: "far", opacityLight: 0.42, opacityDark: 0.34, anim: "sway", delay: 1.1, hideOnMobile: true },
    ],
    characters: [
      { id: "vt-guardian", kind: "guardian", className: "bottom-[1%] right-[1.5%] w-[152px] h-[162px]", scale: 0.96, depth: "near", opacityLight: 0.52, opacityDark: 0.42, hideOnMobile: true },
    ],
  },

  knowledge: {
    id: "knowledge",
    label: "Knowledge Garden",
    baseLight:
      "radial-gradient(circle at 12% 16%, rgba(254,247,224,0.92) 0%, transparent 48%), radial-gradient(circle at 86% 18%, rgba(230,244,234,0.88) 0%, transparent 46%), radial-gradient(circle at 80% 85%, rgba(232,240,254,0.82) 0%, transparent 44%), #FCFBF6",
    baseDark:
      "radial-gradient(circle at 12% 18%, rgba(66,48,14,0.38) 0%, transparent 46%), radial-gradient(circle at 86% 20%, rgba(16,66,54,0.46) 0%, transparent 46%), radial-gradient(circle at 80% 85%, rgba(24,52,102,0.4) 0%, transparent 44%), #131412",
    orbsLight: ["#FBBC04", "#34A853", "#4285F4", "#EA4335"],
    orbsDark: ["#FDD663", "#81C995", "#8AB4F8", "#F28B82"],
    topLeftGrid: "dots-yellow",
    bottomRightGrid: "arch-green",
    particleColorsLight: ["#F9AB00", "#34A853", "#4285F4"],
    particleColorsDark: ["#FDD663", "#81C995", "#8AB4F8"],
    particleCount: 24,
    particleLinks: false,
    particleSpeed: 0.21,
    objects: [
      { id: "kn-easel-tr", kind: "pieEasel", className: "top-[12%] right-[2.5%] w-[116px] h-[116px]", scale: 0.96, rotate: 5, depth: "mid", opacityLight: 0.62, opacityDark: 0.48, anim: "bob" },
      { id: "kn-leaf-tl", kind: "leafSprig", className: "top-[42%] left-[1.5%] w-[98px] h-[120px]", scale: 0.95, rotate: 12, depth: "far", opacityLight: 0.54, opacityDark: 0.4, anim: "sway", hideOnMobile: true },
      { id: "kn-stars-bl", kind: "starCluster", className: "bottom-[16%] left-[3%] w-[100px] h-[100px]", scale: 0.9, depth: "near", opacityLight: 0.64, opacityDark: 0.52, anim: "pulse" },
      { id: "kn-doc-br", kind: "docRibbon", className: "bottom-[24%] right-[12%] w-[96px] h-[106px]", scale: 0.85, rotate: -6, depth: "far", opacityLight: 0.48, opacityDark: 0.36, anim: "bob", delay: 1.4, hideOnMobile: true },
    ],
    characters: [
      { id: "kn-learner", kind: "learner", className: "bottom-[1%] right-[1.5%] w-[150px] h-[160px]", scale: 0.96, depth: "near", opacityLight: 0.54, opacityDark: 0.42, hideOnMobile: true },
    ],
  },

  locker: {
    id: "locker",
    label: "Secure Locker Vault",
    baseLight:
      "radial-gradient(circle at 18% 18%, rgba(228,247,251,0.92) 0%, transparent 48%), radial-gradient(circle at 84% 20%, rgba(232,240,254,0.9) 0%, transparent 48%), radial-gradient(circle at 20% 85%, rgba(230,244,234,0.8) 0%, transparent 42%), #F5F9FA",
    baseDark:
      "radial-gradient(circle at 18% 18%, rgba(16,66,76,0.54) 0%, transparent 48%), radial-gradient(circle at 84% 20%, rgba(22,50,104,0.5) 0%, transparent 46%), radial-gradient(circle at 18% 85%, rgba(16,62,52,0.4) 0%, transparent 44%), #0F1416",
    orbsLight: ["#129EAF", "#1A73E8", "#34A853", "#FBBC04"],
    orbsDark: ["#78D9EC", "#8AB4F8", "#81C995", "#FDD663"],
    topLeftGrid: "grid-blue",
    bottomRightGrid: "dots-mixed",
    particleColorsLight: ["#129EAF", "#1A73E8", "#1E8E3E"],
    particleColorsDark: ["#78D9EC", "#8AB4F8", "#81C995"],
    particleCount: 24,
    particleLinks: true,
    particleSpeed: 0.18,
    objects: [
      { id: "lk-shield-tr", kind: "shieldKey", className: "top-[12%] right-[2.5%] w-[138px] h-[120px]", scale: 1, rotate: 4, depth: "mid", opacityLight: 0.62, opacityDark: 0.52, anim: "bob" },
      { id: "lk-squircle-ml", kind: "squircleCluster", className: "top-[42%] left-[1.5%] w-[112px] h-[72px]", scale: 0.9, rotate: -6, depth: "far", opacityLight: 0.5, opacityDark: 0.4, anim: "sway", hideOnMobile: true },
      { id: "lk-stars-bl", kind: "starCluster", className: "bottom-[14%] left-[3%] w-[94px] h-[94px]", scale: 0.86, depth: "near", opacityLight: 0.56, opacityDark: 0.48, anim: "pulse" },
    ],
    characters: [
      { id: "lk-guardian", kind: "guardian", className: "bottom-[1%] right-[1.5%] w-[148px] h-[158px]", scale: 0.94, depth: "near", opacityLight: 0.5, opacityDark: 0.4, hideOnMobile: true },
    ],
  },

  quest: {
    id: "quest",
    label: "Form Quest Celebration",
    baseLight:
      "radial-gradient(circle at 12% 14%, rgba(254,247,224,0.94) 0%, transparent 46%), radial-gradient(circle at 86% 14%, rgba(252,232,230,0.84) 0%, transparent 46%), radial-gradient(circle at 18% 86%, rgba(230,244,234,0.84) 0%, transparent 44%), radial-gradient(circle at 84% 86%, rgba(232,240,254,0.84) 0%, transparent 44%), #FFFDF6",
    baseDark:
      "radial-gradient(circle at 14% 16%, rgba(74,50,14,0.44) 0%, transparent 46%), radial-gradient(circle at 84% 16%, rgba(78,30,36,0.42) 0%, transparent 46%), radial-gradient(circle at 20% 86%, rgba(16,66,52,0.42) 0%, transparent 44%), radial-gradient(circle at 84% 86%, rgba(24,54,112,0.48) 0%, transparent 44%), #141315",
    orbsLight: ["#FBBC04", "#EA4335", "#34A853", "#4285F4"],
    orbsDark: ["#FDD663", "#F28B82", "#81C995", "#8AB4F8"],
    topLeftGrid: "dots-yellow",
    bottomRightGrid: "dots-mixed",
    particleColorsLight: ["#FBBC04", "#EA4335", "#34A853", "#4285F4"],
    particleColorsDark: ["#FDD663", "#F28B82", "#81C995", "#8AB4F8"],
    particleCount: 38,
    particleLinks: false,
    particleSpeed: 0.34,
    objects: [
      { id: "qs-rocket-tr", kind: "rocket", className: "top-[10%] right-[2.5%] w-[132px] h-[116px]", scale: 1.02, rotate: -10, depth: "near", opacityLight: 0.72, opacityDark: 0.62, anim: "bob" },
      { id: "qs-stars-tl", kind: "starCluster", className: "top-[14%] left-[3%] w-[112px] h-[112px]", scale: 0.96, depth: "near", opacityLight: 0.74, opacityDark: 0.64, anim: "pulse" },
      { id: "qs-cube-bl", kind: "isoCube", className: "bottom-[16%] left-[2.5%] w-[94px] h-[94px]", scale: 0.92, rotate: 8, depth: "mid", opacityLight: 0.64, opacityDark: 0.52, anim: "sway" },
      { id: "qs-sq-mr", kind: "squircleCluster", className: "bottom-[36%] right-[2.5%] w-[116px] h-[72px]", scale: 0.92, rotate: 6, depth: "far", opacityLight: 0.58, opacityDark: 0.46, anim: "bob", delay: 0.9, hideOnMobile: true },
    ],
    characters: [
      { id: "qs-explorer", kind: "explorer", className: "bottom-[1%] right-[1.5%] w-[158px] h-[158px]", scale: 1, depth: "near", opacityLight: 0.56, opacityDark: 0.46, hideOnMobile: true },
      { id: "qs-learner", kind: "learner", className: "bottom-[1%] left-[1.5%] w-[136px] h-[146px]", scale: 0.9, flipX: true, depth: "mid", opacityLight: 0.44, opacityDark: 0.36, hideOnMobile: true },
    ],
  },

  profile: {
    id: "profile",
    label: "Personal Identity World",
    baseLight:
      "radial-gradient(circle at 16% 18%, rgba(232,240,254,0.92) 0%, transparent 48%), radial-gradient(circle at 86% 16%, rgba(230,244,234,0.86) 0%, transparent 46%), radial-gradient(circle at 82% 84%, rgba(254,247,224,0.78) 0%, transparent 44%), #F7F9FC",
    baseDark:
      "radial-gradient(circle at 16% 18%, rgba(24,52,108,0.52) 0%, transparent 48%), radial-gradient(circle at 84% 16%, rgba(16,66,54,0.44) 0%, transparent 46%), radial-gradient(circle at 82% 84%, rgba(62,46,16,0.34) 0%, transparent 44%), #111317",
    orbsLight: ["#4285F4", "#34A853", "#FBBC04", "#EA4335"],
    orbsDark: ["#8AB4F8", "#81C995", "#FDD663", "#F28B82"],
    topLeftGrid: "orbit-lines",
    bottomRightGrid: "arch-green",
    particleColorsLight: ["#4285F4", "#34A853", "#FBBC04"],
    particleColorsDark: ["#8AB4F8", "#81C995", "#FDD663"],
    particleCount: 24,
    particleLinks: false,
    particleSpeed: 0.2,
    objects: [
      { id: "pr-orbit", kind: "orbitRing", className: "top-[-2%] right-[-4%] w-[300px] h-[220px]", scale: 0.96, rotate: -6, depth: "far", opacityLight: 0.46, opacityDark: 0.4, anim: "spin" },
      { id: "pr-stars-tl", kind: "starCluster", className: "top-[14%] left-[3%] w-[94px] h-[94px]", scale: 0.85, depth: "mid", opacityLight: 0.56, opacityDark: 0.46, anim: "pulse" },
      { id: "pr-shield-bl", kind: "shieldKey", className: "bottom-[14%] left-[2.5%] w-[122px] h-[106px]", scale: 0.9, rotate: -4, depth: "mid", opacityLight: 0.52, opacityDark: 0.42, anim: "sway", hideOnMobile: true },
    ],
    characters: [
      { id: "pr-guardian", kind: "guardian", className: "bottom-[1%] right-[1.5%] w-[144px] h-[154px]", scale: 0.92, depth: "near", opacityLight: 0.46, opacityDark: 0.36, hideOnMobile: true },
    ],
  },

  settings: {
    id: "settings",
    label: "Calm Preference Studio",
    baseLight:
      "radial-gradient(circle at 14% 18%, rgba(232,240,254,0.72) 0%, transparent 48%), radial-gradient(circle at 86% 80%, rgba(230,244,234,0.72) 0%, transparent 48%), #F8F9FA",
    baseDark:
      "radial-gradient(circle at 14% 18%, rgba(24,46,84,0.4) 0%, transparent 48%), radial-gradient(circle at 86% 80%, rgba(16,54,48,0.36) 0%, transparent 46%), #121315",
    orbsLight: ["#4285F4", "#34A853", "#FBBC04", "#24C1E0"],
    orbsDark: ["#8AB4F8", "#81C995", "#FDD663", "#78D9EC"],
    topLeftGrid: "grid-blue",
    bottomRightGrid: "dots-mixed",
    particleColorsLight: ["#4285F4", "#34A853", "#FBBC04"],
    particleColorsDark: ["#8AB4F8", "#81C995", "#FDD663"],
    particleCount: 18,
    particleLinks: false,
    particleSpeed: 0.16,
    objects: [
      { id: "st-sq-tr", kind: "squircleCluster", className: "top-[12%] right-[3%] w-[124px] h-[72px]", scale: 0.9, rotate: 4, depth: "far", opacityLight: 0.5, opacityDark: 0.4, anim: "sway" },
      { id: "st-leaf-bl", kind: "leafSprig", className: "bottom-[12%] left-[2.5%] w-[94px] h-[116px]", scale: 0.9, rotate: 10, depth: "mid", opacityLight: 0.48, opacityDark: 0.36, anim: "sway" },
      { id: "st-stars-br", kind: "starCluster", className: "bottom-[16%] right-[4%] w-[90px] h-[90px]", scale: 0.82, depth: "far", opacityLight: 0.46, opacityDark: 0.38, anim: "pulse", hideOnMobile: true },
    ],
    characters: [],
  },

  verify: {
    id: "verify",
    label: "Evidence Verification Studio",
    baseLight:
      "radial-gradient(circle at 12% 16%, rgba(232,240,254,0.82) 0%, transparent 48%), radial-gradient(circle at 86% 18%, rgba(230,244,234,0.78) 0%, transparent 46%), radial-gradient(circle at 80% 86%, rgba(254,247,224,0.68) 0%, transparent 44%), #F7F9FC",
    baseDark:
      "radial-gradient(circle at 12% 16%, rgba(20,50,104,0.46) 0%, transparent 48%), radial-gradient(circle at 86% 18%, rgba(16,60,48,0.42) 0%, transparent 46%), radial-gradient(circle at 80% 86%, rgba(62,46,16,0.28) 0%, transparent 44%), #101317",
    orbsLight: ["#4285F4", "#34A853", "#FBBC04", "#24C1E0"],
    orbsDark: ["#8AB4F8", "#81C995", "#FDD663", "#78D9EC"],
    topLeftGrid: "grid-blue",
    bottomRightGrid: "arch-green",
    particleColorsLight: ["#4285F4", "#34A853", "#FBBC04"],
    particleColorsDark: ["#8AB4F8", "#81C995", "#FDD663"],
    particleCount: 20,
    particleLinks: true,
    particleSpeed: 0.16,
    objects: [
      { id: "vf-arc", kind: "dataArc", className: "top-[10%] right-[4%] w-[360px] h-[96px]", scale: 0.94, rotate: -3, depth: "far", opacityLight: 0.34, opacityDark: 0.3, anim: "drift", hideOnMobile: true },
      { id: "vf-shield", kind: "shieldKey", className: "bottom-[12%] right-[2.5%] w-[124px] h-[108px]", scale: 0.9, rotate: -4, depth: "mid", opacityLight: 0.44, opacityDark: 0.36, anim: "sway", hideOnMobile: true },
      { id: "vf-stars", kind: "starCluster", className: "bottom-[16%] left-[2.5%] w-[90px] h-[90px]", scale: 0.84, depth: "far", opacityLight: 0.44, opacityDark: 0.38, anim: "pulse", hideOnMobile: true },
    ],
    characters: [],
  },

  auth: {
    id: "auth",
    label: "Welcome Editorial World",
    baseLight:
      "radial-gradient(circle at 12% 16%, rgba(254,247,224,0.92) 0%, transparent 48%), radial-gradient(circle at 86% 18%, rgba(232,240,254,0.92) 0%, transparent 48%), radial-gradient(circle at 84% 86%, rgba(230,244,234,0.88) 0%, transparent 44%), radial-gradient(circle at 16% 88%, rgba(252,232,230,0.72) 0%, transparent 44%), #F8F9FA",
    baseDark:
      "radial-gradient(circle at 16% 18%, rgba(26,58,114,0.58) 0%, transparent 48%), radial-gradient(circle at 86% 20%, rgba(16,66,54,0.48) 0%, transparent 46%), radial-gradient(circle at 80% 84%, rgba(68,48,14,0.38) 0%, transparent 44%), #101216",
    orbsLight: ["#4285F4", "#FBBC04", "#34A853", "#EA4335"],
    orbsDark: ["#4285F4", "#34A853", "#FDD663", "#EA4335"],
    topLeftGrid: "dots-yellow",
    bottomRightGrid: "arch-green",
    particleColorsLight: ["#4285F4", "#34A853", "#FBBC04", "#EA4335"],
    particleColorsDark: ["#8AB4F8", "#81C995", "#FDD663", "#F28B82"],
    particleCount: 28,
    particleLinks: true,
    particleSpeed: 0.25,
    objects: [
      { id: "au-orbit-tr", kind: "orbitRing", className: "top-[-4%] right-[-8%] w-[300px] h-[220px]", scale: 0.96, rotate: -10, depth: "far", opacityLight: 0.56, opacityDark: 0.48, anim: "spin" },
      { id: "au-stars-tl", kind: "starCluster", className: "top-[8%] left-[4%] w-[100px] h-[100px]", scale: 0.9, depth: "near", opacityLight: 0.72, opacityDark: 0.62, anim: "pulse" },
      { id: "au-doc-bl", kind: "docRibbon", className: "bottom-[12%] left-[4%] w-[108px] h-[118px]", scale: 0.9, rotate: -8, depth: "mid", opacityLight: 0.62, opacityDark: 0.48, anim: "bob", hideOnMobile: true },
      { id: "au-cube-br", kind: "isoCube", className: "bottom-[14%] right-[4%] w-[90px] h-[90px]", scale: 0.9, rotate: 8, depth: "mid", opacityLight: 0.66, opacityDark: 0.52, anim: "sway", hideOnMobile: true },
    ],
    characters: [
      { id: "au-learner", kind: "learner", className: "bottom-[0%] right-[1%] w-[132px] h-[142px]", scale: 0.9, depth: "near", opacityLight: 0.52, opacityDark: 0.42, hideOnMobile: true },
    ],
  },
};
