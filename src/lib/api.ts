import type {AdminUser, VideoItem} from '../types';

export const API = '/api';

export const streamUrl = (id: string) => `${API}/videos/${id}/stream`;
export const posterUrl = (id: string) => `${API}/videos/${id}/poster`;

export const getToken = () => localStorage.getItem('itz_token');
export const setToken = (t: string | null) =>
  t ? localStorage.setItem('itz_token', t) : localStorage.removeItem('itz_token');

export const authHeaders = (): Record<string, string> => {
  const token = getToken();
  return token ? {Authorization: `Bearer ${token}`} : {};
};

export async function fetchVideos(): Promise<VideoItem[]> {
  try {
    const res = await fetch(`${API}/videos`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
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
