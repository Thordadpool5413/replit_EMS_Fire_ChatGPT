import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import './OpeningSplash.css';
import { openingSplashEligible, openingSplashVariant, splashDeviceQuery, splashSessionKey } from '../services/openingSplashPolicy';

function shouldShowSplash() {
  let seen = false;
  try { seen = sessionStorage.getItem(splashSessionKey) === 'seen'; } catch { /* Restricted storage. */ }
  return openingSplashEligible(window.matchMedia('(prefers-reduced-motion: reduce)').matches, seen);
}

export default function OpeningSplash({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(shouldShowSplash);
  const [variant] = useState(() => openingSplashVariant(
    window.matchMedia(splashDeviceQuery).matches,
    window.matchMedia('(pointer: coarse)').matches,
    Math.min(window.screen.width, window.screen.height),
  ));
  const video = useRef<HTMLVideoElement>(null);
  const dismiss = useCallback(() => {
    try { sessionStorage.setItem(splashSessionKey, 'seen'); } catch { /* Storage may be disabled. */ }
    setVisible(false);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const player = video.current;
    // Autoplay denial, stalled network, and a missing asset must never trap users.
    const startupDeadline = window.setTimeout(dismiss, 5000);
    const hardDeadline = window.setTimeout(dismiss, 15000);
    const started = () => window.clearTimeout(startupDeadline);
    const keydown = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss(); };
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const preferencesChanged = () => { if (motion.matches) dismiss(); };
    const previousOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    player?.addEventListener('playing', started);
    document.addEventListener('keydown', keydown);
    motion.addEventListener('change', preferencesChanged);
    if (player) {
      player.muted = true;
      player.play()?.catch(dismiss);
    }
    return () => {
      window.clearTimeout(startupDeadline);
      window.clearTimeout(hardDeadline);
      player?.pause();
      player?.removeEventListener('playing', started);
      document.removeEventListener('keydown', keydown);
      motion.removeEventListener('change', preferencesChanged);
      document.body.style.overflow = previousOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [visible, dismiss]);

  return <>
    <div hidden={visible}>{children}</div>
    {visible && <section className="opening-splash" data-variant={variant} aria-label="Welcome to Nick’s EMS & Fire Territory Intelligence">
      <video ref={video} className="opening-splash__video"
        src={`${import.meta.env.BASE_URL}api/branding/${variant === 'mobile' ? 'opening-splash-mobile-v1.mp4' : 'opening-splash-v1.mp4'}`}
        autoPlay muted playsInline preload="auto" onEnded={dismiss} onError={dismiss}
        aria-hidden="true" disablePictureInPicture />
      <button type="button" className="opening-splash__skip" onClick={dismiss} autoFocus>
        Skip intro <span aria-hidden="true">→</span>
      </button>
      <p className="opening-splash__caption">Nick’s EMS &amp; Fire <span>Territory Intelligence</span></p>
    </section>}
  </>;
}
