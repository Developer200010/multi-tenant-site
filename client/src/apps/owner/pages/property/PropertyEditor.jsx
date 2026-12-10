import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Info, MapPin, Images, Sparkles, BedDouble, ScrollText, ExternalLink, Rocket, EyeOff, Check, Circle, Globe, ArrowLeft, Wand2,
} from 'lucide-react';
import { Button, PageLoader, Badge, useToast } from '../../../../components/ui';
import { propertyApi as propertyApi_, publicApi } from '../../../../services/catalog';
import { getErrorMessage } from '../../../../services/api';
import { BasicsSection, LocationSection, AmenitiesSection, PoliciesSection } from './sections';
import PhotosSection from './PhotosSection';
import RoomsSection from './RoomsSection';
import { PropertyContext } from './PropertyContext';

const TABS = [
  { key: 'basics', Icon: Info, check: ['basics', 'description'] },
  { key: 'location', Icon: MapPin, check: ['location'] },
  { key: 'photos', Icon: Images, check: ['photos'] },
  { key: 'amenities', Icon: Sparkles },
  { key: 'rooms', Icon: BedDouble, check: ['rooms'] },
  { key: 'policies', Icon: ScrollText },
];

export default function PropertyEditor() {
  const { t } = useTranslation();
  const toast = useToast();
  const { id } = useParams();
  const propertyApi = useMemo(() => propertyApi_(id), [id]);
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((x) => x.key === params.get('tab')) ? params.get('tab') : 'basics';
  const [state, setState] = useState(null); // { property, checklist }
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState('');
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    Promise.all([propertyApi.get(), publicApi.meta()])
      .then(([p, m]) => { setState(p); setMeta(m); })
      .catch((err) => setError(getErrorMessage(err)));
  }, [propertyApi]);

  // Sections call this with the API response after saving
  const onSaved = useCallback((data, message = t('property.saved')) => {
    setState(data);
    if (message) toast(message, 'success');
  }, [t, toast]);

  const reload = useCallback(() => propertyApi.get().then(setState), [propertyApi]);

  if (error) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow-card">
        <p className="text-red-700">{error}</p>
        <Button as={Link} to="/owner/properties" variant="secondary" className="mt-4"><ArrowLeft className="h-4 w-4" /> {t('properties.backToList')}</Button>
      </div>
    );
  }
  if (!state || !meta) return <PageLoader />;

  const { property, checklist } = state;
  const done = new Set(checklist.filter((c) => c.done).map((c) => c.key));
  const progress = Math.round((done.size / checklist.length) * 100);
  const isPublished = property.status === 'published';
  const tabDone = (x) => x.check && x.check.every((k) => done.has(k));

  const togglePublish = async () => {
    setPublishing(true);
    try {
      const data = isPublished ? await propertyApi.unpublish() : await propertyApi.publish();
      onSaved(data, t(isPublished ? 'property.unpublished' : 'property.publishedToast'));
    } catch (err) {
      const missing = err?.response?.data?.error?.details?.missing;
      toast(missing ? t('property.missing', { items: missing.map((m) => t(`property.checklist.${m}`)).join(', ') }) : getErrorMessage(err), 'error');
    } finally {
      setPublishing(false);
    }
  };

  const sectionProps = { property, meta, onSaved, reload };

  return (
    <PropertyContext.Provider value={{ api: propertyApi, wizard: null }}>
    <div className="mx-auto max-w-7xl animate-fade-up">
      <Link to="/owner/properties" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> {t('properties.backToList')}
      </Link>
      {!property.setupCompletedAt && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <p>{t('properties.setupIncomplete')}</p>
          <Button as={Link} to={`/owner/properties/${property._id}/setup`} size="sm" variant="accent"><Wand2 className="h-4 w-4" /> {t('properties.continueSetup')}</Button>
        </div>
      )}
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-3xl font-semibold">{property.name}</h1>
            {isPublished ? <Badge tone="green" dot>{t('property.status.published')}</Badge> : <Badge tone="amber" dot>{t('property.status.draft')}</Badge>}
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-500"><Globe className="h-4 w-4" /> {window.location.host}/p/{property.slug}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button as="a" href={`/p/${property.slug}`} target="_blank" rel="noreferrer" variant="secondary">
            <ExternalLink className="h-4 w-4" /> {t(isPublished ? 'property.viewLive' : 'property.preview')}
          </Button>
          <Button onClick={togglePublish} loading={publishing} variant={isPublished ? 'secondary' : 'accent'}>
            {isPublished ? <><EyeOff className="h-4 w-4" /> {t('property.unpublish')}</> : <><Rocket className="h-4 w-4" /> {t('property.publish')}</>}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[220px_1fr_280px]">
        {/* Section nav */}
        <nav className="scrollbar-none -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0" aria-label={t('property.sections')}>
          {TABS.map((x) => (
            <button
              key={x.key}
              onClick={() => setParams({ tab: x.key }, { replace: true })}
              className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                tab === x.key ? 'bg-white text-ink shadow-card ring-1 ring-gray-200' : 'text-gray-600 hover:bg-white/60'}`}
            >
              <x.Icon className="h-4 w-4" />
              <span className="flex-1">{t(`property.tabs.${x.key}`)}</span>
              {x.check && (tabDone(x) ? <Check className="h-4 w-4 text-green-600" /> : <Circle className="h-3 w-3 text-gray-300" />)}
            </button>
          ))}
        </nav>

        {/* Active section */}
        <section className="min-w-0 rounded-2xl bg-white p-5 shadow-card sm:p-7">
          {tab === 'basics' && <BasicsSection {...sectionProps} />}
          {tab === 'location' && <LocationSection {...sectionProps} />}
          {tab === 'photos' && <PhotosSection {...sectionProps} />}
          {tab === 'amenities' && <AmenitiesSection {...sectionProps} />}
          {tab === 'rooms' && <RoomsSection {...sectionProps} />}
          {tab === 'policies' && <PoliciesSection {...sectionProps} />}
        </section>

        {/* Publish checklist */}
        <aside className="h-fit space-y-4 lg:sticky lg:top-20">
          <div className="rounded-2xl bg-white p-5 shadow-card">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{t('property.checklistTitle')}</h2>
              <span className="text-sm font-bold text-brand">{progress}%</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
              <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
            <ul className="mt-4 space-y-2.5">
              {checklist.map((c) => (
                <li key={c.key} className="flex items-center gap-2.5 text-sm">
                  <span className={`flex h-5 w-5 items-center justify-center rounded-full ${c.done ? 'bg-green-500 text-white' : 'border-2 border-gray-300'}`}>
                    {c.done && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  <span className={c.done ? 'text-gray-500' : 'font-medium'}>{t(`property.checklist.${c.key}`)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-gray-500">{t(isPublished ? 'property.liveHint' : 'property.publishHint')}</p>
          </div>
        </aside>
      </div>
    </div>
    </PropertyContext.Provider>
  );
}
