import {useEffect, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Share2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {fmtDuration, posterUrl, streamUrl} from '../lib/api';
import {shareVideo} from '../lib/share';
import type {VideoItem} from '../types';

export const Lightbox = ({
  videos,
  index,
  onChange,
}: {
  videos: VideoItem[];
  index: number | null;
  onChange: (next: number | null | ((prev: number | null) => number | null)) => void;
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playError, setPlayError] = useState<string | null>(null);

  const open = index !== null && Boolean(videos[index]);
  const v = open && index !== null ? videos[index] : null;

  const go = (d: number) => {
    if (index === null || videos.length === 0) return;
    onChange((index + d + videos.length) % videos.length);
  };

  useEffect(() => {
    if (!v) return undefined;
    window.history.replaceState(null, '', `/work/${v.id}`);
    return () => {
      window.history.replaceState(null, '', '/');
    };
  }, [v]);

  useEffect(() => {
    const el = videoRef.current;
    if (!v || !el) return;
    setPlayError(null);
    el.muted = false;
    setIsMuted(false);

    const startPlayback = async () => {
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        // Browsers inside iframes often block unmuted autoplay; fall back to muted autoplay so the video always runs immediately.
        try {
          el.muted = true;
          setIsMuted(true);
          await el.play();
          setIsPlaying(true);
        } catch {
          setIsPlaying(false);
        }
      }
    };

    startPlayback();
  }, [v?.id]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onChange(null);
      if (e.key === 'ArrowRight') {
        onChange((i) => (i === null ? 0 : (i + 1) % videos.length));
      }
      if (e.key === 'ArrowLeft') {
        onChange((i) =>
          i === null ? 0 : (i - 1 + videos.length) % videos.length
        );
      }
      if (e.key === ' ' && videoRef.current) {
        e.preventDefault();
        if (videoRef.current.paused) {
          videoRef.current.play().catch(() => {});
        } else {
          videoRef.current.pause();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    window.__lenis?.stop();
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      window.__lenis?.start();
      document.body.style.overflow = '';
    };
  }, [open, videos.length, onChange]);

  const toggleMute = () => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setIsMuted(el.muted);
    if (el.paused) {
      el.play().catch(() => {});
    }
  };

  const forcePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    el.play().catch(() => {
      el.muted = true;
      setIsMuted(true);
      el.play().catch(() => {});
    });
  };

  return (
    <AnimatePresence>
      {v && index !== null && (
        <motion.div
          key="lightbox"
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.4}}
          onClick={() => onChange(null)}
          data-testid="video-lightbox-modal"
          className="fixed inset-0 z-[60] bg-[#050506]/95 backdrop-blur-md flex flex-col"
        >
          <div
            className="flex items-center justify-between px-5 sm:px-8 h-16 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="font-mono text-xs tracking-[0.2em] text-zinc-300 truncate pr-4 tabular-nums">
              <span>{String(index + 1).padStart(2, '0')}</span>
              {' / '}
              <span>{String(videos.length).padStart(2, '0')}</span>
              {' — '}
              <span className="text-white">{v.title.toUpperCase()}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleMute}
                data-testid="lightbox-mute-btn"
                className="h-11 px-4 rounded-full border border-white/20 flex items-center gap-2 font-mono text-xs tracking-[0.2em] text-white hover:bg-white hover:text-black transition-colors whitespace-nowrap"
              >
                {isMuted ? (
                  <>
                    <VolumeX className="w-4 h-4 text-[#E11D48]" />
                    <span className="hidden sm:inline">UNMUTE</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span className="hidden sm:inline">SOUND ON</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => shareVideo(v)}
                data-testid="lightbox-share-btn"
                className="h-11 px-4 rounded-full border border-white/20 flex items-center gap-2 font-mono text-xs tracking-[0.2em] text-white hover:bg-[#E11D48] hover:border-[#E11D48] transition-colors whitespace-nowrap"
              >
                <Share2 className="w-4 h-4" />
                <span className="hidden sm:inline">SHARE</span>
              </button>
              <button
                type="button"
                onClick={() => onChange(null)}
                data-testid="lightbox-close-btn"
                aria-label="Close"
                className="w-11 h-11 rounded-full border border-white/20 grid place-items-center text-white hover:bg-white hover:text-black transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-20 pb-4">
            <div
              className="relative flex items-center justify-center max-h-full max-w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <motion.video
                ref={videoRef}
                key={v.id}
                initial={{opacity: 0, scale: 0.96}}
                animate={{opacity: 1, scale: 1}}
                transition={{duration: 0.5, ease: [0.16, 1, 0.3, 1]}}
                src={streamUrl(v.id)}
                poster={v.has_poster ? posterUrl(v.id) : undefined}
                controls
                autoPlay
                playsInline
                preload="auto"
                onPlay={() => {
                  setIsPlaying(true);
                  setPlayError(null);
                }}
                onPause={() => setIsPlaying(false)}
                onVolumeChange={(e) => setIsMuted(e.currentTarget.muted)}
                onError={() =>
                  setPlayError('Unable to decode this video in browser.')
                }
                data-testid="lightbox-video-player"
                className="max-h-[calc(100vh-140px)] max-w-full bg-black shadow-[0_0_120px_rgba(225,29,72,0.15)]"
              />

              {!isPlaying && !playError && (
                <button
                  type="button"
                  onClick={forcePlay}
                  aria-label="Play video"
                  className="absolute inset-0 m-auto w-20 h-20 rounded-full bg-white/95 text-black grid place-items-center shadow-xl hover:bg-[#E11D48] hover:text-white transition-colors"
                >
                  <Play className="w-8 h-8 fill-current ml-1" />
                </button>
              )}

              {playError && (
                <div className="absolute inset-0 bg-black/80 grid place-items-center p-6 text-center">
                  <p className="font-mono text-xs tracking-[0.15em] text-rose-400">
                    {playError}
                  </p>
                </div>
              )}
            </div>

            {videos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    go(-1);
                  }}
                  data-testid="lightbox-prev-btn"
                  aria-label="Previous"
                  className="absolute left-2 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 border border-white/20 grid place-items-center text-white hover:bg-white hover:text-black transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    go(1);
                  }}
                  data-testid="lightbox-next-btn"
                  aria-label="Next"
                  className="absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 border border-white/20 grid place-items-center text-white hover:bg-white hover:text-black transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="px-5 sm:px-8 py-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 font-mono text-[11px] tracking-[0.2em] text-zinc-400 uppercase tabular-nums shrink-0"
          >
            <span>
              {v.category}
              {v.client ? ` · ${v.client}` : ''}
            </span>
            <span>
              {v.orientation === 'horizontal' ? '16:9' : '9:16'} ·{' '}
              {fmtDuration(v.duration)}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
