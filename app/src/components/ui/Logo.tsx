interface LogoMarkProps {
  size?: number;
  className?: string;
}

/** Flat radar mark: two range rings, a sweep line and a contact, in one solid color. */
export function LogoMark({ size = 24, className = 'text-blue-600' }: LogoMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 14a6 6 0 0 1 6 6" />
      <path d="M4 7a13 13 0 0 1 13 13" />
      <path d="M4 20 13.5 10.5" opacity={0.4} />
      <circle cx="4" cy="20" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="11" cy="13.5" r="1.75" fill="currentColor" stroke="none" />
    </svg>
  );
}
