import {useState} from 'react';
import {toast} from 'sonner';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Film,
  Link2,
  Trash2,
} from 'lucide-react';
import {
  deleteVideo,
  fmtDuration,
  formatError,
  posterUrl,
  reorderVideos,
  updateVideo,
} from '../../lib/api';
import {shareVideo} from '../../lib/share';
import type {VideoItem} from '../../types';

const Row = ({
  v,
  i,
  total,
  onMove,
  onDelete,
  onSave,
}: {
  v: VideoItem;
  i: number;
  total: number;
  onMove: (i: number, delta: number) => void;
  onDelete: (id: string) => void;
  onSave: (id: string, body: {title: string; category: string}) => void;
}) => {
  const [title, setTitle] = useState(v.title);
  const [category, setCategory] = useState(v.category);
  const [imgErr, setImgErr] = useState(false);

  const dirty = title !== v.title || category !== v.category;
  const btn =
    'w-9 h-9 grid place-items-center border border-white/10 text-zinc-300 hover:text-white hover:border-white/40 disabled:opacity-30 transition-colors';

  return (
    <li
      className="flex gap-4 items-center border-b border-white/10 py-4"
      data-testid={`admin-video-row-${v.id}`}
    >
      <span className="font-mono text-xs text-zinc-400 w-6 tabular-nums">
        {String(i + 1).padStart(2, '0')}
      </span>
      <div className="w-14 sm:w-20 shrink-0 aspect-[3/4] bg-[#121216] overflow-hidden grid place-items-center">
        {v.has_poster && !imgErr ? (
          <img
            src={posterUrl(v.id)}
            alt={v.title}
            referrerPolicy="no-referrer"
            onError={() => setImgErr(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <Film className="w-5 h-5 text-zinc-600" />
        )}
      </div>
      <div className="flex-1 min-w-0 space-y-1">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          data-testid={`admin-edit-title-${v.id}`}
          className="w-full bg-transparent outline-none text-white font-medium border-b border-transparent focus:border-white/30"
        />
        <div className="flex items-center gap-3">
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            data-testid={`admin-edit-category-${v.id}`}
            className="w-36 bg-transparent outline-none font-mono text-[11px] tracking-[0.15em] uppercase text-zinc-400 border-b border-transparent focus:border-white/30"
          />
          <span className="font-mono text-[11px] text-zinc-500 tabular-nums whitespace-nowrap">
            {fmtDuration(v.duration)} ·{' '}
            {v.orientation === 'horizontal' ? '16:9' : '9:16'}
          </span>
        </div>
      </div>

      <div className="flex gap-1.5 shrink-0 flex-wrap justify-end max-w-[126px] sm:max-w-none">
        {dirty && (
          <button
            onClick={() => onSave(v.id, {title, category})}
            className={`${btn} text-emerald-400`}
            data-testid={`admin-save-${v.id}`}
            aria-label="Save"
          >
            <Check className="w-4 h-4" />
          </button>
        )}
        <button
          onClick={() => shareVideo(v)}
          className={btn}
          data-testid={`admin-copy-link-${v.id}`}
          aria-label="Copy link"
          title="Copy share link"
        >
          <Link2 className="w-4 h-4" />
        </button>
        <button
          onClick={() => onMove(i, -1)}
          disabled={i === 0}
          className={btn}
          data-testid={`admin-move-up-${v.id}`}
          aria-label="Move up"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <button
          onClick={() => onMove(i, 1)}
          disabled={i === total - 1}
          className={btn}
          data-testid={`admin-move-down-${v.id}`}
          aria-label="Move down"
        >
          <ArrowDown className="w-4 h-4" />
        </button>
        <button
          onClick={() => onDelete(v.id)}
          className={`${btn} hover:border-[#E11D48] hover:text-[#E11D48]`}
          data-testid={`admin-delete-${v.id}`}
          aria-label="Delete"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </li>
  );
};

export const VideoManager = ({
  videos,
  setVideos,
  reload,
}: {
  videos: VideoItem[];
  setVideos: (list: VideoItem[]) => void;
  reload: () => void;
}) => {
  const call = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) toast.success(ok);
    } catch (e) {
      toast.error(formatError(e));
    }
    reload();
  };

  const onMove = (i: number, d: number) => {
    const next = [...videos];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setVideos(next);
    call(() => reorderVideos(next.map((v) => v.id)));
  };

  const onDelete = (id: string) =>
    call(() => deleteVideo(id), 'Removed');

  const onSave = (id: string, body: {title: string; category: string}) =>
    call(() => updateVideo(id, body), 'Saved');

  return (
    <section data-testid="admin-video-list">
      <div className="font-mono text-xs tracking-[0.25em] text-zinc-400">
        02. LIBRARY
      </div>
      <h2 className="font-display text-4xl sm:text-5xl text-white mt-2 mb-6 tabular-nums">
        ON THE WORK PAGE{' '}
        <span className="text-[#E11D48]">{videos.length}</span>
      </h2>
      {videos.length === 0 ? (
        <p
          className="text-zinc-400 text-sm border border-white/10 p-8"
          data-testid="admin-empty"
        >
          Nothing uploaded yet. Your first video will appear here and on the
          public Work page.
        </p>
      ) : (
        <ul className="border-t border-white/10">
          {videos.map((v, i) => (
            <Row
              key={`${v.id}-${v.title}-${v.category}`}
              v={v}
              i={i}
              total={videos.length}
              onMove={onMove}
              onDelete={onDelete}
              onSave={onSave}
            />
          ))}
        </ul>
      )}
    </section>
  );
};
