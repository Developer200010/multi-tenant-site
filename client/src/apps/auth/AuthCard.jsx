import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import Logo from '../../components/Logo';
import LanguageSwitcher from '../../components/LanguageSwitcher';
import { img } from '../../utils/format';
import { AUTH_IMAGES } from '../guest/data/showcase';

// Floating photo "bubbles" on the brand panel: [unsplash id, size, top%, left%, delay]
const BUBBLES = [
  ['1566073771259-6a8506099945', 'h-24 w-24', 8, 30, 0],
  ['1600596542815-ffad4c1539a9', 'h-20 w-20', 10, 72, 1.2],
  ['1582719508461-905c673771fd', 'h-16 w-16', 27, 8, 2.1],
  ['1600585154340-be6161a56a0c', 'h-20 w-20', 31, 50, 0.6],
  ['1613490493576-7fde63acd811', 'h-16 w-16', 40, 80, 1.7],
  ['1571896349842-33c89424de2d', 'h-20 w-20', 50, 18, 2.6],
  ['1512917774080-9991f1c4c750', 'h-20 w-20', 55, 52, 0.9],
  ['1505693416388-ac5ce068fe85', 'h-16 w-16', 63, 80, 1.4],
];

function BrandPanel({ variant }) {
  const { t } = useTranslation();
  const points = t(`authAside.${variant}.points`, { returnObjects: true });
  return (
    <div className="relative hidden overflow-hidden bg-linear-to-br from-brand-dark via-brand to-brand-dark md:block">
      {/* Diagonal line pattern */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.12]" aria-hidden="true">
        <defs>
          <pattern id="auth-grid" width="72" height="72" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
            <path d="M0 36h72M36 0v72" stroke="white" strokeWidth="1" fill="none" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#auth-grid)" />
      </svg>
      <div className="absolute -bottom-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-brand-accent/30 blur-3xl" />

      {BUBBLES.map(([id, size, top, left, delay]) => (
        <span key={id} style={{ top: `${top}%`, left: `${left}%`, animationDelay: `${delay}s` }}
          className={`auth-float absolute -translate-x-1/2 overflow-hidden rounded-full bg-white/10 shadow-[0_0_32px_rgb(255_255_255/0.25)] ring-4 ring-white/90 ${size}`}>
          <img src={img(id, 200)} alt="" loading="lazy" className="h-full w-full object-cover" />
        </span>
      ))}

      {/* Decorative rings */}
      <span className="absolute bottom-10 left-6 h-14 w-14 rounded-full border-4 border-white/30" />
      <span className="absolute bottom-6 left-20 h-7 w-7 rounded-full border-2 border-white/25" />

      <div className="absolute inset-x-0 bottom-0 px-8 pb-10 text-center text-white">
        <p className="mx-auto max-w-xs font-display text-xl font-semibold leading-snug">{t(`authAside.${variant}.title`)}</p>
        {Array.isArray(points) && (
          <ul className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-white/80">
            {points.map((p) => <li key={p} className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-sun" strokeWidth={3} />{p}</li>)}
          </ul>
        )}
      </div>
    </div>
  );
}

// Centered "modal" card over a blurred backdrop: form on the left, brand panel on the right (md+).
export default function AuthCard({ variant = 'guest', title, subtitle, children, footer }) {
  const { t } = useTranslation();
  return (
    <div className="relative flex min-h-screen flex-col">
      {/* Backdrop */}
      <div className="fixed inset-0 -z-10">
        <img src={img(AUTH_IMAGES[variant], 1600)} alt="" className="h-full w-full scale-110 object-cover blur-md" />
        <div className="absolute inset-0 bg-ink/55" />
      </div>

      <header className="flex items-center justify-between px-4 py-4 sm:px-8">
        <Logo light />
        <div className="rounded-xl bg-white/90 p-1 backdrop-blur"><LanguageSwitcher /></div>
      </header>

      <main className="flex flex-1 items-center justify-center px-3 pb-8 sm:px-6">
        <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl animate-fade-up md:grid-cols-[1.08fr_1fr]">
          <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16 lg:py-14">
            <div className="mx-auto w-full max-w-sm">
              {title && <h1 className="text-center text-2xl font-semibold tracking-tight text-ink sm:text-[26px]">{title}</h1>}
              {subtitle && <p className="mt-2 text-center text-sm text-gray-500">{subtitle}</p>}
              <div className={title ? 'mt-8' : ''}>{children}</div>
              {footer && <div className="mt-8 text-center text-sm text-gray-500">{footer}</div>}
            </div>
          </div>
          <BrandPanel variant={variant} />
        </div>
      </main>

      <p className="pb-5 text-center text-xs text-white/70">
        <Link to="/" className="hover:text-white hover:underline">{t('auth.backHome')}</Link>
      </p>
    </div>
  );
}

// "—— or ——" separator
export function OrDivider() {
  const { t } = useTranslation();
  return (
    <div className="my-6 flex items-center gap-3 text-xs text-gray-400">
      <span className="h-px flex-1 bg-gray-300" />{t('auth.or')}<span className="h-px flex-1 bg-gray-300" />
    </div>
  );
}

// Full-width pill buttons used across the auth card
export const pillPrimary = 'w-full rounded-full! py-3 uppercase tracking-wide';
export const pillOutline = 'flex w-full items-center justify-center gap-2 rounded-full border border-gray-300 bg-white px-4 py-3 text-sm font-semibold uppercase tracking-wide text-ink transition hover:border-brand hover:bg-brand-light hover:text-brand';
