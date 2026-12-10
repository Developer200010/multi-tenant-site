import { useTranslation } from 'react-i18next';
import { Check, Sparkles } from 'lucide-react';
import Button from '../ui/Button';
import { formatMoney } from '../../utils/format';

// Plan as shown to owners (onboarding, Plan & billing) — everything comes from the database.
export function planLimitsText(t, limits) {
  const fmt = (n, key) => (n === null || n === undefined ? t(`plans.${key}Unlimited`) : t(`plans.${key}Limit`, { count: n }));
  return [fmt(limits.storefronts, 'storefronts'), fmt(limits.properties, 'properties'), fmt(limits.rooms, 'rooms')];
}

export default function PlanCard({ plan, cycle, current, onChoose, cta, loading, disabled }) {
  const { t } = useTranslation();
  const amount = plan.prices[cycle];
  const offered = amount !== null && amount !== undefined;
  const other = cycle === 'yearly' ? plan.prices.monthly : plan.prices.yearly;

  return (
    <div className={`relative flex flex-col rounded-3xl bg-white p-6 transition ${plan.popular ? 'shadow-float ring-2 ring-brand-accent' : 'shadow-card ring-1 ring-gray-200'} ${current ? 'ring-2 ring-brand' : ''}`}>
      {plan.popular && !current && (
        <span className="absolute -top-3.5 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-brand-accent px-3.5 py-1 text-xs font-bold text-white shadow">
          <Sparkles className="h-3.5 w-3.5" /> {t('plans.popular')}
        </span>
      )}
      {current && (
        <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-brand px-3.5 py-1 text-xs font-bold text-white shadow">{t('billing.currentPlan')}</span>
      )}
      <h2 className="text-lg font-bold">{plan.name}</h2>
      {plan.description && <p className="mt-1 min-h-10 text-sm text-gray-500">{plan.description}</p>}
      <div className="mt-5 flex items-baseline gap-1">
        {offered ? (
          <>
            <span className="font-display text-4xl font-semibold">{formatMoney(amount, plan.currency)}</span>
            <span className="text-sm text-gray-500">/{t(cycle === 'yearly' ? 'plans.year' : 'plans.month')}</span>
          </>
        ) : <span className="text-sm font-medium text-gray-500">{t('plans.cycleNotOffered')}</span>}
      </div>
      <p className="mt-1 h-5 text-xs text-gray-500">
        {offered && cycle === 'yearly' && t('plans.perMonthEquiv', { amount: formatMoney(Math.round(amount / 12), plan.currency, { decimals: 2 }) })}
        {offered && cycle === 'monthly' && other != null && t('plans.orYearly', { amount: formatMoney(other, plan.currency) })}
      </p>
      <ul className="mt-4 space-y-1 rounded-xl bg-sand px-3 py-2 text-xs font-semibold text-gray-700">
        {planLimitsText(t, plan.limits).map((l) => <li key={l}>{l}</li>)}
      </ul>
      <ul className="mt-5 flex-1 space-y-2.5">
        {plan.features.map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-sm">
            <Check className={`mt-0.5 h-4 w-4 shrink-0 ${plan.popular ? 'text-brand-accent' : 'text-brand'}`} strokeWidth={2.5} />
            <span className="text-gray-700">{f}</span>
          </li>
        ))}
      </ul>
      {onChoose && (
        <Button onClick={() => onChoose(plan)} variant={plan.popular ? 'accent' : 'secondary'} size="lg" className="mt-7 w-full"
          loading={loading} disabled={disabled || !offered}>
          {cta || t('plans.choose', { plan: plan.name })}
        </Button>
      )}
    </div>
  );
}

export function CycleToggle({ value, onChange }) {
  const { t } = useTranslation();
  return (
    <div className="inline-flex items-center rounded-full bg-sand p-1 ring-1 ring-gray-200" role="radiogroup">
      {['monthly', 'yearly'].map((c) => (
        <button key={c} type="button" role="radio" aria-checked={value === c} onClick={() => onChange(c)}
          className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition ${value === c ? 'bg-brand text-white shadow' : 'text-gray-600 hover:text-ink'}`}>
          {t(`plans.${c}`)}
        </button>
      ))}
    </div>
  );
}
