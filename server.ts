import {execFile} from 'child_process';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express, {type NextFunction, type Request, type Response} from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import {Readable} from 'stream';
import {promisify} from 'util';

const execFileAsync = promisify(execFile);

dotenv.config();

const PORT = 3000;
const ROOT = process.cwd();
const STORAGE_DIR = path.join(ROOT, 'storage');
const SEED_DIR = path.join(STORAGE_DIR, 'seed');
const UPLOADS_DIR = path.join(STORAGE_DIR, 'uploads');
const DRIVE_CACHE_DIR = path.join(STORAGE_DIR, 'drive-cache');
const TMP_DIR = path.join(STORAGE_DIR, 'tmp');
const DB_PATH = path.join(STORAGE_DIR, 'videos.json');
const DRIVE_META_PATH = path.join(STORAGE_DIR, 'drive-meta.json');

fs.mkdirSync(SEED_DIR, {recursive: true});
fs.mkdirSync(UPLOADS_DIR, {recursive: true});
fs.mkdirSync(DRIVE_CACHE_DIR, {recursive: true});
fs.mkdirSync(TMP_DIR, {recursive: true});

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'ayush@itzayush.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'itzayush2026';
const ADMIN_SECRET = process.env.ADMIN_SECRET || 'itzayush-studio-secret-2026';
const DRIVE_FOLDER_ID =
  process.env.DRIVE_FOLDER_ID || '1Pgx2baUuj5GGZpoGdUY7ezLhqLpWOckh';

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

interface DriveMeta {
  title?: string;
  category?: string;
  width: number;
  height: number;
  duration: number;
  orientation: 'vertical' | 'horizontal';
  cached?: boolean;
}

interface DriveEntry {
  id: string;
  title: string;
  filename: string;
  thumbUrl: string;
  folderName: string;
}

const VIDEO_EXT_RE = /\.(mp4|mov|webm|m4v|mkv|avi)$/i;

let driveCache: {
  fetchedAt: number;
  folderName: string;
  entries: DriveEntry[];
} = {
  fetchedAt: 0,
  folderName: 'EDITED BY ITZAYUSH',
  entries: [],
};

const cachingDriveIds = new Set<string>();

function readDriveMeta(): Record<string, DriveMeta> {
  const candidates = [
    DRIVE_META_PATH,
    path.join(ROOT, 'dist', 'storage', 'drive-meta.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (parsed && typeof parsed === 'object') return parsed;
      } catch {
        // ignore
      }
    }
  }
  return {};
}

function writeDriveMeta(meta: Record<string, DriveMeta>) {
  fs.writeFileSync(DRIVE_META_PATH, JSON.stringify(meta, null, 2));
}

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
        // ignore
      }
    }
    fs.writeFileSync(DB_PATH, JSON.stringify([], null, 2));
    return [];
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    }
  } catch {
    // ignore corrupt read
  }
  return [];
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

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

async function getDriveEntries(force = false): Promise<{
  folderName: string;
  entries: DriveEntry[];
}> {
  const now = Date.now();
  if (!force && driveCache.entries.length > 0 && now - driveCache.fetchedAt < 30000) {
    return {folderName: driveCache.folderName, entries: driveCache.entries};
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(
      `https://drive.google.com/embeddedfolderview?id=${DRIVE_FOLDER_ID}#list`,
      {
        headers: {'User-Agent': 'Mozilla/5.0'},
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (res.ok) {
      const html = await res.text();
      const titleMatch = /<title>(.*?)<\/title>/i.exec(html);
      const folderName = titleMatch
        ? decodeHtmlEntities(titleMatch[1]) || 'EDITED BY ITZAYUSH'
        : 'EDITED BY ITZAYUSH';

      const entries: DriveEntry[] = [];
      const entryRe =
        /<div class="flip-entry" id="entry-([a-zA-Z0-9_-]+)"[\s\S]*?<div class="flip-entry-thumb"><img src="([^"]*)"[\s\S]*?<div class="flip-entry-title">([\s\S]*?)<\/div>/g;
      let m: RegExpExecArray | null;
      while ((m = entryRe.exec(html)) !== null) {
        const id = m[1];
        const thumbUrl = decodeHtmlEntities(m[2] || '');
        const filename = decodeHtmlEntities(m[3] || '');
        const entryHtml = m[0];
        const isVideo =
          VIDEO_EXT_RE.test(filename) || entryHtml.includes('type/video/');
        if (!isVideo) continue;
        const cleanTitle = filename.replace(VIDEO_EXT_RE, '').trim() || filename;
        entries.push({
          id,
          title: cleanTitle,
          filename,
          thumbUrl,
          folderName,
        });
      }

      if (entries.length > 0) {
        driveCache = {fetchedAt: now, folderName, entries};
        for (const e of entries) {
          const cachedVideo = resolveAsset(`storage/drive-cache/${e.id}.mp4`);
          if (!fs.existsSync(cachedVideo)) {
            void cacheDriveVideoInBackground(e);
          }
        }
        return {folderName, entries};
      }
    }
  } catch {
    // Fall back to existing cache or known drive-meta
  }

  if (driveCache.entries.length > 0) {
    return {folderName: driveCache.folderName, entries: driveCache.entries};
  }

  // Fallback from local drive-meta.json if offline
  const meta = readDriveMeta();
  const fallbackEntries: DriveEntry[] = Object.keys(meta).map((id) => ({
    id,
    title: id === '1tVSoRmP8gdx9U63EZOuwiBYl8PLkhqaU' ? 'WORK' : 'Cut',
    filename: 'WORK.mp4',
    thumbUrl: '',
    folderName: 'EDITED BY ITZAYUSH',
  }));
  return {folderName: 'EDITED BY ITZAYUSH', entries: fallbackEntries};
}

async function cacheDriveVideoInBackground(entry: DriveEntry) {
  if (cachingDriveIds.has(entry.id)) return;
  cachingDriveIds.add(entry.id);
  const rawPath = path.join(DRIVE_CACHE_DIR, `${entry.id}_raw.mp4`);
  const optPath = path.join(DRIVE_CACHE_DIR, `${entry.id}_opt.mp4`);
  const finalPath = path.join(DRIVE_CACHE_DIR, `${entry.id}.mp4`);
  const posterPath = path.join(DRIVE_CACHE_DIR, `${entry.id}.jpg`);

  try {
    if (!fs.existsSync(finalPath)) {
      const downloadUrl = `https://drive.usercontent.google.com/download?id=${entry.id}&export=download&confirm=t`;
      const res = await fetch(downloadUrl, {headers: {'User-Agent': 'Mozilla/5.0'}});
      if (res.ok && res.body) {
        const arrBuf = await res.arrayBuffer();
        fs.writeFileSync(rawPath, Buffer.from(arrBuf));
        const probe = await probeMedia(rawPath);
        const w = probe?.width || 1080;
        const h = probe?.height || 1920;
        const scaleFilter =
          w > h
            ? "scale='min(1920,iw)':-2:flags=lanczos"
            : "scale='min(1080,iw)':-2:flags=lanczos";

        await execFileAsync(
          'ffmpeg',
          [
            '-y',
            '-loglevel',
            'error',
            '-i',
            rawPath,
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
            optPath,
          ],
          {timeout: 300000}
        );

        if (fs.existsSync(optPath) && fs.statSync(optPath).size > 0) {
          fs.renameSync(optPath, finalPath);
          if (fs.existsSync(rawPath)) fs.unlinkSync(rawPath);
        } else if (fs.existsSync(rawPath)) {
          fs.renameSync(rawPath, finalPath);
        }

        const finalProbe = await probeMedia(finalPath);
        const meta = readDriveMeta();
        const width = finalProbe?.width || probe?.width || 1080;
        const height = finalProbe?.height || probe?.height || 1920;
        const duration = finalProbe?.duration || probe?.duration || 0;
        meta[entry.id] = {
          title: entry.title,
          category: entry.folderName || 'EDITED BY ITZAYUSH',
          width,
          height,
          duration,
          orientation: width > height ? 'horizontal' : 'vertical',
          cached: true,
        };
        writeDriveMeta(meta);

        if (!fs.existsSync(posterPath)) {
          await extractPosterFrame(finalPath, posterPath, duration || 1);
        }
      }
    }
  } catch {
    if (fs.existsSync(rawPath)) fs.unlinkSync(rawPath);
    if (fs.existsSync(optPath)) fs.unlinkSync(optPath);
  } finally {
    cachingDriveIds.delete(entry.id);
  }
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

function streamLocalFileWithRange(
  abs: string,
  contentType: string,
  req: Request,
  res: Response
) {
  const stat = fs.statSync(abs);
  const total = stat.size;
  const range = req.headers.range;
  const MAX_CHUNK = 4 * 1024 * 1024;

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
}

const uploadMem = multer({
  storage: multer.memoryStorage(),
  limits: {fileSize: 20 * 1024 * 1024},
});

async function startServer() {
  const app = express();
  app.use(express.json({limit: '10mb'}));

  // Warm Drive folder listing on boot
  void getDriveEntries(true);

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

  // Public video catalog: Google Drive folder + local uploads
  app.get('/api/videos', async (_req, res) => {
    const [{folderName, entries}, localVideos] = await Promise.all([
      getDriveEntries(),
      Promise.resolve(readVideos()),
    ]);
    const metaMap = readDriveMeta();

    const driveVideos = entries.map((e, idx) => {
      const m = metaMap[e.id];
      return {
        id: e.id,
        title: e.title,
        category: folderName || 'Edited by Itzayush',
        client: '',
        orientation: m?.orientation || ('vertical' as const),
        width: m?.width || 1080,
        height: m?.height || 1920,
        duration: m?.duration || 0,
        order: idx,
        has_poster: true,
        created_at: new Date().toISOString(),
      };
    });

    const localMapped = localVideos.map((v, idx) => ({
      ...toPublicVideo(v),
      order: driveVideos.length + idx,
    }));

    res.json([...driveVideos, ...localMapped]);
  });

  // Drive folder info
  app.get('/api/drive/folder', async (_req, res) => {
    const {folderName, entries} = await getDriveEntries();
    res.json({
      folderId: DRIVE_FOLDER_ID,
      folderUrl: `https://drive.google.com/drive/folders/${DRIVE_FOLDER_ID}`,
      folderName,
      count: entries.length,
    });
  });

  // Poster thumbnail (Drive cache / Drive proxy / local upload)
  app.get('/api/videos/:id/poster', async (req, res) => {
    const id = req.params.id;
    const localVideo = readVideos().find((v) => v.id === id);
    if (localVideo) {
      if (!localVideo.has_poster || !localVideo.poster_file) {
        res.status(404).end();
        return;
      }
      const abs = resolveAsset(localVideo.poster_file);
      if (!fs.existsSync(abs)) {
        res.status(404).end();
        return;
      }
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.sendFile(abs);
      return;
    }

    const cachedPoster = resolveAsset(`storage/drive-cache/${id}.jpg`);
    if (fs.existsSync(cachedPoster)) {
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.sendFile(cachedPoster);
      return;
    }

    // Fetch thumbnail from Google Drive and cache locally
    try {
      const {entries} = await getDriveEntries();
      const entry = entries.find((e) => e.id === id);
      const thumbUrl =
        entry?.thumbUrl || `https://drive.google.com/thumbnail?id=${id}&sz=w1000`;
      const imgRes = await fetch(thumbUrl, {headers: {'User-Agent': 'Mozilla/5.0'}});
      if (imgRes.ok) {
        const buf = Buffer.from(await imgRes.arrayBuffer());
        const outAbs = path.join(DRIVE_CACHE_DIR, `${id}.jpg`);
        fs.writeFileSync(outAbs, buf);
        res.setHeader('Content-Type', imgRes.headers.get('content-type') || 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.send(buf);
        return;
      }
    } catch {
      // ignore
    }
    res.status(404).end();
  });

  // HTTP 206 Byte-Range streaming (local file, cached Drive file, or live Drive Range proxy)
  app.get('/api/videos/:id/stream', async (req, res) => {
    const id = req.params.id;
    const localVideo = readVideos().find((v) => v.id === id);
    if (localVideo) {
      const abs = resolveAsset(localVideo.video_file);
      if (!fs.existsSync(abs)) {
        res.status(404).json({detail: 'Video media file missing'});
        return;
      }
      streamLocalFileWithRange(
        abs,
        localVideo.content_type || 'video/mp4',
        req,
        res
      );
      return;
    }

    const cachedDrive = resolveAsset(`storage/drive-cache/${id}.mp4`);
    if (fs.existsSync(cachedDrive)) {
      streamLocalFileWithRange(cachedDrive, 'video/mp4', req, res);
      return;
    }

    // Not yet cached locally — proxy requested 4MB range directly from Drive while caching in background
    const {entries} = await getDriveEntries();
    const entry = entries.find((e) => e.id === id);
    if (!entry) {
      res.status(404).json({detail: 'Video not found'});
      return;
    }
    void cacheDriveVideoInBackground(entry);

    try {
      const MAX_CHUNK = 4 * 1024 * 1024;
      const rangeHeader = req.headers.range;
      let upstreamRange = `bytes=0-${MAX_CHUNK - 1}`;
      if (rangeHeader) {
        const m = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader.trim());
        if (m) {
          const start = parseInt(m[1], 10);
          const reqEnd = m[2] ? parseInt(m[2], 10) : start + MAX_CHUNK - 1;
          const cappedEnd = Math.min(reqEnd, start + MAX_CHUNK - 1);
          upstreamRange = `bytes=${start}-${cappedEnd}`;
        }
      }

      const upstream = await fetch(
        `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`,
        {
          headers: {
            Range: upstreamRange,
            'User-Agent': 'Mozilla/5.0',
          },
        }
      );

      if (!upstream.ok || !upstream.body) {
        res.status(upstream.status || 502).end();
        return;
      }

      const headers: Record<string, string> = {
        'Content-Type': upstream.headers.get('content-type') || 'video/mp4',
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=3600',
      };
      const cr = upstream.headers.get('content-range');
      const cl = upstream.headers.get('content-length');
      if (cr) headers['Content-Range'] = cr;
      if (cl) headers['Content-Length'] = cl;

      res.writeHead(upstream.status, headers);
      Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]).pipe(res);
    } catch {
      if (!res.headersSent) res.status(502).json({detail: 'Drive stream error'});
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
