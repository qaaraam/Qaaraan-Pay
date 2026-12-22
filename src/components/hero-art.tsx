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
      <rect x="92" y="10" width="276" height="450" rx="36" fill="#26262c" />
      <rect x="99" y="17" width="262" height="436" rx="30" fill="#ffffff" />

      <Logo x={119} y={38} size={30} />
      <text x="159" y="59" fontSize="18" fontWeight="800" fill="#0a0d12">Qaaraan Pay</text>

      <rect x="117" y="84" width="226" height="118" rx="20" fill="#0a0a0c" />
      <text x="135" y="112" fontSize="13" fill="#b9b9c2">{balance}</text>
      <text x="325" y="112" textAnchor="end" fontSize="12" fill="#b9b9c2">{example}</text>
      <text x="135" y="152" fontSize="34" fontWeight="800" fill="#ffffff">£640.00</text>
      <rect x="135" y="172" width="190" height="7" rx="3.5" fill="#34343b" />
      <rect x="135" y="172" width="122" height="7" rx="3.5" fill="#ffd666" />

      {rows.map((r) => (
        <g key={r.name}>
          <circle cx="133" cy={r.y - 27} r="15" fill="#f3f3f5" />
          <text x="133" y={r.y - 22} textAnchor="middle" fontSize="13" fontWeight="700" fill="#0a0d12">{r.name[0]}</text>
          <text x="158" y={r.y - 22} fontSize="15" fontWeight="600" fill="#0a0d12">{r.name}</text>
          <text x="343" y={r.y - 22} textAnchor="end" fontSize="15" fontWeight="700" fill="#0a0d12">{r.amount}</text>
          <path d={`M158 ${r.y - 6} H343`} stroke="#e2e2e7" />
        </g>
      ))}

      <rect x="117" y="380" width="226" height="50" rx="25" fill="#ffd666" />
      <text x="230" y="411" textAnchor="middle" fontSize="17" fontWeight="800" fill="#0a0a0c">Bixi Qaaraanka</text>

      {/* Payment card, below the button, on the lower corner of the screen */}
      <g transform="translate(276 416) rotate(7)">
        <rect x="4" y="10" width="164" height="104" rx="14" fill="#000000" opacity=".25" />
        <rect width="164" height="104" rx="14" fill="#17171b" stroke="#ffd666" strokeOpacity=".7" strokeWidth="1.5" />
        <Logo x={14} y={14} size={22} />
        <text x="44" y="30" fontSize="13" fontWeight="700" fill="#ffffff">Qaaraan Pay</text>
        <rect x="14" y="47" width="28" height="21" rx="5" fill="#ffd666" />
        <path d="M52 50 q7 7.500 0 15 M59 46 q11 11.500 0 23" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        <text x="14" y="89" fontSize="13" letterSpacing="2" fill="#d6d6dc">•••• •••• ••••</text>
      </g>
    </svg>
  );
}
