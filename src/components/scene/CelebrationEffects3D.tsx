"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export type RevealStage = "waiting" | "ready" | "opening" | "celebrating" | "revealed";

interface CelebrationEffects3DProps {
  stage: RevealStage;
  tier: 1 | 2;
}

interface BalloonData {
  x0: number;
  y: number;
  z: number;
  scale: number;
  fallSpeed: number;
  swayFreq: number;
  swayAmp: number;
  phase: number;
  rotSpeedY: number;
  rotTilt: number;
  colorIndex: number;
  targetFloorY: number;
}

interface ConfettiData {
  x: number;
  y: number;
  z: number;
  vy: number;
  vx: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  scale: number;
  phase: number;
}

interface MoteData {
  radius: number;
  angle: number;
  y: number;
  speed: number;
  riseSpeed: number;
  scale: number;
  phase: number;
}

function createSeededRandom(seedInit: number): () => number {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Custom photorealistic 3D balloons descending with organic air drag +
 * GPU-instanced golden dust motes & metallic confetti ribbons.
 */
export function CelebrationEffects3D({ stage, tier }: CelebrationEffects3DProps) {
  const balloonCount = tier === 2 ? 22 : 12;
  const confettiCount = tier === 2 ? 68 : 34;
  const moteCount = tier === 2 ? 56 : 26;

  const balloonGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const confettiRef = useRef<THREE.InstancedMesh | null>(null);
  const motesRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const celebrationClockRef = useRef(0);

  // Realistic teardrop balloon silhouette via LatheGeometry (with tied neck collar)
  const { balloonGeometry, stringGeometry, balloonMaterials } = useMemo(() => {
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -0.44),
      new THREE.Vector2(0.036, -0.42),
      new THREE.Vector2(0.02, -0.37),
      new THREE.Vector2(0.07, -0.31),
      new THREE.Vector2(0.18, -0.19),
      new THREE.Vector2(0.28, -0.02),
      new THREE.Vector2(0.32, 0.14),
      new THREE.Vector2(0.285, 0.29),
      new THREE.Vector2(0.19, 0.39),
      new THREE.Vector2(0.08, 0.435),
      new THREE.Vector2(0.0, 0.445),
    ];
    const bGeo = new THREE.LatheGeometry(profile, tier === 2 ? 22 : 16);
    bGeo.computeVertexNormals();

    // Subtle curled ribbon string below balloon knot
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.44, 0),
      new THREE.Vector3(0.03, -0.62, 0.02),
      new THREE.Vector3(-0.025, -0.82, -0.02),
      new THREE.Vector3(0.02, -1.04, 0.015),
    ]);
    const sGeo = new THREE.TubeGeometry(tailCurve, 12, 0.005, 5, false);

    // Palette-matched satin & brushed metallic balloon materials
    const mats = [
      // Deep wine satin
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#8C2639"),
        roughness: 0.28,
        metalness: 0.08,
        clearcoat: 0.55,
        clearcoatRoughness: 0.22,
      }),
      // Deep emerald satin
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#134B3C"),
        roughness: 0.3,
        metalness: 0.1,
        clearcoat: 0.48,
        clearcoatRoughness: 0.24,
      }),
      // Brushed champagne metallic
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#DFC186"),
        roughness: 0.24,
        metalness: 0.72,
        clearcoat: 0.35,
        clearcoatRoughness: 0.2,
      }),
      // Warm cotton pearl off-white
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#F5EFE6"),
        roughness: 0.34,
        metalness: 0.06,
        clearcoat: 0.42,
        clearcoatRoughness: 0.28,
      }),
    ];

    return {
      balloonGeometry: bGeo,
      stringGeometry: sGeo,
      balloonMaterials: mats,
    };
  }, [tier]);

  const stringMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#D4B477"),
        roughness: 0.45,
        metalness: 0.55,
        transparent: true,
        opacity: 0.65,
      }),
    []
  );

  useEffect(() => {
    return () => {
      balloonGeometry.dispose();
      stringGeometry.dispose();
      balloonMaterials.forEach((m) => m.dispose());
      stringMaterial.dispose();
    };
  }, [balloonGeometry, stringGeometry, balloonMaterials, stringMaterial]);

  // Deterministic initial spawns arranged to visibly cascade from top on BOTH portrait mobile and desktop
  const balloons = useMemo<BalloonData[]>(() => {
    const rand = createSeededRandom(20261224);
    return Array.from({ length: balloonCount }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const spread = 0.42 + rand() * 1.48;
      const x0 = i < 4 ? side * (0.28 + rand() * 0.65) : side * spread;
      const z = -2.4 + rand() * 3.1;
      return {
        x0,
        y: 2.35 + rand() * 3.8 + (i % 4) * 0.32,
        z,
        scale: 0.62 + rand() * 0.44,
        fallSpeed: 1.28 + rand() * 0.78,
        swayFreq: 0.85 + rand() * 0.85,
        swayAmp: 0.14 + rand() * 0.22,
        phase: rand() * Math.PI * 2,
        rotSpeedY: (rand() - 0.5) * 0.6,
        rotTilt: 0.09 + rand() * 0.13,
        colorIndex: i % 4,
        targetFloorY: -3.2 - rand() * 1.2,
      };
    });
  }, [balloonCount]);

  const confetti = useMemo<ConfettiData[]>(() => {
    const rand = createSeededRandom(987654);
    return Array.from({ length: confettiCount }, () => ({
      x: (rand() - 0.5) * 3.6,
      y: 2.1 + rand() * 4.4,
      z: -1.8 + rand() * 3.2,
      vy: 1.05 + rand() * 0.85,
      vx: (rand() - 0.5) * 0.22,
      rx: rand() * Math.PI * 2,
      ry: rand() * Math.PI * 2,
      rz: rand() * Math.PI * 2,
      vrx: (rand() - 0.5) * 3.4,
      vry: (rand() - 0.5) * 3.8,
      scale: 0.75 + rand() * 0.7,
      phase: rand() * Math.PI * 2,
    }));
  }, [confettiCount]);

  const motes = useMemo<MoteData[]>(() => {
    const rand = createSeededRandom(445566);
    return Array.from({ length: moteCount }, () => ({
      radius: 0.75 + rand() * 2.45,
      angle: rand() * Math.PI * 2,
      y: -1.3 + rand() * 3.5,
      speed: (0.08 + rand() * 0.16) * (rand() > 0.5 ? 1 : -1),
      riseSpeed: 0.05 + rand() * 0.12,
      scale: 0.008 + rand() * 0.013,
      phase: rand() * Math.PI * 2,
    }));
  }, [moteCount]);

  // Reset balloon & confetti positions whenever entering a fresh celebration
  useEffect(() => {
    if (stage === "opening" || stage === "ready" || stage === "waiting") {
      celebrationClockRef.current = 0;
      const rand = createSeededRandom(20261224);
      balloons.forEach((b, i) => {
        b.y = 2.35 + rand() * 3.6 + (i % 4) * 0.32;
      });
      const cRand = createSeededRandom(987654);
      confetti.forEach((c) => {
        c.y = 2.1 + cRand() * 4.2;
      });
    }
  }, [stage, balloons, confetti]);

  // Colorize confetti instances cleanly
  useEffect(() => {
    const mesh = confettiRef.current;
    if (!mesh) return;
    const palette = [
      new THREE.Color("#E7CA8E"),
      new THREE.Color("#F5EFE6"),
      new THREE.Color("#D4B477"),
      new THREE.Color("#9C2F43"),
    ];
    for (let i = 0; i < confettiCount; i++) {
      mesh.setColorAt(i, palette[i % palette.length]);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [confettiCount]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const isOpening = stage === "opening";
    const isCelebrating = stage === "celebrating" || stage === "revealed";

    // 1. Update Golden Dust Motes (InstancedMesh)
    if (motesRef.current) {
      const boost = isOpening ? 2.8 : stage === "celebrating" ? 1.7 : 1.0;
      for (let i = 0; i < moteCount; i++) {
        const m = motes[i];
        m.angle += m.speed * dt * boost;
        m.y += m.riseSpeed * dt * (isOpening ? 4.2 : 1.0);
        if (m.y > 2.6) m.y = -1.1;

        const r = isOpening ? Math.max(0.28, m.radius * 0.72) : m.radius;
        dummy.position.set(
          Math.cos(m.angle) * r,
          m.y,
          Math.sin(m.angle) * r - 0.25
        );
        const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 2.4 + m.phase);
        dummy.scale.setScalar(m.scale * twinkle * (isOpening ? 1.35 : 1.0));
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        motesRef.current.setMatrixAt(i, dummy.matrix);
      }
      motesRef.current.instanceMatrix.needsUpdate = true;
    }

    // 2. Update Descending 3D Balloons with natural air resistance
    if (isCelebrating) {
      celebrationClockRef.current += dt;
      // Gentle speed damping once the keepsake card is revealed so they become calm bokeh
      const speedFactor = stage === "revealed" ? 0.38 : 1.0;

      for (let i = 0; i < balloonCount; i++) {
        const b = balloons[i];
        const grp = balloonGroupRefs.current[i];
        if (!grp) continue;

        b.y -= b.fallSpeed * dt * speedFactor;
        if (b.y < b.targetFloorY) {
          b.y = 4.6 + (i % 4) * 0.65;
        }

        const swayX = Math.sin(elapsed * b.swayFreq + b.phase) * b.swayAmp;
        const bobZ = Math.cos(elapsed * b.swayFreq * 0.7 + b.phase) * 0.08;
        grp.visible = true;
        grp.position.set(b.x0 + swayX, b.y, b.z + bobZ);
        grp.rotation.set(
          Math.sin(elapsed * b.swayFreq * 0.8 + b.phase) * b.rotTilt,
          elapsed * b.rotSpeedY + b.phase,
          Math.cos(elapsed * b.swayFreq + b.phase) * b.rotTilt
        );
        grp.scale.setScalar(b.scale);
      }
    } else {
      for (let i = 0; i < balloonCount; i++) {
        const grp = balloonGroupRefs.current[i];
        if (grp) grp.visible = false;
      }
    }

    // 3. Update 3D Metallic Confetti Ribbons (InstancedMesh)
    if (confettiRef.current) {
      const showConfetti = isCelebrating;
      confettiRef.current.visible = showConfetti;
      if (showConfetti) {
        const speedFactor = stage === "revealed" ? 0.35 : 1.0;
        for (let i = 0; i < confettiCount; i++) {
          const c = confetti[i];
          c.y -= c.vy * dt * speedFactor;
          c.x += Math.sin(elapsed * 1.9 + c.phase) * 0.25 * dt * speedFactor + c.vx * dt;
          c.rx += c.vrx * dt * speedFactor;
          c.ry += c.vry * dt * speedFactor;
          if (c.y < -2.9) {
            c.y = 4.2 + (i % 6) * 0.45;
          }

          dummy.position.set(c.x, c.y, c.z);
          dummy.rotation.set(c.rx, c.ry, c.rz);
          dummy.scale.set(0.065 * c.scale, 0.028 * c.scale, 0.008);
          dummy.updateMatrix();
          confettiRef.current.setMatrixAt(i, dummy.matrix);
        }
        confettiRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      {/* Delicate Golden Stardust Motes */}
      <instancedMesh ref={motesRef} args={[undefined, undefined, moteCount]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial
          color="#F5DC9F"
          transparent
          opacity={0.72}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Descending Sculptural 3D Balloons */}
      <group>
        {balloons.map((b, idx) => (
          <group
            key={`balloon-${idx}`}
            ref={(el) => {
              balloonGroupRefs.current[idx] = el;
            }}
            visible={false}
          >
            <mesh
              geometry={balloonGeometry}
              material={balloonMaterials[b.colorIndex]}
            />
            <mesh geometry={stringGeometry} material={stringMaterial} />
          </group>
        ))}
      </group>

      {/* 3D Metallic Confetti */}
      <instancedMesh
        ref={confettiRef}
        args={[undefined, undefined, confettiCount]}
        visible={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          roughness={0.28}
          metalness={0.78}
          envMapIntensity={1.4}
        />
      </instancedMesh>
    </group>
  );
}
