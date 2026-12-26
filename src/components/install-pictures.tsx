/**
 * Simple drawings of Safari on an iPhone for the "add to home screen" guide.
 * Drawn here (not photos of Apple's screens); the blue ring and arrow show where to tap.
 * The words in them stay English, as on most phones; the steps above each say it in the person's language.
 */

const RING = "#1d4ed8";
const font = { fontFamily: "DM Sans, Arial, sans-serif" };

function Frame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <svg viewBox="0 0 280 120" role="img" aria-label={label} className="mt-2 w-full rounded-xl border border-line bg-[#f2f2f7]" style={font}>
      {children}
    </svg>
  );
}

function Arrow({ x, y }: { x: number; y: number }) {
  // A small arrow pointing down at (x, y).
  return (
    <g className="animate-bounce" style={{ transformBox: "fill-box" }}>
      <path d={`M${x} ${y - 26}v18`} stroke={RING} strokeWidth="4" strokeLinecap="round" />
      <path d={`M${x - 8} ${y - 14}l8 9 8-9`} fill="none" stroke={RING} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/** Step 1: the bottom of Safari. Older iPhones: a row of buttons. Newer iPhones: only the address. */
export function PicAddressBar() {
  return (
    <Frame label="Older iPhones show a row of buttons at the bottom; newer iPhones show only the address, so tap it">
      <text x="72" y="20" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#555">Older iPhones</text>
      <rect x="8" y="30" width="128" height="40" rx="8" fill="#ffffff" />
      <rect x="18" y="40" width="108" height="20" rx="6" fill="#f2f2f7" />
      <text x="72" y="54" textAnchor="middle" fontSize="9" fill="#111">qaaraanpay.com</text>
      <rect x="8" y="76" width="128" height="34" rx="8" fill="#ffffff" stroke={RING} strokeWidth="3" />
      <text x="22" y="98" fontSize="14" fill="#8e8e93">‹ ›</text>
      <path d="M72 84v11M68 88l4-4 4 4M66 91h-1v9h14v-9h-1" fill="none" stroke="#111" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <text x="96" y="98" fontSize="12" fill="#8e8e93">▢ ⧉</text>
      <text x="140" y="68" textAnchor="middle" fontSize="11" fill="#555">or</text>
      <text x="212" y="20" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#555">Newer iPhones</text>
      <rect x="152" y="30" width="120" height="40" rx="8" fill="#ffffff" />
      <rect x="164" y="40" width="96" height="8" rx="4" fill="#dfe3ec" />
      <rect x="164" y="54" width="70" height="8" rx="4" fill="#dfe3ec" />
      <rect x="158" y="80" width="108" height="26" rx="13" fill="#ffffff" stroke={RING} strokeWidth="3" />
      <text x="212" y="97" textAnchor="middle" fontSize="10" fill="#111">🔒 qaaraanpay.com</text>
      <Arrow x={212} y={78} />
    </Frame>
  );
}

/** Step 2: the Share button, or the ⋯ menu with Share in it on newer iPhones. */
export function PicShare() {
  return (
    <Frame label="Tap Share, or the three dots and then Share">
      {/* Older iPhones: a row of buttons with Share in the middle. */}
      <rect x="8" y="64" width="128" height="46" rx="10" fill="#ffffff" />
      <text x="20" y="92" fontSize="16" fill="#8e8e93">‹  ›</text>
      <rect x="58" y="72" width="30" height="30" rx="8" fill="#eaf1ff" stroke={RING} strokeWidth="3" />
      <path d="M73 78v13M68 82l5-5 5 5M66 87h-1v10h16V87h-1" fill="none" stroke={RING} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <text x="100" y="92" fontSize="14" fill="#8e8e93">▢ ⧉</text>
      <Arrow x={73} y={66} />
      <text x="72" y="22" textAnchor="middle" fontSize="11" fill="#555">Share</text>
      <text x="140" y="92" textAnchor="middle" fontSize="11" fill="#555">or</text>
      {/* Newer iPhones: ⋯ opens a menu, Share is at the top. */}
      <rect x="152" y="10" width="120" height="50" rx="10" fill="#ffffff" />
      <rect x="158" y="15" width="108" height="20" rx="6" fill="#eaf1ff" stroke={RING} strokeWidth="2.5" />
      <text x="168" y="29" fontSize="11" fill="#111">Share</text>
      <path d="M254 18v9M250.5 21l3.5-3.5 3.5 3.5M248 24h-1v8h14v-8h-1" fill="none" stroke="#111" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      <text x="168" y="51" fontSize="11" fill="#8e8e93">Add to Bookmarks</text>
      <rect x="152" y="70" width="120" height="40" rx="10" fill="#ffffff" />
      <rect x="160" y="79" width="72" height="22" rx="11" fill="#f2f2f7" />
      <text x="196" y="94" textAnchor="middle" fontSize="9" fill="#111">qaaraanpay.com</text>
      <circle cx="254" cy="90" r="13" fill="#eaf1ff" stroke={RING} strokeWidth="3" />
      <text x="254" y="94" textAnchor="middle" fontSize="14" fontWeight="bold" fill={RING}>⋯</text>
    </Frame>
  );
}

/** Step 3: the Share list, with Add to Home Screen. */
export function PicAddToHome() {
  return (
    <Frame label="Scroll down and tap Add to Home Screen">
      <rect x="30" y="6" width="220" height="108" rx="12" fill="#ffffff" />
      <text x="46" y="28" fontSize="12" fill="#8e8e93">Copy</text>
      <rect x="40" y="36" width="200" height="1" fill="#e5e5ea" />
      <text x="46" y="54" fontSize="12" fill="#8e8e93">Add to Reading List</text>
      <rect x="40" y="62" width="200" height="1" fill="#e5e5ea" />
      <rect x="38" y="66" width="204" height="24" rx="7" fill="#eaf1ff" stroke={RING} strokeWidth="3" />
      <text x="46" y="82" fontSize="12" fontWeight="bold" fill="#111">Add to Home Screen</text>
      <rect x="220" y="71" width="14" height="14" rx="3" fill="none" stroke="#111" strokeWidth="1.5" />
      <path d="M227 74v8M223 78h8" stroke="#111" strokeWidth="1.5" strokeLinecap="round" />
      <text x="46" y="106" fontSize="11" fill="#8e8e93">View More ›</text>
    </Frame>
  );
}

/** Step 4: the last box, Open as Web App on, then Add. */
export function PicAdd() {
  return (
    <Frame label="Leave Open as Web App on, then tap Add">
      <rect x="20" y="6" width="240" height="108" rx="12" fill="#ffffff" />
      <text x="34" y="26" fontSize="11" fill="#8e8e93">Cancel</text>
      <text x="140" y="26" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#111">Add to Home Screen</text>
      <rect x="216" y="12" width="36" height="20" rx="10" fill="#eaf1ff" stroke={RING} strokeWidth="3" />
      <text x="234" y="26" textAnchor="middle" fontSize="11" fontWeight="bold" fill={RING}>Add</text>
      <rect x="34" y="42" width="30" height="30" rx="8" fill="#1d4ed8" />
      <text x="49" y="62" textAnchor="middle" fontSize="13" fill="#fff">£</text>
      <text x="74" y="61" fontSize="12" fill="#111">Qaaraan Pay</text>
      <rect x="34" y="82" width="212" height="1" fill="#e5e5ea" />
      <text x="34" y="103" fontSize="11" fill="#111">Open as Web App</text>
      <text x="130" y="103" fontSize="9" fill="#8e8e93">(newer iPhones)</text>
      <rect x="208" y="90" width="36" height="20" rx="10" fill="#34c759" />
      <circle cx="234" cy="100" r="8" fill="#fff" />
    </Frame>
  );
}
