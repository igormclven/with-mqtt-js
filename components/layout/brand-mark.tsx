interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = "size-9" }: BrandMarkProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="MQTT Lab">
      <rect width="48" height="48" rx="13" fill="var(--ink)" />
      <path
        d="M24 13v9M24 22 15 32M24 22l9 10"
        stroke="var(--paper)"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.55"
      />
      <circle cx="24" cy="12" r="4.2" fill="var(--highlight)" />
      <circle cx="14" cy="34" r="4.2" fill="var(--accent)" />
      <circle cx="34" cy="34" r="4.2" fill="var(--accent)" />
      <circle cx="24" cy="23" r="2.6" fill="var(--paper)" />
    </svg>
  );
}
