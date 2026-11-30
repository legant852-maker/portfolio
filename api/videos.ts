import fs from 'fs';
import type {IncomingMessage, ServerResponse} from 'http';
import path from 'path';

const DRIVE_FOLDER_ID =
  process.env.DRIVE_FOLDER_ID || '1Pgx2baUuj5GGZpoGdUY7ezLhqLpWOckh';
const VIDEO_EXT_RE = /\.(mp4|mov|webm|m4v|mkv|avi)$/i;

interface DriveMetaEntry {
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

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function readJsonFromCandidates(candidates: string[]): unknown {
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        return JSON.parse(fs.readFileSync(p, 'utf8'));
      } catch {
        // ignore
      }
    }
  }
  return null;
}

async function getDriveMeta(
  headers?: Record<string, string | string[] | undefined>
): Promise<Record<string, DriveMetaEntry>> {
  const root = process.cwd();
  const disk = readJsonFromCandidates([
    path.join(root, 'storage', 'drive-meta.json'),
    path.join(root, 'dist', 'storage', 'drive-meta.json'),
  ]);
  if (disk && typeof disk === 'object' && Object.keys(disk).length > 0) {
    return disk as Record<string, DriveMetaEntry>;
  }

  const rawHost = headers?.['x-forwarded-host'] || headers?.host;
  const host = Array.isArray(rawHost) ? rawHost[0] : rawHost;
  if (!host) return {};
  const rawProto = headers?.['x-forwarded-proto'];
  const proto =
    (Array.isArray(rawProto) ? rawProto[0] : rawProto) ||
    (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');

  try {
    const res = await fetch(`${proto}://${host}/storage/drive-meta.json`);
    if (res.ok) {
      const parsed = await res.json();
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, DriveMetaEntry>;
      }
    }
  } catch {
    // ignore
  }
  return {};
}

async function fetchDriveFolderEntries(
  meta: Record<string, DriveMetaEntry>
): Promise<{folderName: string; entries: DriveEntry[]}> {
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
        return {folderName, entries};
      }
    }
  } catch {
    // Fallback to drive-meta below
  }

  const entries: DriveEntry[] = Object.entries(meta).map(([id, info]) => ({
    id,
    title: info.title || 'WORK',
    filename: `${info.title || 'WORK'}.mp4`,
    thumbUrl: '',
    folderName: info.category || 'EDITED BY ITZAYUSH',
  }));
  return {folderName: 'EDITED BY ITZAYUSH', entries};
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
) {
  const root = process.cwd();
  const metaMap = await getDriveMeta(req?.headers);
  const {folderName, entries} = await fetchDriveFolderEntries(metaMap);
  const localRaw = readJsonFromCandidates([
    path.join(root, 'storage', 'videos.json'),
    path.join(root, 'dist', 'storage', 'videos.json'),
  ]);
  const localVideos = Array.isArray(localRaw)
    ? (localRaw as Array<Record<string, unknown>>)
    : [];

  const driveVideos = entries.map((e, idx) => {
    const m = metaMap[e.id];
    const isCached = Boolean(m?.cached);
    return {
      id: e.id,
      title: e.title,
      category: folderName || m?.category || 'EDITED BY ITZAYUSH',
      client: '',
      orientation: m?.orientation || 'vertical',
      width: m?.width || 1080,
      height: m?.height || 1920,
      duration: m?.duration || 0,
      order: idx,
      has_poster: true,
      created_at: new Date().toISOString(),
      ...(isCached
        ? {
            stream_url: `/storage/drive-cache/${e.id}.mp4`,
            poster_url: `/storage/drive-cache/${e.id}.jpg`,
          }
        : {}),
    };
  });

  const localMapped = localVideos.map((v, idx) => ({
    ...v,
    order: driveVideos.length + idx,
    ...(typeof v.video_file === 'string' && v.video_file
      ? {stream_url: `/${v.video_file.replace(/^\/+/, '')}`}
      : {}),
    ...(typeof v.poster_file === 'string' && v.poster_file
      ? {poster_url: `/${v.poster_file.replace(/^\/+/, '')}`}
      : {}),
  }));

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=60');
  res.end(JSON.stringify([...driveVideos, ...localMapped]));
}
