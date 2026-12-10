import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft, Palette, Images, BookOpen, Contact, Building2, Inbox, ExternalLink, Copy, Rocket, EyeOff, Check, X, Trash2, PartyPopper,
} from 'lucide-react';
import { Button, PageLoader, ConfirmDialog, useToast } from '../../../../components/ui';
import { storefrontApi, storefrontsApi } from '../../../../services/catalog';
import { getErrorMessage } from '../../../../services/api';
import { StorefrontAvatar } from '../../../guest/storefront/StorefrontCard';
import { StorefrontStatus, useCopyStorefrontLink } from './Storefronts';
import {
  BrandingSection, CarouselSection, AboutSection, ContactSection, PropertiesSection, MessagesSection,
} from './editorSections';

const TABS = [
  { key: 'branding', Icon: Palette, check: ['basics'] },
  { key: 'carousel', Icon: Images, check: ['slides'] },
  { key: 'about', Icon: BookOpen, check: ['about'] },
  { key: 'contact', Icon: Contact, check: ['location', 'contact'] },
  { key: 'properties', Icon: Building2 },
  { key: 'messages', Icon: Inbox },
];
const TAB_OF_CHECK = { basics: 'branding', slides: 'carousel', about: 'about', location: 'contact', contact: 'contact' };

// Owner → one storefront: branded mini-site editor with a publish checklist.
export default function StorefrontEditor() {
  const { id } = useParams();
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const copy = useCopyStorefrontLink();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((x) => x.key === params.get('tab')) ? params.get('tab') : 'branding';
  const welcome = params.get('welcome') === '1';
  const api = useMemo(() => storefrontApi(id), [id]);
  const [sf, setSf] = useState(null);
  const [others, setOthers] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    const [{ storefront }, list] = await Promise.all([api.get(), storefrontsApi.list()]);
    setSf(storefront);
    setOthers(list.items.filter((s) => String(s.id) !== String(id)));
  }, [api, id]);
  useEffect(() => { load().catch((err) => setError(getErrorMessage(err))); }, [load]);

  const onSaved = useCallback((next) => setSf(next), []);
  const setUnread = useCallback((n) => setSf((s) => (s && s.unreadInquiries !== n ? { ...s, unreadInquiries: n } : s)), []);
  const goTab = (key) => {
    setParams({ tab: key }, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const togglePublish = async () => {
    setBusy(true);
    try {
      const { storefront } = sf.status === 'published' ? await api.unpublish() : await api.publish();
      setSf(storefront);
      toast(t(storefront.status === 'published' ? 'sf.publishedToast' : 'sf.unpublishedToast'), 'success');
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.remove();
      toast(t('sf.deleted', { name: sf.name }), 'success');
      navigate('/owner/storefronts', { replace: true });
    } catch (err) {
      toast(getErrorMessage(err), 'error');
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow-card">
        <p className="text-red-700">{error}</p>
        <Button as={Link} to="/owner/storefronts" variant="secondary" className="mt-4"><ArrowLeft className="h-4 w-4" /> {t('sf.back')}</Button>
      </div>
    );
  }
  if (!sf) return <PageLoader />;

  const done = new Set(sf.checklist.filter((c) => c.done).map((c) => c.key));
  const ready = sf.checklist.every((c) => c.done);
  const published = sf.status === 'published';
  const sectionProps = { sf, api, onSaved };

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <Link to="/owner/storefronts" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> {t('sf.back')}
      </Link>

      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <StorefrontAvatar sf={sf} className="h-16 w-16 text-xl" ring="ring-2 ring-white shadow-card" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate font-display text-3xl font-semibold">{sf.name}</h1>
              <StorefrontStatus sf={sf} />
            </div>
            <a href={`/s/${sf.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-brand hover:underline">
              {window.location.host}/s/{sf.slug} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => copy(sf.slug)}><Copy className="h-4 w-4" /> {t('sf.copyLink')}</Button>
          <Button as="a" href={`/s/${sf.slug}`} target="_blank" rel="noreferrer" variant="secondary"><ExternalLink className="h-4 w-4" /> {t(published ? 'sf.view' : 'sf.preview')}</Button>
          <Button variant={published ? 'secondary' : 'accent'} onClick={togglePublish} loading={busy} disabled={!published && !ready}
            title={!published && !ready ? t('sf.completeFirst') : undefined}>
            {published ? <><EyeOff className="h-4 w-4" /> {t('sf.unpublish')}</> : <><Rocket className="h-4 w-4" /> {t('sf.publish')}</>}
          </Button>
        </div>
      </div>

      {welcome && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl bg-brand p-5 text-white shadow-float">
          <PartyPopper className="mt-0.5 h-5 w-5 shrink-0 text-sun" />
          <div className="flex-1 text-sm">
            <p className="font-semibold">{t('sf.welcome.title', { name: sf.name })}</p>
            <p className="mt-0.5 text-white/80">{t('sf.welcome.text')}</p>
          </div>
          <button type="button" onClick={() => setParams({ tab }, { replace: true })} aria-label={t('common.close')} className="rounded-lg p-1 hover:bg-white/15"><X className="h-4 w-4" /></button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        <aside className="space-y-4">
          {/* Tabs */}
          <nav className="scrollbar-none -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0" aria-label={t('sf.sections')}>
            {TABS.map(({ key, Icon, check }) => {
              const active = tab === key;
              const complete = check?.every((k) => done.has(k));
              return (
                <button key={key} type="button" onClick={() => goTab(key)} aria-current={active ? 'page' : undefined}
                  className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${active ? 'bg-white font-semibold text-ink shadow-card ring-1 ring-gray-200' : 'text-gray-600 hover:bg-white/60'}`}>
                  <Icon className={`h-[18px] w-[18px] ${active ? 'text-brand' : ''}`} />
                  <span className="flex-1 whitespace-nowrap">{t(`sf.tabs2.${key}`)}</span>
                  {key === 'messages' && sf.unreadInquiries > 0 && <span className="rounded-full bg-brand-accent px-1.5 text-[11px] font-bold text-white">{sf.unreadInquiries}</span>}
                  {key === 'properties' && <span className="rounded-md bg-gray-100 px-1.5 text-[11px] font-semibold text-gray-600">{sf.properties.length}</span>}
                  {check && complete && <Check className="h-4 w-4 text-green-600" strokeWidth={3} />}
                </button>
              );
            })}
          </nav>

          {/* Publish checklist */}
          <div className="hidden rounded-2xl bg-white p-4 shadow-card lg:block">
            <div className="flex items-center justify-between text-xs font-semibold"><span>{t('sf.checklistTitle')}</span><span>{sf.progress}%</span></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-brand-accent transition-all" style={{ width: `${sf.progress}%` }} /></div>
            <ul className="mt-3 space-y-1.5">
              {sf.checklist.map((c) => (
                <li key={c.key}>
                  <button type="button" onClick={() => goTab(TAB_OF_CHECK[c.key])} className="flex w-full items-center gap-2 rounded-lg px-1 py-0.5 text-left text-xs hover:bg-gray-50">
                    <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${c.done ? 'bg-green-500 text-white' : 'border border-gray-300'}`}>{c.done && <Check className="h-2.5 w-2.5" strokeWidth={4} />}</span>
                    <span className={c.done ? 'text-gray-500 line-through' : 'font-medium'}>{t(`sf.checklist.${c.key}`)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {!published && <p className={`mt-3 rounded-lg p-2 text-xs ${ready ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-900'}`}>{t(ready ? 'sf.readyToPublish' : 'sf.completeFirst')}</p>}
          </div>
        </aside>

        <section key={tab} className="min-w-0 animate-fade-up rounded-2xl bg-white p-5 shadow-card sm:p-8">
          {tab === 'branding' && (
            <>
              <BrandingSection key={sf.updatedAt} {...sectionProps} />
              <div className="mt-10 rounded-2xl border border-red-200 p-5">
                <h3 className="font-semibold text-red-700">{t('sf.danger.title')}</h3>
                <p className="mt-1 text-sm text-gray-600">{sf.properties.length ? t('sf.danger.notEmpty', { count: sf.properties.length }) : t('sf.danger.text')}</p>
                <Button variant="danger" size="sm" className="mt-4" disabled={sf.properties.length > 0} onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" /> {t('sf.danger.delete')}</Button>
              </div>
            </>
          )}
          {tab === 'carousel' && <CarouselSection {...sectionProps} />}
          {tab === 'about' && <AboutSection key={sf.updatedAt} {...sectionProps} />}
          {tab === 'contact' && <ContactSection key={sf.updatedAt} {...sectionProps} />}
          {tab === 'properties' && <PropertiesSection sf={sf} others={others} reload={load} />}
          {tab === 'messages' && <MessagesSection sf={sf} api={api} onUnreadChange={setUnread} />}
        </section>
      </div>

      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} onConfirm={remove} loading={busy}
        title={t('sf.danger.delete')} message={t('sf.danger.confirm', { name: sf.name })} confirmText={sf.name} confirmLabel={t('common.delete')} />
    </div>
  );
}
