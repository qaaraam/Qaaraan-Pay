/** Original drawing for the home page: members around one shared balance. */
export function HeroArt({ label, example }: { label: string; example: string }) {
  const people = [
    { x: 74, y: 96, skin: "#8d5a3b", top: "#ffd666", cover: "#f4f4f5" },
    { x: 406, y: 82, skin: "#6f4330", top: "#ff6f59", cover: "" },
    { x: 56, y: 300, skin: "#5d3826", top: "#7aa2ff", cover: "" },
    { x: 420, y: 292, skin: "#9a6644", top: "#3fbf8f", cover: "#ffd666" },
  ];
  return (
    <svg viewBox="0 0 480 400" role="img" aria-label={label} className="lp-art">
      <circle cx="240" cy="200" r="172" fill="none" stroke="#ffd666" strokeOpacity=".35" strokeWidth="2" strokeDasharray="4 10" />
      <rect x="138" y="42" width="204" height="326" rx="34" fill="#ffffff" />
      <rect x="148" y="52" width="184" height="306" rx="26" fill="#f3f3f5" />
      <rect x="160" y="70" width="160" height="112" rx="18" fill="#0a0a0c" />
      <text x="174" y="96" fill="#b9b9c2" fontSize="13">{example}</text>
      <text x="174" y="134" fill="#ffffff" fontSize="32" fontWeight="800">£640.00</text>
      <rect x="174" y="152" width="132" height="8" rx="4" fill="#34343b" />
      <rect x="174" y="152" width="74" height="8" rx="4" fill="#ffd666" />
      {[198, 242, 286].map((y, i) => (
        <g key={y}>
          <rect x="160" y={y} width="160" height="36" rx="12" fill="#ffffff" />
          <circle cx="180" cy={y + 18} r="9" fill={["#ffd666", "#7aa2ff", "#3fbf8f"][i]} />
          <rect x="196" y={y + 11} width="54" height="6" rx="3" fill="#0a0a0c" />
          <rect x="196" y={y + 22} width="34" height="5" rx="2.5" fill="#c9c9d0" />
          <text x="310" y={y + 23} textAnchor="end" fontSize="13" fontWeight="700" fill="#00664f">+£{[50, 40, 25][i]}</text>
        </g>
      ))}
      {people.map((p) => (
        <g key={p.x + "-" + p.y} transform={`translate(${p.x} ${p.y})`}>
          <circle r="46" fill={p.top} />
          <clipPath id={`c${p.x}${p.y}`}>
            <circle r="46" />
          </clipPath>
          <g clipPath={`url(#c${p.x}${p.y})`}>
            {p.cover && <path d="M-27 40 C-30 -10 -22 -36 0 -36 C22 -36 30 -10 27 40 Z" fill={p.cover} />}
            <ellipse cy="44" rx="34" ry="26" fill={p.cover || "#ffffff"} />
            <circle cy="-6" r="17" fill={p.skin} />
            {!p.cover && <path d="M-18 -9 C-18 -30 18 -30 18 -9 C8 -18 -8 -18 -18 -9 Z" fill="#151515" />}
          </g>
        </g>
      ))}
      {[[118, 196], [366, 188], [112, 374]].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="17" fill="#ffd666" />
          <text x={x} y={y! + 7} textAnchor="middle" fontSize="20" fontWeight="800" fill="#0a0a0c">£</text>
        </g>
      ))}
    </svg>
  );
}
