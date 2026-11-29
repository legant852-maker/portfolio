import {useEffect, useMemo, useRef, useState} from 'react';
import {motion} from 'motion/react';
import {scrollToId} from './SmoothScroll';
import {VideoCard} from './VideoCard';
import {Lightbox} from './Lightbox';
import type {VideoItem} from '../types';

const Filters = ({
  cats,
  active,
  onChange,
}: {
  cats: string[];
  active: string;
  onChange: (cat: string) => void;
}) => (
  <div className="flex flex-wrap gap-2" data-testid="work-filters">
    {['All', ...cats].map((c) => (
      <button
        key={c}
        onClick={() => onChange(c)}
        data-testid={`filter-${c.toLowerCase().replace(/\s+/g, '-')}`}
        className={`font-mono text-xs tracking-[0.2em] uppercase px-4 py-2 border transition-colors duration-300 whitespace-nowrap shrink-0 ${
          active === c
            ? 'bg-white text-black border-white'
            : 'border-white/15 text-zinc-300 hover:border-white/50'
        }`}
      >
        {c}
      </button>
    ))}
  </div>
);

const Empty = () => (
  <div
    data-testid="work-empty-state"
    className="relative border border-white/10 aspect-[16/9] sm:aspect-[21/9] grid place-items-center overflow-hidden"
  >
    <div className="absolute inset-0 hero-spot opacity-60" />
    <div className="relative text-center px-6">
      <div className="font-mono text-xs tracking-[0.25em] text-zinc-400">
        STANDBY
      </div>
      <div className="font-display text-4xl sm:text-6xl text-white mt-4">
        NEW CUTS LOADING
      </div>
      <p className="text-sm text-zinc-400 mt-3">
        The first reels are on their way. Check back soon.
      </p>
    </div>
  </div>
);

export const WorkGrid = ({
  videos,
  initialId,
  externalOpenId,
  onClearExternalOpen,
}: {
  videos: VideoItem[];
  initialId?: string;
  externalOpenId?: string | null;
  onClearExternalOpen?: () => void;
}) => {
  const [active, setActive] = useState('All');
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const deepLinked = useRef(false);

  const cats = useMemo(
    () => [...new Set(videos.map((v) => v.category).filter(Boolean))],
    [videos]
  );

  const list =
    active === 'All' ? videos : videos.filter((v) => v.category === active);

  useEffect(() => {
    if (deepLinked.current || !initialId || videos.length === 0) return;
    deepLinked.current = true;
    const idx = videos.findIndex((v) => v.id === initialId);
    if (idx >= 0) {
      setActive('All');
      scrollToId('work');
      setOpenIdx(idx);
    }
  }, [videos, initialId]);

  useEffect(() => {
    if (!externalOpenId) return;
    const idx = list.findIndex((v) => v.id === externalOpenId);
    if (idx >= 0) {
      setOpenIdx(idx);
    } else {
      const fullIdx = videos.findIndex((v) => v.id === externalOpenId);
      if (fullIdx >= 0) {
        setActive('All');
        setOpenIdx(fullIdx);
      }
    }
    onClearExternalOpen?.();
  }, [externalOpenId, list, videos, onClearExternalOpen]);

  return (
    <section
      id="work"
      data-testid="work-section"
      className="mx-auto max-w-[1600px] px-5 sm:px-8 py-20 sm:py-32"
    >
      <motion.div
        initial={{opacity: 0, y: 40}}
        whileInView={{opacity: 1, y: 0}}
        viewport={{once: true, amount: 0.15}}
        transition={{duration: 1, ease: [0.16, 1, 0.3, 1]}}
        className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-12 sm:mb-16"
      >
        <div>
          <div className="flex items-center gap-3 font-mono text-xs tracking-[0.25em] text-zinc-400 mb-4">
            <span>( INDEX )</span>
            <span aria-hidden="true">·</span>
            <a
              href="https://drive.google.com/drive/folders/1Pgx2baUuj5GGZpoGdUY7ezLhqLpWOckh?usp=drive_link"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
              data-testid="work-drive-folder-link"
            >
              EDITED BY ITZAYUSH
            </a>
          </div>
          <h2 className="font-display text-7xl sm:text-8xl lg:text-9xl text-white leading-[0.85]">
            WORK
            <sup
              className="font-mono text-base sm:text-xl text-[#E11D48] align-top ml-2 tabular-nums"
              data-testid="work-count"
            >
              {String(videos.length).padStart(2, '0')}
            </sup>
          </h2>
        </div>

        {cats.length > 1 && (
          <Filters
            cats={cats}
            active={active}
            onChange={(c) => {
              setActive(c);
              setOpenIdx(null);
            }}
          />
        )}
      </motion.div>

      {list.length === 0 ? (
        <Empty />
      ) : (
        <div
          className={`justified ${list.length <= 2 ? 'justified-few' : ''} flex flex-wrap gap-3 sm:gap-4`}
          data-testid="work-grid"
        >
          {list.map((v, i) => (
            <VideoCard
              key={v.id}
              video={v}
              index={i}
              onOpen={(idx) => setOpenIdx(idx)}
            />
          ))}
          <div className="grow-[999]" aria-hidden="true" />
        </div>
      )}

      <Lightbox videos={list} index={openIdx} onChange={setOpenIdx} />
    </section>
  );
};
