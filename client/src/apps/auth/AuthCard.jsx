import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  House, BedDouble, MapPin, Star, CreditCard, MessageCircle, Coffee, CalendarCheck, Waves,
  RefreshCw, Bot, Globe, BarChart3, Users, Percent, Store,
} from 'lucide-react';
import Logo from '../../components/Logo';
import LanguageSwitcher from '../../components/LanguageSwitcher';
import { img } from '../../utils/format';

// Domia mark only (same drawing as <Logo />), used at the centre of the orbit
function LogoMark({ className = 'h-10 w-10' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" className="fill-brand" />
      <path d="M10 23V9h5.5a7 7 0 010 14H10z" fill="none" strokeWidth="3" className="stroke-sun" />
      <circle cx="22.5" cy="9.5" r="2" className="fill-brand-accent" />
    </svg>
  );
}

// Orbit content per audience. Icons sit on the rings; photos are real-looking stays.
const ORBITS = {
  guest: {
    inner: [[BedDouble, 'text-brand'], [Coffee, 'text-amber-600'], [CreditCard, 'text-emerald-600']],
    outer: [[MapPin, 'text-brand-accent'], [Star, 'text-amber-500'], [MessageCircle, 'text-sky-600'], [CalendarCheck, 'text-brand'], [Waves, 'text-cyan-600']],
    photos: ['1566073771259-6a8506099945', '1600596542815-ffad4c1539a9', '1505693416388-ac5ce068fe85'],
  },
  owner: {
    inner: [[RefreshCw, 'text-brand'], [Bot, 'text-violet-600'], [CreditCard, 'text-emerald-600']],
    outer: [[Store, 'text-brand-accent'], [BarChart3, 'text-sky-600'], [Globe, 'text-brand'], [Users, 'text-amber-600'], [Percent, 'text-rose-600']],
    photos: ['1600585154340-be6161a56a0c', '1571896349842-33c89424de2d', '1582719508461-905c673771fd'],
  },
};

// Places `items` evenly on a ring; the ring spins and each item counter-spins to stay upright.
function Ring({ size, items, duration, reverse, offset = 0 }) {
  return (
    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width: size, height: size }}>
      <div className="absolute inset-0 rounded-full border border-brand/15" />
      <div className="orbit-spin absolute inset-0" style={{ animationDuration: `${duration}s`, animationDirection: reverse ? 'reverse' : 'normal' }}>
        {items.map((node, i) => {
          const angle = ((360 / items.length) * i + offset) * (Math.PI / 180);
          return (
            <div key={i} className="absolute" style={{ left: `${50 + 50 * Math.cos(angle)}%`, top: `${50 + 50 * Math.sin(angle)}%` }}>
              <div className="orbit-spin -translate-x-1/2 -translate-y-1/2" style={{ animationDuration: `${duration}s`, animationDirection: reverse ? 'normal' : 'reverse' }}>
                {node}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const IconNode = ([Icon, tone]) => (
  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-[0_6px_20px_rgb(15_76_92/0.15)] ring-1 ring-black/5">
    <Icon className={`h-5 w-5 ${tone}`} />
  </span>
);
const PhotoNode = (id) => (
  <span className="block h-14 w-14 overflow-hidden rounded-full shadow-[0_8px_24px_rgb(15_76_92/0.25)] ring-4 ring-white">
    <img src={img(id, 160)} alt="" loading="lazy" className="h-full w-full object-cover" />
  </span>
);

function BrandPanel({ variant }) {
  const { t } = useTranslation();
  const points = t(`authAside.${variant}.points`, { returnObjects: true });
  const slides = Array.isArray(points) ? points : [];
  const [slide, setSlide] = useState(0);
  const o = ORBITS[variant] || ORBITS.guest;

  useEffect(() => {
    if (slides.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const id = setInterval(() => setSlide((s) => (s + 1) % slides.length), 4500);
    return () => clearInterval(id);
  }, [slides.length]);

  // Outer ring mixes photos between the icons
  const outer = o.outer.flatMap((n, i) => (o.photos[i] ? [IconNode(n), PhotoNode(o.photos[i])] : [IconNode(n)]));

  return (
    <div className="relative m-3 hidden flex-col overflow-hidden rounded-[20px] bg-linear-to-b from-brand-light via-white to-brand-accent-light/60 px-8 py-10 lg:flex">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/10 blur-3xl" />

      <h2 className="relative text-center text-2xl font-semibold tracking-tight text-ink xl:text-[28px]">
        {t(`auth.aside.${variant}.title1`)} <span className="font-display italic text-brand-accent">{t(`auth.aside.${variant}.title2`)}</span>
      </h2>

      {/* Orbit */}
      <div className="relative mx-auto my-auto aspect-square w-full max-w-[400px] py-4">
        <Ring size="96%" items={outer} duration={90} offset={-90} />
        <Ring size="64%" items={o.inner.map(IconNode)} duration={70} reverse offset={30} />
        <div className="absolute left-1/2 top-1/2 h-[32%] w-[32%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-brand/15 bg-white/60" />
        <span className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-3xl bg-white shadow-[0_12px_32px_rgb(15_76_92/0.22)]">
          <LogoMark className="h-12 w-12" />
        </span>
      </div>

      {/* Rotating benefit */}
      <div className="relative text-center">
        <p key={slide} className="mx-auto min-h-12 max-w-sm text-[15px] leading-relaxed text-gray-600 animate-fade-up">
          {t(`authAside.${variant}.title`)} <b className="font-semibold text-ink">{slides[slide]}</b>
        </p>
        {slides.length > 1 && (
          <div className="mt-4 flex justify-center gap-1.5">
            {slides.map((s, i) => (
              <button key={s} type="button" onClick={() => setSlide(i)} aria-label={s} aria-current={i === slide}
                className={`h-1.5 rounded-full transition-all ${i === slide ? 'w-7 bg-brand' : 'w-3 bg-brand/20 hover:bg-brand/40'}`} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Framed card on a soft gradient: logo + form on the left, orbit illustration on the right (lg+).
// `icon` shows a small app-style tile above the title.
export default function AuthCard({ variant = 'guest', title, subtitle, icon: Icon, children, footer, actions = null, showHome = true, contentWidth = 'max-w-[34rem]' }) {
  const { t } = useTranslation();
  return (
    // Below lg: edge-to-edge white screen that is its own (scrollbar-less) scroll container.
    // lg+: framed card on a soft gradient.
    <div className="scrollbar-none relative flex h-dvh flex-col overflow-y-auto overflow-x-hidden overscroll-contain bg-white
      lg:h-auto lg:min-h-screen lg:overflow-hidden lg:bg-linear-to-br lg:from-brand-light lg:via-sand lg:to-brand-accent-light">
      <div className="pointer-events-none absolute -left-32 -top-32 hidden h-96 w-96 rounded-full bg-brand/15 blur-3xl lg:block" />
      <div className="pointer-events-none absolute -bottom-40 -right-32 hidden h-112 w-md rounded-full bg-brand-accent/20 blur-3xl lg:block" />

      <main className="relative flex flex-1 lg:items-center lg:justify-center lg:px-6 lg:py-10">
        <div className="w-full animate-fade-up lg:h-[min(820px,calc(100vh-3rem))] lg:max-w-300 lg:rounded-[28px] lg:bg-white/60 lg:p-2 lg:shadow-[0_24px_80px_rgb(15_76_92/0.18)] lg:ring-1 lg:ring-white lg:backdrop-blur">
          <div className="grid min-h-full gap-2 bg-white lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:rounded-[22px]">
            {/* Form side */}
            <div className="flex min-h-0 flex-col px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] scrollbar-modern sm:px-10 lg:overflow-y-auto lg:px-12 lg:py-6">
              <div className="flex items-center justify-between gap-3">
                <Logo />
                <div className="flex items-center gap-2">
                  <LanguageSwitcher />
                  {actions}
                </div>
              </div>

              <div className="flex flex-1 items-center justify-center py-8 lg:py-10">
                <div className={`@container w-full ${contentWidth}`}>
                  {Icon && (
                    <div className="relative mx-auto mb-5 flex h-24 w-56 items-center justify-center">
                      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(15_76_92/0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgb(15_76_92/0.08)_1px,transparent_1px)] bg-[size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_72%)]" />
                      <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-linear-to-br from-brand to-brand-dark text-white shadow-[0_10px_24px_rgb(15_76_92/0.35)]">
                        <Icon className="h-6 w-6" />
                      </span>
                    </div>
                  )}
                  {title && <h1 className="text-center text-2xl font-semibold tracking-tight text-ink sm:text-[26px]">{title}</h1>}
                  {subtitle && <p className="mt-2 text-center text-sm text-gray-500">{subtitle}</p>}
                  <div className={title ? 'mx-auto mt-8 max-w-md' : ''}>{children}</div>
                  {footer && <div className="mx-auto mt-8 max-w-md text-center text-sm text-gray-500">{footer}</div>}
                </div>
              </div>

              {showHome && <div className="text-center">
                <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-brand">
                  <House className="h-3.5 w-3.5" /> {t('auth.backHome')}
                </Link>
              </div>}
            </div>

            <BrandPanel variant={variant} />
          </div>
        </div>
      </main>
    </div>
  );
}

// "—— or ——" separator
export function OrDivider() {
  const { t } = useTranslation();
  return (
    <div className="my-6 flex items-center gap-3 text-xs text-gray-400">
      <span className="h-px flex-1 bg-gray-200" />{t('auth.or')}<span className="h-px flex-1 bg-gray-200" />
    </div>
  );
}

// Full-width pill buttons used across the auth card
export const pillPrimary = 'w-full rounded-full! py-3';
export const pillOutline = 'flex w-full items-center justify-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-ink shadow-sm transition hover:border-brand hover:bg-brand-light hover:text-brand';
