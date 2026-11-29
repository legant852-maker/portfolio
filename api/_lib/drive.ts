import fs from 'fs';
import path from 'path';

export const DRIVE_FOLDER_ID =
  process.env.DRIVE_FOLDER_ID || '1Pgx2baUuj5GGZpoGdUY7ezLhqLpWOckh';

export interface DriveMetaEntry {
  title?: string;
  category?: string;
  width: number;
  height: number;
  duration: number;
  orientation: 'vertical' | 'horizontal';
  cached?: boolean;
}

export interface DriveEntry {
  id: string;
  title: string;
  filename: string;
  thumbUrl: string;
  folderName: string;
}

const VIDEO_EXT_RE = /\.(mp4|mov|webm|m4v|mkv|avi)$/i;

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

export function readDriveMetaFromDisk(): Record<string, DriveMetaEntry> {
  const root = process.cwd();
  const candidates = [
    path.join(root, 'storage', 'drive-meta.json'),
    path.join(root, 'dist', 'storage', 'drive-meta.json'),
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

export async function getDriveMeta(
  headers?: Record<string, string | string[] | undefined>
): Promise<Record<string, DriveMetaEntry>> {
  const disk = readDriveMetaFromDisk();
  if (Object.keys(disk).length > 0) return disk;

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
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

export function readLocalVideosFromDisk(): Array<Record<string, unknown>> {
  const root = process.cwd();
  const candidates = [
    path.join(root, 'storage', 'videos.json'),
    path.join(root, 'dist', 'storage', 'videos.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // ignore
      }
    }
  }
  return [];
}

export async function fetchDriveFolderEntries(): Promise<{
  folderName: string;
  entries: DriveEntry[];
}> {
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

  const meta = readDriveMetaFromDisk();
  const entries: DriveEntry[] = Object.entries(meta).map(([id, info]) => ({
    id,
    title: info.title || 'WORK',
    filename: `${info.title || 'WORK'}.mp4`,
    thumbUrl: '',
    folderName: info.category || 'EDITED BY ITZAYUSH',
  }));
  return {folderName: 'EDITED BY ITZAYUSH', entries};
}
