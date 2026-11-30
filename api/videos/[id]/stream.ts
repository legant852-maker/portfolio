import fs from 'fs';
import type {IncomingMessage, ServerResponse} from 'http';
import path from 'path';

interface VercelRequest extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
}

function extractId(req: VercelRequest): string {
  const q = req.query?.id;
  if (typeof q === 'string' && q) return q;
  if (Array.isArray(q) && q[0]) return q[0];
  const m = /\/api\/videos\/([^/]+)\/stream/.exec(req.url || '');
  return m ? m[1] : '';
}

async function isCachedOnCdn(
  id: string,
  headers: Record<string, string | string[] | undefined>
): Promise<boolean> {
  const root = process.cwd();
  const diskPaths = [
    path.join(root, 'storage', 'drive-meta.json'),
    path.join(root, 'dist', 'storage', 'drive-meta.json'),
  ];
  for (const p of diskPaths) {
    if (fs.existsSync(p)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (parsed?.[id]?.cached) return true;
      } catch {
        // ignore
      }
    }
  }

  const rawHost = headers['x-forwarded-host'] || headers.host;
  const host = Array.isArray(rawHost) ? rawHost[0] : rawHost;
  if (!host) return false;
  const rawProto = headers['x-forwarded-proto'];
  const proto =
    (Array.isArray(rawProto) ? rawProto[0] : rawProto) ||
    (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');

  try {
    const res = await fetch(`${proto}://${host}/storage/drive-meta.json`);
    if (res.ok) {
      const parsed = await res.json();
      return Boolean(parsed?.[id]?.cached);
    }
  } catch {
    // ignore
  }
  return false;
}

export default async function handler(req: VercelRequest, res: ServerResponse) {
  const id = extractId(req);
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    res.statusCode = 400;
    res.end();
    return;
  }

  if (await isCachedOnCdn(id, req.headers)) {
    res.statusCode = 302;
    res.setHeader('Location', `/storage/drive-cache/${id}.mp4`);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.end();
    return;
  }

  try {
    const MAX_CHUNK = 2 * 1024 * 1024;
    const rangeHeader =
      typeof req.headers.range === 'string' ? req.headers.range : undefined;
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

    if (!upstream.ok) {
      res.statusCode = upstream.status || 502;
      res.end();
      return;
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    const headers: Record<string, string | number> = {
      'Content-Type': upstream.headers.get('content-type') || 'video/mp4',
      'Accept-Ranges': 'bytes',
      'Content-Length': buf.length,
      'Cache-Control': 'public, max-age=3600',
    };
    const cr = upstream.headers.get('content-range');
    if (cr) headers['Content-Range'] = cr;

    res.writeHead(upstream.status, headers);
    res.end(buf);
  } catch {
    if (!res.headersSent) {
      res.statusCode = 502;
      res.end();
    }
  }
}
