import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';

const STEPS = ['account', 'plan', 'payment', 'review', 'dashboard'];

export default function OnboardingSteps({ current = 0, className = '' }) {
  const { t } = useTranslation();
  return (
    <ol className={`flex items-center ${className}`} aria-label={t('onboarding.progress')}>
      {STEPS.map((step, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <Fragment key={step}>
            <li className="flex items-center gap-1.5" aria-current={active ? 'step' : undefined}>
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition
                ${done ? 'bg-brand text-white' : active ? 'bg-brand-accent text-white ring-4 ring-brand-accent/20' : 'bg-gray-100 text-gray-400'}`}>
                {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <span className={`hidden whitespace-nowrap text-xs font-semibold @lg:inline ${active ? 'text-ink' : done ? 'text-brand' : 'text-gray-400'}`}>
                {t(`onboarding.steps.${step}`)}
              </span>
            </li>
            {i < STEPS.length - 1 && <li aria-hidden="true" className={`mx-1.5 h-0.5 min-w-3 flex-1 rounded ${done ? 'bg-brand' : 'bg-gray-200'}`} />}
          </Fragment>
        );
      })}
    </ol>
  );
}
