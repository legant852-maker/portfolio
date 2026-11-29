import {useRef, useState, type FormEvent} from 'react';
import {toast} from 'sonner';
import {CloudUpload} from 'lucide-react';
import {
  completeUpload,
  formatError,
  startUploadSession,
  uploadChunk,
} from '../../lib/api';

const CHUNK = 8 * 1024 * 1024;
const CATS = ['Reel', 'Short Film', 'Commercial', 'Music Video', 'YouTube', 'Minecraft Shorts'];
const VIDEO_EXTS = /\.(mp4|mov|webm|m4v|mkv|avi)$/i;

interface VideoMeta {
  width: number;
  height: number;
  duration: number;
  poster: Blob | null;
}

const readVideo = (file: File): Promise<VideoMeta> =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'metadata';
    v.src = url;

    let finished = false;
    const done = (poster: Blob | null) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve({
        width: v.videoWidth || 1080,
        height: v.videoHeight || 1920,
        duration: Number.isFinite(v.duration) ? v.duration : 0,
        poster,
      });
      URL.revokeObjectURL(url);
    };

    const timer = setTimeout(() => done(null), 2500);

    v.onloadeddata = () => {
      try {
        v.currentTime = Math.min(0.4, (v.duration || 1) / 2);
      } catch {
        done(null);
      }
    };

    v.onseeked = () => {
      try {
        const scale = Math.min(1, 720 / (v.videoWidth || 720));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round((v.videoWidth || 720) * scale));
        c.height = Math.max(1, Math.round((v.videoHeight || 1280) * scale));
        const ctx = c.getContext('2d');
        if (!ctx) {
          done(null);
          return;
        }
        ctx.drawImage(v, 0, 0, c.width, c.height);
        c.toBlob((b) => done(b), 'image/jpeg', 0.85);
      } catch {
        done(null);
      }
    };

    v.onerror = () => done(null);
  });

export const UploadPanel = ({onUploaded}: {onUploaded: () => void}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [meta, setMeta] = useState<VideoMeta | null>(null);
  const [preview, setPreview] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Reel');
  const [clientName, setClientName] = useState('');
  const [progress, setProgress] = useState<number | null>(null);

  const pick = async (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('video/') && !VIDEO_EXTS.test(f.name)) {
      toast.error('Please choose a video file (MP4, MOV, WEBM, MKV)');
      return;
    }
    setFile(f);
    setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    const m = await readVideo(f);
    setMeta(m);
    setPreview(m.poster ? URL.createObjectURL(m.poster) : '');
  };

  const reset = () => {
    setFile(null);
    setMeta(null);
    setPreview('');
    setTitle('');
    setClientName('');
    setProgress(null);
  };

  const upload = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    try {
      setProgress(0);
      const {upload_id} = await startUploadSession();
      for (let off = 0; off < file.size; off += CHUNK) {
        await uploadChunk(upload_id, file.slice(off, off + CHUNK));
        setProgress(
          Math.round((Math.min(off + CHUNK, file.size) / file.size) * 92)
        );
      }

      const fd = new FormData();
      fd.append('title', title);
      fd.append('category', category);
      fd.append('client_name', clientName);
      fd.append(
        'orientation',
        meta && meta.width > meta.height ? 'horizontal' : 'vertical'
      );
      fd.append('width', String(meta?.width || 1080));
      fd.append('height', String(meta?.height || 1920));
      fd.append('duration', String(meta?.duration || 0));
      fd.append('filename', file.name);
      fd.append('content_type', file.type || 'video/mp4');
      if (meta?.poster) fd.append('poster', meta.poster, 'poster.jpg');

      await completeUpload(upload_id, fd);
      setProgress(100);
      toast.success('Video is live on your Work page');
      reset();
      onUploaded();
    } catch (err) {
      toast.error(formatError(err));
      setProgress(null);
    }
  };

  const field =
    'w-full bg-[#0f0f12] border border-white/10 focus:border-white/50 outline-none px-4 py-3 text-sm text-white placeholder:text-zinc-500 transition-colors';
  const busy = progress !== null;

  return (
    <form
      onSubmit={upload}
      data-testid="admin-add-video-form"
      className="lg:sticky lg:top-8 self-start"
    >
      <div className="font-mono text-xs tracking-[0.25em] text-zinc-400">
        01. UPLOAD
      </div>
      <h2 className="font-display text-5xl text-white mt-2 mb-6">NEW CUT</h2>

      <input
        ref={inputRef}
        type="file"
        accept="video/*,.mp4,.mov,.webm,.m4v,.mkv,.avi"
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
        data-testid="admin-file-input"
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files?.[0]);
        }}
        data-testid="admin-file-dropzone"
        className="relative w-full aspect-video border border-dashed border-white/20 hover:border-white/60 bg-[#0f0f12] grid place-items-center overflow-hidden transition-colors"
      >
        {preview ? (
          <img
            src={preview}
            alt="preview"
            className="absolute inset-0 w-full h-full object-contain"
          />
        ) : file ? (
          <div className="text-center px-4">
            <CloudUpload className="w-7 h-7 mx-auto text-[#E11D48]" />
            <div className="font-mono text-xs tracking-[0.15em] text-white mt-3 truncate max-w-[260px]">
              {file.name}
            </div>
            <div className="text-xs text-zinc-400 mt-1">
              Ready to publish &amp; auto-optimize
            </div>
          </div>
        ) : (
          <div className="text-center">
            <CloudUpload className="w-7 h-7 mx-auto text-zinc-300" />
            <div className="font-mono text-xs tracking-[0.2em] text-zinc-300 mt-3">
              DROP VIDEO OR CLICK
            </div>
            <div className="text-xs text-zinc-500 mt-1">
              MP4 / MOV / WEBM / MKV
            </div>
          </div>
        )}
      </button>

      <div className="mt-4 space-y-3">
        <input
          className={field}
          placeholder="Cut title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          data-testid="admin-title-input"
        />
        <input
          className={field}
          list="cats"
          placeholder="Category (e.g. Reel)"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          data-testid="admin-category-input"
        />
        <datalist id="cats">
          {CATS.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <input
          className={field}
          placeholder="Client / brand (optional)"
          value={clientName}
          onChange={(e) => setClientName(e.target.value)}
          data-testid="admin-client-input"
        />
      </div>

      {busy && (
        <div className="mt-6" data-testid="admin-upload-progress">
          <div className="h-px bg-white/10">
            <div
              className="h-px bg-[#E11D48] transition-[width] duration-300"
              style={{width: `${progress}%`}}
            />
          </div>
          <div className="font-mono text-[11px] tracking-[0.2em] text-zinc-400 mt-2 tabular-nums">
            {progress >= 92 ? 'PROCESSING VIDEO…' : `UPLOADING ${progress}%`}
          </div>
        </div>
      )}

      <button
        disabled={!file || busy}
        data-testid="admin-upload-submit"
        className="mt-6 w-full bg-white text-black font-mono text-xs tracking-[0.25em] py-4 hover:bg-[#E11D48] hover:text-white transition-colors disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-black"
      >
        {busy ? 'PUBLISHING…' : 'PUBLISH TO WORK'}
      </button>
    </form>
  );
};
