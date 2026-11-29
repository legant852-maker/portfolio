const WORDS = [
  'SELECTED WORK',
  'ITZAYUSH',
  'REELS',
  'EDITS',
  'SHORT-FORM',
  'MOTION',
  'COLOUR',
];

const Row = () => (
  <div className="flex shrink-0 items-center">
    {WORDS.map((w, i) => (
      <span key={w} className="flex items-center">
        <span
          className={`font-display text-5xl sm:text-7xl lg:text-8xl px-6 sm:px-10 ${
            i % 2 ? 'text-outline' : 'text-white'
          }`}
        >
          {w}
        </span>
        <span className="w-3 h-3 sm:w-4 sm:h-4 rounded-full bg-[#E11D48]" />
      </span>
    ))}
  </div>
);

export const Marquee = () => (
  <div
    data-testid="editorial-marquee"
    className="relative border-y border-white/10 py-6 sm:py-8 overflow-hidden select-none"
    aria-hidden="true"
  >
    <div className="flex w-max marquee-track">
      <Row />
      <Row />
    </div>
  </div>
);
