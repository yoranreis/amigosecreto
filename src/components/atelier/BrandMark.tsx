import React from "react";

interface BrandMarkProps {
  className?: string;
  size?: number;
}

/**
 * Upgraded faceted Atelier wax-seal crest with crisp >=1.5px strokes
 * that stay bold, balanced, and razor-sharp even at 24px on 1x displays.
 */
export function BrandMark({ className = "", size = 34 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="20"
        y="2.5"
        width="24.75"
        height="24.75"
        rx="3.2"
        transform="rotate(45 20 2.5)"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <path
        d="M20 9.5L22.5 17.5L30.5 20L22.5 22.5L20 30.5L17.5 22.5L9.5 20L17.5 17.5L20 9.5Z"
        fill="currentColor"
      />
      <circle cx="20" cy="20" r="2.2" fill="#0B2921" />
    </svg>
  );
}

export function HairlineDivider({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`flex items-center justify-center gap-3 ${className}`}
    >
      <span className="h-px w-12 bg-gradient-to-r from-transparent to-champagne/65" />
      <span className="h-2 w-2 rotate-45 bg-champagne/80" />
      <span className="h-px w-12 bg-gradient-to-l from-transparent to-champagne/65" />
    </div>
  );
}
