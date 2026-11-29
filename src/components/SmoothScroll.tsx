import {useEffect, type ReactNode} from 'react';
import Lenis from 'lenis';

declare global {
  interface Window {
    __lenis?: Lenis | null;
  }
}

export const SmoothScroll = ({children}: {children: ReactNode}) => {
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.25,
      smoothWheel: true,
    });
    window.__lenis = lenis;
    let raf = 0;
    const loop = (t: number) => {
      lenis.raf(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      window.__lenis = null;
    };
  }, []);

  return <>{children}</>;
};

export const scrollToId = (id: string) => {
  const el = document.getElementById(id);
  if (!el) return;
  if (window.__lenis) {
    window.__lenis.scrollTo(el, {offset: -72});
  } else {
    el.scrollIntoView({behavior: 'smooth'});
  }
};
