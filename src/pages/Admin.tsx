import {useEffect, useState, type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft, ExternalLink, LogOut} from 'lucide-react';
import {
  fetchMe,
  fetchVideos,
  formatError,
  getToken,
  loginAdmin,
  setToken,
} from '../lib/api';
import {Wordmark} from '../components/Logo';
import {UploadPanel} from '../components/admin/UploadPanel';
import {VideoManager} from '../components/admin/VideoManager';
import type {AdminUser, VideoItem} from '../types';

const Login = ({onDone}: {onDone: (user: AdminUser) => void}) => {
  const [email, setEmail] = useState('ayush@itzayush.com');
  const [password, setPassword] = useState('itzayush2026');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await loginAdmin(email, password);
      setToken(data.token);
      onDone(data.user);
    } catch (err) {
      setError(formatError(err));
    } finally {
      setBusy(false);
    }
  };

  const field =
    'w-full bg-transparent border-b border-white/20 focus:border-white outline-none py-3 text-white placeholder:text-zinc-500 transition-colors';

  return (
    <div className="min-h-screen bg-[#070709] grid place-items-center px-5">
      <form
        onSubmit={submit}
        className="w-full max-w-sm"
        data-testid="admin-login-form"
      >
        <div className="flex items-center justify-between">
          <Wordmark />
          <Link
            to="/"
            className="flex items-center gap-1.5 font-mono text-[11px] tracking-[0.2em] text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> SITE
          </Link>
        </div>

        <h1 className="font-display text-6xl text-white mt-10">BACKSTAGE</h1>
        <p className="font-mono text-xs tracking-[0.2em] text-zinc-400 mt-2 mb-10">
          PRIVATE — OWNER ONLY
        </p>

        <input
          className={field}
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          data-testid="admin-email-input"
          required
        />
        <input
          className={`${field} mt-4`}
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          data-testid="admin-password-input"
          required
        />

        {error && (
          <p
            className="text-sm text-[#fb7185] mt-4"
            data-testid="admin-login-error"
          >
            {error}
          </p>
        )}

        <button
          disabled={busy}
          data-testid="admin-login-submit"
          className="mt-10 w-full bg-white text-black font-mono text-xs tracking-[0.25em] py-4 hover:bg-[#E11D48] hover:text-white transition-colors disabled:opacity-50"
        >
          {busy ? 'CHECKING…' : 'ENTER'}
        </button>

        <p className="mt-4 font-mono text-[11px] tracking-[0.12em] text-zinc-500 text-center">
          Owner access pre-filled · Configure in .env
        </p>
      </form>
    </div>
  );
};

export default function Admin() {
  const [user, setUser] = useState<AdminUser | null | false>(
    getToken() ? null : false
  );
  const [videos, setVideos] = useState<VideoItem[]>([]);

  const load = async () => {
    const data = await fetchVideos();
    setVideos(data);
  };

  useEffect(() => {
    if (!getToken()) return;
    fetchMe()
      .then((u) => setUser(u))
      .catch(() => {
        setToken(null);
        setUser(false);
      });
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user]);

  if (user === null) {
    return <div className="min-h-screen bg-[#070709]" />;
  }

  if (!user) {
    return <Login onDone={setUser} />;
  }

  const logout = () => {
    setToken(null);
    setUser(false);
  };

  return (
    <div
      className="min-h-screen bg-[#070709] text-zinc-100"
      data-testid="admin-dashboard"
    >
      <header className="border-b border-white/10">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link to="/" aria-label="Back to site">
            <Wordmark />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              data-testid="admin-view-site-link"
              className="flex items-center gap-2 font-mono text-xs tracking-[0.2em] text-zinc-300 hover:text-white px-3 py-2 whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4" />
              <span className="hidden sm:inline">VIEW SITE</span>
            </Link>
            <button
              onClick={logout}
              data-testid="admin-logout-btn"
              className="flex items-center gap-2 font-mono text-xs tracking-[0.2em] text-zinc-300 hover:text-white px-3 py-2 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">LOG OUT</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 sm:px-8 py-12 grid lg:grid-cols-[380px_1fr] gap-12">
        <UploadPanel onUploaded={load} />
        <VideoManager videos={videos} setVideos={setVideos} reload={load} />
      </main>
    </div>
  );
}
