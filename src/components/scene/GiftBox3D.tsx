"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";
import { createAtelierProceduralTextures } from "./procedural-textures";

export interface GiftBoxRefs {
  rootRef: React.RefObject<THREE.Group | null>;
  lidPivotRef: React.RefObject<THREE.Group | null>;
  bowGroupRef: React.RefObject<THREE.Group | null>;
  innerLightRef: React.RefObject<THREE.PointLight | null>;
  glowConeRef: React.RefObject<THREE.Mesh | null>;
  seamGlowRef: React.RefObject<THREE.Mesh | null>;
}

interface GiftBox3DProps {
  refs: GiftBoxRefs;
  enableShadows: boolean;
}

/**
 * Procedural luxury Christmas Atelier gift box:
 * - Chamfered beveled geometry (RoundedBox) with heavyweight matte emerald cotton paper PBR
 * - Recessed lined inner cavity so opening reveals authentic material depth
 * - Detached beveled lid pivoted at the rear hinge edge for weighted physics
 * - Sculpted multi-loop grosgrain champagne silk bow built from extruded CatmullRom curves
 * - Subtle golden seam glow & volumetric interior beam controlled by GSAP timeline
 */
export function GiftBox3D({ refs, enableShadows }: GiftBox3DProps) {
  const textures = useMemo(() => createAtelierProceduralTextures(), []);

  useEffect(() => {
    return () => {
      textures.dispose();
    };
  }, [textures]);

  const { bowGeometries, tailGeometries } = useMemo(() => {
    const createLoop = (angleY: number, scaleX: number, liftY: number) => {
      const pts = [
        new THREE.Vector3(0, 0.03, 0),
        new THREE.Vector3(0.24 * scaleX, 0.34 * liftY, 0.09),
        new THREE.Vector3(0.56 * scaleX, 0.25 * liftY, 0.04),
        new THREE.Vector3(0.45 * scaleX, 0.04, -0.05),
        new THREE.Vector3(0.14 * scaleX, 0.01, -0.02),
        new THREE.Vector3(0, 0.03, 0),
      ];
      const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal", 0.5);
      const geom = new THREE.TubeGeometry(curve, 36, 0.072, 10, false);
      geom.scale(1, 0.52, 1.38);
      geom.rotateY(angleY);
      return geom;
    };

    const createTail = (side: 1 | -1) => {
      const pts = [
        new THREE.Vector3(0, 0.02, 0),
        new THREE.Vector3(side * 0.24, 0.05, 0.16),
        new THREE.Vector3(side * 0.48, -0.02, 0.36),
        new THREE.Vector3(side * 0.66, -0.1, 0.52),
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      const geom = new THREE.TubeGeometry(curve, 24, 0.052, 8, false);
      geom.scale(1, 0.24, 1.25);
      return geom;
    };

    return {
      bowGeometries: [
        createLoop(0.28, 1.0, 1.05),
        createLoop(Math.PI - 0.28, 1.0, 1.05),
        createLoop(-0.52, 0.84, 0.85),
        createLoop(Math.PI + 0.52, 0.84, 0.85),
      ],
      tailGeometries: [createTail(1), createTail(-1)],
    };
  }, []);

  useEffect(() => {
    return () => {
      bowGeometries.forEach((g) => g.dispose());
      tailGeometries.forEach((g) => g.dispose());
    };
  }, [bowGeometries, tailGeometries]);

  const emeraldPaperMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#14493B"),
        roughness: 0.84,
        metalness: 0.04,
        sheen: 0.45,
        sheenRoughness: 0.68,
        sheenColor: new THREE.Color("#2A725E"),
        bumpMap: textures.paperBump,
        bumpScale: 0.012,
        roughnessMap: textures.paperRoughness,
      }),
    [textures]
  );

  const emeraldLidMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#185343"),
        roughness: 0.8,
        metalness: 0.05,
        sheen: 0.5,
        sheenRoughness: 0.64,
        sheenColor: new THREE.Color("#31826B"),
        bumpMap: textures.paperBump,
        bumpScale: 0.012,
        roughnessMap: textures.paperRoughness,
      }),
    [textures]
  );

  const champagneSilkMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#E1C48A"),
        roughness: 0.34,
        metalness: 0.55,
        sheen: 0.68,
        sheenRoughness: 0.36,
        sheenColor: new THREE.Color("#FAF0D6"),
        bumpMap: textures.ribbonBump,
        bumpScale: 0.014,
        roughnessMap: textures.ribbonRoughness,
      }),
    [textures]
  );

  const innerGoldLiningMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#C9A663"),
        roughness: 0.42,
        metalness: 0.62,
        emissive: new THREE.Color("#F2C97D"),
        emissiveIntensity: 0.15,
      }),
    []
  );

  const volumetricBeamMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color("#F8DDA0") },
          uOpacity: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalDir;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vNormalDir = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - worldPos.xyz);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          varying vec3 vNormalDir;
          varying vec3 vViewDir;
          void main() {
            // Smooth vertical feathering (bright inside cavity, fades cleanly to 0 at top)
            float verticalFade = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - vUv.y, 2.35);
            // Soft Fresnel edge falloff eliminating any hard geometric silhouette
            float facing = abs(dot(normalize(vNormalDir), normalize(vViewDir)));
            float edgeSoftness = pow(facing, 1.85);
            float alpha = verticalFade * edgeSoftness * uOpacity;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      }),
    []
  );

  useEffect(() => {
    return () => {
      emeraldPaperMat.dispose();
      emeraldLidMat.dispose();
      champagneSilkMat.dispose();
      innerGoldLiningMat.dispose();
      volumetricBeamMat.dispose();
    };
  }, [emeraldPaperMat, emeraldLidMat, champagneSilkMat, innerGoldLiningMat, volumetricBeamMat]);

  return (
    <group ref={refs.rootRef} position={[0, -0.08, 0]} rotation={[0.18, -0.52, 0]}>
      {/* === BASE BOX WITH RECESSED HOLLOW WALLS === */}
      <group position={[0, 0, 0]}>
        {/* Bottom slab */}
        <RoundedBox
          args={[1.56, 0.14, 1.56]}
          radius={0.04}
          smoothness={4}
          position={[0, -0.52, 0]}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
          material={emeraldPaperMat}
        />
        {/* Four thick walls creating a true physical hollow interior */}
        <RoundedBox
          args={[1.56, 1.12, 0.12]}
          radius={0.03}
          smoothness={4}
          position={[0, -0.02, 0.72]}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
          material={emeraldPaperMat}
        />
        <RoundedBox
          args={[1.56, 1.12, 0.12]}
          radius={0.03}
          smoothness={4}
          position={[0, -0.02, -0.72]}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
          material={emeraldPaperMat}
        />
        <RoundedBox
          args={[0.12, 1.12, 1.44]}
          radius={0.03}
          smoothness={4}
          position={[-0.72, -0.02, 0]}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
          material={emeraldPaperMat}
        />
        <RoundedBox
          args={[0.12, 1.12, 1.44]}
          radius={0.03}
          smoothness={4}
          position={[0.72, -0.02, 0]}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
          material={emeraldPaperMat}
        />

        {/* Subtle golden foil floor inside the box */}
        <mesh position={[0, -0.43, 0]} rotation={[-Math.PI / 2, 0, 0]} material={innerGoldLiningMat}>
          <planeGeometry args={[1.34, 1.34]} />
        </mesh>

        {/* Vertical champagne grosgrain ribbons mounted cleanly on the 4 exterior faces */}
        <RoundedBox
          args={[0.21, 1.18, 0.032]}
          radius={0.012}
          smoothness={3}
          position={[0, -0.02, 0.785]}
          castShadow={enableShadows}
          material={champagneSilkMat}
        />
        <RoundedBox
          args={[0.21, 1.18, 0.032]}
          radius={0.012}
          smoothness={3}
          position={[0, -0.02, -0.785]}
          castShadow={enableShadows}
          material={champagneSilkMat}
        />
        <RoundedBox
          args={[0.032, 1.18, 0.21]}
          radius={0.012}
          smoothness={3}
          position={[0.785, -0.02, 0]}
          castShadow={enableShadows}
          material={champagneSilkMat}
        />
        <RoundedBox
          args={[0.032, 1.18, 0.21]}
          radius={0.012}
          smoothness={3}
          position={[-0.785, -0.02, 0]}
          castShadow={enableShadows}
          material={champagneSilkMat}
        />

        {/* Anticipation golden light strip glowing at the lid seam */}
        <mesh ref={refs.seamGlowRef} position={[0, 0.535, 0]} scale={[1, 1, 1]}>
          <boxGeometry args={[1.59, 0.055, 1.59]} />
          <meshBasicMaterial
            color="#F9E0A4"
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Warm Interior Point Light (blooms during Scene 03) */}
        <pointLight
          ref={refs.innerLightRef}
          position={[0, 0.28, 0]}
          color="#FFD993"
          intensity={0}
          distance={6.8}
          decay={1.8}
        />

        {/* Custom GLSL feathered volumetric light cone rising from open box (zero hard edges) */}
        <mesh
          ref={refs.glowConeRef}
          position={[0, 1.48, 0]}
          scale={[0.7, 0.25, 0.7]}
          material={volumetricBeamMat}
        >
          <cylinderGeometry args={[1.65, 0.52, 2.9, 32, 1, true]} />
        </mesh>
      </group>

      {/* === DETACHED LID GROUP (PIVOTED AT REAR HINGE EDGE) === */}
      <group ref={refs.lidPivotRef} position={[0, 0.54, -0.82]} rotation={[0, 0, 0]}>
        <group position={[0, 0.14, 0.82]}>
          {/* Chamfered lid shell */}
          <RoundedBox
            args={[1.66, 0.28, 1.66]}
            radius={0.042}
            smoothness={4}
            castShadow={enableShadows}
            receiveShadow={enableShadows}
            material={emeraldLidMat}
          />

          {/* Fine brushed gold foil edge inlay on lid perimeter */}
          <RoundedBox
            args={[1.672, 0.026, 1.672]}
            radius={0.01}
            smoothness={2}
            position={[0, -0.115, 0]}
            material={champagneSilkMat}
          />

          {/* Crossed grosgrain silk ribbons across lid */}
          <RoundedBox
            args={[0.215, 0.305, 1.69]}
            radius={0.015}
            smoothness={3}
            castShadow={enableShadows}
            material={champagneSilkMat}
          />
          <RoundedBox
            args={[1.69, 0.305, 0.215]}
            radius={0.015}
            smoothness={3}
            castShadow={enableShadows}
            material={champagneSilkMat}
          />

          {/* === SCULPTED GROSGRAIN SILK BOW === */}
          <group ref={refs.bowGroupRef} position={[0, 0.155, 0]}>
            {bowGeometries.map((geom, idx) => (
              <mesh
                key={`loop-${idx}`}
                geometry={geom}
                material={champagneSilkMat}
                castShadow={enableShadows}
              />
            ))}
            {tailGeometries.map((geom, idx) => (
              <mesh
                key={`tail-${idx}`}
                geometry={geom}
                material={champagneSilkMat}
                castShadow={enableShadows}
              />
            ))}
            {/* Silk knot center cushion */}
            <RoundedBox
              args={[0.2, 0.13, 0.2]}
              radius={0.055}
              smoothness={4}
              position={[0, 0.04, 0]}
              material={champagneSilkMat}
              castShadow={enableShadows}
            />
          </group>
        </group>
      </group>
    </group>
  );
}
