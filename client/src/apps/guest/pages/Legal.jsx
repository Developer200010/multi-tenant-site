import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FileText, ShieldCheck, Printer, ArrowUp, Mail } from 'lucide-react';
import { LEGAL } from '../data/legal';
import { publicApi } from '../../../services/catalog';
import { getVisitorId } from '../../../utils/visitor';
import { formatDate } from '../../../utils/format';
import BackButton from '../../../components/BackButton';

const FALLBACK = { terms: { version: '1.0', updatedAt: '2026-12-09' }, privacy: { version: '1.0', updatedAt: '2026-12-09' } };
const SOURCES = ['signup-owner', 'signup-guest', 'footer', 'admin'];

// Terms of Service / Privacy Policy. Each visit is recorded (Super Admin → Consents).
export default function Legal({ doc }) {
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const lang = i18n.resolvedLanguage === 'it' ? 'it' : 'en';
  const content = LEGAL[doc][lang];
  const [versions, setVersions] = useState(FALLBACK);
  const [active, setActive] = useState(content.sections[0].id);
  const tracked = useRef(null);

  useEffect(() => {
    document.title = `${content.title} — Domia`;
    window.scrollTo(0, 0);
  }, [content.title]);

  useEffect(() => {
    publicApi.legalVersions().then(setVersions).catch(() => {});
  }, []);

  // Record one view per page visit (ref guards against StrictMode double effects)
  useEffect(() => {
    if (tracked.current === doc) return;
    tracked.current = doc;
    const from = params.get('from');
    publicApi.legalView({ doc, visitorId: getVisitorId(), source: SOURCES.includes(from) ? from : 'direct' }).catch(() => {});
  }, [doc, params]);

  // Highlight the section currently on screen in the table of contents
  useEffect(() => {
    const els = content.sections.map((s) => document.getElementById(s.id)).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setActive(visible[0].target.id);
    }, { rootMargin: '-90px 0px -65% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [content]);

  const meta = versions[doc] || FALLBACK[doc];
  const Icon = doc === 'terms' ? FileText : ShieldCheck;
  const other = doc === 'terms' ? 'privacy' : 'terms';

  return (
    <div className="bg-sand/60">
      <header className="border-b border-gray-200/70 bg-white">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-4 sm:px-6 sm:py-16">
          <div className="mb-6 md:hidden"><BackButton fallback="/me" /></div>
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-light text-brand"><Icon className="h-6 w-6" /></span>
          <h1 className="mt-5 font-display text-4xl font-semibold sm:text-5xl">{content.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-gray-600">
            <span className="rounded-full bg-gray-100 px-3 py-1 font-semibold text-gray-700">{t('legal.version', { version: meta.version })}</span>
            <span>{t('legal.updated', { date: formatDate(meta.updatedAt, { day: 'numeric', month: 'long', year: 'numeric' }) })}</span>
          </div>
          <p className="mt-5 max-w-3xl leading-relaxed text-gray-700">{content.intro}</p>
          <div className="mt-6 flex flex-wrap gap-2 print:hidden">
            <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3.5 py-2 text-sm font-medium hover:bg-gray-50">
              <Printer className="h-4 w-4" /> {t('legal.print')}
            </button>
            <Link to={`/${other}`} className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3.5 py-2 text-sm font-medium hover:bg-gray-50">
              {t(`legal.see.${other}`)}
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[240px_1fr]">
        <nav className="hidden lg:block print:hidden" aria-label={t('legal.contents')}>
          <div className="sticky top-24">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-500">{t('legal.contents')}</p>
            <ol className="space-y-1 border-l border-gray-200">
              {content.sections.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className={`-ml-px block border-l-2 py-1.5 pl-4 text-sm transition
                    ${active === s.id ? 'border-brand font-semibold text-brand' : 'border-transparent text-gray-600 hover:text-ink'}`}>
                    {i + 1}. {s.h}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>

        <article className="rounded-3xl bg-white p-6 shadow-card ring-1 ring-gray-100 sm:p-10">
          {content.sections.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-24 border-b border-gray-100 py-7 first:pt-0 last:border-0 last:pb-0">
              <h2 className="font-display text-2xl font-semibold"><span className="mr-2 text-brand-accent">{i + 1}.</span>{s.h}</h2>
              {s.p?.map((para) => <p key={para.slice(0, 40)} className="mt-3 leading-relaxed text-gray-700">{para}</p>)}
              {s.list && (
                <ul className="mt-3 space-y-2">
                  {s.list.map((item) => (
                    <li key={item.slice(0, 40)} className="flex gap-3 leading-relaxed text-gray-700">
                      <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />{item}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <div className="mt-8 flex flex-col gap-4 rounded-2xl bg-brand-light/60 p-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
            <p className="flex items-center gap-2 text-sm text-gray-700"><Mail className="h-4 w-4 text-brand" /> {t('legal.questions')}</p>
            <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
              <ArrowUp className="h-4 w-4" /> {t('legal.backToTop')}
            </a>
          </div>
        </article>
      </div>
    </div>
  );
}
