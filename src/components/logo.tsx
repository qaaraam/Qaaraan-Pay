/** The Qaaraan Pay mark: five people whose shoulders make one circle. */
export function Logo({ size = 36, x, y }: { size?: number; x?: number; y?: number }) {
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 40 40" aria-hidden focusable="false" style={{ flexShrink: 0 }}>
      <rect width="40" height="40" rx="11" fill="#ffd666" />
      <g fill="#0a0a0c">
        <circle cx="20.00" cy="6.60" r="2.9" />
        <circle cx="32.74" cy="15.86" r="2.9" />
        <circle cx="27.88" cy="30.84" r="2.9" />
        <circle cx="12.12" cy="30.84" r="2.9" />
        <circle cx="7.26" cy="15.86" r="2.9" />
      </g>
      <path d="M16.28 12.69 A8.2 8.2 0 0 1 23.72 12.69 M25.80 14.20 A8.2 8.2 0 0 1 28.10 21.28 M27.31 23.72 A8.2 8.2 0 0 1 21.28 28.10 M18.72 28.10 A8.2 8.2 0 0 1 12.69 23.72 M11.90 21.28 A8.2 8.2 0 0 1 14.20 14.20" fill="none" stroke="#0a0a0c" strokeWidth="3.6" strokeLinecap="round" />
    </svg>
  );
}
