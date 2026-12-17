import React from "react";

interface IconProps {
  className?: string;
  size?: number;
}

const baseProps = (size: number, className: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  xmlns: "http://www.w3.org/2000/svg",
  "aria-hidden": true as const,
  className: `shrink-0 ${className}`,
});

/** Luxury Gift Box with Bow */
export function GiftBoxIcon({ className = "", size = 18 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect
        x="3.5"
        y="8.5"
        width="17"
        height="4"
        rx="1.2"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M5 12.5V19.2C5 20.1 5.7 20.8 6.6 20.8H17.4C18.3 20.8 19 20.1 19 19.2V12.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path d="M12 8.5V20.8" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M12 8.5C12 5.9 9.7 3.8 7.6 4.7C6.1 5.3 6.3 7.6 8.3 8.2L12 8.5Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path
        d="M12 8.5C12 5.9 14.3 3.8 16.4 4.7C17.9 5.3 17.7 7.6 15.7 8.2L12 8.5Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Sealed Envelope Invite */
export function InviteEnvelopeIcon({ className = "", size = 18 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect
        x="3"
        y="5.5"
        width="18"
        height="13"
        rx="2"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M3.8 6.8L12 12.8L20.2 6.8"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="13" r="2.1" fill="currentColor" />
    </svg>
  );
}

/** Cryptographic Privacy Shield */
export function ShieldLockIcon({ className = "", size = 18 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M12 3L4.5 6.2V11.6C4.5 16.3 7.7 19.9 12 21.2C16.3 19.9 19.5 16.3 19.5 11.6V6.2L12 3Z"
        fill="currentColor"
        fillOpacity="0.15"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <rect
        x="9.2"
        y="11.2"
        width="5.6"
        height="4.4"
        rx="1"
        fill="currentColor"
      />
      <path
        d="M10.4 11.2V9.8C10.4 8.9 11.1 8.2 12 8.2C12.9 8.2 13.6 8.9 13.6 9.8V11.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Personal Secret Key */
export function KeyIcon({ className = "", size = 18 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <circle
        cx="8.5"
        cy="12"
        r="4"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M12.5 12H20.5M17.5 12V15M20 12V14.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Sparkles / Celebration */
export function SparklesIcon({ className = "", size = 18 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M12 3L13.9 9.1L20 11L13.9 12.9L12 19L10.1 12.9L4 11L10.1 9.1L12 3Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path
        d="M18.5 3.5L19.1 5.4L21 6L19.1 6.6L18.5 8.5L17.9 6.6L16 6L17.9 5.4L18.5 3.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Copy to Clipboard */
export function CopyIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect
        x="9"
        y="9"
        width="11"
        height="11"
        rx="2"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M15 9V6C15 4.9 14.1 4 13 4H6C4.9 4 4 4.9 4 6V13C4 14.1 4.9 15 6 15H9"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Checkmark Confirmation */
export function CheckIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M5 12.5L9.8 17.2L19 7.2"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Open External Link */
export function ExternalLinkIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M14 4.5H19.5V10M19.2 4.8L11 13"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17.5 14V18C17.5 19.1 16.6 20 15.5 20H6C4.9 20 4 19.1 4 18V8.5C4 7.4 4.9 6.5 6 6.5H10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Plus Action */
export function PlusIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M12 5V19M5 12H19"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Log Out */
export function LogOutIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M9 20H5.5C4.7 20 4 19.3 4 18.5V5.5C4 4.7 4.7 4 5.5 4H9"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M15.5 16L20 12L15.5 8M20 12H9.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Refresh List */
export function RefreshIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M19.5 12A7.5 7.5 0 1 1 17.2 6.6L19.5 8.5M19.5 4.2V8.5H15.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Child Star Emblem */
export function ChildStarIcon({ className = "", size = 14 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M12 3.5L14.3 8.8L20 9.4L15.7 13.2L17 18.9L12 15.9L7 18.9L8.3 13.2L4 9.4L9.7 8.8L12 3.5Z"
        fill="currentColor"
        fillOpacity="0.24"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Sound On */
export function SoundOnIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M11 5.5L6.5 9.2H3.5V14.8H6.5L11 18.5V5.5Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M15.2 9.1C16.4 10.4 16.4 13.6 15.2 14.9M18 6.8C20.3 9.4 20.3 14.6 18 17.2"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Sound Muted */
export function SoundOffIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M11 5.5L6.5 9.2H3.5V14.8H6.5L11 18.5V5.5Z"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 9.5L20.5 14.5M20.5 9.5L15.5 14.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Skip Forward */
export function FastForwardIcon({ className = "", size = 15 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M4.5 6.5L11 12L4.5 17.5V6.5ZM12.5 6.5L19 12L12.5 17.5V6.5Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Reveal Eye */
export function EyeIcon({ className = "", size = 17 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M2.5 12C4.5 7.8 8 5.8 12 5.8C16 5.8 19.5 7.8 21.5 12C19.5 16.2 16 18.2 12 18.2C8 18.2 4.5 16.2 2.5 12Z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <circle cx="12" cy="12" r="2.8" fill="currentColor" />
    </svg>
  );
}

/** Hide Eye */
export function EyeOffIcon({ className = "", size = 17 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M3.5 3.5L20.5 20.5M9.9 6.2C10.6 5.9 11.3 5.8 12 5.8C16 5.8 19.5 7.8 21.5 12C20.7 13.7 19.6 15.1 18.3 16.1M14.7 17.8C13.8 18.1 12.9 18.2 12 18.2C8 18.2 4.5 16.2 2.5 12C3.5 9.9 4.9 8.3 6.6 7.3"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Replay Animation */
export function ReplayIcon({ className = "", size = 15 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M4.5 12A7.5 7.5 0 1 0 6.8 6.6L4.5 8.5M4.5 4.2V8.5H8.8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Chevron Down for Dark Custom Selects */
export function ChevronDownIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M6.5 9.5L12 15L17.5 9.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** User Approved Badge Icon */
export function UserCheckIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <circle
        cx="9.5"
        cy="8"
        r="3.4"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M3.5 19C4.2 15.8 6.6 14.2 9.5 14.2C11.4 14.2 13 14.9 14.1 16.2M15 12.5L17 14.5L21 10.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Arrow Right */
export function ArrowRightIcon({ className = "", size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M5 12H19M13.5 6.5L19 12L13.5 17.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Subtle ornate gold corner brackets for cotton keepsake & recovery stationery cards */
export function KeepsakeCornerFiligree() {
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 border-l-2 border-t-2 border-champagne/75"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 border-r-2 border-t-2 border-champagne/75"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2.5 left-2.5 h-4 w-4 border-b-2 border-l-2 border-champagne/75"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2.5 right-2.5 h-4 w-4 border-b-2 border-r-2 border-champagne/75"
      />
    </>
  );
}
