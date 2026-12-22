import { Logo } from "@/components/logo";

/** Home page picture: the app's own group screen with example figures, and a payment card. */
export function HeroArt({ label, example, balance }: { label: string; example: string; balance: string }) {
  const rows = [
    { name: "Amina", amount: "+£20", y: 248 },
    { name: "Yusuf", amount: "+£20", y: 290 },
    { name: "Hodan", amount: "+£20", y: 332 },
  ];
  return (
    <svg viewBox="0 0 460 540" role="img" aria-label={label} className="lp-art">
      {/* App screen */}
      <rect x="92" y="10" width="276" height="450" rx="36" fill="#1b3570" />
      <rect x="99" y="17" width="262" height="436" rx="30" fill="#ffffff" />

      <Logo x={119} y={38} size={30} />
      <text x="159" y="59" fontSize="18" fontWeight="800" fill="#0a0d14">Qaaraan Pay</text>

      <rect x="117" y="84" width="226" height="118" rx="20" fill="#0b1f4d" />
      <text x="135" y="112" fontSize="13" fill="#b8c8ee">{balance}</text>
      <text x="325" y="112" textAnchor="end" fontSize="12" fill="#b8c8ee">{example}</text>
      <text x="135" y="152" fontSize="34" fontWeight="800" fill="#ffffff">£640.00</text>
      <rect x="135" y="172" width="190" height="7" rx="3.5" fill="#2b4178" />
      <rect x="135" y="172" width="122" height="7" rx="3.5" fill="#cfe0ff" />

      {rows.map((r) => (
        <g key={r.name}>
          <circle cx="133" cy={r.y - 27} r="15" fill="#eef3fc" />
          <text x="133" y={r.y - 22} textAnchor="middle" fontSize="13" fontWeight="700" fill="#0a0d14">{r.name[0]}</text>
          <text x="158" y={r.y - 22} fontSize="15" fontWeight="600" fill="#0a0d14">{r.name}</text>
          <text x="343" y={r.y - 22} textAnchor="end" fontSize="15" fontWeight="700" fill="#0a0d14">{r.amount}</text>
          <path d={`M158 ${r.y - 6} H343`} stroke="#dde4f0" />
        </g>
      ))}

      <rect x="117" y="380" width="226" height="50" rx="25" fill="#1d4ed8" />
      <text x="230" y="411" textAnchor="middle" fontSize="17" fontWeight="800" fill="#ffffff">Bixi Qaaraanka</text>

      {/* Payment card, below the button, on the lower corner of the screen */}
      <g transform="translate(276 416) rotate(7)">
        <rect x="4" y="10" width="164" height="104" rx="14" fill="#000000" opacity=".25" />
        <rect width="164" height="104" rx="14" fill="#1d4ed8" stroke="#cfe0ff" strokeOpacity=".7" strokeWidth="1.5" />
        <Logo x={14} y={14} size={22} />
        <text x="44" y="30" fontSize="13" fontWeight="700" fill="#ffffff">Qaaraan Pay</text>
        <rect x="14" y="47" width="28" height="21" rx="5" fill="#f59e0b" />
        <path d="M52 50 q7 7.500 0 15 M59 46 q11 11.500 0 23" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        <text x="14" y="89" fontSize="13" letterSpacing="2" fill="#cfe0ff">•••• •••• ••••</text>
      </g>
    </svg>
  );
}
