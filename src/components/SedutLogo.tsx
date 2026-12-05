"use client";

import { useId } from "react";

interface SedutLogoProps {
  size?: number;
  className?: string;
  rounded?: "lg" | "xl" | "full";
}

export function SedutLogo({
  size = 36,
  className = "",
  rounded = "full",
}: SedutLogoProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `sedut-bg-${uid}`;
  const coffeeId = `sedut-coffee-${uid}`;
  const shadeId = `sedut-shade-${uid}`;
  const clipId = `sedut-clip-${uid}`;

  const radiusClass =
    rounded === "full"
      ? "rounded-full"
      : rounded === "xl"
        ? "rounded-xl"
        : "rounded-lg";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      fill="none"
      role="img"
      aria-label="Logo Sedut Lelang"
      className={`shrink-0 shadow-xs ring-2 ring-orange-200/70 ${radiusClass} ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="256" y1="0" x2="256" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF6D00" />
          <stop offset="52%" stopColor="#FF3D17" />
          <stop offset="100%" stopColor="#FF1A2B" />
        </linearGradient>
        <linearGradient id={coffeeId} x1="170" y1="215" x2="310" y2="255" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#582104" />
          <stop offset="100%" stopColor="#762F07" />
        </linearGradient>
        <linearGradient id={shadeId} x1="255" y1="230" x2="345" y2="375" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F2F4F7" />
          <stop offset="100%" stopColor="#DCE2E8" />
        </linearGradient>
        <clipPath id={clipId}>
          <rect width="512" height="512" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect width="512" height="512" fill={`url(#${bgId})`} />

        <g transform="rotate(-17 248 296)">
          <path
            d="M322 252 C368 248 382 280 376 312 C370 344 344 358 310 352"
            stroke="#FFFFFF"
            strokeWidth="28"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M156 232 L166 348 C168 378 198 394 246 394 C294 394 322 378 325 348 L334 232 Z"
            fill="#FFFFFF"
          />
          <path
            d="M334 232 L325 348 C322 378 294 394 246 394 C214 394 188 386 176 372 C226 378 278 354 294 300 C302 273 305 248 306 232 Z"
            fill={`url(#${shadeId})`}
          />
          <ellipse cx="245" cy="232" rx="89" ry="30" fill="#FFFFFF" />
          <ellipse cx="245" cy="234" rx="73" ry="20" fill={`url(#${coffeeId})`} />
        </g>

        <path
          d="M234 236
             C186 226 154 198 162 162
             C170 128 214 132 252 126
             C286 120 296 98 282 74
             C268 48 250 28 264 -10
             L362 -10
             C326 10 322 34 340 66
             C362 104 358 148 310 166
             C270 180 212 168 206 196
             C202 214 218 226 234 236 Z"
          fill="#FFFFFF"
        />
      </g>
    </svg>
  );
}
