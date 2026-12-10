import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogOut } from 'lucide-react';
import AuthLayout from '../../auth/AuthLayout';
import OnboardingSteps from './OnboardingSteps';
import { useAuth } from '../../../store/AuthContext';

function currentStep(pathname, tenant) {
  if (pathname.includes('checkout')) return 2;
  if (pathname.includes('status')) return tenant?.status === 'active' ? 4 : 3;
  return 1;
}

// Same split-screen shell as the owner signup (step 1), so every wizard step looks consistent.
export default function OnboardingLayout() {
  const { t } = useTranslation();
  const { logout, tenant } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const step = currentStep(pathname, tenant);
  const width = pathname.includes('status') ? 'max-w-xl' : 'max-w-4xl';

  const logoutButton = (
    <button
      onClick={async () => { await logout(); navigate('/'); }}
      className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-gray-600 hover:bg-gray-100"
    >
      <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">{t('nav.logout')}</span>
    </button>
  );

  return (
    <AuthLayout variant="owner" width={width} actions={logoutButton} showHome={false}>
      <OnboardingSteps current={step} className="mb-8 max-w-xl" />
      <Outlet />
    </AuthLayout>
  );
}
