import type {IncomingMessage, ServerResponse} from 'http';
import {Readable} from 'stream';
import {getDriveMeta} from '../../_lib/drive';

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

export default async function handler(req: VercelRequest, res: ServerResponse) {
  const id = extractId(req);
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    res.statusCode = 400;
    res.end();
    return;
  }

  const meta = await getDriveMeta(req.headers);
  if (meta[id]?.cached) {
    res.statusCode = 302;
    res.setHeader('Location', `/storage/drive-cache/${id}.mp4`);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.end();
    return;
  }

  try {
    const MAX_CHUNK = 3 * 1024 * 1024;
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

    if (!upstream.ok || !upstream.body) {
      res.statusCode = upstream.status || 502;
      res.end();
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
    Readable.fromWeb(
      upstream.body as Parameters<typeof Readable.fromWeb>[0]
    ).pipe(res);
  } catch {
    if (!res.headersSent) {
      res.statusCode = 502;
      res.end();
    }
  }
}
