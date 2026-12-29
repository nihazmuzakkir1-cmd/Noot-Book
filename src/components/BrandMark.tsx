interface BrandMarkProps {
  size?: number;
  className?: string;
}

export function BrandMark({ size = 40, className = '' }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="NOOT BOOK Emblem"
    >
      <circle cx="32" cy="32" r="29" fill="#0B2B7E" stroke="#F5B82E" strokeWidth="3.5" />
      <path
        d="M16 24.5C21.5 22.8 27 23.2 32 26C37 23.2 42.5 22.8 48 24.5V43.5C42.5 41.8 37 42.2 32 45C27 42.2 21.5 41.8 16 43.5V24.5Z"
        fill="#FFFFFF"
        stroke="#061746"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M32 26V44.8" stroke="#0B2B7E" strokeWidth="2" />
      <path d="M20.5 30H28M20.5 34.5H28M20.5 39H26" stroke="#1749CC" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M46.5 16L50 19.5L36.5 33L32 34L33 29.5L46.5 16Z"
        fill="#F5B82E"
        stroke="#061746"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
