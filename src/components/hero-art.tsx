/** Original drawing for the home page: the app, a payment card and pound notes. */
export function HeroArt({ label, example }: { label: string; example: string }) {
  const logo = (x: number, y: number, size: number) => (
    <g transform={`translate(${x} ${y})`}>
      <rect width={size} height={size} rx={size * 0.28} fill="#ffd666" />
      <text x={size / 2} y={size * 0.73} textAnchor="middle" fontSize={size * 0.66} fontWeight="800" fill="#0a0a0c">Q</text>
    </g>
  );
  const note = (x: number, y: number, turn: number, value: string, valueX = 16) => (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <rect width="150" height="80" rx="10" fill="#ffffff" />
      <rect x="7" y="7" width="136" height="66" rx="6" fill="none" stroke="#c9a23f" strokeWidth="2" />
      <circle cx="75" cy="40" r="22" fill="#ffe9ad" />
      <text x="75" y="50" textAnchor="middle" fontSize="28" fontWeight="800" fill="#0a0a0c">£</text>
      <text x={valueX} y="28" fontSize="14" fontWeight="800" fill="#0a0a0c">{value}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 480 440" role="img" aria-label={label} className="lp-art">
      <circle cx="240" cy="220" r="196" fill="#ffd666" fillOpacity=".08" />
      {note(16, 118, -16, "£20")}
      {note(318, 70, 14, "£10", 100)}

      <rect x="118" y="16" width="244" height="408" rx="38" fill="#ffffff" />
      <rect x="128" y="26" width="224" height="388" rx="30" fill="#141417" />
      {logo(150, 48, 34)}
      <text x="194" y="72" fontSize="21" fontWeight="800" fill="#ffffff">Qaaraan Pay</text>

      <text x="240" y="132" textAnchor="middle" fontSize="40" fontWeight="800" fill="#ffd666">Bixi</text>
      <text x="240" y="172" textAnchor="middle" fontSize="33" fontWeight="800" fill="#ffffff">Qaaraanka</text>

      <rect x="150" y="332" width="180" height="50" rx="25" fill="#ffd666" />
      <text x="240" y="364" textAnchor="middle" fontSize="19" fontWeight="800" fill="#0a0a0c">Bixi £10</text>
      <text x="240" y="402" textAnchor="middle" fontSize="13" fill="#b9b9c2">{example}</text>

      {/* The payment card, held across the phone. */}
      <g transform="translate(76 202) rotate(-8)">
        <rect x="6" y="10" width="190" height="116" rx="14" fill="#000000" opacity=".35" />
        <rect width="190" height="116" rx="14" fill="#ffd666" />
        <g transform="translate(16 14)">
          <rect width="24" height="24" rx="7" fill="#0a0a0c" />
          <text x="12" y="18" textAnchor="middle" fontSize="16" fontWeight="800" fill="#ffd666">Q</text>
        </g>
        <text x="48" y="32" fontSize="17" fontWeight="800" fill="#0a0a0c">Qaaraan Pay</text>
        <rect x="18" y="52" width="32" height="24" rx="5" fill="#ffffff" />
        <path d="M18 64 H50 M29 52 V76 M39 52 V76" stroke="#c9a23f" strokeWidth="1.5" />
        <path d="M62 55 q8 9 0 18 M70 50 q13 14 0 28" fill="none" stroke="#0a0a0c" strokeWidth="3" strokeLinecap="round" />
        <text x="18" y="100" fontSize="16" fontWeight="700" letterSpacing="2" fill="#0a0a0c">•••• •••• ••••</text>
      </g>

      {[[400, 228, 30], [372, 286, 22], [426, 300, 18]].map(([x, y, r]) => (
        <g key={x}>
          <circle cx={x} cy={y} r={r} fill="#ffd666" />
          <circle cx={x} cy={y} r={r! - 5} fill="none" stroke="#c9a23f" strokeWidth="2" />
          <text x={x} y={y! + r! * 0.38} textAnchor="middle" fontSize={r! * 1.1} fontWeight="800" fill="#0a0a0c">£</text>
        </g>
      ))}
    </svg>
  );
}
