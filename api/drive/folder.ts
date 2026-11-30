import type {IncomingMessage, ServerResponse} from 'http';

const DRIVE_FOLDER_ID =
  process.env.DRIVE_FOLDER_ID || '1Pgx2baUuj5GGZpoGdUY7ezLhqLpWOckh';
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

export default async function handler(
  _req: IncomingMessage,
  res: ServerResponse
) {
  let folderName = 'EDITED BY ITZAYUSH';
  let count = 0;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const r = await fetch(
      `https://drive.google.com/embeddedfolderview?id=${DRIVE_FOLDER_ID}#list`,
      {
        headers: {'User-Agent': 'Mozilla/5.0'},
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (r.ok) {
      const html = await r.text();
      const titleMatch = /<title>(.*?)<\/title>/i.exec(html);
      if (titleMatch) {
        folderName = decodeHtmlEntities(titleMatch[1]) || folderName;
      }
      const entryRe =
        /<div class="flip-entry" id="entry-([a-zA-Z0-9_-]+)"[\s\S]*?<div class="flip-entry-thumb"><img src="([^"]*)"[\s\S]*?<div class="flip-entry-title">([\s\S]*?)<\/div>/g;
      let m: RegExpExecArray | null;
      while ((m = entryRe.exec(html)) !== null) {
        const filename = decodeHtmlEntities(m[3] || '');
        if (VIDEO_EXT_RE.test(filename) || m[0].includes('type/video/')) {
          count += 1;
        }
      }
    }
  } catch {
    // ignore
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=60');
  res.end(
    JSON.stringify({
      folderId: DRIVE_FOLDER_ID,
      folderUrl: `https://drive.google.com/drive/folders/${DRIVE_FOLDER_ID}`,
      folderName,
      count,
    })
  );
}
