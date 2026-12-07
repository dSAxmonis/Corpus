import { useNavigate } from 'react-router-dom';
import PaperButton from './PaperButton';

/*
 * "Private by design" — every claim here matches what the server actually does
 * (see docs/SECURITY_ARCHITECTURE.md). No "zero-knowledge" / "end-to-end"
 * wording: the server can decrypt, to show items to their owner and to run the
 * AI features the user leaves on.
 */
const POINTS = [
  {
    num: '01',
    title: 'Encrypted before it’s stored',
    desc: 'Titles, notes, links, tags, summaries and PDFs are sealed with AES-256-GCM before they ever reach the database.',
    bg: '#1d52d8',
    tex: '/images/pricing-3.jpg',
    light: true,
  },
  {
    num: '02',
    title: 'A key for every account',
    desc: 'Your library is locked with its own key. One account’s key can’t open anyone else’s items.',
    bg: '#258b30',
    tex: '/images/pricing-1.jpg',
    light: true,
  },
  {
    num: '03',
    title: 'The database alone is useless',
    desc: 'A leaked database or backup shows scrambled text, not your notes. The keys are kept apart from the data.',
    bg: '#ea5834',
    tex: '/images/pricing-2.jpg',
    light: true,
  },
  {
    num: '04',
    title: 'Keep anything away from AI',
    desc: 'Flip “Keep away from AI” before saving and that item is never sent to an AI provider.',
    bg: '#faa200',
    tex: '/images/pricing-1.jpg',
    light: false,
  },
  {
    num: '05',
    title: 'Delete means gone',
    desc: 'Deleting your account destroys your key, so whatever is left in backups can never be read again.',
    bg: '#9439f9',
    tex: '/images/pricing-1.jpg',
    light: true,
  },
];

function LockGlyph({ className = '' }) {
  return (
    <svg viewBox="0 0 18 22" className={className} aria-hidden="true">
      <path d="M4 9V6.5a5 5 0 0 1 10 0V9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="1" y="9" width="16" height="12" rx="2.5" fill="currentColor" />
    </svg>
  );
}

export default function PrivacySection() {
  const navigate = useNavigate();

  return (
    <section className="bg-transparent py-24 sm:py-32 px-5 lg:px-20 relative" id="privacy">
      <div className="max-w-5xl mx-auto relative z-10 text-center mb-16 sm:mb-20">
        <div className="mb-4 flex justify-center">
          <span className="font-architect text-[18px] sm:text-[22px] text-[#5b5b5b] tracking-wider inline-flex items-center gap-2 border-b border-[#5b5b5b]/60 pb-0.5">
            PRIVATE BY DESIGN
          </span>
        </div>
        <h2 className="font-f37 text-[48px] sm:text-[68px] lg:text-[88px] leading-[0.92] text-black tracking-tight uppercase">
          Locked by default
        </h2>
        <p className="font-dm-sans text-black/65 text-lg sm:text-xl mt-6 max-w-2xl mx-auto leading-relaxed">
          Your saves are encrypted the moment they reach us. Not readable in the database, not in backups, and never handed to AI when you say no.
        </p>
      </div>

      <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-5 sm:gap-6">
        {POINTS.map((p, i) => (
          <div
            key={p.num}
            className={`relative overflow-hidden rounded-[18px] border border-[#424242]/25 p-7 sm:p-8 flex flex-col justify-between min-h-[230px] ${
              i < 3 ? 'lg:col-span-2' : 'lg:col-span-3'
            } ${p.light ? 'text-white' : 'text-black'}`}
            style={{
              backgroundColor: p.bg,
              backgroundImage: `url(${p.tex})`,
              backgroundBlendMode: p.tex.endsWith('pricing-1.jpg') ? 'multiply' : 'normal',
              backgroundSize: 'cover',
              boxShadow: '6px 6px 0px rgba(0, 0, 0, 0.12)',
            }}
          >
            <div className="flex items-start justify-between">
              <span className={`font-hanken font-black text-4xl ${p.light ? 'text-white/35' : 'text-black/30'}`}>{p.num}</span>
              <LockGlyph className={`w-5 h-6 ${p.light ? 'text-white/80' : 'text-black/70'}`} />
            </div>
            <div className="mt-8">
              <h3 className="font-hanken font-black text-2xl sm:text-[26px] leading-tight mb-2">{p.title}</h3>
              <p className={`font-dm-sans text-[15px] leading-relaxed ${p.light ? 'text-white/85' : 'text-black/75'}`}>{p.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="max-w-6xl mx-auto mt-10 flex flex-col sm:flex-row items-center justify-between gap-6">
        <p className="font-dm-sans text-sm text-black/55 max-w-2xl text-center sm:text-left leading-relaxed">
          To be straight with you: our servers decrypt your items only to show them to you and to run the AI features you leave on.
        </p>
        <PaperButton text="How we protect it" isBlue onClick={() => navigate('/security')} />
      </div>
    </section>
  );
}
