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
  risingCardRef: React.RefObject<THREE.Group | null>;
}

interface GiftBox3DProps {
  refs: GiftBoxRefs;
  enableShadows: boolean;
}

/**
 * Builds a true thin, wide sculpted satin ribbon strip (NOT a puffy tube)
 * along a 3D Catmull-Rom curve with pinched waist tapering near the center knot.
 */
function buildFlatRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  maxWidth: number,
  thickness: number,
  pinchEnds: boolean,
  notchTip = false
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const profilePts = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ];

  const v = new THREE.Vector3();
  const upRef = new THREE.Vector3(0, 1, 0);
  const sideDir = new THREE.Vector3();
  const normalDir = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tangent = frames.tangents[i];

    // Stable ribbon side vector aligned with horizontal breadth
    sideDir.crossVectors(tangent, upRef);
    if (sideDir.lengthSq() < 0.001) {
      sideDir.set(1, 0, 0);
    } else {
      sideDir.normalize();
    }
    normalDir.crossVectors(sideDir, tangent).normalize();

    // Pinch width near knot (t≈0 or t≈1) for authentic couture folded bow waist
    let widthFactor = 1;
    if (pinchEnds) {
      widthFactor = 0.28 + 0.72 * Math.sin(t * Math.PI);
    } else {
      widthFactor = 0.42 + 0.58 * Math.min(1, t * 2.2);
    }

    // Subtle swallowtail V-notch taper at very tip of draped tails
    const w = maxWidth * widthFactor;
    const tipPull = notchTip && i === segments ? -0.05 : 0;

    for (let k = 0; k < 4; k++) {
      const [px, py] = profilePts[k];
      v.copy(p)
        .addScaledVector(sideDir, px * w)
        .addScaledVector(normalDir, py * thickness)
        .addScaledVector(tangent, tipPull * (1 - Math.abs(px) * 1.4));
      positions.push(v.x, v.y, v.z);
      uvs.push(k === 0 || k === 3 ? 0 : 1, t * 2);
    }
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kNext = (k + 1) % 4;
      indices.push(a + k, b + k, b + kNext);
      indices.push(a + k, b + kNext, a + kNext);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Redesigned Haute-Couture Christmas Atelier 3D Gift Box:
 * - Matte deep emerald velvet-cotton body with brushed gold plinth & lid trim
 * - Double-layered deep-wine velvet + brushed champagne-gold satin exterior ribbons
 * - Embossed brushed-gold wax-seal medallion centered at the front ribbon seam
 * - Sculpted 6-loop flat satin couture bow with draped swallowtail tails
 * - 100% warm champagne-gold lined hollow interior (glows molten gold, never green)
 * - 3D embossed keepsake card physically rising from inside on opening
 */
export function GiftBox3D({ refs, enableShadows }: GiftBox3DProps) {
  const textures = useMemo(() => createAtelierProceduralTextures(), []);

  useEffect(() => {
    return () => textures.dispose();
  }, [textures]);

  const { bowLoops, bowTails } = useMemo(() => {
    const makeLoop = (angleY: number, reach: number, height: number, width: number) => {
      const curve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(0, 0.02, 0),
          new THREE.Vector3(0.22 * reach, 0.34 * height, 0.06),
          new THREE.Vector3(0.58 * reach, 0.36 * height, 0.02),
          new THREE.Vector3(0.68 * reach, 0.14 * height, -0.02),
          new THREE.Vector3(0.42 * reach, 0.02, -0.03),
          new THREE.Vector3(0, 0.02, 0),
        ],
        false,
        "centripetal",
        0.5
      );
      const geom = buildFlatRibbonGeometry(curve, 44, width, 0.015, true, false);
      geom.rotateY(angleY);
      return geom;
    };

    const makeTail = (side: 1 | -1) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.03, 0.02),
        new THREE.Vector3(side * 0.22, 0.05, 0.26),
        new THREE.Vector3(side * 0.38, -0.01, 0.56),
        new THREE.Vector3(side * 0.44, -0.14, 0.8),
      ]);
      return buildFlatRibbonGeometry(curve, 28, 0.21, 0.013, false, true);
    };

    return {
      bowLoops: [
        // 4 primary wide couture loops (proportioned cleanly for mobile & desktop)
        makeLoop(0.32, 0.96, 0.86, 0.23),
        makeLoop(Math.PI - 0.32, 0.96, 0.86, 0.23),
        makeLoop(-0.56, 0.86, 0.72, 0.21),
        makeLoop(Math.PI + 0.56, 0.86, 0.72, 0.21),
        // 2 sculpted upper rosette inner loops
        makeLoop(0.05, 0.56, 0.94, 0.17),
        makeLoop(Math.PI - 0.05, 0.56, 0.94, 0.17),
      ],
      bowTails: [makeTail(1), makeTail(-1)],
    };
  }, []);

  useEffect(() => {
    return () => {
      bowLoops.forEach((g) => g.dispose());
      bowTails.forEach((g) => g.dispose());
    };
  }, [bowLoops, bowTails]);

  const materials = useMemo(() => {
    const emeraldVelvet = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#114436"),
      roughness: 0.8,
      metalness: 0.04,
      sheen: 0.65,
      sheenRoughness: 0.58,
      sheenColor: new THREE.Color("#2D7B65"),
      bumpMap: textures.paperBump,
      bumpScale: 0.014,
      roughnessMap: textures.paperRoughness,
    });

    const emeraldLid = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#144D3D"),
      roughness: 0.76,
      metalness: 0.05,
      sheen: 0.72,
      sheenRoughness: 0.54,
      sheenColor: new THREE.Color("#368E75"),
      bumpMap: textures.paperBump,
      bumpScale: 0.014,
      roughnessMap: textures.paperRoughness,
    });

    const wineUnderRibbon = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#7E1F33"),
      roughness: 0.66,
      metalness: 0.08,
      sheen: 0.6,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color("#B43B54"),
    });

    const champagneGoldSilk = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#E8CA8A"),
      roughness: 0.24,
      metalness: 0.76,
      sheen: 0.75,
      sheenRoughness: 0.3,
      sheenColor: new THREE.Color("#FFF4D6"),
      bumpMap: textures.ribbonBump,
      bumpScale: 0.015,
      roughnessMap: textures.ribbonRoughness,
      side: THREE.DoubleSide,
    });

    const brushedGoldMetal = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#E5C47C"),
      roughness: 0.22,
      metalness: 0.88,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
    });

    // Warm satin gold lining across ALL 4 inner walls + floor -> pure molten champagne glow!
    const innerGoldSatin = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#DFB970"),
      roughness: 0.34,
      metalness: 0.64,
      emissive: new THREE.Color("#F4CA76"),
      emissiveIntensity: 0.22,
    });

    const cottonCardMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#F9F4EA"),
      roughness: 0.72,
      metalness: 0.02,
      emissive: new THREE.Color("#FFF1D0"),
      emissiveIntensity: 0.16,
    });

    const volumetricBeamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color("#FCE09F") },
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
          float verticalFade = smoothstep(0.0, 0.15, vUv.y) * pow(1.0 - vUv.y, 2.35);
          float facing = abs(dot(normalize(vNormalDir), normalize(vViewDir)));
          float edgeSoftness = pow(facing, 1.9);
          gl_FragColor = vec4(uColor, verticalFade * edgeSoftness * uOpacity);
        }
      `,
    });

    return {
      emeraldVelvet,
      emeraldLid,
      wineUnderRibbon,
      champagneGoldSilk,
      brushedGoldMetal,
      innerGoldSatin,
      cottonCardMat,
      volumetricBeamMat,
    };
  }, [textures]);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  return (
    <group ref={refs.rootRef} position={[0, -0.06, 0]} rotation={[0.19, -0.46, 0]}>
      {/* === BASE BOX WITH HOLLOW GOLD-LINED INTERIOR === */}
      <group>
        {/* Brushed gold plinth trim at bottom edge */}
        <RoundedBox
          args={[1.6, 0.05, 1.6]}
          radius={0.015}
          smoothness={3}
          position={[0, -0.575, 0]}
          castShadow={enableShadows}
          material={materials.brushedGoldMetal}
        />

        {/* Solid bottom slab */}
        <RoundedBox
          args={[1.56, 0.14, 1.56]}
          radius={0.04}
          smoothness={4}
          position={[0, -0.5, 0]}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
          material={materials.emeraldVelvet}
        />

        {/* Four outer emerald velvet walls */}
        <RoundedBox
          args={[1.56, 1.12, 0.11]}
          radius={0.032}
          smoothness={4}
          position={[0, 0.0, 0.725]}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
          material={materials.emeraldVelvet}
        />
        <RoundedBox
          args={[1.56, 1.12, 0.11]}
          radius={0.032}
          smoothness={4}
          position={[0, 0.0, -0.725]}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
          material={materials.emeraldVelvet}
        />
        <RoundedBox
          args={[0.11, 1.12, 1.44]}
          radius={0.032}
          smoothness={4}
          position={[-0.725, 0.0, 0]}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
          material={materials.emeraldVelvet}
        />
        <RoundedBox
          args={[0.11, 1.12, 1.44]}
          radius={0.032}
          smoothness={4}
          position={[0.725, 0.0, 0]}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
          material={materials.emeraldVelvet}
        />

        {/* Full Warm Champagne-Gold Interior Cavity Lining (floor + all 4 inner walls) */}
        <mesh position={[0, -0.42, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.innerGoldSatin}>
          <planeGeometry args={[1.34, 1.34]} />
        </mesh>
        <mesh position={[0, 0.03, -0.665]} material={materials.innerGoldSatin}>
          <planeGeometry args={[1.34, 0.96]} />
        </mesh>
        <mesh position={[0, 0.03, 0.665]} rotation={[0, Math.PI, 0]} material={materials.innerGoldSatin}>
          <planeGeometry args={[1.34, 0.96]} />
        </mesh>
        <mesh position={[-0.665, 0.03, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.innerGoldSatin}>
          <planeGeometry args={[1.34, 0.96]} />
        </mesh>
        <mesh position={[0.665, 0.03, 0]} rotation={[0, -Math.PI / 2, 0]} material={materials.innerGoldSatin}>
          <planeGeometry args={[1.34, 0.96]} />
        </mesh>

        {/* Double-Layered Couture Exterior Ribbons (Wine Velvet Base + Champagne Gold Satin Top) */}
        {[
          { pos: [0, 0, 0.785] as [number, number, number], size: [0.27, 1.15, 0.022] as [number, number, number], topSize: [0.185, 1.16, 0.032] as [number, number, number] },
          { pos: [0, 0, -0.785] as [number, number, number], size: [0.27, 1.15, 0.022] as [number, number, number], topSize: [0.185, 1.16, 0.032] as [number, number, number] },
          { pos: [0.785, 0, 0] as [number, number, number], size: [0.022, 1.15, 0.27] as [number, number, number], topSize: [0.032, 1.16, 0.185] as [number, number, number] },
          { pos: [-0.785, 0, 0] as [number, number, number], size: [0.022, 1.15, 0.27] as [number, number, number], topSize: [0.032, 1.16, 0.185] as [number, number, number] },
        ].map((r, i) => (
          <group key={`ext-rib-${i}`} position={r.pos}>
            <RoundedBox args={r.size} radius={0.008} smoothness={2} material={materials.wineUnderRibbon} />
            <RoundedBox args={r.topSize} radius={0.01} smoothness={3} castShadow={enableShadows} material={materials.champagneGoldSilk} />
          </group>
        ))}

        {/* Sculpted Brushed-Gold Wax Seal Medallion flush on Front Center Ribbon */}
        <group position={[0, 0.22, 0.815]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh material={materials.brushedGoldMetal} castShadow={enableShadows}>
            <cylinderGeometry args={[0.175, 0.185, 0.03, 32]} />
          </mesh>
          {/* Flush raised coin rim (rotated into XZ plane to match cylinder face) */}
          <mesh
            position={[0, 0.014, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            material={materials.brushedGoldMetal}
          >
            <torusGeometry args={[0.148, 0.017, 12, 32]} />
          </mesh>
          {/* Embossed inner diamond star seal */}
          <mesh
            position={[0, 0.018, 0]}
            rotation={[0, Math.PI / 4, 0]}
            material={materials.champagneGoldSilk}
          >
            <boxGeometry args={[0.115, 0.014, 0.115]} />
          </mesh>
        </group>

        {/* Rising 3D Cotton & Gold Keepsake Card inside cavity */}
        <group ref={refs.risingCardRef} position={[0, -0.14, 0]} scale={[0.55, 0.55, 0.55]} visible={false}>
          <RoundedBox args={[0.88, 1.06, 0.032]} radius={0.02} smoothness={3} material={materials.cottonCardMat} />
          <RoundedBox args={[0.78, 0.96, 0.038]} radius={0.015} smoothness={2} material={materials.brushedGoldMetal} />
          <RoundedBox args={[0.74, 0.92, 0.042]} radius={0.012} smoothness={2} material={materials.cottonCardMat} />
        </group>

        {/* Anticipation Golden Seam Light */}
        <mesh ref={refs.seamGlowRef} position={[0, 0.555, 0]}>
          <boxGeometry args={[1.6, 0.06, 1.6]} />
          <meshBasicMaterial
            color="#FFE8AE"
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Molten Champagne Interior Point Light */}
        <pointLight
          ref={refs.innerLightRef}
          position={[0, 0.24, 0]}
          color="#FFE19C"
          intensity={0}
          distance={7.5}
          decay={1.7}
        />

        {/* Feathered GLSL Volumetric Beam starting cleanly above open box rim (zero wall clip) */}
        <mesh
          ref={refs.glowConeRef}
          position={[0, 1.88, 0]}
          scale={[0.7, 0.25, 0.7]}
          material={materials.volumetricBeamMat}
        >
          <cylinderGeometry args={[1.55, 0.44, 2.6, 32, 1, true]} />
        </mesh>
      </group>

      {/* === DETACHED BEVELED LID WITH COUTURE FLAT-RIBBON BOW === */}
      <group ref={refs.lidPivotRef} position={[0, 0.56, -0.83]} rotation={[0, 0, 0]}>
        <group position={[0, 0.14, 0.83]}>
          <RoundedBox
            args={[1.68, 0.29, 1.68]}
            radius={0.042}
            smoothness={4}
            castShadow={enableShadows}
            receiveShadow={enableShadows}
            material={materials.emeraldLid}
          />

          {/* Brushed gold hairline rim along bottom edge of lid */}
          <RoundedBox
            args={[1.696, 0.028, 1.696]}
            radius={0.01}
            smoothness={2}
            position={[0, -0.12, 0]}
            material={materials.brushedGoldMetal}
          />

          {/* Crossed Double-Layer Lid Ribbons */}
          <RoundedBox args={[0.27, 0.302, 1.7]} radius={0.01} smoothness={2} material={materials.wineUnderRibbon} />
          <RoundedBox args={[1.7, 0.302, 0.27]} radius={0.01} smoothness={2} material={materials.wineUnderRibbon} />
          <RoundedBox args={[0.19, 0.314, 1.714]} radius={0.012} smoothness={3} castShadow={enableShadows} material={materials.champagneGoldSilk} />
          <RoundedBox args={[1.714, 0.314, 0.19]} radius={0.012} smoothness={3} castShadow={enableShadows} material={materials.champagneGoldSilk} />

          {/* === SCULPTED 6-LOOP FLAT SATIN COUTURE BOW === */}
          <group ref={refs.bowGroupRef} position={[0, 0.16, 0]}>
            {bowLoops.map((geom, idx) => (
              <mesh
                key={`bow-loop-${idx}`}
                geometry={geom}
                material={materials.champagneGoldSilk}
                castShadow={enableShadows}
              />
            ))}
            {bowTails.map((geom, idx) => (
              <mesh
                key={`bow-tail-${idx}`}
                geometry={geom}
                material={materials.champagneGoldSilk}
                castShadow={enableShadows}
              />
            ))}
            {/* Pleated silk knot cushion */}
            <RoundedBox
              args={[0.22, 0.14, 0.22]}
              radius={0.06}
              smoothness={4}
              position={[0, 0.06, 0]}
              material={materials.champagneGoldSilk}
              castShadow={enableShadows}
            />
          </group>
        </group>
      </group>
    </group>
  );
}
