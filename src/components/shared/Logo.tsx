import type { SVGProps } from 'react';

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="100"
      height="32"
      viewBox="0 0 100 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="SORO™ Logo"
      {...props}
    >
      <text
        x="0"
        y="24"
        fontFamily="Inter, sans-serif"
        fontSize="28"
        fontWeight="bold"
        fill="currentColor"
      >
        SORO
      </text>
      <text
        x="78"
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
