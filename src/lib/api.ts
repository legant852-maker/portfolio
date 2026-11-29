import type {AdminUser, VideoItem} from '../types';

export const API = '/api';

const urlOverrides = new Map<string, {stream?: string; poster?: string}>();

export const streamUrl = (id: string) =>
  urlOverrides.get(id)?.stream || `${API}/videos/${id}/stream`;
export const posterUrl = (id: string) =>
  urlOverrides.get(id)?.poster || `${API}/videos/${id}/poster`;

export const getToken = () => localStorage.getItem('itz_token');
export const setToken = (t: string | null) =>
  t ? localStorage.setItem('itz_token', t) : localStorage.removeItem('itz_token');

export const authHeaders = (): Record<string, string> => {
  const token = getToken();
  return token ? {Authorization: `Bearer ${token}`} : {};
};

function registerOverrides(items: VideoItem[]) {
  for (const item of items) {
    if (item.stream_url || item.poster_url) {
      urlOverrides.set(item.id, {
        stream: item.stream_url,
        poster: item.poster_url,
      });
    }
  }
}

async function fetchStaticFallbackVideos(): Promise<VideoItem[]> {
  const results: VideoItem[] = [];
  const seen = new Set<string>();

  try {
    const metaRes = await fetch('/storage/drive-meta.json');
    if (metaRes.ok) {
      const meta = (await metaRes.json()) as Record<
        string,
        {
          title?: string;
          category?: string;
          width?: number;
          height?: number;
          duration?: number;
          orientation?: 'vertical' | 'horizontal';
        }
      >;
      if (meta && typeof meta === 'object') {
        Object.entries(meta).forEach(([id, info], idx) => {
          seen.add(id);
          const item: VideoItem = {
            id,
            title: info.title || 'WORK',
            category: info.category || 'EDITED BY ITZAYUSH',
            client: '',
            orientation: info.orientation || 'vertical',
            width: info.width || 1080,
            height: info.height || 1920,
            duration: info.duration || 0,
            order: idx,
            has_poster: true,
            created_at: new Date().toISOString(),
            stream_url: `/storage/drive-cache/${id}.mp4`,
            poster_url: `/storage/drive-cache/${id}.jpg`,
          };
          results.push(item);
        });
      }
    }
  } catch {
    // ignore
  }

  try {
    const localRes = await fetch('/storage/videos.json');
    if (localRes.ok) {
      const localList = await localRes.json();
      if (Array.isArray(localList)) {
        for (const v of localList) {
          if (!v?.id || seen.has(v.id)) continue;
          seen.add(v.id);
          results.push({
            id: v.id,
            title: v.title || 'Untitled Cut',
            category: v.category || 'Reel',
            client: v.client || '',
            orientation: v.orientation || 'vertical',
            width: v.width || 1080,
            height: v.height || 1920,
            duration: v.duration || 0,
            order: results.length,
            has_poster: Boolean(v.has_poster),
            created_at: v.created_at || new Date().toISOString(),
            stream_url: v.video_file ? `/${String(v.video_file).replace(/^\/+/, '')}` : undefined,
            poster_url: v.poster_file ? `/${String(v.poster_file).replace(/^\/+/, '')}` : undefined,
          });
        }
      }
    }
  } catch {
    // ignore
  }

  registerOverrides(results);
  return results;
}

export async function fetchVideos(): Promise<VideoItem[]> {
  try {
    const res = await fetch(`${API}/videos`);
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = await res.json();
      if (Array.isArray(data)) {
        registerOverrides(data);
        return data;
      }
    }
  } catch {
    // Fall back to bundled static catalog when deployed on static hosting
  }
  return fetchStaticFallbackVideos();
}

export async function loginAdmin(
  email: string,
  password: string
): Promise<{token: string; user: AdminUser}> {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({email, password}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || 'Invalid email or passcode.');
  }
  return data;
}

export async function fetchMe(): Promise<AdminUser> {
  const res = await fetch(`${API}/auth/me`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    throw new Error('Session expired');
  }
  return res.json();
}

export async function startUploadSession(): Promise<{upload_id: string}> {
  const res = await fetch(`${API}/admin/uploads`, {
    method: 'POST',
    headers: authHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || 'Could not start upload');
  return data;
}

export async function uploadChunk(uploadId: string, chunk: Blob): Promise<void> {
  const res = await fetch(`${API}/admin/uploads/${uploadId}/chunk`, {
    method: 'PUT',
    headers: {
      ...authHeaders(),
      'Content-Type': 'application/octet-stream',
    },
    body: chunk,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || 'Chunk upload failed');
  }
}

export async function completeUpload(
  uploadId: string,
  formData: FormData
): Promise<VideoItem> {
  const res = await fetch(`${API}/admin/uploads/${uploadId}/complete`, {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || 'Could not finalize video');
  return data;
}

export async function updateVideo(
  id: string,
  body: {title?: string; category?: string; client?: string}
): Promise<VideoItem> {
  const res = await fetch(`${API}/admin/videos/${id}`, {
    method: 'PATCH',
    headers: {
      ...authHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || 'Update failed');
  return data;
}

export async function reorderVideos(ids: string[]): Promise<VideoItem[]> {
  const res = await fetch(`${API}/admin/videos/reorder`, {
    method: 'POST',
    headers: {
      ...authHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ids}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || 'Reorder failed');
  return data;
}

export async function deleteVideo(id: string): Promise<void> {
  const res = await fetch(`${API}/admin/videos/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || 'Delete failed');
  }
}

export function formatError(e: unknown): string {
  if (e instanceof Error && e.message) return e.message;
  return 'Something went wrong. Please try again.';
}

export const fmtDuration = (s: number) => {
  const n = Math.round(Number(s) || 0);
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
};
