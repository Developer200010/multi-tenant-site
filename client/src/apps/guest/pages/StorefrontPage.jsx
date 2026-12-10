import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Share2, MapPin, Star, BadgeCheck, Building2, CalendarDays, Languages, Check, Menu, X, Phone, Mail, Eye, Pencil,
  ShieldCheck, ReceiptText, MessageCircle, ArrowUp,
} from 'lucide-react';
import { PageLoader, useToast } from '../../../components/ui';
import LanguageSwitcher from '../../../components/LanguageSwitcher';
import DigitalHeroesCredit from '../../../components/DigitalHeroesCredit';
import { publicApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { useAuth } from '../../../store/AuthContext';
import { formatMoney } from '../../../utils/format';
import HeroCarousel from '../storefront/HeroCarousel';
import StaysExplorer from '../storefront/StaysExplorer';
import ContactSection from '../storefront/ContactSection';
import { StorefrontAvatar } from '../storefront/StorefrontCard';
import { accentVars } from '../storefront/theme';
import { SOCIALS, WhatsappIcon, whatsappLink } from '../storefront/SocialIcons';

const SECTIONS = ['stays', 'about', 'contact'];

function useShare(sf) {
  const { t } = useTranslation();
  const toast = useToast();
  return useCallback(async () => {
    const url = `${window.location.origin}/s/${sf.slug}`;
    if (navigator.share) {
      try { await navigator.share({ title: sf.name, text: sf.tagline || sf.name, url }); return; } catch { /* cancelled → fall back to copy */ }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast(t('sf.page.linkCopied'), 'success');
    } catch {
      toast(url, 'info');
    }
  }, [sf, t, toast]);
}

// Highlights the tab whose section is in view
function useScrollSpy(ids) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean);
    if (!els.length) return undefined;
    const obs = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setActive(visible[0].target.id);
    }, { rootMargin: '-140px 0px -55% 0px' });
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [ids]);
  return active;
}

function SiteHeader({ sf, solid, onNav, onShare }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const text = solid ? 'text-ink' : 'text-white';
  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${solid ? 'bg-white/95 shadow-sm backdrop-blur' : 'bg-linear-to-b from-black/40 to-transparent'}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <button type="button" onClick={() => onNav('top')} className={`flex min-w-0 items-center gap-2.5 ${text}`}>
          <StorefrontAvatar sf={sf} className="h-9 w-9 text-sm" ring={solid ? 'ring-1 ring-gray-200' : 'ring-2 ring-white/70'} />
          <span className="truncate font-display text-lg font-semibold">{sf.name}</span>
        </button>
        <nav className={`hidden items-center gap-1 md:flex ${text}`}>
          {SECTIONS.map((s) => (
            <button key={s} type="button" onClick={() => onNav(s)} className={`rounded-full px-4 py-2 text-sm font-medium transition ${solid ? 'hover:bg-gray-100' : 'hover:bg-white/15'}`}>
              {t(`sf.tabs.${s}`)}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher className={`hidden sm:inline-flex ${solid ? '' : 'border-white/50 [&_button:not([aria-pressed=true])]:text-white'}`} />
          <button type="button" onClick={onShare} aria-label={t('sf.page.share')} className={`rounded-full p-2.5 transition ${solid ? 'text-ink hover:bg-gray-100' : 'text-white hover:bg-white/15'}`}>
            <Share2 className="h-[18px] w-[18px]" />
          </button>
          <button type="button" onClick={() => onNav('contact')} className="hidden rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark sm:inline-flex">
            {t('sf.page.contactUs')}
          </button>
          <button type="button" onClick={() => setOpen(true)} aria-label={t('nav.menu')} className={`rounded-full p-2.5 md:hidden ${solid ? 'text-ink' : 'text-white'}`}>
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-3 top-3 rounded-3xl bg-white p-5 shadow-2xl animate-fade-up">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2.5"><StorefrontAvatar sf={sf} className="h-9 w-9 text-sm" ring="ring-1 ring-gray-200" /><b className="font-display text-lg">{sf.name}</b></span>
              <button type="button" onClick={() => setOpen(false)} aria-label={t('common.close')} className="rounded-full p-2 hover:bg-gray-100"><X className="h-5 w-5" /></button>
            </div>
            <nav className="mt-4 grid gap-1">
              {SECTIONS.map((s) => (
                <button key={s} type="button" onClick={() => { setOpen(false); onNav(s); }} className="rounded-xl px-3 py-3 text-left font-medium hover:bg-gray-50">{t(`sf.tabs.${s}`)}</button>
              ))}
            </nav>
            <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4">
              <LanguageSwitcher />
              <button type="button" onClick={() => { setOpen(false); onNav('contact'); }} className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white">{t('sf.page.contactUs')}</button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

// YouTube-channel style identity bar under the hero
function ChannelBar({ sf, onShare, onNav }) {
  const { t } = useTranslation();
  const facts = [
    sf.city && { icon: MapPin, text: [sf.city, sf.location?.region].filter(Boolean).join(', ') },
    { icon: Building2, text: t('sf.card.stays', { count: sf.properties }) },
    sf.rating > 0 && { icon: Star, text: `${sf.rating.toFixed(2)} · ${t('sf.page.reviewsN', { count: sf.reviews })}` },
    sf.establishedYear && { icon: CalendarDays, text: t('sf.page.since', { year: sf.establishedYear }) },
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="relative -mt-14 flex flex-col gap-5 sm:-mt-16 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <StorefrontAvatar sf={sf} className="h-28 w-28 text-4xl shadow-float sm:h-32 sm:w-32" ring="ring-[6px] ring-white" />
          <div className="min-w-0 pb-1">
            <h1 className="flex items-center gap-2 font-display text-3xl font-semibold leading-tight sm:text-4xl">
              <span className="break-words">{sf.name}</span>
              <BadgeCheck className="h-6 w-6 shrink-0 text-brand" aria-label={t('sf.verified')} />
            </h1>
            <p className="mt-1 text-sm text-gray-500">@{sf.slug}</p>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
              {facts.map(({ icon: Icon, text }) => <li key={text} className="flex items-center gap-1.5"><Icon className="h-4 w-4 text-gray-400" />{text}</li>)}
            </ul>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pb-1">
          <button type="button" onClick={() => onNav('stays')} className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark">
            {t('sf.page.seeStays')}{sf.priceFrom > 0 && <span className="font-normal opacity-80">· {t('sf.card.from')} {formatMoney(sf.priceFrom)}</span>}
          </button>
          {sf.contact?.whatsapp && (
            <a href={whatsappLink(sf.contact.whatsapp, t('sf.contact.waText', { name: sf.name }))} target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold transition hover:bg-gray-50">
              <WhatsappIcon className="h-4 w-4 text-green-600" /> WhatsApp
            </a>
          )}
          <button type="button" onClick={() => onNav('contact')} className="inline-flex items-center gap-2 rounded-full border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold transition hover:bg-gray-50">
            <MessageCircle className="h-4 w-4" /> {t('sf.page.message')}
          </button>
          <button type="button" onClick={onShare} className="inline-flex items-center gap-2 rounded-full border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold transition hover:bg-gray-50">
            <Share2 className="h-4 w-4" /> {t('sf.page.share')}
          </button>
        </div>
      </div>
      {sf.tagline && <p className="mt-5 max-w-3xl text-lg text-gray-700">{sf.tagline}</p>}
      {sf.highlights?.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {sf.highlights.map((h) => <li key={h} className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1.5 text-xs font-semibold text-brand"><Check className="h-3.5 w-3.5" />{h}</li>)}
        </ul>
      )}
    </div>
  );
}

function AboutSection({ sf }) {
  const { t } = useTranslation();
  const [more, setMore] = useState(false);
  const long = (sf.about || '').length > 700;
  const gallery = sf.slides.slice(1, 4);
  const facts = [
    { icon: Building2, label: t('sf.about.stays'), value: sf.properties },
    sf.establishedYear && { icon: CalendarDays, label: t('sf.about.established'), value: sf.establishedYear },
    sf.languages?.length > 0 && { icon: Languages, label: t('sf.about.languages'), value: sf.languages.map((l) => t(`languages.${l}`)).join(', ') },
    sf.city && { icon: MapPin, label: t('sf.about.based'), value: sf.city },
  ].filter(Boolean);

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1.2fr_1fr]">
      <div>
        <div className={`relative whitespace-pre-line text-[15px] leading-relaxed text-gray-700 ${long && !more ? 'max-h-72 overflow-hidden' : ''}`}>
          {sf.about || t('sf.about.empty')}
          {long && !more && <div className="absolute inset-x-0 bottom-0 h-20 bg-linear-to-t from-white" />}
        </div>
        {long && <button type="button" onClick={() => setMore((m) => !m)} className="mt-3 text-sm font-semibold underline">{t(more ? 'sf.about.less' : 'sf.about.more')}</button>}
        <dl className="mt-8 grid gap-3 sm:grid-cols-2">
          {facts.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-center gap-3 rounded-2xl bg-sand p-4">
              <Icon className="h-5 w-5 shrink-0 text-brand" />
              <div className="min-w-0"><dt className="text-xs text-gray-500">{label}</dt><dd className="truncate font-semibold">{value}</dd></div>
            </div>
          ))}
        </dl>
        <ul className="mt-8 grid gap-3 text-sm sm:grid-cols-3">
          {[{ icon: ReceiptText, key: 'noFees' }, { icon: ShieldCheck, key: 'secure' }, { icon: MessageCircle, key: 'direct' }].map(({ icon: Icon, key }) => (
            <li key={key} className="flex items-start gap-2.5"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-accent" /><span className="text-gray-600">{t(`sf.about.why.${key}`)}</span></li>
          ))}
        </ul>
      </div>
      {gallery.length > 0 && (
        <div className={`grid gap-3 ${gallery.length > 1 ? 'grid-cols-2' : ''}`}>
          {gallery.map((g, i) => (
            <img key={g.id || g.url} src={g.url} alt={g.title || ''} loading="lazy"
              className={`w-full rounded-3xl object-cover ${gallery.length === 1 || (gallery.length === 3 && i === 0) ? 'col-span-2 aspect-[16/10]' : 'aspect-square'}`} />
          ))}
        </div>
      )}
    </div>
  );
}

function SiteFooter({ sf, onNav }) {
  const { t } = useTranslation();
  const c = sf.contact || {};
  const socials = SOCIALS.filter((s) => sf.socials?.[s.key]);
  return (
    <footer className="mt-24 bg-brand-dark text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
        <div className="lg:col-span-2">
          <div className="flex items-center gap-3">
            <StorefrontAvatar sf={sf} className="h-12 w-12 text-lg" ring="ring-2 ring-white/30" />
            <span className="font-display text-2xl font-semibold">{sf.name}</span>
          </div>
          {sf.tagline && <p className="mt-4 max-w-md text-sm leading-relaxed text-white/70">{sf.tagline}</p>}
          {socials.length > 0 && (
            <div className="mt-5 flex gap-2">
              {socials.map(({ key, Icon, label }) => (
                <a key={key} href={sf.socials[key]} target="_blank" rel="noreferrer" aria-label={label} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"><Icon className="h-[18px] w-[18px]" /></a>
              ))}
            </div>
          )}
        </div>
        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-white/50">{t('sf.footer.explore')}</h4>
          <ul className="mt-4 space-y-2.5 text-sm">
            {SECTIONS.map((s) => <li key={s}><button type="button" onClick={() => onNav(s)} className="text-white/80 hover:text-white hover:underline">{t(`sf.tabs.${s}`)}</button></li>)}
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-white/50">{t('sf.footer.contact')}</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-white/80">
            {c.phone && <li><a href={`tel:${c.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-2 hover:text-white"><Phone className="h-4 w-4" />{c.phone}</a></li>}
            {c.email && <li><a href={`mailto:${c.email}`} className="inline-flex items-center gap-2 break-all hover:text-white"><Mail className="h-4 w-4 shrink-0" />{c.email}</a></li>}
            {sf.city && <li className="inline-flex items-center gap-2"><MapPin className="h-4 w-4" />{[sf.city, sf.location?.region].filter(Boolean).join(', ')}</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-white/60 sm:flex-row sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} {sf.name} · {t('sf.footer.rights')}</span>
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="hover:text-white">{t('footer.links.privacy')}</Link>
            <Link to="/terms" className="hover:text-white">{t('footer.links.terms')}</Link>
            <Link to="/" className="inline-flex items-center gap-1 hover:text-white">{t('sf.footer.poweredBy')} <b className="font-display text-sm text-white">domia</b></Link>
          </div>
        </div>
      </div>
      <DigitalHeroesCredit tone="dark" />
    </footer>
  );
}

// Public storefront: the owner's own branded site at /s/:slug, with its own header, carousel, stays search,
// about, contact and footer. Its accent colour re-themes every brand utility inside it.
export default function StorefrontPage() {
  const { slug } = useParams();
  const { t } = useTranslation();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [solid, setSolid] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const tabsRef = useRef(null);

  useEffect(() => {
    setData(null);
    setError('');
    publicApi.storefront(slug).then(setData).catch((err) => setError(getErrorMessage(err)));
  }, [slug]);

  useEffect(() => {
    const onScroll = () => {
      setSolid(window.scrollY > window.innerHeight * 0.45);
      setShowTop(window.scrollY > window.innerHeight * 1.5);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!data) return undefined;
    const prev = document.title;
    document.title = `${data.storefront.name} · ${t('sf.page.titleSuffix')}`;
    return () => { document.title = prev; };
  }, [data, t]);

  const active = useScrollSpy(data ? SECTIONS : []);
  const sf = data?.storefront;
  const share = useShare(sf || {});

  const nav = useCallback((id) => {
    if (id === 'top') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const el = document.getElementById(id);
    if (!el) return;
    const offset = 64 + (tabsRef.current?.offsetHeight || 0) + 8;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' });
  }, []);

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-sand px-4 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-gray-400 shadow-card"><Building2 className="h-7 w-7" /></span>
        <h1 className="mt-5 font-display text-3xl font-semibold">{t('sf.page.notFound')}</h1>
        <p className="mt-2 max-w-sm text-gray-600">{error}</p>
        <Link to="/storefronts" className="mt-6 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white">{t('sf.page.browseOthers')}</Link>
      </div>
    );
  }
  if (!data) return <div className="min-h-screen"><PageLoader /></div>;

  const isOwner = user?.role === 'owner';

  return (
    <div style={accentVars(sf.accentColor)} className="min-h-screen bg-white">
      <SiteHeader sf={sf} solid={solid} onNav={nav} onShare={share} />

      {data.preview && (
        <div className="fixed inset-x-0 bottom-0 z-[60] flex flex-wrap items-center justify-center gap-3 bg-amber-400 px-4 py-2.5 text-sm font-medium text-amber-950">
          <Eye className="h-4 w-4" /> {t('sf.page.previewBanner')}
          {isOwner && <Link to={`/owner/storefronts/${sf.id}`} className="inline-flex items-center gap-1 rounded-full bg-amber-950 px-3 py-1 text-xs font-semibold text-white"><Pencil className="h-3 w-3" /> {t('sf.page.edit')}</Link>}
        </div>
      )}

      <HeroCarousel slides={sf.slides} name={sf.name} tagline={sf.tagline} onExplore={() => nav('stays')} onContact={() => nav('contact')} />
      <ChannelBar sf={sf} onShare={share} onNav={nav} />

      {/* Channel tabs */}
      <div ref={tabsRef} className="sticky top-16 z-40 mt-8 border-b border-gray-200 bg-white/95 backdrop-blur">
        <nav className="scrollbar-none mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8" aria-label={t('sf.page.sections')}>
          {SECTIONS.map((s) => (
            <button key={s} type="button" onClick={() => nav(s)} aria-current={active === s ? 'true' : undefined}
              className={`relative shrink-0 px-4 py-4 text-sm font-semibold transition ${active === s ? 'text-ink' : 'text-gray-500 hover:text-ink'}`}>
              {t(`sf.tabs.${s}`)}{s === 'stays' && <span className="ml-1.5 rounded-full bg-gray-100 px-2 py-0.5 text-xs">{sf.properties}</span>}
              <span className={`absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-brand transition-transform ${active === s ? 'scale-x-100' : 'scale-x-0'}`} />
            </button>
          ))}
        </nav>
      </div>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <section id="stays" className="scroll-mt-32 pt-12">
          <div className="mb-6">
            <h2 className="font-display text-3xl font-semibold sm:text-4xl">{t('sf.page.staysTitle')}</h2>
            <p className="mt-2 text-gray-600">{t('sf.page.staysText', { name: sf.name })}</p>
          </div>
          <StaysExplorer slug={sf.slug} facets={data.facets} totalStays={sf.properties} />
        </section>

        <section id="about" className="scroll-mt-32 pt-20">
          <h2 className="mb-8 font-display text-3xl font-semibold sm:text-4xl">{t('sf.page.aboutTitle', { name: sf.name })}</h2>
          <AboutSection sf={sf} />
        </section>

        <section id="contact" className="scroll-mt-32 pt-20">
          <div className="mb-8">
            <h2 className="font-display text-3xl font-semibold sm:text-4xl">{t('sf.page.contactTitle')}</h2>
            <p className="mt-2 text-gray-600">{t('sf.page.contactText')}</p>
          </div>
          <ContactSection sf={sf} properties={data.properties || []} preview={data.preview} />
        </section>
      </main>

      <SiteFooter sf={sf} onNav={nav} />

      {showTop && (
        <button type="button" onClick={() => nav('top')} aria-label={t('sf.page.backToTop')}
          className={`fixed right-4 z-40 rounded-full bg-white p-3 text-ink shadow-float ring-1 ring-gray-200 transition hover:-translate-y-0.5 ${data.preview ? 'bottom-16' : 'bottom-4'}`}>
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
