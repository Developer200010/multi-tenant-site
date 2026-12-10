import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Hourglass, ShieldCheck, FileSearch, BadgeCheck, PartyPopper, ArrowRight, XCircle, Ban, Mail, RefreshCw, Check,
} from 'lucide-react';
import { Button } from '../../../components/ui';
import { useAuth } from '../../../store/AuthContext';
import { ownerApi } from '../../../services/auth';
import { formatDate } from '../../../utils/format';

const POLL_MS = 10000;
const REDIRECT_SECONDS = 10;
const SUPPORT_EMAIL = 'support@domia.app';

// ——— Under review ———
function UnderReview({ tenant, onCheck, checking }) {
  const { t } = useTranslation();
  const steps = [
    { Icon: Check, key: 'received', state: 'done' },
    { Icon: FileSearch, key: 'reviewing', state: 'active' },
    { Icon: BadgeCheck, key: 'decision', state: 'todo' },
  ];
  return (
    <div className="mx-auto max-w-xl animate-fade-up">
      <div className="rounded-3xl bg-white p-8 text-center shadow-float sm:p-12">
        <div className="relative mx-auto h-24 w-24">
          <span className="absolute inset-0 animate-ping rounded-full bg-sun/30" style={{ animationDuration: '2.4s' }} />
          <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-brand-accent-light">
            <Hourglass className="h-11 w-11 text-brand-accent" />
          </span>
        </div>
        <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-700">
          <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" /> {t('application.review.badge')}
        </span>
        <h1 className="mt-4 font-display text-3xl font-semibold sm:text-4xl">{t('application.review.title')}</h1>
        <p className="mt-3 text-gray-600">{t('application.review.text', { name: tenant.name })}</p>

        <ol className="mx-auto mt-8 max-w-sm space-y-0 text-left">
          {steps.map(({ Icon, key, state }, i) => (
            <li key={key} className="flex gap-4">
              <div className="flex flex-col items-center">
                <span className={`flex h-9 w-9 items-center justify-center rounded-full ${
                  state === 'done' ? 'bg-brand text-white' : state === 'active' ? 'bg-brand-accent text-white ring-4 ring-brand-accent/20' : 'bg-gray-100 text-gray-400'}`}>
                  <Icon className="h-4 w-4" />
                </span>
                {i < steps.length - 1 && <span className={`my-1 h-8 w-0.5 ${state === 'done' ? 'bg-brand' : 'bg-gray-200'}`} />}
              </div>
              <div className="pt-1.5">
                <p className={`text-sm font-semibold ${state === 'todo' ? 'text-gray-400' : ''}`}>{t(`application.review.steps.${key}`)}</p>
                {key === 'received' && tenant.review?.submittedAt && <p className="text-xs text-gray-500">{formatDate(tenant.review.submittedAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>}
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-8 rounded-2xl bg-sand p-4 text-sm text-gray-600">{t('application.review.eta')}</div>
        <button onClick={onCheck} disabled={checking} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline disabled:opacity-60">
          <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} /> {t('application.review.check')}
        </button>
        <p className="mt-2 text-xs text-gray-400">{t('application.review.auto')}</p>
      </div>
    </div>
  );
}

// ——— Approved: celebration + 10s countdown ———
function Approved({ tenant, onContinue, busy }) {
  const { t } = useTranslation();
  const [left, setLeft] = useState(REDIRECT_SECONDS);
  const fired = useRef(false);

  useEffect(() => {
    if (left <= 0) {
      if (!fired.current) { fired.current = true; onContinue(); }
      return undefined;
    }
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left, onContinue]);

  const r = 26, c = 2 * Math.PI * r;
  const confetti = Array.from({ length: 18 }, (_, i) => i);

  return (
    <div className="relative mx-auto max-w-xl animate-fade-up">
      {/* Confetti */}
      <div className="pointer-events-none absolute inset-x-0 -top-6 h-0" aria-hidden="true">
        {confetti.map((i) => (
          <span key={i} className="confetti absolute top-0 h-3 w-1.5 rounded-sm"
            style={{ left: `${5 + i * 5.2}%`, background: ['#e36414', '#f4a259', '#0f4c5c', '#22c55e'][i % 4], animationDelay: `${(i % 6) * 0.15}s` }} />
        ))}
      </div>
      <div className="overflow-hidden rounded-3xl bg-white shadow-float">
        <div className="relative bg-brand px-8 pb-10 pt-12 text-center text-white">
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-sun/20 blur-2xl" />
          <span className="relative mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-white/10 ring-8 ring-white/5">
            <span className="flex h-16 w-16 animate-[pop_0.6s_ease-out_both] items-center justify-center rounded-full bg-green-500 shadow-lg">
              <ShieldCheck className="h-9 w-9" />
            </span>
          </span>
          <span className="relative mt-6 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider">
            <PartyPopper className="h-3.5 w-3.5 text-sun" /> {t('application.approved.badge')}
          </span>
          <h1 className="relative mt-4 font-display text-3xl font-semibold sm:text-4xl">{t('application.approved.title')}</h1>
          <p className="relative mt-3 text-white/80">{t('application.approved.text', { name: tenant.name })}</p>
        </div>
        <div className="p-8 text-center">
          <ul className="mx-auto max-w-sm space-y-3 text-left text-sm">
            {['listing', 'photos', 'publish'].map((k) => (
              <li key={k} className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-light text-brand"><ArrowRight className="h-3.5 w-3.5" /></span>
                {t(`application.approved.next.${k}`)}
              </li>
            ))}
          </ul>
          <Button size="lg" className="mt-8 w-full" onClick={onContinue} loading={busy}>
            {t('application.approved.cta')} <ArrowRight className="h-4 w-4" />
          </Button>
          <div className="mt-5 flex items-center justify-center gap-3 text-sm text-gray-500">
            <svg viewBox="0 0 60 60" className="h-9 w-9 -rotate-90" aria-hidden="true">
              <circle cx="30" cy="30" r={r} fill="none" stroke="#e5e7eb" strokeWidth="5" />
              <circle cx="30" cy="30" r={r} fill="none" stroke="var(--color-brand-accent)" strokeWidth="5" strokeLinecap="round"
                strokeDasharray={c} strokeDashoffset={c * (1 - left / REDIRECT_SECONDS)} className="transition-[stroke-dashoffset] duration-1000 ease-linear" />
            </svg>
            <span aria-live="polite">{t('application.approved.redirect', { count: Math.max(left, 0) })}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Closed({ tenant, kind }) {
  const { t } = useTranslation();
  const Icon = kind === 'rejected' ? XCircle : Ban;
  return (
    <div className="mx-auto max-w-xl animate-fade-up rounded-3xl bg-white p-8 text-center shadow-float sm:p-12">
      <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-50"><Icon className="h-10 w-10 text-red-600" /></span>
      <h1 className="mt-6 font-display text-3xl font-semibold">{t(`application.${kind}.title`)}</h1>
      <p className="mt-3 text-gray-600">{t(`application.${kind}.text`, { name: tenant.name })}</p>
      {tenant.review?.reason && (
        <div className="mt-6 rounded-2xl border border-red-100 bg-red-50/60 p-4 text-left">
          <p className="text-xs font-bold uppercase tracking-wider text-red-700">{t('application.reason')}</p>
          <p className="mt-1 text-sm text-gray-800">{tenant.review.reason}</p>
        </div>
      )}
      {kind === 'rejected' && <p className="mt-4 text-sm text-gray-500">{t('application.rejected.refund')}</p>}
      <p className="mt-6 text-sm text-gray-600">{t('application.contact')}</p>
      <p className="mt-1 inline-flex items-center gap-2 font-semibold text-brand"><Mail className="h-4 w-4" /> {SUPPORT_EMAIL}</p>
    </div>
  );
}

export default function ApplicationStatus() {
  const { tenant, refreshMe, setTenant } = useAuth();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const status = tenant?.status;

  const check = useCallback(async () => {
    setChecking(true);
    try { await refreshMe(); } catch { /* keep current state */ } finally { setChecking(false); }
  }, [refreshMe]);

  // Poll while under review so the approval appears without a reload
  useEffect(() => {
    if (status !== 'pending_review') return undefined;
    const id = setInterval(check, POLL_MS);
    return () => clearInterval(id);
  }, [status, check]);

  const goToDashboard = useCallback(async () => {
    setBusy(true);
    try {
      const { tenant: updated } = await ownerApi.acknowledgeApproval();
      setTenant(updated);
    } catch { /* still go on — the guard will route correctly */ }
    navigate('/owner', { replace: true });
  }, [navigate, setTenant]);

  if (!tenant) return null;
  if (status === 'active') return <Approved tenant={tenant} onContinue={goToDashboard} busy={busy} />;
  if (status === 'rejected') return <Closed tenant={tenant} kind="rejected" />;
  if (status === 'suspended') return <Closed tenant={tenant} kind="suspended" />;
  return <UnderReview tenant={tenant} onCheck={check} checking={checking} />;
}
