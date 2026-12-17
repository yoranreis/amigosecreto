"use client";

import React, { useEffect } from "react";
import { motion } from "framer-motion";
import type { RevealStage } from "./CelebrationEffects3D";

interface AtelierFallback2DProps {
  stage: RevealStage;
  reducedMotion: boolean;
  skipToken: number;
  onEnterCelebration: () => void;
  onRevealCard: () => void;
  onSequenceComplete: () => void;
}

const FALLBACK_BALLOONS = [
  { left: "10%", size: 46, color: "radial-gradient(circle at 32% 28%, #b73b53, #661626)", delay: 0.1 },
  { left: "24%", size: 38, color: "radial-gradient(circle at 32% 28%, #f1dcb0, #a78442)", delay: 0.35 },
  { left: "74%", size: 44, color: "radial-gradient(circle at 32% 28%, #216653, #0b2921)", delay: 0.2 },
  { left: "86%", size: 40, color: "radial-gradient(circle at 32% 28%, #fffaf2, #d4c8b4)", delay: 0.45 },
  { left: "50%", size: 34, color: "radial-gradient(circle at 32% 28%, #b73b53, #661626)", delay: 0.6 },
];

/**
 * Esthetically equivalent 2D editorial fallback for devices without WebGL
 * or users with `prefers-reduced-motion: reduce`.
 */
export function AtelierFallback2D({
  stage,
  reducedMotion,
  skipToken,
  onEnterCelebration,
  onRevealCard,
  onSequenceComplete,
}: AtelierFallback2DProps) {
  useEffect(() => {
    if (stage !== "opening") return;

    if (reducedMotion) {
      const t1 = window.setTimeout(() => {
        onEnterCelebration();
        onRevealCard();
        onSequenceComplete();
      }, 360);
      return () => window.clearTimeout(t1);
    }

    const t1 = window.setTimeout(() => onEnterCelebration(), 1600);
    const t2 = window.setTimeout(() => onRevealCard(), 2800);
    const t3 = window.setTimeout(() => onSequenceComplete(), 3800);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [stage, reducedMotion, onEnterCelebration, onRevealCard, onSequenceComplete]);

  useEffect(() => {
    if (skipToken > 0 && (stage === "opening" || stage === "celebrating")) {
      onEnterCelebration();
      onRevealCard();
      onSequenceComplete();
    }
  }, [skipToken, stage, onEnterCelebration, onRevealCard, onSequenceComplete]);

  const isOpen = stage === "opening" || stage === "celebrating" || stage === "revealed";
  const showBalloons = stage === "celebrating" || stage === "revealed";

  return (
    <div
      aria-hidden="true"
      className="relative flex h-full w-full items-center justify-center overflow-hidden"
    >
      {/* Subtle Golden Ambient Glow */}
      <motion.div
        animate={{
          opacity: isOpen ? 0.82 : 0.35,
          scale: isOpen ? 1.25 : 1,
        }}
        transition={{ duration: reducedMotion ? 0.25 : 1.1, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute h-72 w-72 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(212,180,119,0.34) 0%, rgba(19,60,49,0.12) 52%, transparent 72%)",
        }}
      />

      {/* Descending Satin Balloons (GPU transform only) */}
      {showBalloons &&
        FALLBACK_BALLOONS.map((b, idx) => (
          <motion.div
            key={idx}
            initial={{ y: -140, opacity: 0 }}
            animate={{
              y: reducedMotion ? 30 + idx * 14 : [0, 320, 420],
              opacity: stage === "revealed" ? 0.45 : 0.82,
            }}
            transition={{
              duration: reducedMotion ? 0.35 : 4.2 + idx * 0.4,
              delay: reducedMotion ? 0 : b.delay,
              ease: "easeOut",
            }}
            style={{
              left: b.left,
              top: "6%",
              width: b.size,
              height: b.size * 1.24,
              background: b.color,
            }}
            className="pointer-events-none absolute rounded-full shadow-lg"
          />
        ))}

      {/* Editorial Layered SVG Gift Box */}
      <motion.div
        animate={{
          y: stage === "revealed" ? 130 : isOpen ? 18 : [0, -8, 0],
          scale: stage === "revealed" ? 0.78 : isOpen ? 1.06 : 1,
          opacity: stage === "revealed" ? 0.55 : 1,
        }}
        transition={
          stage === "ready" || stage === "waiting"
            ? {
                y: {
                  duration: reducedMotion ? 0 : 4.6,
                  repeat: reducedMotion ? 0 : Infinity,
                  ease: "easeInOut",
                },
              }
            : { duration: reducedMotion ? 0.25 : 0.9, ease: [0.22, 1, 0.36, 1] }
        }
        className="relative z-10"
      >
        <svg
          width="210"
          height="210"
          viewBox="0 0 210 210"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="drop-shadow-[0_24px_38px_rgba(3,14,11,0.65)]"
        >
          <defs>
            <linearGradient id="fbLeft" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#14483B" />
              <stop offset="100%" stopColor="#082019" />
            </linearGradient>
            <linearGradient id="fbRight" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0E342A" />
              <stop offset="100%" stopColor="#051712" />
            </linearGradient>
            <linearGradient id="fbGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F2DCB0" />
              <stop offset="50%" stopColor="#D4B477" />
              <stop offset="100%" stopColor="#9C7C44" />
            </linearGradient>
          </defs>

          <ellipse cx="105" cy="176" rx="58" ry="13" fill="rgba(2,10,8,0.5)" />

          {/* Base Box */}
          <polygon
            points="105,96 42,72 42,146 105,172"
            fill="url(#fbLeft)"
            stroke="#D4B477"
            strokeOpacity="0.24"
          />
          <polygon
            points="105,96 168,72 168,146 105,172"
            fill="url(#fbRight)"
            stroke="#D4B477"
            strokeOpacity="0.16"
          />
          <polygon points="79,86 65,80.5 65,154.5 79,160.5" fill="url(#fbGold)" />
          <polygon
            points="131,86 145,80.5 145,154.5 131,160.5"
            fill="url(#fbGold)"
            opacity="0.86"
          />

          {/* Warm Inner Light when Open */}
          {isOpen && (
            <polygon
              points="105,96 48,74 105,54 162,74"
              fill="#F8DFAA"
              opacity="0.82"
            />
          )}

          {/* Animated Lid */}
          <motion.g
            animate={
              isOpen
                ? { y: -26, rotate: -18, originX: "150px", originY: "72px" }
                : { y: 0, rotate: 0 }
            }
            transition={{ duration: reducedMotion ? 0.25 : 0.9, ease: [0.22, 1, 0.36, 1] }}
          >
            <polygon
              points="105,46 36,71 105,97 174,71"
              fill="#195243"
              stroke="#D4B477"
              strokeOpacity="0.4"
            />
            <polygon points="105,97 36,71 36,86 105,112" fill="#103A2F" />
            <polygon points="105,97 174,71 174,86 105,112" fill="#09241D" />
            <polygon points="65,61 79,56 145,81 131,86" fill="url(#fbGold)" />
            <polygon points="145,61 131,56 65,81 79,86" fill="url(#fbGold)" opacity="0.9" />
            <path
              d="M105,64 C82,36 60,50 79,65 C90,72 101,67 105,64 Z"
              fill="url(#fbGold)"
            />
            <path
              d="M105,64 C128,36 150,50 131,65 C120,72 109,67 105,64 Z"
              fill="url(#fbGold)"
            />
            <circle cx="105" cy="64" r="6" fill="#F5E3BA" />
          </motion.g>
        </svg>
      </motion.div>
    </div>
  );
}
