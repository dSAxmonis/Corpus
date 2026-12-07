/*
 * Hand-built illustrations for the bento gallery (pure SVG, no image files).
 * Palette matches the landing page: red #ea5834, blue #1d52d8, green #258b30,
 * orange #faa200, purple #9439f9 on cream paper.
 */

const INK = '#161616';
const PAPER = '#fdfbf7';

function Lock({ x, y, s = 1, fill = INK }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M4 9V6.5a5 5 0 0 1 10 0V9" fill="none" stroke={fill} strokeWidth="2.2" strokeLinecap="round" />
      <rect x="1" y="9" width="16" height="12" rx="2.5" fill={fill} />
      <circle cx="9" cy="15" r="1.8" fill={PAPER} />
    </g>
  );
}

function Chip({ x, y, w, label, color }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height="26" rx="13" fill={color} fillOpacity="0.12" stroke={color} strokeWidth="1.6" />
      <text x={x + w / 2} y={y + 17.5} textAnchor="middle" fontSize="12" fontWeight="700" fill={color} className="font-dm-sans">
        {label}
      </text>
    </g>
  );
}

/** A link goes in, a tidy card comes out: summary, auto-tags, encrypted. */
export function SaveLinkArt() {
  return (
    <svg
      viewBox="0 0 320 460"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full block"
      role="img"
      aria-label="A saved link turned into a card with an AI summary, auto tags and a lock"
    >
      <defs>
        <pattern id="sl-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke={INK} strokeOpacity="0.07" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="320" height="460" fill={PAPER} />
      <rect width="320" height="460" fill="url(#sl-grid)" />

      {/* 1. The raw link */}
      <g transform="translate(34 46)">
        <rect x="4" y="4" width="252" height="52" rx="12" fill={INK} />
        <rect width="252" height="52" rx="12" fill="#fff" stroke={INK} strokeWidth="2" />
        <rect x="12" y="12" width="28" height="28" rx="8" fill="#1d52d8" />
        <path d="M22 29l6-6m-4-3l2-2a4 4 0 0 1 6 6l-2 2m-6 0l-2 2a4 4 0 0 1-6-6l2-2" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" transform="translate(2 1)" />
        <text x="52" y="24" fontSize="11" fontWeight="700" fill={INK} fillOpacity="0.45" className="font-dm-sans">PASTE A LINK</text>
        <text x="52" y="40" fontSize="13" fontWeight="600" fill={INK} className="font-dm-sans">blog.dev/react-hooks</text>
      </g>

      {/* Flow arrow */}
      <g stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round">
        <path d="M160 112v44" strokeDasharray="4 6" />
        <path d="M152 150l8 9 8-9" />
      </g>
      <g transform="translate(184 118)">
        <rect width="78" height="24" rx="12" fill="#faa200" stroke={INK} strokeWidth="1.6" />
        <text x="39" y="16" textAnchor="middle" fontSize="11" fontWeight="800" fill={INK} className="font-hanken">AI READS IT</text>
      </g>

      {/* 2. The finished card */}
      <g transform="translate(22 178)">
        <rect x="6" y="6" width="264" height="246" rx="18" fill={INK} />
        <rect width="264" height="246" rx="18" fill="#fff" stroke={INK} strokeWidth="2" />
        <path d="M0 18a18 18 0 0 1 18-18h228a18 18 0 0 1 18 18v40H0z" fill="#ea5834" />
        <text x="18" y="27" fontSize="10" fontWeight="800" letterSpacing="1.4" fill="#fff" fillOpacity="0.85" className="font-hanken">ARTICLE · BLOG.DEV</text>
        <text x="18" y="46" fontSize="16" fontWeight="800" fill="#fff" className="font-hanken">A practical guide to hooks</text>

        <text x="18" y="84" fontSize="10" fontWeight="800" letterSpacing="1.4" fill={INK} fillOpacity="0.45" className="font-hanken">SUMMARY</text>
        <rect x="18" y="94" width="222" height="7" rx="3.5" fill={INK} fillOpacity="0.16" />
        <rect x="18" y="108" width="196" height="7" rx="3.5" fill={INK} fillOpacity="0.16" />
        <rect x="18" y="122" width="142" height="7" rx="3.5" fill={INK} fillOpacity="0.16" />

        <text x="18" y="156" fontSize="10" fontWeight="800" letterSpacing="1.4" fill={INK} fillOpacity="0.45" className="font-hanken">AUTO-TAGS</text>
        <Chip x={18} y={166} w={62} label="react" color="#1d52d8" />
        <Chip x={86} y={166} w={62} label="hooks" color="#258b30" />
        <Chip x={154} y={166} w={84} label="frontend" color="#9439f9" />

        <line x1="18" y1="208" x2="246" y2="208" stroke={INK} strokeOpacity="0.1" />
        <Lock x={18} y={214} s={0.8} fill="#258b30" />
        <text x="38" y="230" fontSize="12" fontWeight="700" fill="#258b30" className="font-dm-sans">Encrypted with your key</text>
      </g>
    </svg>
  );
}

const SPACES = [
  { name: 'UX Research', count: 24, color: '#9439f9', thumbs: ['#1d52d8', '#faa200', '#ea5834'] },
  { name: 'Design Inspo', count: 58, color: '#258b30', thumbs: ['#ea5834', '#9439f9', '#faa200', '#1d52d8'] },
  { name: 'Side Projects', count: 11, color: '#ea5834', thumbs: ['#258b30', '#1d52d8'] },
];

/** Tidy stacked collections with colour tabs and item counts. */
export function SpacesArt() {
  return (
    <svg
      viewBox="0 0 550 760"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full block"
      role="img"
      aria-label="Three spaces, UX Research, Design Inspo and Side Projects, each with its own colour and item count"
    >
      <defs>
        <pattern id="sp-grid" width="34" height="34" patternUnits="userSpaceOnUse">
          <path d="M34 0H0V34" fill="none" stroke="#fff" strokeOpacity="0.12" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="550" height="760" fill="#1d52d8" />
      <rect width="550" height="760" fill="url(#sp-grid)" />

      {/* Header */}
      <g transform="translate(64 92)">
        <text fontSize="13" fontWeight="800" letterSpacing="3" fill="#fff" fillOpacity="0.7" className="font-hanken">YOUR SPACES</text>
        <text y="58" fontSize="56" fontWeight="900" fill="#fff" className="font-hanken">Spaces</text>
      </g>

      {SPACES.map((s, i) => {
        const y = 210 + i * 150;
        const x = 64 + i * 14;
        return (
          <g key={s.name} transform={`translate(${x} ${y})`}>
            <rect x="7" y="7" width="408" height="124" rx="20" fill={INK} />
            <rect width="408" height="124" rx="20" fill={PAPER} />
            {/* colour tab */}
            <path d="M20 0H24V124H20A20 20 0 0 1 0 104V20A20 20 0 0 1 20 0Z" fill={s.color} />
            <rect width="408" height="124" rx="20" fill="none" stroke={INK} strokeWidth="2" />
            <text x="44" y="46" fontSize="24" fontWeight="800" fill={INK} className="font-hanken">{s.name}</text>
            <text x="44" y="72" fontSize="14" fontWeight="600" fill={INK} fillOpacity="0.5" className="font-dm-sans">{s.count} items</text>
            {/* mini thumbnails */}
            {s.thumbs.map((c, j) => (
              <rect key={j} x={44 + j * 40} y="86" width="32" height="22" rx="5" fill={c} stroke={INK} strokeWidth="1.5" />
            ))}
            {/* open button */}
            <g transform="translate(336 34)">
              <circle cx="22" cy="22" r="22" fill={s.color} stroke={INK} strokeWidth="2" />
              <path d="M14 22h16m-7-7l7 7-7 7" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </g>
        );
      })}

      {/* New space */}
      <g transform="translate(106 662)">
        <rect width="408" height="64" rx="18" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="2" strokeDasharray="8 8" />
        <text x="204" y="39" textAnchor="middle" fontSize="16" fontWeight="800" fill="#fff" fillOpacity="0.85" className="font-hanken">+ New space</text>
      </g>
    </svg>
  );
}
