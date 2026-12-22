/** The Qaaraan Pay mark: two hands holding money together. */
const HAND = "M4.5 18C4.5 16.2 7.7 16.2 7.7 18L7.9 24.5C8 26 9.2 26.6 10.5 27.2L12.2 25C12 23.2 13.6 22.4 14.8 23.6L17.6 26.6C18.7 27.8 19.3 29.2 19.3 30.8V35H12V33.4L6.8 29.6C5.2 28.4 4.6 26.8 4.6 25Z";

export function Logo({ size = 36, x, y }: { size?: number; x?: number; y?: number }) {
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 40 40" aria-hidden focusable="false" style={{ flexShrink: 0 }}>
      <rect width="40" height="40" rx="11" fill="#1d4ed8" />
      <path d={HAND} fill="#ffffff" />
      <path d={HAND} fill="#ffffff" transform="matrix(-1 0 0 1 40 0)" />
      <circle cx="20" cy="13.5" r="8.5" fill="#ffffff" />
      <path d="M23 10.6C22 8.6 18.2 9 18.2 12.2V17.6M16 14H21.6M16 17.8H24" fill="none" stroke="#1d4ed8" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}
