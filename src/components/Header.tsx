import {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {motion} from 'motion/react';
import {Wordmark} from './Logo';
import {scrollToId} from './SmoothScroll';

const Timecode = () => {
  const [f, setF] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setF((v) => v + 1), 1000 / 24);
    return () => clearInterval(id);
  }, []);
  const p = (n: number) => String(n).padStart(2, '0');
  const s = Math.floor(f / 24);
  return (
    <span
      data-testid="header-timecode"
      className="font-mono text-xs tracking-widest text-zinc-400 tabular-nums whitespace-nowrap"
    >
      {p(Math.floor(s / 3600))}:{p(Math.floor(s / 60) % 60)}:{p(s % 60)}:{p(f % 24)}
    </span>
  );
};

export const Header = ({count}: {count: number}) => (
  <motion.header
    initial={{y: -24, opacity: 0}}
    animate={{y: 0, opacity: 1}}
    transition={{duration: 0.9, delay: 0.2, ease: [0.16, 1, 0.3, 1]}}
    className="fixed top-0 inset-x-0 z-50 border-b border-white/[0.07] bg-[#070709]/70 backdrop-blur-xl"
  >
    <div className="mx-auto max-w-[1600px] px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
      <button
        onClick={() => {
          if (window.__lenis) window.__lenis.scrollTo(0);
          else window.scrollTo({top: 0, behavior: 'smooth'});
        }}
        data-testid="header-home-btn"
        aria-label="Top"
        className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
      >
        <Wordmark />
      </button>

      <nav className="hidden md:flex items-center gap-6">
        <div className="flex items-center gap-2 pr-4 border-r border-white/10">
          <span className="w-2 h-2 rounded-full bg-[#E11D48] rec-dot" aria-hidden="true" />
          <span className="font-mono text-xs tracking-widest text-zinc-300 mr-1">REC</span>
          <Timecode />
        </div>
        <button
          onClick={() => scrollToId('work')}
          className="font-mono text-xs tracking-[0.2em] uppercase text-zinc-400 hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          Work
        </button>
        <button
          onClick={() => scrollToId('contact')}
          className="font-mono text-xs tracking-[0.2em] uppercase text-zinc-400 hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          Contact
        </button>
        <Link
          to="/admin"
          data-testid="nav-admin-link"
          className="font-mono text-xs tracking-[0.2em] uppercase text-zinc-400 hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          Upload Cut
        </Link>
      </nav>

      <div className="flex items-center gap-3 shrink-0">
        <Link
          to="/admin"
          className="md:hidden font-mono text-[11px] tracking-[0.18em] uppercase text-zinc-300 hover:text-white px-2.5 py-2 whitespace-nowrap shrink-0"
        >
          Upload
        </Link>
        <button
          onClick={() => scrollToId('work')}
          data-testid="nav-work-tab"
          className="group relative font-mono text-xs tracking-[0.25em] text-white px-4 py-2 border border-white/20 hover:border-white/60 hover:bg-white hover:text-black transition-colors duration-300 whitespace-nowrap shrink-0"
        >
          WORK{' '}
          <span className="text-zinc-400 group-hover:text-black/60 tabular-nums">
            [{String(count).padStart(2, '0')}]
          </span>
        </button>
      </div>
    </div>
  </motion.header>
);
