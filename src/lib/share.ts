import {toast} from 'sonner';
import type {VideoItem} from '../types';

export const videoLink = (id: string) => `${window.location.origin}/work/${id}`;

const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
};

export async function shareVideo(video: VideoItem) {
  const url = videoLink(video.id);
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.share) {
    try {
      await navigator.share({
        title: `${video.title} — ITZAYUSH`,
        url,
      });
      return;
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return;
    }
  }
  await copy(url);
  toast.success('Link copied — send it to anyone');
}
