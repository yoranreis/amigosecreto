"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createAtelierProceduralTextures } from "./procedural-textures";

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
  vx: number;
  vy: number;
  vz: number;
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
 * Assertive 3D Celebration System:
 * - Soft radial-glow golden bokeh sprites (no hard white pixel spheres)
 * - Explosive fountain confetti bursting UP out of the opened box cavity with realistic gravity arc
 * - Briskly cascading sculptural 3D satin balloons (wine, emerald, champagne gold, pearl ivory)
 */
export function CelebrationEffects3D({ stage, tier }: CelebrationEffects3DProps) {
  const balloonCount = tier === 2 ? 22 : 14;
  const confettiCount = tier === 2 ? 95 : 48;
  const moteCount = tier === 2 ? 52 : 28;

  const textures = useMemo(() => createAtelierProceduralTextures(), []);
  useEffect(() => () => textures.dispose(), [textures]);

  const balloonGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const confettiRef = useRef<THREE.InstancedMesh | null>(null);
  const motesRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const celebrationTimeRef = useRef(0);

  const { balloonGeometry, stringGeometry, balloonMaterials } = useMemo(() => {
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -0.44),
      new THREE.Vector2(0.036, -0.42),
      new THREE.Vector2(0.02, -0.37),
      new THREE.Vector2(0.072, -0.31),
      new THREE.Vector2(0.185, -0.19),
      new THREE.Vector2(0.285, -0.02),
      new THREE.Vector2(0.325, 0.14),
      new THREE.Vector2(0.29, 0.29),
      new THREE.Vector2(0.195, 0.39),
      new THREE.Vector2(0.082, 0.435),
      new THREE.Vector2(0.0, 0.445),
    ];
    const bGeo = new THREE.LatheGeometry(profile, tier === 2 ? 24 : 18);
    bGeo.computeVertexNormals();

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.44, 0),
      new THREE.Vector3(0.032, -0.62, 0.02),
      new THREE.Vector3(-0.028, -0.82, -0.02),
      new THREE.Vector3(0.02, -1.04, 0.015),
    ]);
    const sGeo = new THREE.TubeGeometry(tailCurve, 12, 0.0055, 5, false);

    const mats = [
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#94243B"),
        roughness: 0.24,
        metalness: 0.08,
        clearcoat: 0.65,
        clearcoatRoughness: 0.18,
      }),
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#145241"),
        roughness: 0.26,
        metalness: 0.1,
        clearcoat: 0.58,
        clearcoatRoughness: 0.2,
      }),
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#E8CA88"),
        roughness: 0.2,
        metalness: 0.78,
        clearcoat: 0.4,
        clearcoatRoughness: 0.16,
      }),
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#F7F1E7"),
        roughness: 0.3,
        metalness: 0.06,
        clearcoat: 0.48,
        clearcoatRoughness: 0.22,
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
        color: new THREE.Color("#E2C382"),
        roughness: 0.4,
        metalness: 0.6,
        transparent: true,
        opacity: 0.72,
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

  const balloons = useMemo<BalloonData[]>(() => {
    const rand = createSeededRandom(20261225);
    return Array.from({ length: balloonCount }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const spread = 0.55 + rand() * 1.45;
      const x0 = i < 4 ? side * (0.45 + rand() * 0.65) : side * spread;
      const z = -2.3 + rand() * 2.9;
      return {
        x0,
        y: 1.95 + rand() * 3.1 + (i % 4) * 0.28,
        z,
        scale: 0.64 + rand() * 0.44,
        fallSpeed: 2.15 + rand() * 1.15,
        swayFreq: 0.95 + rand() * 0.85,
        swayAmp: 0.16 + rand() * 0.22,
        phase: rand() * Math.PI * 2,
        rotSpeedY: (rand() - 0.5) * 0.75,
        rotTilt: 0.1 + rand() * 0.13,
        colorIndex: i % 4,
        targetFloorY: -3.2 - rand() * 1.2,
      };
    });
  }, [balloonCount]);

  // Fountain confetti initialized right inside the open gift box!
  const confetti = useMemo<ConfettiData[]>(() => {
    const rand = createSeededRandom(778899);
    return Array.from({ length: confettiCount }, () => {
      const angle = rand() * Math.PI * 2;
      const radialSpeed = 0.55 + rand() * 2.15;
      return {
        x: (rand() - 0.5) * 0.6,
        y: 0.25 + rand() * 0.35,
        z: (rand() - 0.5) * 0.6,
        vx: Math.cos(angle) * radialSpeed,
        vy: 3.8 + rand() * 3.4,
        vz: Math.sin(angle) * radialSpeed,
        rx: rand() * Math.PI * 2,
        ry: rand() * Math.PI * 2,
        rz: rand() * Math.PI * 2,
        vrx: (rand() - 0.5) * 8.5,
        vry: (rand() - 0.5) * 9.5,
        scale: 0.75 + rand() * 0.75,
        phase: rand() * Math.PI * 2,
      };
    });
  }, [confettiCount]);

  const motes = useMemo<MoteData[]>(() => {
    const rand = createSeededRandom(445566);
    return Array.from({ length: moteCount }, () => ({
      radius: 0.8 + rand() * 2.5,
      angle: rand() * Math.PI * 2,
      y: -1.3 + rand() * 3.6,
      speed: (0.09 + rand() * 0.16) * (rand() > 0.5 ? 1 : -1),
      riseSpeed: 0.06 + rand() * 0.14,
      scale: 0.08 + rand() * 0.11,
      phase: rand() * Math.PI * 2,
    }));
  }, [moteCount]);

  // Reset fountain burst & balloons whenever starting a fresh opening
  useEffect(() => {
    if (stage === "opening" || stage === "ready" || stage === "waiting") {
      celebrationTimeRef.current = 0;
      const bRand = createSeededRandom(20261225);
      balloons.forEach((b, i) => {
        b.y = 1.95 + bRand() * 3.1 + (i % 4) * 0.28;
      });
      const cRand = createSeededRandom(778899);
      confetti.forEach((c) => {
        const angle = cRand() * Math.PI * 2;
        const radialSpeed = 0.55 + cRand() * 2.15;
        c.x = (cRand() - 0.5) * 0.6;
        c.y = 0.25 + cRand() * 0.35;
        c.z = (cRand() - 0.5) * 0.6;
        c.vx = Math.cos(angle) * radialSpeed;
        c.vy = 3.8 + cRand() * 3.4;
        c.vz = Math.sin(angle) * radialSpeed;
      });
    }
  }, [stage, balloons, confetti]);

  useEffect(() => {
    const mesh = confettiRef.current;
    if (!mesh) return;
    const palette = [
      new THREE.Color("#F2D796"),
      new THREE.Color("#FBF5E9"),
      new THREE.Color("#D8B46C"),
      new THREE.Color("#A62B43"),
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

    // 1. Soft Golden Bokeh Stardust (billboarded planes facing camera)
    if (motesRef.current) {
      const boost = isOpening ? 3.2 : stage === "celebrating" ? 1.8 : 1.0;
      for (let i = 0; i < moteCount; i++) {
        const m = motes[i];
        m.angle += m.speed * dt * boost;
        m.y += m.riseSpeed * dt * (isOpening ? 4.8 : 1.0);
        if (m.y > 2.8) m.y = -1.2;

        const r = isOpening ? Math.max(0.32, m.radius * 0.68) : m.radius;
        dummy.position.set(
          Math.cos(m.angle) * r,
          m.y,
          Math.sin(m.angle) * r - 0.3
        );
        dummy.quaternion.copy(state.camera.quaternion);
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 2.6 + m.phase);
        dummy.scale.setScalar(m.scale * twinkle * (isOpening ? 1.3 : 1.0));
        dummy.updateMatrix();
        motesRef.current.setMatrixAt(i, dummy.matrix);
      }
      motesRef.current.instanceMatrix.needsUpdate = true;
    }

    // 2. Sculptural 3D Balloons cascading smoothly with air resistance
    if (isCelebrating) {
      celebrationTimeRef.current += dt;
      // Fast lively entrance during celebration, smoothly calming to bokeh on reveal
      const speedFactor = stage === "revealed" ? 0.28 : 1.0;

      for (let i = 0; i < balloonCount; i++) {
        const b = balloons[i];
        const grp = balloonGroupRefs.current[i];
        if (!grp) continue;

        b.y -= b.fallSpeed * dt * speedFactor;
        if (b.y < b.targetFloorY) {
          b.y = 3.8 + (i % 4) * 0.55;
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

    // 3. Fountain Confetti erupting UP from box then fluttering down gently
    if (confettiRef.current) {
      confettiRef.current.visible = isCelebrating;
      if (isCelebrating) {
        const gravity = stage === "revealed" ? 1.4 : 6.4;
        const drag = stage === "revealed" ? 0.96 : 0.985;
        for (let i = 0; i < confettiCount; i++) {
          const c = confetti[i];
          c.vy -= gravity * dt;
          if (c.vy < -1.15) c.vy = -1.15; // air terminal velocity flutter
          c.vx *= drag;
          c.vz *= drag;
          c.x += (c.vx + Math.sin(elapsed * 2.4 + c.phase) * 0.22) * dt;
          c.y += c.vy * dt;
          c.z += c.vz * dt;
          c.rx += c.vrx * dt * (stage === "revealed" ? 0.35 : 1);
          c.ry += c.vry * dt * (stage === "revealed" ? 0.35 : 1);

          if (c.y < -3.0) {
            c.y = 3.6 + (i % 6) * 0.35;
            c.vy = -0.8;
            c.vx = (Math.sin(i * 12.7) * 0.15);
          }

          dummy.position.set(c.x, c.y, c.z);
          dummy.rotation.set(c.rx, c.ry, c.rz);
          dummy.scale.set(0.075 * c.scale, 0.032 * c.scale, 0.008);
          dummy.updateMatrix();
          confettiRef.current.setMatrixAt(i, dummy.matrix);
        }
        confettiRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      {/* Soft Golden Bokeh Stardust Sprites */}
      <instancedMesh ref={motesRef} args={[undefined, undefined, moteCount]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={textures.bokehGlow}
          transparent
          opacity={0.78}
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

      {/* 3D Metallic Fountain Confetti */}
      <instancedMesh
        ref={confettiRef}
        args={[undefined, undefined, confettiCount]}
        visible={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          roughness={0.22}
          metalness={0.85}
          envMapIntensity={1.6}
        />
      </instancedMesh>
    </group>
  );
}
