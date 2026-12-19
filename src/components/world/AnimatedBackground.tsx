import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { AmbientParticles } from "./AmbientParticles";
import { FloatingCharacter } from "./EditorialCharacters";
import { FloatingObject } from "./EditorialObjects";
import { GradientAtmosphere } from "./GradientAtmosphere";
import { ParallaxLayer } from "./ParallaxLayer";
import { SCENE_CONFIGS } from "./scenes";
import type { BackgroundSceneId, SceneConfig } from "./scenes";

function useIsDarkTheme(): boolean {
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === "undefined") return false;
    return document.documentElement.classList.contains("dark");
  });

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    const update = () => setIsDark(root.classList.contains("dark"));
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

export interface BackgroundSceneProps {
  scene: SceneConfig;
  isDark: boolean;
  isBusy?: boolean;
  intensity?: "subtle" | "normal" | "rich";
}

/**
 * Renders the 4 layered visual world for a single scene configuration.
 */
export function BackgroundScene({
  scene,
  isDark,
  isBusy = false,
  intensity = "normal",
}: BackgroundSceneProps) {
  const farObjects = scene.objects.filter((o) => o.depth === "far");
  const midObjects = scene.objects.filter((o) => o.depth === "mid");
  const nearObjects = scene.objects.filter((o) => o.depth === "near");

  const midChars = scene.characters.filter((c) => c.depth === "mid");
  const nearChars = scene.characters.filter((c) => c.depth === "near");

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      {/* Layer 1: Atmospheric environment (shifting gradients, orbs, waves, corner grids) */}
      <GradientAtmosphere scene={scene} isDark={isDark} isBusy={isBusy} intensity={intensity} />

      {/* Layer 2: Far depth floating objects */}
      <ParallaxLayer depth="far" className="absolute inset-0">
        {farObjects.map((obj) => (
          <FloatingObject key={obj.id} placement={obj} isDark={isDark} isBusy={isBusy} />
        ))}
      </ParallaxLayer>

      {/* Layer 2 & 3: Mid depth objects + characters */}
      <ParallaxLayer depth="mid" className="absolute inset-0">
        {midObjects.map((obj) => (
          <FloatingObject key={obj.id} placement={obj} isDark={isDark} isBusy={isBusy} />
        ))}
        {midChars.map((ch) => (
          <FloatingCharacter key={ch.id} placement={ch} isDark={isDark} />
        ))}
      </ParallaxLayer>

      {/* Layer 2 & 3: Near depth objects + characters */}
      <ParallaxLayer depth="near" className="absolute inset-0">
        {nearObjects.map((obj) => (
          <FloatingObject key={obj.id} placement={obj} isDark={isDark} isBusy={isBusy} />
        ))}
        {nearChars.map((ch) => (
          <FloatingCharacter key={ch.id} placement={ch} isDark={isDark} />
        ))}
      </ParallaxLayer>

      {/* Layer 4: Foreground subtle canvas particles & soft light streaks */}
      <AmbientParticles
        colors={isDark ? scene.particleColorsDark : scene.particleColorsLight}
        count={intensity === "subtle" ? Math.round(scene.particleCount * 0.65) : scene.particleCount}
        links={scene.particleLinks}
        speed={scene.particleSpeed}
        isBusy={isBusy}
        isDark={isDark}
        className="absolute inset-0 w-full h-full"
      />
    </div>
  );
}

interface SceneTransitionProps {
  sceneKey: string;
  children: ReactNode;
}

/**
 * Smooth cross-fade container triggered when switching visual scenes.
 */
export function SceneTransition({ sceneKey, children }: SceneTransitionProps) {
  return (
    <div key={sceneKey} className="absolute inset-0 fs-scene-enter pointer-events-none">
      {children}
    </div>
  );
}

interface AnimatedBackgroundProps {
  scene: BackgroundSceneId;
  /** Energizes subtle particle/orbit motion during real document extraction or agent runs */
  isBusy?: boolean;
  /** Controls visual prominence across app shell vs welcome stage */
  intensity?: "subtle" | "normal" | "rich";
  /** Use fixed full-viewport positioning (default) or absolute inside a section */
  mode?: "fixed" | "absolute";
  className?: string;
}

/**
 * FormSaathi AI Immersive Animated Background & Visual World Engine.
 * Always pointer-events-none, behind content, responsive, theme-aware (Light/Dark/System),
 * and pauses cleanly under prefers-reduced-motion or hidden browser tabs.
 */
export function AnimatedBackground({
  scene,
  isBusy = false,
  intensity = "normal",
  mode = "fixed",
  className = "",
}: AnimatedBackgroundProps) {
  const isDark = useIsDarkTheme();
  const config = SCENE_CONFIGS[scene] ?? SCENE_CONFIGS.overview;

  return (
    <div
      data-scene={scene}
      className={`no-print ${
        mode === "fixed" ? "fixed inset-0" : "absolute inset-0"
      } z-0 overflow-hidden pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <SceneTransition sceneKey={`${scene}-${isDark ? "d" : "l"}`}>
        <BackgroundScene
          scene={config}
          isDark={isDark}
          isBusy={isBusy}
          intensity={intensity}
        />
      </SceneTransition>
    </div>
  );
}
