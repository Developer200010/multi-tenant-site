import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, PackageOpen } from 'lucide-react';
import { PageLoader, EmptyState } from '../../../components/ui';
import PlanCard, { CycleToggle } from '../../../components/booking/PlanCard';
import { billingApi, LIVE_SUBSCRIPTION } from '../../../services/auth';
import { getErrorMessage } from '../../../services/api';
import { useAuth } from '../../../store/AuthContext';

export default function Plans() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { tenant } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [cycle, setCycle] = useState(null);

  useEffect(() => {
    billingApi.plans().then((d) => {
      setData(d);
      setCycle(d.plans.some((p) => p.prices.yearly != null) ? 'yearly' : 'monthly');
    }).catch((err) => setError(getErrorMessage(err)));
  }, []);

  // Paying subscribers change plan from Plan & billing (prorated), never through a second checkout
  if (tenant?.subscription?.managedByStripe && LIVE_SUBSCRIPTION.includes(tenant.subscription.status)) {
    return <Navigate to="/owner/billing" replace />;
  }
  if (error) return <p className="rounded-xl bg-red-50 p-4 text-center text-red-700">{error}</p>;
  if (!data) return <PageLoader />;

  const choose = (plan) => navigate(`/onboarding/checkout?plan=${encodeURIComponent(plan.code)}&cycle=${cycle}`);
  const lapsed = ['canceled', 'expired'].includes(tenant?.subscription?.status);

  return (
    <div className="animate-fade-up">
      {tenant && <p className="mb-1 text-sm font-semibold text-brand-accent">{tenant.name}</p>}
      <h1 className="font-display text-3xl font-semibold">{t(lapsed ? 'plans.renewTitle' : 'plans.title')}</h1>
      <p className="mt-2 text-gray-600">{t(lapsed ? 'plans.renewSubtitle' : 'plans.subtitle')}</p>
      <div className="mt-6"><CycleToggle value={cycle} onChange={setCycle} /></div>

      {data.plans.length === 0 ? (
        <div className="mt-10 rounded-3xl bg-white ring-1 ring-gray-200"><EmptyState icon={PackageOpen} title={t('plans.none')} text={t('plans.noneText')} /></div>
      ) : (
        <div className="mt-10 grid items-stretch gap-6 @3xl:grid-cols-3 @3xl:gap-4">
          {data.plans.map((plan) => (
            <PlanCard key={plan.id} plan={plan} cycle={cycle} onChoose={choose} />
          ))}
        </div>
      )}

      <p className="mt-8 flex items-center gap-2 text-sm text-gray-500">
        <ShieldCheck className="h-4 w-4 text-brand" /> {t('plans.guarantee')}
      </p>
    </div>
  );
}
