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
  const isShortLandscape = aspect >= 0.9 && size.height < 960;
  const portraitScale =
    aspect < 0.9 ? Math.min(1.76, 0.92 / Math.max(0.42, aspect)) : 1;

  const rootRef = useRef<THREE.Group | null>(null);
  const lidPivotRef = useRef<THREE.Group | null>(null);
  const bowGroupRef = useRef<THREE.Group | null>(null);
  const innerLightRef = useRef<THREE.PointLight | null>(null);
  const glowConeRef = useRef<THREE.Mesh | null>(null);
  const seamGlowRef = useRef<THREE.Mesh | null>(null);
  const risingCardRef = useRef<THREE.Group | null>(null);

  const refs: GiftBoxRefs = {
    rootRef,
    lidPivotRef,
    bowGroupRef,
    innerLightRef,
    glowConeRef,
    seamGlowRef,
    risingCardRef,
  };

  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const pointerTarget = useRef({ x: 0, y: 0 });
  const isAnimatingRef = useRef(false);

  useEffect(() => {
    gsap.ticker.lagSmoothing(0);
  }, []);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerTarget.current = { x: nx, y: ny };
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const lid = lidPivotRef.current;
    const bow = bowGroupRef.current;
    const light = innerLightRef.current;
    const cone = glowConeRef.current;
    const seam = seamGlowRef.current;
    const card = risingCardRef.current;

    if (!root || !lid || !bow || !light || !cone || !seam || !card) return;
    const coneMat = cone.material as THREE.ShaderMaterial;
    const beamOpacity = coneMat.uniforms.uOpacity;
    const seamMat = seam.material as THREE.MeshBasicMaterial;

    if (stage === "waiting" || stage === "ready") {
      timelineRef.current?.kill();
      isAnimatingRef.current = false;

      const baseZ =
        aspect < 0.9
          ? (stage === "waiting" ? 6.15 : 5.85) * portraitScale
          : isShortLandscape
          ? stage === "waiting"
            ? 7.65
            : 7.45
          : stage === "waiting"
          ? 7.15
          : 6.95;
      const baseY =
        aspect < 0.9
          ? (stage === "waiting" ? 1.05 : 0.96) * Math.min(1.2, portraitScale)
          : isShortLandscape
          ? 1.02
          : 0.96;
      const boxRestY =
        aspect < 0.9 ? -0.22 : isShortLandscape ? -0.44 : -0.26;

      gsap.to(camera.position, {
        x: 0,
        y: baseY,
        z: baseZ,
        duration: 0.65,
        ease: "power2.out",
      });
      gsap.to(root.position, {
        x: 0,
        y: boxRestY,
        z: 0,
        duration: 0.6,
        ease: "power2.out",
      });
      gsap.to(root.scale, { x: 1, y: 1, z: 1, duration: 0.55 });
      gsap.to(lid.rotation, { x: 0, duration: 0.5 });
      gsap.to(bow.scale, { x: 1, y: 1, z: 1, duration: 0.5 });
      gsap.to(bow.position, { y: 0.16, duration: 0.5 });
      gsap.to(light, { intensity: 0, duration: 0.45 });
      gsap.to(beamOpacity, { value: 0, duration: 0.35 });
      gsap.to(seamMat, { opacity: 0, duration: 0.35 });
      card.visible = false;
      card.position.set(0, -0.14, 0);
      card.scale.set(0.55, 0.55, 0.55);
      return;
    }

    if (stage === "opening") {
      timelineRef.current?.kill();
      isAnimatingRef.current = true;
      card.visible = false;
      card.position.set(0, -0.14, 0);
      card.scale.set(0.55, 0.55, 0.55);

      const tl = gsap.timeline({
        defaults: { ease: "power3.inOut" },
        onComplete: () => {
          isAnimatingRef.current = false;
          onSequenceComplete();
        },
      });

      // PHASE 1 (0.00s -> 0.44s): Assertive charge — punchy squash, rapid tension jiggles & blazing gold seam
      tl.to(
        camera.position,
        {
          x: 0,
          y: 0.72 * Math.min(1.18, portraitScale),
          z: 4.3 * portraitScale,
          duration: 0.44,
          ease: "power3.in",
        },
        0
      )
        .to(
          root.scale,
          { x: 1.1, y: 0.84, z: 1.1, duration: 0.36, ease: "power2.in" },
          0.04
        )
        .to(root.rotation, { y: -0.2, z: -0.055, duration: 0.11, ease: "power1.inOut" }, 0.08)
        .to(root.rotation, { z: 0.06, duration: 0.1, ease: "power1.inOut" }, 0.19)
        .to(root.rotation, { z: -0.045, duration: 0.09, ease: "power1.inOut" }, 0.29)
        .to(root.rotation, { z: 0, duration: 0.07, ease: "power2.out" }, 0.38)
        .to(seamMat, { opacity: 1.0, duration: 0.36, ease: "power2.in" }, 0.06)
        .to(light, { intensity: 5.5, duration: 0.34, ease: "power2.in" }, 0.08)

        // PHASE 2 (0.44s -> 1.05s): Explosive pop open! Couture bow fans out, lid snaps open, confetti fountain erupts!
        .to(
          root.scale,
          { x: 0.94, y: 1.12, z: 0.94, duration: 0.16, ease: "power2.out" },
          0.44
        )
        .to(
          root.scale,
          { x: 1, y: 1, z: 1, duration: 0.34, ease: "elastic.out(1, 0.55)" },
          0.6
        )
        .to(bow.position, { y: 0.48, duration: 0.42, ease: "power3.out" }, 0.44)
        .to(bow.scale, { x: 0.62, y: 0.55, z: 0.62, duration: 0.42, ease: "power2.out" }, 0.44)
        .to(
          lid.rotation,
          { x: -1.48, duration: 0.52, ease: "back.out(1.75)" },
          0.45
        )
        .to(seamMat, { opacity: 0, duration: 0.2 }, 0.48)
        .to(light, { intensity: 14.5, duration: 0.45, ease: "power2.out" }, 0.46)
        .to(
          cone.scale,
          { x: 1.08, y: 1.02, z: 1.08, duration: 0.55, ease: "power2.out" },
          0.46
        )
        .to(beamOpacity, { value: 0.56, duration: 0.38, ease: "power2.out" }, 0.46)
        .call(() => onEnterCelebration(), [], 0.54)

        // PHASE 3 (0.72s -> 1.80s): 3D Keepsake Card rises out of glowing box while balloons cascade; box settles cleanly low
        .call(
          () => {
            card.visible = true;
          },
          [],
          0.72
        )
        .to(card.position, { y: 1.22, duration: 0.92, ease: "power3.out" }, 0.72)
        .to(card.scale, { x: 1.05, y: 1.05, z: 1.05, duration: 0.85, ease: "back.out(1.3)" }, 0.72)
        .to(card.rotation, { y: 0.46, duration: 0.92, ease: "power2.out" }, 0.72)
        .to(
          camera.position,
          {
            x: 0,
            y: 0.52 * Math.min(1.15, portraitScale),
            z: (aspect < 0.9 ? 5.25 : 6.15) * portraitScale,
            duration: 1.05,
            ease: "power2.inOut",
          },
          0.88
        )
        .to(
          root.position,
          { y: aspect < 0.9 ? -2.08 : -2.35, duration: 1.05, ease: "power3.inOut" },
          0.95
        )
        .to(
          root.scale,
          {
            x: aspect < 0.9 ? 0.56 : 0.48,
            y: aspect < 0.9 ? 0.56 : 0.48,
            z: aspect < 0.9 ? 0.56 : 0.48,
            duration: 1.05,
            ease: "power2.inOut",
          },
          0.95
        )
        .to(beamOpacity, { value: 0.08, duration: 0.85 }, 1.15)
        .to(light, { intensity: 1.25, duration: 0.85 }, 1.15)

        // PHASE 4 (1.82s -> 2.35s): Clean decisive handoff to the cotton keepsake UI card
        .call(
          () => {
            card.visible = false;
            onRevealCard();
          },
          [],
          1.84
        )
        .to(root.rotation, { y: -0.38, duration: 0.5, ease: "power2.out" }, 1.84);

      timelineRef.current = tl;
      return;
    }

    if (stage === "revealed") {
      card.visible = false;
      if (!isAnimatingRef.current) {
        const settledScale = aspect < 0.9 ? 0.56 : 0.48;
        camera.position.set(
          0,
          0.52 * Math.min(1.15, portraitScale),
          (aspect < 0.9 ? 5.25 : 6.15) * portraitScale
        );
        root.position.set(0, aspect < 0.9 ? -2.08 : -2.35, 0);
        root.scale.set(settledScale, settledScale, settledScale);
        root.rotation.set(0.19, -0.38, 0);
        lid.rotation.x = -1.48;
        bow.scale.set(0.62, 0.55, 0.62);
        bow.position.y = 0.48;
        light.intensity = 1.25;
        beamOpacity.value = 0.08;
        cone.scale.set(1.02, 0.98, 1.02);
        seamMat.opacity = 0;
      }
    }
  }, [stage, aspect, isShortLandscape, camera, portraitScale, onEnterCelebration, onRevealCard, onSequenceComplete]);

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

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const root = rootRef.current;

    if (root && (stage === "waiting" || stage === "ready")) {
      const baseY = aspect < 0.9 ? -0.22 : isShortLandscape ? -0.44 : -0.26;
      root.position.y = baseY + Math.sin(t * 1.55) * 0.065;

      const targetRotY = -0.46 + Math.sin(t * 0.48) * 0.18 + pointerTarget.current.x * 0.16;
      const targetRotX = 0.19 + pointerTarget.current.y * 0.08;
      root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, targetRotY, dt * 3.8);
      root.rotation.x = THREE.MathUtils.lerp(root.rotation.x, targetRotX, dt * 3.8);
      root.rotation.z = THREE.MathUtils.lerp(
        root.rotation.z,
        Math.sin(t * 0.9) * 0.025,
        dt * 2.8
      );
    }

    camera.lookAt(0, stage === "revealed" ? 0.12 : 0.06, 0);
  });

  return (
    <>
      {/* Studio Softbox 3-Point + Warm Rim Lighting */}
      <ambientLight intensity={0.62} color="#F7F1E7" />
      <directionalLight
        position={[3.6, 5.8, 4.6]}
        intensity={1.9}
        color="#FFF5DE"
        castShadow={tier === 2}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
      />
      <directionalLight
        position={[-4.5, 3.0, 2.2]}
        intensity={1.1}
        color="#ECD195"
      />
      <pointLight position={[2.4, 0.8, 3.4]} intensity={0.75} color="#2C7963" />
      <pointLight position={[0, -1.6, 2.6]} intensity={0.6} color="#E6C684" />

      {/* Crisp Studio Environment Reflections for Metallic Champagne Gold */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={3.0}
          color="#FFF6E0"
          position={[3.2, 4.5, 3.5]}
          scale={[6, 2.5, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.8}
          color="#F0D496"
          position={[-4.2, 2.5, 1.5]}
          scale={[4, 4, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#FFFFFF"
          position={[0, 6, -2]}
          scale={[7, 1.4, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={0.9}
          color="#236F5A"
          position={[0, -3.2, 1]}
          scale={[6, 6, 1]}
          target={[0, 0, 0]}
        />
      </Environment>

      <GiftBox3D refs={refs} enableShadows={tier === 2} />

      <ContactShadows
        frames={1}
        resolution={256}
        position={[0, -0.96, 0]}
        opacity={stage === "revealed" ? 0.14 : 0.48}
        scale={5.5}
        blur={2.2}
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
      dpr={tier === 2 ? [1, 2] : [1, 1.35]}
      camera={{ position: [0, 0.96, 6.75], fov: 36, near: 0.1, far: 40 }}
      shadows={tier === 2}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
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
