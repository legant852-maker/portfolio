import type {IncomingMessage, ServerResponse} from 'http';
import {fetchDriveFolderEntries, getDriveMeta} from '../../_lib/drive';

interface VercelRequest extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
}

function extractId(req: VercelRequest): string {
  const q = req.query?.id;
  if (typeof q === 'string' && q) return q;
  if (Array.isArray(q) && q[0]) return q[0];
  const m = /\/api\/videos\/([^/]+)\/poster/.exec(req.url || '');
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
    res.setHeader('Location', `/storage/drive-cache/${id}.jpg`);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.end();
    return;
  }

  try {
    const {entries} = await fetchDriveFolderEntries();
    const entry = entries.find((e) => e.id === id);
    const thumbUrl =
      entry?.thumbUrl || `https://drive.google.com/thumbnail?id=${id}&sz=w1000`;
    const imgRes = await fetch(thumbUrl, {
      headers: {'User-Agent': 'Mozilla/5.0'},
    });
    if (imgRes.ok) {
      const buf = Buffer.from(await imgRes.arrayBuffer());
      res.statusCode = 200;
      res.setHeader(
        'Content-Type',
        imgRes.headers.get('content-type') || 'image/jpeg'
      );
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.end(buf);
      return;
    }
  } catch {
    // ignore
  }

  res.statusCode = 404;
  res.end();
}
