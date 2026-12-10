import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  BadgePercent, ReceiptText, MessagesSquare, Bot, Search, CreditCard, Smartphone, ArrowRight,
  Globe, RefreshCw, Sparkles, TrendingUp, Check,
} from 'lucide-react';
import { Button } from '../../../components/ui';
import { DESTINATIONS } from '../data/showcase';
import { formatMoney, img } from '../../../utils/format';

function SectionTitle({ eyebrow, title, subtitle, center = false, light = false }) {
  return (
    <div className={`mb-10 max-w-2xl ${center ? 'mx-auto text-center' : ''}`}>
      {eyebrow && (
        <p className={`mb-3 text-xs font-bold uppercase tracking-[0.18em] ${light ? 'text-sun' : 'text-brand-accent'}`}>{eyebrow}</p>
      )}
      <h2 className={`font-display text-3xl font-semibold leading-tight sm:text-4xl ${light ? 'text-white' : 'text-ink'}`}>{title}</h2>
      {subtitle && <p className={`mt-4 text-base leading-relaxed ${light ? 'text-white/75' : 'text-gray-600'}`}>{subtitle}</p>}
    </div>
  );
}

// ——— Why book direct ———
export function WhyDirect() {
  const { t } = useTranslation();
  const perks = [
    { key: 'bestPrice', Icon: BadgePercent },
    { key: 'noFees', Icon: ReceiptText },
    { key: 'talkToHost', Icon: MessagesSquare },
    { key: 'aiConcierge', Icon: Bot },
  ];
  const ota = 14200, fees = 1700, direct = 12400;

  return (
    <section className="overflow-hidden bg-sand py-20">
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <div>
          <SectionTitle eyebrow={t('why.eyebrow')} title={t('why.title')} subtitle={t('why.subtitle')} />
          <div className="grid gap-6 sm:grid-cols-2">
            {perks.map(({ key, Icon }) => (
              <div key={key} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-brand shadow-card">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-semibold">{t(`why.perks.${key}.title`)}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-gray-600">{t(`why.perks.${key}.text`)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Price comparison card — the core "book direct" message */}
        <div className="relative mx-auto w-full max-w-md">
          <div className="absolute -inset-4 -rotate-2 rounded-4xl bg-brand/10" aria-hidden="true" />
          <div className="relative rounded-3xl bg-white p-6 shadow-float sm:p-8">
            <div className="mb-6 flex items-center gap-4">
              <img src={img('1566073771259-6a8506099945', 200)} alt="" className="h-16 w-16 rounded-2xl object-cover" />
              <div>
                <p className="font-semibold">Casa del Mare</p>
                <p className="text-sm text-gray-500">{t('why.compare.sameRoom')}</p>
              </div>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between rounded-xl bg-gray-50 px-4 py-3">
                <span className="text-gray-600">{t('why.compare.otaPrice')}</span>
                <span className="font-medium text-gray-500 line-through">{formatMoney(ota + fees)}</span>
              </div>
              <div className="flex justify-between px-4 text-xs text-gray-500">
                <span>{t('why.compare.includesFees')}</span>
                <span>+{formatMoney(fees)}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border-2 border-brand bg-brand-light px-4 py-3.5">
                <span className="font-semibold text-brand">{t('why.compare.directPrice')}</span>
                <span className="text-lg font-bold text-brand">{formatMoney(direct)}</span>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-between rounded-2xl bg-brand-accent-light px-4 py-3">
              <span className="text-sm font-semibold text-brand-accent">{t('why.compare.youSave')}</span>
              <span className="text-xl font-bold text-brand-accent">{formatMoney(ota + fees - direct)}</span>
            </div>
            <p className="mt-3 text-center text-xs text-gray-400">{t('why.compare.perNight')}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ——— Trending destinations (bento) ———
export function Destinations() {
  const { t } = useTranslation();
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
      <SectionTitle eyebrow={t('destinations.eyebrow')} title={t('destinations.title')} />
      <div className="grid gap-4 md:grid-cols-3 md:grid-rows-2 md:h-[560px]">
        {DESTINATIONS.map((d, i) => (
          <Link
            key={d.id}
            to={`/search?where=${encodeURIComponent(d.query)}`}
            className={`group relative min-h-56 overflow-hidden rounded-3xl ${i === 0 ? 'md:col-span-2 md:row-span-2' : ''}`}
          >
            <img src={img(d.image, i === 0 ? 1200 : 700)} alt={t(`destinations.items.${d.id}`)} loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between p-6 text-white">
              <div>
                <h3 className={`font-display font-semibold ${i === 0 ? 'text-3xl sm:text-4xl' : 'text-2xl'}`}>{t(`destinations.items.${d.id}`)}</h3>
                <p className="mt-1 text-sm text-white/80">{t('destinations.stays', { count: d.stays })}</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 backdrop-blur transition group-hover:bg-white group-hover:text-ink">
                <ArrowRight className="h-5 w-5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

// ——— How it works (guests) ———
export function HowItWorks() {
  const { t } = useTranslation();
  const steps = [
    { key: 'find', Icon: Search },
    { key: 'book', Icon: CreditCard },
    { key: 'arrive', Icon: Smartphone },
  ];
  return (
    <section id="how-it-works" className="mx-auto max-w-7xl scroll-mt-20 px-4 pb-20 sm:px-6 lg:px-8">
      <SectionTitle center eyebrow={t('how.eyebrow')} title={t('how.title')} />
      <div className="relative grid gap-8 md:grid-cols-3">
        <div className="absolute left-[16%] right-[16%] top-8 hidden border-t-2 border-dashed border-gray-200 md:block" aria-hidden="true" />
        {steps.map(({ key, Icon }, i) => (
          <div key={key} className="relative text-center">
            <span className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand text-white shadow-float">
              <Icon className="h-7 w-7" />
              <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-brand-accent text-xs font-bold">{i + 1}</span>
            </span>
            <h3 className="mt-5 text-lg font-semibold">{t(`how.steps.${key}.title`)}</h3>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-gray-600">{t(`how.steps.${key}.text`)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

// ——— For B&B owners ———
export function OwnerCta() {
  const { t } = useTranslation();
  const features = [
    { key: 'site', Icon: Globe },
    { key: 'sync', Icon: RefreshCw },
    { key: 'ai', Icon: Sparkles },
    { key: 'pricing', Icon: TrendingUp },
  ];
  return (
    <section className="px-4 pb-20 sm:px-6 lg:px-8">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-4xl bg-brand px-6 py-14 sm:px-12 lg:py-16">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-sun/20 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-brand-accent/25 blur-3xl" aria-hidden="true" />
        <div className="relative grid items-center gap-12 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <SectionTitle light eyebrow={t('ownerCta.eyebrow')} title={t('ownerCta.title')} subtitle={t('ownerCta.subtitle')} />
            <div className="grid gap-4 sm:grid-cols-2">
              {features.map(({ key, Icon }) => (
                <div key={key} className="flex items-center gap-3 text-white">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10"><Icon className="h-4 w-4 text-sun" /></span>
                  <span className="text-sm font-medium">{t(`ownerCta.features.${key}`)}</span>
                </div>
              ))}
            </div>
            <div className="mt-10 flex flex-wrap gap-3">
              <Button as={Link} to="/signup?type=owner" variant="accent" size="lg">
                {t('ownerCta.cta')} <ArrowRight className="h-4 w-4" />
              </Button>
              <Button as={Link} to="/login" variant="ghost" size="lg" className="text-white hover:bg-white/10">
                {t('ownerCta.login')}
              </Button>
            </div>
          </div>

          {/* Commission calculator teaser */}
          <div className="rounded-3xl bg-white/[0.07] p-6 ring-1 ring-white/15 backdrop-blur sm:p-8">
            <p className="text-sm text-white/70">{t('ownerCta.calc.label')}</p>
            <p className="mt-2 font-display text-5xl font-semibold text-white">{formatMoney(720000)}</p>
            <p className="mt-2 text-sm text-white/70">{t('ownerCta.calc.note')}</p>
            <ul className="mt-6 space-y-3 border-t border-white/15 pt-6">
              {['plans', 'noSetup', 'cancel'].map((k) => (
                <li key={k} className="flex items-center gap-3 text-sm text-white">
                  <Check className="h-4 w-4 text-sun" /> {t(`ownerCta.calc.${k}`)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
