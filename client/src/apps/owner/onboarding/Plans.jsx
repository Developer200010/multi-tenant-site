import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, Sparkles, ShieldCheck } from 'lucide-react';
import { Button, PageLoader } from '../../../components/ui';
import { billingApi } from '../../../services/auth';
import { getErrorMessage } from '../../../services/api';
import { formatMoney } from '../../../utils/format';
import { useAuth } from '../../../store/AuthContext';

export default function Plans() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { tenant } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [cycle, setCycle] = useState('yearly');

  useEffect(() => {
    billingApi.plans().then(setData).catch((err) => setError(getErrorMessage(err)));
  }, []);

  if (error) return <p className="rounded-xl bg-red-50 p-4 text-center text-red-700">{error}</p>;
  if (!data) return <PageLoader />;

  const choose = (planId) => navigate(`/onboarding/checkout?plan=${planId}&cycle=${cycle}`);

  return (
    <div className="animate-fade-up">
      <div>
        {tenant && <p className="mb-1 text-sm font-semibold text-brand-accent">{tenant.name}</p>}
        <h1 className="font-display text-3xl font-semibold">{t('plans.title')}</h1>
        <p className="mt-2 text-gray-600">{t('plans.subtitle')}</p>

        <div className="mt-6 inline-flex items-center rounded-full bg-sand p-1 ring-1 ring-gray-200" role="radiogroup">
          {['monthly', 'yearly'].map((c) => (
            <button
              key={c}
              role="radio"
              aria-checked={cycle === c}
              onClick={() => setCycle(c)}
              className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition ${cycle === c ? 'bg-brand text-white shadow' : 'text-gray-600 hover:text-ink'}`}
            >
              {t(`plans.${c}`)}
              {c === 'yearly' && (
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${cycle === c ? 'bg-sun text-brand-dark' : 'bg-brand-accent-light text-brand-accent'}`}>
                  {t('plans.save2Months')}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-10 grid items-stretch gap-6 @3xl:grid-cols-3 @3xl:gap-4">
        {data.plans.map((plan) => {
          const price = cycle === 'yearly' ? plan[cycle] / 12 : plan.monthly;
          return (
            <div
              key={plan.id}
              className={`relative flex flex-col rounded-3xl bg-white p-6 transition hover:-translate-y-1
                ${plan.popular ? 'shadow-float ring-2 ring-brand-accent @3xl:scale-[1.03]' : 'shadow-card ring-1 ring-gray-200'}`}
            >
              {plan.popular && (
                <span className="absolute -top-3.5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-brand-accent px-3.5 py-1 text-xs font-bold text-white shadow">
                  <Sparkles className="h-3.5 w-3.5" /> {t('plans.popular')}
                </span>
              )}
              <h2 className="text-lg font-bold">{t(`plans.items.${plan.id}.name`)}</h2>
              <p className="mt-1 min-h-10 text-sm text-gray-500">{t(`plans.items.${plan.id}.tagline`)}</p>
              <div className="mt-6 flex items-baseline gap-1">
                <span className="font-display text-4xl font-semibold">{formatMoney(plan[cycle])}</span>
                <span className="text-sm text-gray-500">/{t(cycle === 'yearly' ? 'plans.year' : 'plans.month')}</span>
              </div>
              <p className="mt-1 h-5 text-xs text-gray-500">
                {cycle === 'yearly'
                  ? t('plans.perMonthEquiv', { amount: formatMoney(Math.round(price / 100) * 100) })
                  : t('plans.orYearly', { amount: formatMoney(plan.yearly) })}
              </p>
              <p className="mt-4 rounded-xl bg-sand px-3 py-2 text-xs font-semibold text-gray-700">
                {plan.limits.properties ? t('plans.propertiesLimit', { count: plan.limits.properties }) : t('plans.propertiesUnlimited')}
                {' · '}
                {plan.limits.rooms ? t('plans.roomsLimit', { count: plan.limits.rooms }) : t('plans.roomsUnlimited')}
              </p>
              <ul className="mt-6 flex-1 space-y-3">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm">
                    <Check className={`mt-0.5 h-4 w-4 shrink-0 ${plan.popular ? 'text-brand-accent' : 'text-brand'}`} strokeWidth={2.5} />
                    <span className={f.startsWith('everything') ? 'font-semibold' : 'text-gray-700'}>{t(`plans.features.${f}`)}</span>
                  </li>
                ))}
              </ul>
              <Button onClick={() => choose(plan.id)} variant={plan.popular ? 'accent' : 'secondary'} size="lg" className="mt-8 w-full">
                {t('plans.choose', { plan: t(`plans.items.${plan.id}.name`) })}
              </Button>
            </div>
          );
        })}
      </div>

      <p className="mt-8 flex items-center gap-2 text-sm text-gray-500">
        <ShieldCheck className="h-4 w-4 text-brand" /> {t('plans.guarantee')}
      </p>
    </div>
  );
}
