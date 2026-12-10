import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Star, ShieldCheck, ReceiptText, Bot, MapPin, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import StorefrontCard, { StorefrontCardSkeleton } from '../storefront/StorefrontCard';
import SearchBar from '../components/SearchBar';
import CategoryBar from '../components/CategoryBar';
import StayCard from '../components/StayCard';
import { WhyDirect, Destinations, HowItWorks, OwnerCta } from '../components/HomeSections';
import { HERO_SLIDES } from '../data/showcase';
import { toCard, demoCards } from '../data/cards';
import { publicApi } from '../../../services/catalog';
import useCatalogMeta from '../../../hooks/useCatalogMeta';
import { img } from '../../../utils/format';

function Hero() {
  const { t } = useTranslation();
  const trust = [
    { Icon: Star, key: 'rating' },
    { Icon: ReceiptText, key: 'noFees' },
    { Icon: ShieldCheck, key: 'securePay' },
    { Icon: Bot, key: 'concierge' },
  ];
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  // Auto-advance every 6s; pauses on hover, when the tab is hidden, or with reduced motion
  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const id = setInterval(() => { if (!document.hidden) setSlide((s) => (s + 1) % HERO_SLIDES.length); }, 6000);
    return () => clearInterval(id);
  }, [paused]);

  return (
    <section>
      <div className="relative">
        <div className="relative h-155 overflow-hidden sm:h-180" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
          {HERO_SLIDES.map((s, i) => (
            <img
              key={s.image}
              src={img(s.image, 2400)}
              alt=""
              aria-hidden={i !== slide}
              fetchPriority={i === 0 ? 'high' : 'low'}
              style={{ objectPosition: s.position }}
              className={`absolute inset-0 h-full w-full object-cover transition-[opacity,transform] ease-out
                ${i === slide ? 'scale-105 opacity-100 duration-[1200ms,7000ms]' : 'scale-100 opacity-0 duration-[1200ms,1200ms]'}`}
            />
          ))}
          <div className="absolute inset-0 bg-linear-to-b from-black/45 via-black/15 to-black/55" />

          {/* Location + slide controls */}
          <div className="absolute right-4 top-24 z-10 flex items-center gap-3 rounded-full bg-black/25 py-1.5 pl-3 pr-2 text-xs font-medium text-white backdrop-blur sm:right-8 sm:top-28">
            <span className="hidden items-center gap-1.5 sm:flex"><MapPin className="h-3.5 w-3.5" />{HERO_SLIDES[slide].place}</span>
            <span className="flex items-center gap-1.5">
              {HERO_SLIDES.map((s, i) => (
                <button
                  key={s.image}
                  type="button"
                  onClick={() => setSlide(i)}
                  aria-label={s.place}
                  aria-current={i === slide}
                  className={`h-1.5 rounded-full transition-all ${i === slide ? 'w-5 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'}`}
                />
              ))}
            </span>
          </div>
          <div className="relative flex h-full flex-col items-center justify-center px-4 pt-20 pb-28 text-center text-white">
            <span className="mb-5 rounded-full bg-white/15 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] backdrop-blur animate-fade-up">
              {t('hero.badge')}
            </span>
            <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[1.05] drop-shadow-[0_2px_12px_rgb(0_0_0/0.35)] sm:text-6xl lg:text-7xl animate-fade-up">
              {t('hero.title1')} <em className="text-sun not-italic">{t('hero.title2')}</em>
            </h1>
            <p className="mt-5 max-w-xl text-base text-white/90 sm:text-lg animate-fade-up">{t('hero.subtitle')}</p>
          </div>
        </div>

        {/* Search floats over the bottom edge of the hero */}
        <div className="relative z-20 mx-auto -mt-24 max-w-5xl px-6 sm:-mt-20 sm:px-8">
          <SearchBar />
          <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-gray-600">
            {trust.map(({ Icon, key }) => (
              <li key={key} className="flex items-center gap-1.5">
                <Icon className="h-4 w-4 text-brand" /> {t(`hero.trust.${key}`)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

// Hosts' storefronts, listed first: each card opens the owner's own branded page (/s/:slug)
function HostStorefronts() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const row = useRef(null);
  useEffect(() => {
    publicApi.storefronts({ limit: 12 }).then(setData).catch(() => setData({ items: [], total: 0 }));
  }, []);
  if (data && data.items.length === 0) return null;
  const scroll = (dir) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.85, behavior: 'smooth' });

  return (
    <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-accent">{t('sf.home.eyebrow')}</p>
          <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">{t('sf.home.title')}</h2>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => scroll(-1)} aria-label={t('common.prev')} className="hidden rounded-full border border-gray-300 p-2 hover:bg-gray-50 sm:block"><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" onClick={() => scroll(1)} aria-label={t('common.next')} className="hidden rounded-full border border-gray-300 p-2 hover:bg-gray-50 sm:block"><ChevronRight className="h-4 w-4" /></button>
          <Link to="/storefronts" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
            {t('sf.home.viewAll', { count: data?.total ?? 0 })} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
      <div ref={row} className="scrollbar-none -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:scroll-px-0 sm:gap-6 sm:px-0">
        {(data ? data.items : Array.from({ length: 3 }, (_, i) => ({ skeleton: i }))).map((sf) => (
          <div key={sf.id || sf.skeleton} className="w-[72%] shrink-0 snap-start sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)]">
            {sf.skeleton !== undefined ? <StorefrontCardSkeleton /> : <StorefrontCard sf={sf} />}
          </div>
        ))}
      </div>
    </section>
  );
}

function FeaturedStays() {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage === 'en' ? 'en' : 'it';
  const meta = useCatalogMeta();
  const [theme, setTheme] = useState(null);
  const [result, setResult] = useState(null); // { items, total, demo }

  useEffect(() => {
    let cancelled = false;
    publicApi.properties({ theme: theme || undefined, limit: 8 })
      .then(async (res) => {
        // Before any owner has gone live, show demo stays so the page isn't empty
        let demo = false;
        if (!res.total && !theme) demo = true;
        else if (!res.total && theme) demo = (await publicApi.properties({ limit: 1 })).total === 0;
        if (!cancelled) setResult({ items: res.items, total: res.total, demo });
      })
      .catch(() => !cancelled && setResult({ items: [], total: 0, demo: true }));
    return () => { cancelled = true; };
  }, [theme]);

  const cards = !result ? null : result.demo ? demoCards(t, theme) : result.items.map((p) => toCard(p, lng, t));

  return (
    <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-3xl font-semibold sm:text-4xl">{t('featured.title')}</h2>
        </div>
        {result && !result.demo && result.total > 8 && (
          <Link to={`/search${theme ? `?theme=${theme}` : ''}`} className="text-sm font-semibold text-brand hover:underline">{t('featured.viewAll', { count: result.total })}</Link>
        )}
      </div>
      <div className="mb-8 border-b border-gray-100">
        <CategoryBar themes={meta?.themes} value={theme} onChange={setTheme} />
      </div>
      {!cards ? (
        <div className={railCls}>
          {Array.from({ length: 4 }, (_, i) => <div key={i} className={`${railItemCls} aspect-[4/3.6] animate-pulse rounded-2xl bg-gray-100`} />)}
        </div>
      ) : cards.length ? (
        <div className={railCls}>
          {cards.map((s) => <div key={s.slug} className={railItemCls}><StayCard stay={s} /></div>)}
        </div>
      ) : (
        <p className="rounded-2xl bg-gray-50 py-16 text-center text-gray-500">{t('featured.empty')}</p>
      )}
    </section>
  );
}

// Phones: swipeable rail (smaller cards, next one peeks in, no scrollbar). sm+: regular grid.
const railCls = `-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-5 pt-1 scrollbar-none
  sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:gap-y-8 sm:overflow-visible sm:px-0 sm:pb-0 sm:pt-0 lg:grid-cols-3 xl:grid-cols-4`;
const railItemCls = 'w-[72%] shrink-0 snap-start sm:w-auto';

export default function Home() {
  return (
    <>
      <Hero />
      <HostStorefronts />
      <FeaturedStays />
      <div className="h-20" />
      <WhyDirect />
      <Destinations />
      <HowItWorks />
      <OwnerCta />
    </>
  );
}
