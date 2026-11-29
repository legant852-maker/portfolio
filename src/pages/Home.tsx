import {useEffect, useState} from 'react';
import {Link, useParams} from 'react-router-dom';
import {fetchVideos} from '../lib/api';
import {SmoothScroll} from '../components/SmoothScroll';
import {Header} from '../components/Header';
import {Hero} from '../components/Hero';
import {Marquee} from '../components/Marquee';
import {WorkGrid} from '../components/WorkGrid';
import {Contact} from '../components/Contact';
import {LogoMark} from '../components/Logo';
import type {VideoItem} from '../types';

export default function Home() {
  const {id} = useParams<{id?: string}>();
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [externalOpenId, setExternalOpenId] = useState<string | null>(null);

  useEffect(() => {
    fetchVideos().then(setVideos);
  }, []);

  const feature = videos.find((v) => v.has_poster);

  return (
    <SmoothScroll>
      <div className="relative bg-[#070709] min-h-screen text-zinc-100">
        <Header count={videos.length} />

        <main>
          <Hero
            feature={feature}
            onOpenFeature={(v) => setExternalOpenId(v.id)}
          />
          <Marquee />
          <WorkGrid
            videos={videos}
            initialId={id}
            externalOpenId={externalOpenId}
            onClearExternalOpen={() => setExternalOpenId(null)}
          />
          <Contact />
        </main>

        <footer
          className="border-t border-white/10"
          data-testid="site-footer"
        >
          <div className="mx-auto max-w-[1600px] px-5 sm:px-8 py-8 flex items-center justify-between gap-4 font-mono text-xs tracking-[0.2em] text-zinc-400">
            <span className="flex items-center gap-3">
              <LogoMark className="w-5 h-5 text-white" /> ITZAYUSH
            </span>
            <div className="flex items-center gap-6">
              <Link
                to="/admin"
                className="hover:text-white transition-colors"
                data-testid="footer-admin-link"
              >
                BACKSTAGE
              </Link>
              <span className="tabular-nums">© {new Date().getFullYear()}</span>
            </div>
          </div>
        </footer>

        <div className="grain" aria-hidden="true" />
      </div>
    </SmoothScroll>
  );
}
