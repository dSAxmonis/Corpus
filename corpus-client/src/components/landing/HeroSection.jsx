import HeroCards from './HeroCards';

export default function HeroSection() {
  return (
    <div className="relative" id="main-trigger">
      <div className="h-screen w-full overflow-hidden relative bg-transparent" id="sticky-container">
        <main className="relative h-full bg-transparent">

          {/*
           * HERO TEXT — z-10 (behind the z-20 floating cards).
           * Fully centred both horizontally and vertically.
           */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center text-center z-10 px-4 md:px-10 pointer-events-none"
            id="hero-text"
          >
            <h1
              className="text-[#ea5834] text-[2.8rem] sm:text-[3.5rem] md:text-[4.2rem] lg:text-[4.6rem] leading-[1.05] font-black tracking-tight font-hanken"
              id="hero-title"
            >
              Remember everything <br />
              Organise nothing
            </h1>

            <div
              className="mt-8 md:mt-10 flex flex-wrap justify-center items-center gap-x-2 gap-y-3 text-black text-lg md:text-xl font-medium font-dm-sans max-w-2xl"
              id="hero-description"
            >
              <span className="opacity-70">All your</span>
              <span className="px-4 py-1.5 rounded-full border border-black bg-[#faa200]/10 text-[#faa200] font-bold text-sm">
                notes
              </span>
              <span className="px-4 py-1.5 rounded-full border border-black bg-[#9439f9]/10 text-[#9439f9] font-bold text-sm">
                bookmarks
              </span>
              <span className="px-4 py-1.5 rounded-full border border-black bg-[#1d52d8]/10 text-[#1d52d8] font-bold text-sm">
                inspiration
              </span>
              <div className="w-full flex flex-wrap justify-center items-center gap-x-2 gap-y-2">
                <span className="px-4 py-1.5 rounded-full border border-black bg-[#ea5834]/10 text-[#ea5834] font-bold text-sm">
                  articles
                </span>
                <span className="opacity-70">and</span>
                <span className="px-4 py-1.5 rounded-full border border-black bg-[#258b30]/10 text-[#258b30] font-bold text-sm">
                  images
                </span>
                <span className="opacity-70">in one single, private place.</span>
              </div>
            </div>

            <div
              className="mt-7 inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-black/70 bg-[#fdfbf7]/80 text-black font-dm-sans font-bold text-[13px] shadow-[3px_3px_0_rgba(0,0,0,0.12)]"
              id="hero-trust"
            >
              <svg viewBox="0 0 18 22" className="w-3.5 h-4 text-[#258b30]" aria-hidden="true">
                <path d="M4 9V6.5a5 5 0 0 1 10 0V9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                <rect x="1" y="9" width="16" height="12" rx="2.5" fill="currentColor" />
              </svg>
              Encrypted with your own key
            </div>
          </div>

          {/* Floating Cards — z-20, above the hero text */}
          <HeroCards />
        </main>
      </div>
    </div>
  );
}
