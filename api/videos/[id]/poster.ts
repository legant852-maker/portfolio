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
  const m = /\/api\/videos\/([^/]+)\/poster/.exec(req.url || '');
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
    res.setHeader('Location', `/storage/drive-cache/${id}.jpg`);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.end();
    return;
  }

  try {
    const imgRes = await fetch(
      `https://drive.google.com/thumbnail?id=${id}&sz=w1000`,
      {headers: {'User-Agent': 'Mozilla/5.0'}}
    );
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
