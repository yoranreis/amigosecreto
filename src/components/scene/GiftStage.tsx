"use client";

import React, { Component, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { AtelierFallback2D } from "./AtelierFallback2D";
import type { RevealStage } from "./CelebrationEffects3D";

const LazyAtelierScene3D = dynamic(
  () => import("./AtelierScene3D").then((m) => m.AtelierScene3D),
  {
    ssr: false,
    loading: () => null,
  }
);

interface ErrorBoundaryState {
  hasError: boolean;
}

class SceneErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Gracefully downgrade to 2D without noisy logs or crashing the draw flow
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function detectWebGLTier(): 0 | 1 | 2 {
  if (typeof window === "undefined") return 0;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2", { powerPreference: "high-performance" }) ||
      canvas.getContext("webgl");
    if (!gl) return 0;

    // Detect software or modest GPUs to clamp DPR and particle density adaptively
    const debugExt = gl.getExtension("WEBGL_debug_renderer_info");
    if (debugExt) {
      const renderer = String(
        gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || ""
      ).toLowerCase();
      if (
        renderer.includes("swiftshader") ||
        renderer.includes("llvmpipe") ||
        renderer.includes("software") ||
        renderer.includes("basic render") ||
        renderer.includes("mali-4") ||
        renderer.includes("adreno (tm) 3")
      ) {
        return 1;
      }
    }

    const cores = navigator.hardwareConcurrency || 4;
    const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory || 4;
    // Keep modern phones on full Tier 2 (AA + crisp shadows); only downgrade genuinely low-memory devices
    if (cores <= 2 || mem <= 2) {
      return 1;
    }
    return 2;
  } catch {
    return 0;
  }
}

export interface GiftStageProps {
  stage: RevealStage;
  skipToken: number;
  onEnterCelebration: () => void;
  onRevealCard: () => void;
  onSequenceComplete: () => void;
}

/**
 * Progressive-loading 3D Gift Stage decoupled from backend draw logic.
 * Automatically honors `prefers-reduced-motion`, detects WebGL tier,
 * and falls back seamlessly to the editorial 2D stage if WebGL is unavailable.
 */
export function GiftStage({
  stage,
  skipToken,
  onEnterCelebration,
  onRevealCard,
  onSequenceComplete,
}: GiftStageProps) {
  const [tier, setTier] = useState<0 | 1 | 2>(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [sceneReadyToMount, setSceneReadyToMount] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(mq.matches);
    syncMotion();
    mq.addEventListener("change", syncMotion);

    setTier(detectWebGLTier());

    // Defer WebGL initialization slightly so UI text and primary CTA paint immediately
    const timer = window.setTimeout(() => setSceneReadyToMount(true), 120);

    return () => {
      window.clearTimeout(timer);
      mq.removeEventListener("change", syncMotion);
    };
  }, []);

  const fallbackNode = (
    <AtelierFallback2D
      stage={stage}
      reducedMotion={reducedMotion}
      skipToken={skipToken}
      onEnterCelebration={onEnterCelebration}
      onRevealCard={onRevealCard}
      onSequenceComplete={onSequenceComplete}
    />
  );

  const shouldUse3D = tier > 0 && !reducedMotion && !webglFailed;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {shouldUse3D ? (
        sceneReadyToMount ? (
          <SceneErrorBoundary fallback={fallbackNode}>
            <LazyAtelierScene3D
              stage={stage}
              tier={tier === 2 ? 2 : 1}
              skipToken={skipToken}
              onEnterCelebration={onEnterCelebration}
              onRevealCard={onRevealCard}
              onSequenceComplete={onSequenceComplete}
              onWebGLFailure={() => setWebglFailed(true)}
            />
          </SceneErrorBoundary>
        ) : null
      ) : (
        fallbackNode
      )}
    </div>
  );
}
