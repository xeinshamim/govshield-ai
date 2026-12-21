import React from "react";

interface GovShieldMarkProps {
  className?: string;
  size?: number;
}

/**
 * Bespoke faceted geometric Sovereign Shield emblem engineered for crisp optical clarity
 * from 16px favicons up to hero lockups across Light and Dark themes.
 */
export function GovShieldMark({
  className = "h-6 w-6",
  size,
}: GovShieldMarkProps) {
  return (
    <svg
      viewBox="0 0 28 28"
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {/* Outer faceted sovereign perimeter */}
      <path
        d="M14 2L24.5 6.25V13.9C24.5 19.65 20.1 24.3 14 26C7.9 24.3 3.5 19.65 3.5 13.9V6.25L14 2Z"
        fill="currentColor"
        fillOpacity="0.1"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="miter"
      />
      {/* Upper architectural bevel facet */}
      <path
        d="M14 2L24.5 6.25L14 10.6L3.5 6.25L14 2Z"
        fill="currentColor"
        fillOpacity="0.22"
      />
      {/* Central vertical structural ridge */}
      <path
        d="M14 10.6V25.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeOpacity="0.45"
      />
      {/* Inner sovereign core chevron */}
      <path
        d="M14 12.2L19 14.3V16.6C19 19.45 16.95 21.65 14 22.6C11.05 21.65 9 19.45 9 16.6V14.3L14 12.2Z"
        fill="currentColor"
      />
    </svg>
  );
}
