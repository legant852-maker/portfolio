import {useRef, type MouseEvent, type ReactNode} from 'react';
import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {ArrowDownRight} from 'lucide-react';
import {posterUrl} from '../lib/api';
import {scrollToId} from './SmoothScroll';
import type {VideoItem} from '../types';

const ease = [0.16, 1, 0.3, 1] as const;

const MaskLine = ({
  children,
  delay,
  className = '',
}: {
  children: ReactNode;
  delay: number;
  className?: string;
}) => (
  <span className="block overflow-hidden pb-[0.04em]">
    <motion.span
      className={`block ${className}`}
      initial={{y: '105%'}}
      animate={{y: '0%'}}
      transition={{duration: 1.2, delay, ease}}
    >
      {children}
    </motion.span>
  </span>
);

const Corners = () => (
  <>
    {[
      'top-0 left-0 border-t border-l',
      'top-0 right-0 border-t border-r',
      'bottom-0 left-0 border-b border-l',
      'bottom-0 right-0 border-b border-r',
    ].map((c) => (
      <span key={c} className={`absolute w-5 h-5 border-white/50 ${c}`} />
    ))}
  </>
);

export const Hero = ({
  feature,
  onOpenFeature,
}: {
  feature?: VideoItem;
  onOpenFeature?: (video: VideoItem) => void;
}) => {
  const ref = useRef<HTMLElement>(null);
  const {scrollYProgress} = useScroll({
    target: ref,
    offset: ['start start', 'end start'],
  });

  const titleY = useTransform(scrollYProgress, [0, 1], ['0%', '35%']);
  const frameY = useTransform(scrollYProgress, [0, 1], ['0%', '-25%']);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [9, -9]), {
    stiffness: 80,
    damping: 18,
  });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-12, 12]), {
    stiffness: 80,
    damping: 18,
  });

  const onMove = (e: MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };

  return (
    <section
      ref={ref}
      onMouseMove={onMove}
      data-testid="hero-section"
      className="relative min-h-[100svh] pt-24 pb-10 overflow-hidden flex flex-col"
    >
      <div className="absolute inset-0 hero-spot pointer-events-none" />
      <div className="relative mx-auto w-full max-w-[1600px] px-5 sm:px-8 flex-1 flex flex-col">
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          transition={{duration: 1, delay: 0.1}}
          className="flex justify-between font-mono text-xs tracking-[0.25em] text-zinc-400"
        >
          <span>VIDEO EDITOR / REELS</span>
          <span className="hidden sm:inline tabular-nums">
            SELECTED WORK — {new Date().getFullYear()}
          </span>
        </motion.div>

        <div
          className="relative flex-1 flex items-center"
          style={{perspective: 1200}}
        >
          {feature && (
            <motion.button
              type="button"
              onClick={() => onOpenFeature?.(feature)}
              style={{
                y: frameY,
                rotateX: rx,
                rotateY: ry,
                transformStyle: 'preserve-3d',
              }}
              initial={{clipPath: 'inset(50% 50% 50% 50%)', opacity: 0}}
              animate={{clipPath: 'inset(0% 0% 0% 0%)', opacity: 1}}
              transition={{duration: 1.6, delay: 0.9, ease}}
              className="group absolute right-0 sm:right-[6%] top-[8%] w-[46%] sm:w-[28%] lg:w-[22%] aspect-[3/4] z-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
              data-testid="hero-feature-frame"
              aria-label={`Play featured cut: ${feature.title}`}
            >
              <img
                src={posterUrl(feature.id)}
                alt={feature.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover grayscale-[35%] brightness-75 group-hover:grayscale-0 group-hover:brightness-100 transition-all duration-500"
              />
              <Corners />
              <span className="absolute -bottom-6 left-0 font-mono text-[11px] tracking-[0.2em] text-zinc-400 group-hover:text-white transition-colors whitespace-nowrap">
                FEATURED / {feature.title.toUpperCase()}
              </span>
            </motion.button>
          )}

          <motion.h1
            style={{y: titleY, opacity: fade, rotateX: rx, rotateY: ry}}
            className="relative z-10 font-display uppercase leading-[0.82] tracking-[-0.01em] text-white w-full pointer-events-none"
            data-testid="hero-title"
          >
            <MaskLine
              delay={0.35}
              className="text-[23vw] sm:text-[19vw] lg:text-[17.5vw]"
            >
              ITZAYUSH
            </MaskLine>
            <MaskLine
              delay={0.55}
              className="text-[11vw] sm:text-[8vw] lg:text-[6.5vw] text-outline pl-[1vw] pt-[1.6vw]"
            >
              CUTS THAT MOVE
            </MaskLine>
          </motion.h1>
        </div>

        <motion.div
          initial={{opacity: 0, y: 20}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 1, delay: 1.1, ease}}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-t border-white/10 pt-6"
        >
          <p className="max-w-md text-sm sm:text-base text-zinc-400 leading-relaxed">
            No intro, no noise. Just the work — reels and edits, frame by frame.
          </p>
          <button
            onClick={() => scrollToId('work')}
            data-testid="hero-scroll-work-btn"
            className="group self-start sm:self-auto flex items-center gap-4 font-mono text-xs tracking-[0.25em] text-white whitespace-nowrap shrink-0"
          >
            <span className="relative">
              WATCH THE WORK
              <span className="absolute left-0 -bottom-1 h-px w-full bg-white origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500" />
            </span>
            <span className="w-12 h-12 rounded-full border border-white/30 grid place-items-center group-hover:bg-[#E11D48] group-hover:border-[#E11D48] transition-colors duration-300">
              <ArrowDownRight className="w-4 h-4 group-hover:rotate-45 transition-transform duration-300" />
            </span>
          </button>
        </motion.div>
      </div>
    </section>
  );
};
