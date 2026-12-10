import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, ArrowDown, Pause, Play } from 'lucide-react';

// Full-bleed hero carousel with the owner's own images. Auto-advances (pauses on hover / hidden tab /
// reduced motion), supports arrows, dots, keyboard and touch swipe.
export default function HeroCarousel({ slides, name, tagline, onExplore, onContact }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const touch = useRef(null);
  const count = slides.length;

  const go = useCallback((i) => setIndex(((i % count) + count) % count), [count]);

  useEffect(() => {
    if (count < 2 || paused || userPaused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const id = setInterval(() => { if (!document.hidden) setIndex((s) => (s + 1) % count); }, 6000);
    return () => clearInterval(id);
  }, [count, paused, userPaused]);

  const onKey = (e) => {
    if (e.key === 'ArrowLeft') go(index - 1);
    if (e.key === 'ArrowRight') go(index + 1);
  };
  const onTouchStart = (e) => { touch.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touch.current === null) return;
    const dx = e.changedTouches[0].clientX - touch.current;
    if (Math.abs(dx) > 45) go(index + (dx < 0 ? 1 : -1));
    touch.current = null;
  };

  const current = slides[index] || {};
  const title = current.title || name;
  const subtitle = current.subtitle || tagline;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={name}
      tabIndex={0}
      onKeyDown={onKey}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className="relative h-[68vh] min-h-[440px] max-h-[760px] overflow-hidden bg-brand-dark outline-none"
    >
      {count === 0 && <div className="absolute inset-0 bg-linear-to-br from-brand via-brand-dark to-black" />}
      {slides.map((s, i) => (
        <img
          key={s.id || s.url}
          src={s.url}
          alt={s.title || ''}
          aria-hidden={i !== index}
          fetchPriority={i === 0 ? 'high' : 'low'}
          loading={i === 0 ? 'eager' : 'lazy'}
          className={`absolute inset-0 h-full w-full object-cover transition-[opacity,transform] ease-out
            ${i === index ? 'scale-105 opacity-100 duration-[1200ms,8000ms]' : 'scale-100 opacity-0 duration-[1200ms,1200ms]'}`}
        />
      ))}
      <div className="absolute inset-0 bg-linear-to-b from-black/50 via-black/10 to-black/70" />

      <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-24 sm:px-6 sm:pb-28 lg:px-8">
        <div key={index} className="max-w-3xl text-white animate-fade-up">
          <h2 className="font-display text-4xl font-semibold leading-[1.05] drop-shadow-[0_2px_12px_rgb(0_0_0/0.35)] sm:text-6xl">{title}</h2>
          {subtitle && <p className="mt-4 max-w-xl text-base text-white/90 sm:text-lg">{subtitle}</p>}
        </div>
        <div className="mt-7 flex flex-wrap gap-3">
          <button type="button" onClick={onExplore} className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-ink shadow-lg transition hover:bg-gray-100 active:scale-[0.98]">
            {t('sf.page.explore')} <ArrowDown className="h-4 w-4" />
          </button>
          <button type="button" onClick={onContact} className="inline-flex items-center gap-2 rounded-full bg-white/15 px-6 py-3 text-sm font-semibold text-white ring-1 ring-white/40 backdrop-blur transition hover:bg-white/25">
            {t('sf.page.contactUs')}
          </button>
        </div>
      </div>

      {count > 1 && (
        <>
          <button type="button" onClick={() => go(index - 1)} aria-label={t('sf.page.prevSlide')}
            className="absolute left-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/20 p-2.5 text-white backdrop-blur transition hover:bg-white/35 sm:block">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => go(index + 1)} aria-label={t('sf.page.nextSlide')}
            className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/20 p-2.5 text-white backdrop-blur transition hover:bg-white/35 sm:block">
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="absolute bottom-6 right-4 flex items-center gap-2 rounded-full bg-black/30 py-1.5 pl-2 pr-3 backdrop-blur sm:right-8">
            <button type="button" onClick={() => setUserPaused((p) => !p)} aria-label={t(userPaused ? 'sf.page.play' : 'sf.page.pause')} className="rounded-full p-1 text-white hover:bg-white/20">
              {userPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            {slides.map((s, i) => (
              <button key={s.id || s.url} type="button" onClick={() => go(i)} aria-label={t('sf.page.slideN', { n: i + 1 })} aria-current={i === index}
                className={`h-1.5 rounded-full transition-all ${i === index ? 'w-6 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'}`} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
