import type {IncomingMessage, ServerResponse} from 'http';
import {
  fetchDriveFolderEntries,
  getDriveMeta,
  readLocalVideosFromDisk,
} from './_lib/drive';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
) {
  const [{folderName, entries}, metaMap, localVideos] = await Promise.all([
    fetchDriveFolderEntries(),
    getDriveMeta(req?.headers),
    Promise.resolve(readLocalVideosFromDisk()),
  ]);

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
