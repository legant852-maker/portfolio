export const LogoMark = ({className = 'w-8 h-8'}: {className?: string}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect
      x="3"
      y="3"
      width="58"
      height="58"
      rx="2"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
    />
    <path
      d="M14 50 L32 12 L50 50"
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinejoin="miter"
    />
    <path d="M22 37 H42" stroke="currentColor" strokeWidth="4" />
    <path d="M28 41 L28 49 L36 45 Z" fill="#E11D48" />
  </svg>
);

export const Wordmark = () => (
  <span className="flex items-center gap-3 whitespace-nowrap shrink-0" data-testid="header-logo">
    <LogoMark className="w-7 h-7 text-white shrink-0" />
    <span className="font-display text-xl tracking-[0.08em] text-white leading-none">
      ITZAYUSH
    </span>
  </span>
);
