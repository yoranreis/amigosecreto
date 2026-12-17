"use client";

import React, { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import gsap from "gsap";
import * as THREE from "three";
import { GiftBox3D, type GiftBoxRefs } from "./GiftBox3D";
import { CelebrationEffects3D, type RevealStage } from "./CelebrationEffects3D";

interface SceneContentProps {
  stage: RevealStage;
  tier: 1 | 2;
  skipToken: number;
  onEnterCelebration: () => void;
  onRevealCard: () => void;
  onSequenceComplete: () => void;
}

function SceneChoreography({
  stage,
  tier,
  skipToken,
  onEnterCelebration,
  onRevealCard,
  onSequenceComplete,
}: SceneContentProps) {
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  // Pull camera gracefully back on tall portrait mobile screens so the 3D box keeps museum margins
  const portraitScale =
    aspect < 0.9 ? Math.min(1.78, 0.92 / Math.max(0.42, aspect)) : 1;

  const rootRef = useRef<THREE.Group | null>(null);
  const lidPivotRef = useRef<THREE.Group | null>(null);
  const bowGroupRef = useRef<THREE.Group | null>(null);
  const innerLightRef = useRef<THREE.PointLight | null>(null);
  const glowConeRef = useRef<THREE.Mesh | null>(null);
  const seamGlowRef = useRef<THREE.Mesh | null>(null);

  const refs: GiftBoxRefs = {
    rootRef,
    lidPivotRef,
    bowGroupRef,
    innerLightRef,
    glowConeRef,
    seamGlowRef,
  };

  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const pointerTarget = useRef({ x: 0, y: 0 });
  const isAnimatingRef = useRef(false);

  // Keep GSAP synced to real wall-clock time even on modest mobile GPUs
  useEffect(() => {
    gsap.ticker.lagSmoothing(0);
  }, []);

  // Subtle pointer / touch parallax during idle & waiting states
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerTarget.current = { x: nx, y: ny };
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  // Reset or settle visual state cleanly when stage changes
  useEffect(() => {
    const root = rootRef.current;
    const lid = lidPivotRef.current;
    const bow = bowGroupRef.current;
    const light = innerLightRef.current;
    const cone = glowConeRef.current;
    const seam = seamGlowRef.current;

    if (!root || !lid || !bow || !light || !cone || !seam) return;
    const coneMat = cone.material as THREE.ShaderMaterial;
    const beamOpacity = coneMat.uniforms.uOpacity;
    const seamMat = seam.material as THREE.MeshBasicMaterial;

    if (stage === "waiting" || stage === "ready") {
      timelineRef.current?.kill();
      isAnimatingRef.current = false;

      const baseZ = (stage === "waiting" ? 5.6 : 5.05) * portraitScale;
      const baseY = (stage === "waiting" ? 0.96 : 0.84) * Math.min(1.25, portraitScale);

      gsap.to(camera.position, {
        x: 0,
        y: baseY,
        z: baseZ,
        duration: 0.75,
        ease: "power2.out",
      });
      gsap.to(root.position, {
        x: 0,
        y: stage === "waiting" ? -0.05 : -0.08,
        z: 0,
        duration: 0.7,
        ease: "power2.out",
      });
      gsap.to(root.scale, { x: 1, y: 1, z: 1, duration: 0.6 });
      gsap.to(lid.rotation, { x: 0, duration: 0.6 });
      gsap.to(bow.scale, { x: 1, y: 1, z: 1, duration: 0.6 });
      gsap.to(bow.position, { y: 0.155, duration: 0.6 });
      gsap.to(light, { intensity: 0, duration: 0.5 });
      gsap.to(beamOpacity, { value: 0, duration: 0.4 });
      gsap.to(seamMat, { opacity: 0, duration: 0.4 });
      return;
    }

    if (stage === "opening") {
      timelineRef.current?.kill();
      isAnimatingRef.current = true;

      const tl = gsap.timeline({
        defaults: { ease: "power3.inOut" },
        onComplete: () => {
          isAnimatingRef.current = false;
          onSequenceComplete();
        },
      });

      // SCENE 02 (0.0s -> 0.85s): Anticipation, dolly-in, tactile box squash, golden seam glow
      tl.to(
        camera.position,
        {
          x: 0,
          y: 0.72 * Math.min(1.2, portraitScale),
          z: 4.45 * portraitScale,
          duration: 0.85,
          ease: "power3.inOut",
        },
        0
      )
        .to(
          root.rotation,
          { x: 0.22, y: -0.22, z: 0.03, duration: 0.65, ease: "power2.inOut" },
          0
        )
        .to(
          root.scale,
          { x: 1.04, y: 0.93, z: 1.04, duration: 0.52, ease: "power2.in" },
          0.18
        )
        .to(seamMat, { opacity: 0.88, duration: 0.65, ease: "power2.in" }, 0.2)
        .to(light, { intensity: 2.4, duration: 0.6, ease: "power2.in" }, 0.25)

        // SCENE 03 (0.85s -> 2.1s): Spring release, bow lifts & softens, lid pivots open with weight, interior gold blooms
        .to(
          root.scale,
          { x: 1, y: 1.03, z: 1, duration: 0.28, ease: "back.out(2.2)" },
          0.85
        )
        .to(root.scale, { x: 1, y: 1, z: 1, duration: 0.35, ease: "power2.out" }, 1.13)
        .to(
          bow.position,
          { y: 0.38, duration: 0.55, ease: "power2.out" },
          0.85
        )
        .to(
          bow.scale,
          { x: 0.72, y: 0.72, z: 0.72, duration: 0.6, ease: "power2.out" },
          0.88
        )
        .to(
          lid.rotation,
          { x: -1.24, duration: 1.05, ease: "back.out(1.22)" },
          0.92
        )
        .to(seamMat, { opacity: 0, duration: 0.35 }, 0.98)
        .to(light, { intensity: 11.5, duration: 0.95, ease: "power2.out" }, 0.96)
        .to(
          cone.scale,
          { x: 1.08, y: 1.15, z: 1.08, duration: 1.15, ease: "power2.out" },
          0.98
        )
        .to(beamOpacity, { value: 0.52, duration: 0.75, ease: "power2.out" }, 0.98)
        .to(
          camera.position,
          {
            x: 0,
            y: 1.02 * Math.min(1.2, portraitScale),
            z: 4.55 * portraitScale,
            duration: 1.05,
            ease: "power2.out",
          },
          1.0
        )

        // SCENE 04 (1.85s -> 3.6s): Celebration — Balloons & metallic confetti descend visibly from top
        .call(() => onEnterCelebration(), [], 1.82)
        .to(
          camera.position,
          {
            x: 0,
            y: 0.48 * Math.min(1.15, portraitScale),
            z: 5.15 * portraitScale,
            duration: 1.4,
            ease: "power2.inOut",
          },
          2.05
        )
        .to(
          root.position,
          { y: -1.36, duration: 1.45, ease: "power3.inOut" },
          2.15
        )
        .to(
          root.scale,
          { x: 0.76, y: 0.76, z: 0.76, duration: 1.4, ease: "power2.inOut" },
          2.2
        )
        .to(beamOpacity, { value: 0.28, duration: 1.2 }, 2.4)
        .to(light, { intensity: 5.2, duration: 1.2 }, 2.5)

        // SCENE 05 (3.6s -> 4.7s): Keepsake Card hero emergence
        .call(() => onRevealCard(), [], 3.55)
        .to(root.rotation, { y: -0.42, duration: 1.1, ease: "power2.out" }, 3.55);

      timelineRef.current = tl;
      return;
    }

    if (stage === "revealed") {
      // Ensure settled open-box resting pose when returning to a previously revealed result
      if (!isAnimatingRef.current) {
        camera.position.set(
          0,
          0.48 * Math.min(1.15, portraitScale),
          5.15 * portraitScale
        );
        root.position.set(0, -1.36, 0);
        root.scale.set(0.76, 0.76, 0.76);
        root.rotation.set(0.22, -0.42, 0);
        lid.rotation.x = -1.24;
        bow.scale.set(0.72, 0.72, 0.72);
        bow.position.y = 0.38;
        light.intensity = 4.6;
        beamOpacity.value = 0.24;
        cone.scale.set(1.02, 1.05, 1.02);
        seamMat.opacity = 0;
      }
    }
  }, [stage, camera, portraitScale, onEnterCelebration, onRevealCard, onSequenceComplete]);

  // Allow skipping smoothly at any moment during opening/celebration
  useEffect(() => {
    if (skipToken > 0 && timelineRef.current) {
      timelineRef.current.progress(1);
    }
  }, [skipToken]);

  useEffect(() => {
    return () => {
      timelineRef.current?.kill();
    };
  }, []);

  // Gentle breathing float & micro-parallax outside active GSAP bursts
  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const root = rootRef.current;

    if (root && (stage === "waiting" || stage === "ready")) {
      const baseY = stage === "waiting" ? -0.02 : -0.06;
      root.position.y = baseY + Math.sin(t * 1.35) * 0.075;

      const targetRotY = -0.52 + Math.sin(t * 0.42) * 0.16 + pointerTarget.current.x * 0.14;
      const targetRotX = 0.18 + pointerTarget.current.y * 0.07;
      root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, targetRotY, dt * 3.2);
      root.rotation.x = THREE.MathUtils.lerp(root.rotation.x, targetRotX, dt * 3.2);
      root.rotation.z = THREE.MathUtils.lerp(
        root.rotation.z,
        Math.sin(t * 0.85) * 0.025,
        dt * 2.5
      );
    }

    camera.lookAt(0, stage === "revealed" ? 0.15 : 0.05, 0);
  });

  return (
    <>
      {/* Studio Atelier 3-Point Softbox Lighting */}
      <ambientLight intensity={0.62} color="#F5EFE6" />
      <directionalLight
        position={[3.4, 5.2, 4.5]}
        intensity={1.75}
        color="#FFF5E1"
        castShadow={tier === 2}
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
      />
      <directionalLight
        position={[-4.2, 2.8, 2.4]}
        intensity={0.95}
        color="#E6CA91"
      />
      <pointLight position={[2.2, 0.6, 3.2]} intensity={0.75} color="#286F5B" />
      <pointLight position={[0, -1.6, 2.5]} intensity={0.55} color="#D4B477" />

      {/* Lightweight Procedural Studio Environment (zero external HDRI downloads) */}
      <Environment resolution={128} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#FFF3D9"
          position={[3, 4, 3]}
          scale={[5, 3, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.3}
          color="#D4B477"
          position={[-4, 2, -2]}
          scale={[4, 4, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={0.9}
          color="#1F6350"
          position={[0, -3, 1]}
          scale={[6, 6, 1]}
          target={[0, 0, 0]}
        />
      </Environment>

      <GiftBox3D refs={refs} enableShadows={tier === 2} />

      {/* Baked single-frame contact shadow for crisp grounding at zero per-frame GPU cost */}
      <ContactShadows
        frames={1}
        resolution={256}
        position={[0, -0.96, 0]}
        opacity={stage === "revealed" ? 0.16 : 0.45}
        scale={5.5}
        blur={2.4}
        far={2.8}
        color="#03100C"
      />

      <CelebrationEffects3D stage={stage} tier={tier} />
    </>
  );
}

export interface AtelierScene3DProps {
  stage: RevealStage;
  tier: 1 | 2;
  skipToken: number;
  onEnterCelebration: () => void;
  onRevealCard: () => void;
  onSequenceComplete: () => void;
  onWebGLFailure: () => void;
}

export function AtelierScene3D({
  stage,
  tier,
  skipToken,
  onEnterCelebration,
  onRevealCard,
  onSequenceComplete,
  onWebGLFailure,
}: AtelierScene3DProps) {
  const [isHidden, setIsHidden] = useState(false);

  // Suspend WebGL animation loop when tab is backgrounded to preserve battery & GPU
  useEffect(() => {
    const handleVisibility = () => {
      setIsHidden(document.visibilityState === "hidden");
    };
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  return (
    <Canvas
      frameloop={isHidden ? "never" : "always"}
      dpr={tier === 2 ? [1, 1.5] : [1, 1.15]}
      camera={{ position: [0, 0.78, 5.1], fov: 36, near: 0.1, far: 40 }}
      shadows={tier === 2}
      gl={{
        antialias: tier === 2,
        alpha: true,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      onCreated={({ gl }) => {
        const canvas = gl.domElement;
        const onLost = (e: Event) => {
          e.preventDefault();
          onWebGLFailure();
        };
        canvas.addEventListener("webglcontextlost", onLost, false);
      }}
      aria-hidden="true"
      className="h-full w-full"
    >
      <SceneChoreography
        stage={stage}
        tier={tier}
        skipToken={skipToken}
        onEnterCelebration={onEnterCelebration}
        onRevealCard={onRevealCard}
        onSequenceComplete={onSequenceComplete}
      />
    </Canvas>
  );
}
