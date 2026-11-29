import {useEffect, useRef, useState} from 'react';
import {motion} from 'motion/react';
import {Film, Play} from 'lucide-react';
import {fmtDuration, posterUrl, streamUrl} from '../lib/api';
import type {VideoItem} from '../types';

const ratioOf = (v: VideoItem) =>
  v.width && v.height
    ? v.width / v.height
    : v.orientation === 'horizontal'
      ? 16 / 9
      : 9 / 16;

export const VideoCard = ({
  video,
  index,
  onOpen,
}: {
  video: VideoItem;
  index: number;
  onOpen: (index: number) => void;
}) => {
  const vref = useRef<HTMLVideoElement>(null);
  const [hover, setHover] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [imgErr, setImgErr] = useState(false);
  const [pos, setPos] = useState({x: 0, y: 0});

  const ar = Math.min(Math.max(ratioOf(video), 0.5), 2.4);

  useEffect(() => {
    const el = vref.current;
    if (!el) return;
    if (hover) {
      el.muted = true;
      el.play()
        .then(() => setPlaying(true))
        .catch(() => {});
    } else {
      el.pause();
      setPlaying(false);
    }
  }, [hover]);

  return (
    <motion.button
      type="button"
      initial={{opacity: 0, y: 60}}
      whileInView={{opacity: 1, y: 0}}
      viewport={{once: true, amount: 0.1}}
      transition={{
        duration: 1,
        delay: (index % 4) * 0.08,
        ease: [0.16, 1, 0.3, 1],
      }}
      onClick={() => onOpen(index)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setPos({x: e.clientX - r.left, y: e.clientY - r.top});
      }}
      data-testid={`video-card-${video.id}`}
      className="group relative text-left cursor-none-desktop focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
      style={{
        flexGrow: ar,
        flexBasis: `calc(${ar} * var(--row-h))`,
      }}
    >
      <div
        className="relative w-full overflow-hidden bg-[#121216]"
        style={{aspectRatio: ar}}
      >
        {(!video.has_poster || imgErr) && (
          <div className="absolute inset-0 bg-gradient-to-br from-[#18181f] via-[#101014] to-[#1a0b10] flex items-center justify-center">
            <Film className="w-8 h-8 text-zinc-600" />
          </div>
        )}

        {video.has_poster && !imgErr && (
          <img
            src={posterUrl(video.id)}
            alt={video.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgErr(true)}
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-[1.06]"
          />
        )}

        <video
          ref={vref}
          src={streamUrl(video.id)}
          muted
          loop
          playsInline
          preload="metadata"
          onPlaying={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
            playing || !video.has_poster ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/0 to-black/30 pointer-events-none" />

        <div className="absolute top-3 left-3 right-3 flex justify-between font-mono text-[11px] tracking-[0.2em] text-white/90 tabular-nums">
          <span>{String(index + 1).padStart(2, '0')}</span>
          <span className="flex items-center gap-1.5">
            {playing && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48] rec-dot" />
            )}
            {fmtDuration(video.duration)}
          </span>
        </div>

        <span
          className="hidden md:grid absolute w-20 h-20 -ml-10 -mt-10 rounded-full bg-white text-black place-items-center font-mono text-[11px] tracking-[0.2em] pointer-events-none transition-[transform,opacity] duration-300"
          style={{
            left: pos.x,
            top: pos.y,
            transform: `scale(${hover ? 1 : 0.3})`,
            opacity: hover ? 1 : 0,
          }}
        >
          PLAY
        </span>

        <span className="md:hidden absolute bottom-3 right-3 w-9 h-9 rounded-full bg-white/90 text-black grid place-items-center">
          <Play className="w-4 h-4 fill-black" />
        </span>

        <div className="absolute bottom-0 inset-x-0 p-3 sm:p-4 pr-14 md:pr-4">
          <div className="font-mono text-[11px] tracking-[0.2em] text-zinc-300 uppercase">
            {video.category}
            {video.client ? ` / ${video.client}` : ''}
          </div>
          <div className="font-display text-xl sm:text-2xl text-white uppercase leading-tight mt-1 translate-y-1 group-hover:translate-y-0 transition-transform duration-500 line-clamp-2">
            {video.title}
          </div>
        </div>
      </div>
    </motion.button>
  );
};
