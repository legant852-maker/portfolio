export interface VideoItem {
  id: string;
  title: string;
  category: string;
  client: string;
  orientation: 'vertical' | 'horizontal';
  width: number;
  height: number;
  duration: number;
  order: number;
  has_poster: boolean;
  created_at: string;
  stream_url?: string;
  poster_url?: string;
}

export interface AdminUser {
  email: string;
  name: string;
}
