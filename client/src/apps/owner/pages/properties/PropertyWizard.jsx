import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Info, MapPin, Images, Sparkles, BedDouble, ScrollText, ClipboardCheck, Check, X, ArrowLeft, Rocket, Save, Building2,
} from 'lucide-react';
import { Button, PageLoader, useToast } from '../../../../components/ui';
import { propertiesApi, propertyApi, publicApi } from '../../../../services/catalog';
import { getErrorMessage } from '../../../../services/api';
import { formatMoney } from '../../../../utils/format';
import { BasicsSection, LocationSection, AmenitiesSection, PoliciesSection, SectionHeader } from '../property/sections';
import PhotosSection from '../property/PhotosSection';
import RoomsSection from '../property/RoomsSection';
import { PropertyContext } from '../property/PropertyContext';

// Wizard steps; `check` = publish-checklist keys a step completes
const STEPS = [
  { key: 'basics', Icon: Info, check: ['basics', 'description'] },
  { key: 'location', Icon: MapPin, check: ['location'] },
  { key: 'photos', Icon: Images, check: ['photos'] },
  { key: 'amenities', Icon: Sparkles },
  { key: 'rooms', Icon: BedDouble, check: ['rooms'] },
  { key: 'policies', Icon: ScrollText },
  { key: 'review', Icon: ClipboardCheck },
];
const STEP_OF_CHECK = { basics: 'basics', description: 'basics', location: 'location', photos: 'photos', rooms: 'rooms' };

const BLANK = { name: '', tagline: '', description: '', categoryId: null, subcategoryId: null, themeIds: [], starRating: 0, languages: ['it', 'en'], photos: [] };

function Review({ state, meta, onFinish, finishing, goTo }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage === 'en' ? 'en' : 'it';
  const { property, checklist } = state;
  const ready = checklist.every((c) => c.done);
  const type = meta.types.find((x) => String(x.id) === String(property.categoryId));
  const sub = type?.children.find((x) => String(x.id) === String(property.subcategoryId));

  return (
    <div>
      <SectionHeader title={t('wizard.review.title')} text={t('wizard.review.text')} />
      <div className="overflow-hidden rounded-2xl border border-gray-200">
        <div className="grid sm:grid-cols-[220px_1fr]">
          {property.photos[0]
            ? <img src={property.photos[0].url} alt="" className="h-48 w-full object-cover sm:h-full" />
            : <div className="flex h-48 items-center justify-center bg-gray-100 sm:h-full"><Building2 className="h-8 w-8 text-gray-300" /></div>}
          <div className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-accent">{[type?.name[lng], sub?.name[lng]].filter(Boolean).join(' · ')}</p>
            <h3 className="mt-1 font-display text-2xl font-semibold">{property.name}</h3>
            {property.tagline && <p className="mt-1 text-sm text-gray-600">{property.tagline}</p>}
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div><dt className="text-xs text-gray-500">{t('properties.cols.location')}</dt><dd className="font-medium">{property.address?.city || '—'}</dd></div>
              <div><dt className="text-xs text-gray-500">{t('admin.owners.detail.photos')}</dt><dd className="font-medium">{property.photos.length}</dd></div>
              <div><dt className="text-xs text-gray-500">{t('properties.cols.from')}</dt><dd className="font-medium">{property.priceFrom ? formatMoney(property.priceFrom) : '—'}</dd></div>
              <div><dt className="text-xs text-gray-500">{t('wizard.review.guests')}</dt><dd className="font-medium">{property.maxGuests || '—'}</dd></div>
            </dl>
          </div>
        </div>
      </div>

      <h3 className="mt-8 font-semibold">{t('property.checklistTitle')}</h3>
      <ul className="mt-3 divide-y divide-gray-100 rounded-2xl border border-gray-200">
        {checklist.map((c) => (
          <li key={c.key} className="flex items-center gap-3 px-4 py-3 text-sm">
            <span className={`flex h-6 w-6 items-center justify-center rounded-full ${c.done ? 'bg-green-500 text-white' : 'bg-red-50 text-red-500'}`}>
              {c.done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <X className="h-3.5 w-3.5" strokeWidth={3} />}
            </span>
            <span className={`flex-1 ${c.done ? 'text-gray-600' : 'font-medium'}`}>{t(`property.checklist.${c.key}`)}</span>
            {!c.done && <button onClick={() => goTo(STEP_OF_CHECK[c.key])} className="text-xs font-semibold text-brand hover:underline">{t('wizard.review.fix')}</button>}
          </li>
        ))}
      </ul>

      <div className={`mt-6 rounded-2xl p-4 text-sm ${ready ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-900'}`}>
        {t(ready ? 'wizard.review.ready' : 'wizard.review.notReady')}
      </div>

      <div className="mt-8 flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="ghost" onClick={() => goTo('policies')}><ArrowLeft className="h-4 w-4" /> {t('common.back')}</Button>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="secondary" onClick={() => onFinish(false)} loading={finishing === 'draft'} disabled={!!finishing}>
            <Save className="h-4 w-4" /> {t('wizard.review.saveDraft')}
          </Button>
          <Button variant="accent" onClick={() => onFinish(true)} loading={finishing === 'publish'} disabled={!ready || !!finishing}>
            <Rocket className="h-4 w-4" /> {t('wizard.review.publish')}
          </Button>
        </div>
      </div>
    </div>
  );
}

// "Add property" wizard: one focused step at a time. Step 1 creates the property, later steps save as you go,
// the last step reviews the publish checklist and finishes (publish now or keep as draft).
export default function PropertyWizard() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const { id } = useParams();
  const isNew = !id;
  const [params, setParams] = useSearchParams();
  const stepKey = isNew ? 'basics' : (STEPS.some((s) => s.key === params.get('step')) ? params.get('step') : 'basics');
  const stepIndex = STEPS.findIndex((s) => s.key === stepKey);
  const [state, setState] = useState(isNew ? { property: BLANK, checklist: [] } : null);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState('');
  const [finishing, setFinishing] = useState(null);

  const api = useMemo(() => (isNew ? { update: (body) => propertiesApi.create(body) } : propertyApi(id)), [isNew, id]);

  useEffect(() => {
    publicApi.meta().then(setMeta).catch((err) => setError(getErrorMessage(err)));
  }, []);
  useEffect(() => {
    if (isNew) { setState({ property: BLANK, checklist: [] }); return; }
    api.get().then(setState).catch((err) => setError(getErrorMessage(err)));
  }, [api, isNew]);

  const goTo = useCallback((key) => {
    setParams({ step: key }, { replace: false });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [setParams]);

  const reload = useCallback(() => (isNew ? Promise.resolve() : api.get().then(setState)), [api, isNew]);

  const wizard = useMemo(() => ({
    first: stepIndex === 0,
    nextLabel: isNew ? t('wizard.createAndContinue') : stepIndex === STEPS.length - 2 ? t('wizard.toReview') : undefined,
    back: () => goTo(STEPS[Math.max(0, stepIndex - 1)].key),
    next: async (data) => {
      if (isNew && data?.property?._id) {
        toast(t('wizard.created'), 'success');
        navigate(`/owner/properties/${data.property._id}/setup?step=${STEPS[1].key}`, { replace: true });
        return;
      }
      if (!isNew) await reload();
      goTo(STEPS[Math.min(STEPS.length - 1, stepIndex + 1)].key);
    },
  }), [stepIndex, isNew, t, goTo, toast, navigate, reload]);

  const onSaved = useCallback((data, message) => {
    if (data) setState(data);
    if (message) toast(message, 'success');
  }, [toast]);

  const finish = async (publish) => {
    setFinishing(publish ? 'publish' : 'draft');
    try {
      await api.completeSetup();
      if (publish) await api.publish();
      toast(t(publish ? 'wizard.finishedPublished' : 'wizard.finishedDraft', { name: state.property.name }), 'success');
      navigate('/owner/properties');
    } catch (err) {
      toast(getErrorMessage(err), 'error');
      setFinishing(null);
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow-card">
        <p className="text-red-700">{error}</p>
        <Button as={Link} to="/owner/properties" variant="secondary" className="mt-4"><ArrowLeft className="h-4 w-4" /> {t('properties.backToList')}</Button>
      </div>
    );
  }
  if (!state || !meta) return <PageLoader />;

  const done = new Set(state.checklist.filter((c) => c.done).map((c) => c.key));
  const stepDone = (s, i) => (s.check ? s.check.every((k) => done.has(k)) : !isNew && i < stepIndex);
  const progress = Math.round(((stepIndex) / (STEPS.length - 1)) * 100);
  const sectionProps = { property: state.property, meta, onSaved, reload };

  return (
    <PropertyContext.Provider value={{ api, wizard }}>
      <div className="mx-auto max-w-6xl animate-fade-up">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link to="/owner/properties" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-ink">
              <ArrowLeft className="h-4 w-4" /> {t('properties.backToList')}
            </Link>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-accent">{t('wizard.stepOf', { step: stepIndex + 1, total: STEPS.length })}</p>
            <h1 className="mt-1 font-display text-3xl font-semibold">{isNew ? t('wizard.newTitle') : t('wizard.setupTitle', { name: state.property.name })}</h1>
          </div>
          {!isNew && (
            <Button as={Link} to="/owner/properties" variant="secondary" size="sm"><Save className="h-4 w-4" /> {t('wizard.saveExit')}</Button>
          )}
        </div>

        <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-gray-200">
          <div className="h-full rounded-full bg-brand-accent transition-all duration-500" style={{ width: `${Math.max(4, progress)}%` }} />
        </div>

        <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
          {/* Steps */}
          <ol className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:gap-1 lg:px-0">
            {STEPS.map((s, i) => {
              const active = i === stepIndex;
              const complete = stepDone(s, i);
              const reachable = !isNew;
              return (
                <li key={s.key} className="shrink-0">
                  <button
                    type="button"
                    disabled={!reachable}
                    onClick={() => goTo(s.key)}
                    aria-current={active ? 'step' : undefined}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition
                      ${active ? 'bg-white font-semibold text-ink shadow-card ring-1 ring-gray-200' : 'text-gray-600 enabled:hover:bg-white/60'} disabled:cursor-not-allowed disabled:opacity-60`}
                  >
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold
                      ${complete && !active ? 'bg-green-500 text-white' : active ? 'bg-brand-accent text-white ring-4 ring-brand-accent/15' : 'bg-gray-100 text-gray-500'}`}>
                      {complete && !active ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                    </span>
                    <span className="hidden sm:inline">{t(s.key === 'review' ? 'wizard.review.step' : `property.tabs.${s.key}`)}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Active step */}
          <section key={stepKey} className="min-w-0 animate-fade-up rounded-2xl bg-white p-5 shadow-card sm:p-8">
            {stepKey === 'basics' && <BasicsSection key={state.property._id || 'new'} {...sectionProps} />}
            {stepKey === 'location' && <LocationSection {...sectionProps} />}
            {stepKey === 'photos' && <PhotosSection {...sectionProps} />}
            {stepKey === 'amenities' && <AmenitiesSection {...sectionProps} />}
            {stepKey === 'rooms' && <RoomsSection {...sectionProps} />}
            {stepKey === 'policies' && <PoliciesSection {...sectionProps} />}
            {stepKey === 'review' && <Review state={state} meta={meta} onFinish={finish} finishing={finishing} goTo={goTo} />}
          </section>
        </div>
      </div>
    </PropertyContext.Provider>
  );
}
