import {execFile} from 'child_process';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express, {type NextFunction, type Request, type Response} from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import {promisify} from 'util';

const execFileAsync = promisify(execFile);

dotenv.config();

const PORT = 3000;
const ROOT = process.cwd();
const STORAGE_DIR = path.join(ROOT, 'storage');
const SEED_DIR = path.join(STORAGE_DIR, 'seed');
const UPLOADS_DIR = path.join(STORAGE_DIR, 'uploads');
const TMP_DIR = path.join(STORAGE_DIR, 'tmp');
const DB_PATH = path.join(STORAGE_DIR, 'videos.json');

fs.mkdirSync(SEED_DIR, {recursive: true});
fs.mkdirSync(UPLOADS_DIR, {recursive: true});
fs.mkdirSync(TMP_DIR, {recursive: true});

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'ayush@itzayush.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'itzayush2026';
const ADMIN_SECRET = process.env.ADMIN_SECRET || 'itzayush-studio-secret-2026';

interface StoredVideo {
  id: string;
  title: string;
  category: string;
  client: string;
  orientation: 'vertical' | 'horizontal';
  width: number;
  height: number;
  duration: number;
  order: number;
  has_poster: boolean;
  video_file: string;
  poster_file: string;
  content_type: string;
  created_at: string;
}

const SEED_VIDEOS: StoredVideo[] = [
  {
    id: 'e304a817-794c-4198-a7d8-cfcdcc08961e',
    title: 'Mafia Lucky',
    category: 'Minecraft Shorts',
    client: '',
    orientation: 'vertical',
    width: 720,
    height: 1280,
    duration: 12.0,
    order: 0,
    has_poster: true,
    video_file: 'storage/seed/mafia-lucky.mp4',
    poster_file: 'src/assets/images/cut_mafia_lucky_1795942369711.jpg',
    content_type: 'video/mp4',
    created_at: '2026-11-29T08:41:21.863782+00:00',
  },
  {
    id: 'b8f12c90-4a1e-4d52-9c3a-1182f4e9012b',
    title: 'Night Drift',
    category: 'Reel',
    client: 'Midnight Run',
    orientation: 'vertical',
    width: 720,
    height: 1280,
    duration: 10.0,
    order: 1,
    has_poster: true,
    video_file: 'storage/seed/night-drift.mp4',
    poster_file: 'src/assets/images/cut_night_drift_1795942369435.jpg',
    content_type: 'video/mp4',
    created_at: '2026-11-28T18:20:00.000000+00:00',
  },
  {
    id: 'c4a9103f-712d-4f88-8b20-9a77e12d45c1',
    title: 'Velvet Pulse',
    category: 'Music Video',
    client: 'Kairo',
    orientation: 'horizontal',
    width: 1280,
    height: 720,
    duration: 14.0,
    order: 2,
    has_poster: true,
    video_file: 'storage/seed/velvet-pulse.mp4',
    poster_file: 'src/assets/images/cut_velvet_pulse_1795942369593.jpg',
    content_type: 'video/mp4',
    created_at: '2026-11-26T14:10:00.000000+00:00',
  },
  {
    id: 'd9e28a11-50c3-4b99-a2f4-6e31c7b8809f',
    title: 'Monolith Chronograph',
    category: 'Commercial',
    client: 'Aethelred',
    orientation: 'horizontal',
    width: 1280,
    height: 720,
    duration: 10.0,
    order: 3,
    has_poster: true,
    video_file: 'storage/seed/monolith-ad.mp4',
    poster_file: 'src/assets/images/cut_monolith_ad_1795942368984.jpg',
    content_type: 'video/mp4',
    created_at: '2026-11-24T11:05:00.000000+00:00',
  },
  {
    id: 'f1930d72-88b4-4e11-9d07-3c55a8f12e04',
    title: 'After Hours',
    category: 'Short Film',
    client: 'Studio Cut',
    orientation: 'vertical',
    width: 720,
    height: 1280,
    duration: 12.0,
    order: 4,
    has_poster: true,
    video_file: 'storage/seed/after-hours.mp4',
    poster_file: 'src/assets/images/cut_after_hours_1795942369481.jpg',
    content_type: 'video/mp4',
    created_at: '2026-11-20T09:30:00.000000+00:00',
  },
];

function readVideos(): StoredVideo[] {
  if (!fs.existsSync(DB_PATH)) {
    const distDb = path.join(ROOT, 'dist', 'storage', 'videos.json');
    if (fs.existsSync(distDb)) {
      try {
        const rawDist = fs.readFileSync(distDb, 'utf8');
        const parsedDist = JSON.parse(rawDist);
        if (Array.isArray(parsedDist)) {
          fs.writeFileSync(DB_PATH, JSON.stringify(parsedDist, null, 2));
          return parsedDist.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        }
      } catch {
        // fall through to seed
      }
    }
    fs.writeFileSync(DB_PATH, JSON.stringify(SEED_VIDEOS, null, 2));
    return SEED_VIDEOS;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    }
  } catch {
    // ignore corrupt read and re-seed
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(SEED_VIDEOS, null, 2));
  return SEED_VIDEOS;
}

function writeVideos(list: StoredVideo[]) {
  fs.writeFileSync(DB_PATH, JSON.stringify(list, null, 2));
}

function resolveAsset(relPath: string): string {
  const direct = path.resolve(ROOT, relPath);
  if (fs.existsSync(direct)) return direct;
  const inDist = path.resolve(ROOT, 'dist', relPath);
  if (fs.existsSync(inDist)) return inDist;
  return direct;
}

function toPublicVideo(v: StoredVideo) {
  return {
    id: v.id,
    title: v.title,
    category: v.category,
    client: v.client,
    orientation: v.orientation,
    width: v.width,
    height: v.height,
    duration: v.duration,
    order: v.order,
    has_poster: v.has_poster,
    created_at: v.created_at,
  };
}

function signToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({email, exp: Date.now() + 1000 * 60 * 60 * 24 * 7})
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', ADMIN_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): {email: string} | null {
  try {
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    const expected = crypto
      .createHmac('sha256', ADMIN_SECRET)
      .update(payload)
      .digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return null;
    }
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.email || Date.now() > Number(data.exp || 0)) return null;
    return {email: data.email};
  } catch {
    return null;
  }
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const user = token ? verifyToken(token) : null;
  if (!user) {
    res.status(401).json({detail: 'Unauthorized — please sign in.'});
    return;
  }
  (req as Request & {user?: {email: string}}).user = user;
  next();
}

async function probeMedia(filePath: string): Promise<{
  width: number;
  height: number;
  duration: number;
  videoCodec: string;
  audioCodec: string;
} | null> {
  try {
    const {stdout} = await execFileAsync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_type,codec_name,width,height',
      '-show_entries',
      'format=duration',
      '-of',
      'json',
      filePath,
    ]);
    const info = JSON.parse(stdout);
    const streams = Array.isArray(info.streams) ? info.streams : [];
    const vs = streams.find((s: {codec_type?: string}) => s.codec_type === 'video');
    const as = streams.find((s: {codec_type?: string}) => s.codec_type === 'audio');
    return {
      width: Number(vs?.width) || 0,
      height: Number(vs?.height) || 0,
      duration: Number(info.format?.duration) || 0,
      videoCodec: String(vs?.codec_name || ''),
      audioCodec: String(as?.codec_name || ''),
    };
  } catch {
    return null;
  }
}

async function optimizeVideoInBackground(
  videoId: string,
  inputAbs: string,
  ext: string,
  probe: {
    width: number;
    height: number;
    duration: number;
    videoCodec: string;
    audioCodec: string;
  } | null
) {
  try {
    const fileSize = fs.existsSync(inputAbs) ? fs.statSync(inputAbs).size : 0;
    const w = probe?.width || 0;
    const h = probe?.height || 0;
    const maxDim = Math.max(w, h);
    const isBrowserReadySmall =
      fileSize > 0 &&
      fileSize <= 18 * 1024 * 1024 &&
      maxDim <= 1920 &&
      ext === '.mp4' &&
      probe?.videoCodec === 'h264' &&
      (!probe?.audioCodec ||
        probe.audioCodec === 'aac' ||
        probe.audioCodec === 'mp3');

    const optRel = `storage/uploads/${videoId}_opt.mp4`;
    const optAbs = path.join(ROOT, optRel);

    let args: string[];
    if (isBrowserReadySmall) {
      args = [
        '-y',
        '-loglevel',
        'error',
        '-i',
        inputAbs,
        '-c',
        'copy',
        '-movflags',
        '+faststart',
        optAbs,
      ];
    } else {
      const scaleFilter =
        w > h
          ? "scale='min(1920,iw)':-2:flags=lanczos"
          : "scale='min(1080,iw)':-2:flags=lanczos";
      args = [
        '-y',
        '-loglevel',
        'error',
        '-i',
        inputAbs,
        '-vf',
        scaleFilter,
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '22',
        '-maxrate',
        '5000k',
        '-bufsize',
        '10000k',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        optAbs,
      ];
    }

    await execFileAsync('ffmpeg', args, {timeout: 300000});
    if (!fs.existsSync(optAbs) || fs.statSync(optAbs).size === 0) return;

    const finalRel = `storage/uploads/${videoId}.mp4`;
    const finalAbs = path.join(ROOT, finalRel);
    const optProbe = await probeMedia(optAbs);

    fs.renameSync(optAbs, finalAbs);
    if (inputAbs !== finalAbs && fs.existsSync(inputAbs)) {
      fs.unlinkSync(inputAbs);
    }

    const list = readVideos();
    const idx = list.findIndex((v) => v.id === videoId);
    if (idx !== -1) {
      list[idx] = {
        ...list[idx],
        video_file: finalRel,
        content_type: 'video/mp4',
        width: optProbe?.width || list[idx].width,
        height: optProbe?.height || list[idx].height,
        duration: optProbe?.duration || list[idx].duration,
      };
      writeVideos(list);
    }
  } catch {
    const optAbs = path.join(ROOT, `storage/uploads/${videoId}_opt.mp4`);
    if (fs.existsSync(optAbs)) fs.unlinkSync(optAbs);
  }
}

async function extractPosterFrame(
  videoPath: string,
  posterPath: string,
  duration: number
): Promise<boolean> {
  try {
    const seek = Math.min(0.4, Math.max(0, duration / 2));
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-ss',
        String(seek),
        '-i',
        videoPath,
        '-frames:v',
        '1',
        '-vf',
        "scale='min(720,iw)':-2",
        '-q:v',
        '3',
        posterPath,
      ],
      {timeout: 15000}
    );
    return fs.existsSync(posterPath) && fs.statSync(posterPath).size > 0;
  } catch {
    return false;
  }
}

const uploadMem = multer({
  storage: multer.memoryStorage(),
  limits: {fileSize: 20 * 1024 * 1024},
});

async function startServer() {
  const app = express();
  app.use(express.json({limit: '10mb'}));

  // Auth routes
  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (email !== ADMIN_EMAIL.toLowerCase() || password !== ADMIN_PASSWORD) {
      res.status(401).json({detail: 'Invalid email or passcode.'});
      return;
    }
    const token = signToken(email);
    res.json({token, user: {email, name: 'ITZAYUSH'}});
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const user = (req as Request & {user?: {email: string}}).user;
    res.json({email: user?.email || ADMIN_EMAIL, name: 'ITZAYUSH'});
  });

  // Public video catalog
  app.get('/api/videos', (_req, res) => {
    const videos = readVideos().map(toPublicVideo);
    res.json(videos);
  });

  // Poster thumbnail
  app.get('/api/videos/:id/poster', (req, res) => {
    const video = readVideos().find((v) => v.id === req.params.id);
    if (!video || !video.has_poster || !video.poster_file) {
      res.status(404).end();
      return;
    }
    const abs = resolveAsset(video.poster_file);
    if (!fs.existsSync(abs)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.sendFile(abs);
  });

  // HTTP 206 Byte-Range streaming
  app.get('/api/videos/:id/stream', (req, res) => {
    const video = readVideos().find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({detail: 'Video not found'});
      return;
    }
    const abs = resolveAsset(video.video_file);
    if (!fs.existsSync(abs)) {
      res.status(404).json({detail: 'Video media file missing'});
      return;
    }

    const stat = fs.statSync(abs);
    const total = stat.size;
    const contentType = video.content_type || 'video/mp4';
    const range = req.headers.range;
    const MAX_CHUNK = 4 * 1024 * 1024; // 4 MB cap keeps every chunk well under Cloud Run 32 MB proxy limit

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      let start: number;
      let end: number;
      if (match[1] === '' && match[2] !== '') {
        const suffixLen = parseInt(match[2], 10);
        start = Math.max(0, total - suffixLen);
        end = total - 1;
      } else {
        start = parseInt(match[1], 10);
        const requestedEnd = match[2]
          ? Math.min(parseInt(match[2], 10), total - 1)
          : total - 1;
        end = Math.min(requestedEnd, start + MAX_CHUNK - 1);
      }
      if (Number.isNaN(start) || Number.isNaN(end) || start >= total || end < start) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      });
      const stream = fs.createReadStream(abs, {start, end});
      stream.on('error', () => {
        if (!res.headersSent) res.status(500).end();
        else res.end();
      });
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    } else if (total > MAX_CHUNK) {
      const end = MAX_CHUNK - 1;
      res.writeHead(206, {
        'Content-Range': `bytes 0-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': MAX_CHUNK,
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      });
      const stream = fs.createReadStream(abs, {start: 0, end});
      stream.on('error', () => {
        if (!res.headersSent) res.status(500).end();
        else res.end();
      });
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    } else {
      res.writeHead(200, {
        'Accept-Ranges': 'bytes',
        'Content-Length': total,
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      });
      const stream = fs.createReadStream(abs);
      stream.on('error', () => {
        if (!res.headersSent) res.status(500).end();
        else res.end();
      });
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    }
  });

  // Admin: chunked upload start
  app.post('/api/admin/uploads', requireAuth, (_req, res) => {
    const uploadId = crypto.randomUUID();
    const tmpFile = path.join(TMP_DIR, `${uploadId}.part`);
    fs.writeFileSync(tmpFile, Buffer.alloc(0));
    res.json({upload_id: uploadId});
  });

  // Admin: chunk append
  app.put(
    '/api/admin/uploads/:uploadId/chunk',
    requireAuth,
    express.raw({type: 'application/octet-stream', limit: '32mb'}),
    (req, res) => {
      const uploadId = req.params.uploadId.replace(/[^a-zA-Z0-9_-]/g, '');
      const tmpFile = path.join(TMP_DIR, `${uploadId}.part`);
      if (!fs.existsSync(tmpFile)) {
        res.status(404).json({detail: 'Upload session not found'});
        return;
      }
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
      fs.appendFileSync(tmpFile, buf);
      res.json({ok: true, bytes: buf.length});
    }
  );

  // Admin: finalize upload immediately and optimize in background
  app.post(
    '/api/admin/uploads/:uploadId/complete',
    requireAuth,
    uploadMem.single('poster'),
    async (req, res) => {
      const uploadId = req.params.uploadId.replace(/[^a-zA-Z0-9_-]/g, '');
      const tmpFile = path.join(TMP_DIR, `${uploadId}.part`);
      if (!fs.existsSync(tmpFile)) {
        res.status(404).json({detail: 'Upload session expired or missing'});
        return;
      }

      const id = crypto.randomUUID();
      const origName = String(req.body?.filename || 'cut.mp4');
      const rawExt = path.extname(origName).toLowerCase();
      const ext = ['.mp4', '.mov', '.webm', '.m4v', '.mkv', '.avi'].includes(rawExt)
        ? rawExt
        : '.mp4';
      const activeRelVideo = `storage/uploads/${id}${ext}`;
      const activeAbsVideo = path.join(ROOT, activeRelVideo);
      fs.renameSync(tmpFile, activeAbsVideo);

      const probe = await probeMedia(activeAbsVideo);

      let relPoster = '';
      let hasPoster = false;
      if (req.file && req.file.buffer?.length) {
        relPoster = `storage/uploads/${id}.jpg`;
        fs.writeFileSync(path.join(ROOT, relPoster), req.file.buffer);
        hasPoster = true;
      } else {
        const autoPosterRel = `storage/uploads/${id}.jpg`;
        const autoOk = await extractPosterFrame(
          activeAbsVideo,
          path.join(ROOT, autoPosterRel),
          probe?.duration || Number(req.body?.duration) || 1
        );
        if (autoOk) {
          relPoster = autoPosterRel;
          hasPoster = true;
        }
      }

      const width = probe?.width || Number(req.body?.width) || 1080;
      const height = probe?.height || Number(req.body?.height) || 1920;
      const duration = probe?.duration || Number(req.body?.duration) || 0;
      const orientation =
        width > height || req.body?.orientation === 'horizontal'
          ? 'horizontal'
          : 'vertical';

      const current = readVideos();
      const updated = current.map((v, idx) => ({...v, order: idx + 1}));

      const item: StoredVideo = {
        id,
        title: String(req.body?.title || 'Untitled Cut').trim() || 'Untitled Cut',
        category: String(req.body?.category || 'Reel').trim() || 'Reel',
        client: String(req.body?.client_name || '').trim(),
        orientation,
        width,
        height,
        duration,
        order: 0,
        has_poster: hasPoster,
        video_file: activeRelVideo,
        poster_file: relPoster,
        content_type:
          ext === '.webm'
            ? 'video/webm'
            : ext === '.mov'
              ? 'video/quicktime'
              : String(req.body?.content_type || 'video/mp4'),
        created_at: new Date().toISOString(),
      };

      const nextList = [item, ...updated];
      writeVideos(nextList);
      res.json(toPublicVideo(item));

      // Optimize/faststart in background so large 4K/6K uploads never block HTTP completion
      void optimizeVideoInBackground(id, activeAbsVideo, ext, probe);
    }
  );

  // Admin: update title/category/client
  app.patch('/api/admin/videos/:id', requireAuth, (req, res) => {
    const list = readVideos();
    const idx = list.findIndex((v) => v.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({detail: 'Video not found'});
      return;
    }
    const current = list[idx];
    list[idx] = {
      ...current,
      title:
        typeof req.body?.title === 'string' && req.body.title.trim()
          ? req.body.title.trim()
          : current.title,
      category:
        typeof req.body?.category === 'string' && req.body.category.trim()
          ? req.body.category.trim()
          : current.category,
      client:
        typeof req.body?.client === 'string' ? req.body.client.trim() : current.client,
    };
    writeVideos(list);
    res.json(toPublicVideo(list[idx]));
  });

  // Admin: reorder videos
  app.post('/api/admin/videos/reorder', requireAuth, (req, res) => {
    const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const list = readVideos();
    const map = new Map(list.map((v) => [v.id, v]));
    const reordered: StoredVideo[] = [];
    for (const id of ids) {
      const found = map.get(id);
      if (found) {
        reordered.push({...found, order: reordered.length});
        map.delete(id);
      }
    }
    for (const rest of map.values()) {
      reordered.push({...rest, order: reordered.length});
    }
    writeVideos(reordered);
    res.json(reordered.map(toPublicVideo));
  });

  // Admin: delete video
  app.delete('/api/admin/videos/:id', requireAuth, (req, res) => {
    const list = readVideos();
    const target = list.find((v) => v.id === req.params.id);
    if (!target) {
      res.status(404).json({detail: 'Video not found'});
      return;
    }
    if (target.video_file.startsWith('storage/uploads/')) {
      const absV = path.join(ROOT, target.video_file);
      if (fs.existsSync(absV)) fs.unlinkSync(absV);
    }
    if (target.poster_file.startsWith('storage/uploads/')) {
      const absP = path.join(ROOT, target.poster_file);
      if (fs.existsSync(absP)) fs.unlinkSync(absP);
    }
    const next = list
      .filter((v) => v.id !== req.params.id)
      .map((v, idx) => ({...v, order: idx}));
    writeVideos(next);
    res.json({ok: true});
  });

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ITZAYUSH server listening on http://localhost:${PORT}`);
  });
}

startServer();
