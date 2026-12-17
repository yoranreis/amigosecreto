import React from "react";

interface BrandMarkProps {
  className?: string;
  size?: number;
}

/**
 * Autoral geometric Atelier seal: fine diamond frame + stylized four-point ribbon star.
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
        y="3"
        width="24"
        height="24"
        transform="rotate(45 20 3)"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.6"
      />
      <rect
        x="20"
        y="7.2"
        width="18.1"
        height="18.1"
        transform="rotate(45 20 7.2)"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeOpacity="0.35"
      />
      <path
        d="M20 10.5L21.9 18.1L29.5 20L21.9 21.9L20 29.5L18.1 21.9L10.5 20L18.1 18.1L20 10.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function HairlineDivider({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`flex items-center justify-center gap-3 ${className}`}
    >
      <span className="h-px w-10 bg-gradient-to-r from-transparent to-champagne/45" />
      <span className="h-1.5 w-1.5 rotate-45 border border-champagne/65" />
      <span className="h-px w-10 bg-gradient-to-l from-transparent to-champagne/45" />
    </div>
  );
}
