import type { SVGProps } from 'react';

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="120"
      height="32"
      viewBox="0 0 120 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="SORO™ Logo"
      {...props}
    >
      {/* MessageSquare icon in teal-400 */}
      <g transform="translate(0, 2) scale(1.5)">
        <path
          d="M4 6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8l-4 4V6Z"
          stroke="#2dd4bf"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
       {/* SORO text */}
      <text
        x="32"
        y="24"
        fontFamily="Inter, sans-serif"
        fontSize="23"
        fontWeight="bold"
        fill="currentColor"
      >
        SORO
      </text>

      {/* Trademark text */}
      <text
        x="98"
        y="16"
        fontFamily="Inter, sans-serif"
        fontSize="12"
        fontWeight="bold"
        fill="hsl(var(--primary))"
      >
        ™
      </text>
    </svg>
  );
}
