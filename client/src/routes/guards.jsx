import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { homeFor } from '../services/auth';
import { PageLoader } from '../components/ui';

// Logged-in users with one of `roles`. Others go to `loginPath` (and come back after).
export function RequireAuth({ roles, loginPath = '/login' }) {
  const { user, tenant, ready } = useAuth();
  const location = useLocation();

  if (!ready) return <PageLoader />;
  if (!user) return <Navigate to={loginPath} replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user, tenant)} replace />;
  return <Outlet />;
}

// Owner panel: only approved owners with an active plan who have seen the approval screen.
export function RequireOwnerPanel() {
  const { user, tenant } = useAuth();
  const home = homeFor(user, tenant);
  if (home !== '/owner') return <Navigate to={home} replace />;
  return <Outlet />;
}

// Onboarding pages: send owners who are already further along to the right step.
export function RequireOnboardingStep({ allow }) {
  const { user, tenant } = useAuth();
  const home = homeFor(user, tenant);
  const { pathname } = useLocation();
  // Approved owners may still open plan/checkout to change plan
  if (home === '/owner' && pathname.startsWith('/onboarding/status')) return <Navigate to="/owner" replace />;
  if (!allow.includes(home) && home !== '/owner') return <Navigate to={home} replace />;
  return <Outlet />;
}

// Login/signup pages: logged-in users go back where they came from, or to their home.
export function GuestOnly() {
  const { user, tenant, ready } = useAuth();
  const location = useLocation();

  if (!ready) return <PageLoader />;
  if (user) {
    const from = location.state?.from;
    const home = homeFor(user, tenant);
    const target = from && !(user.role === 'owner' && home.startsWith('/onboarding')) ? from : home;
    return <Navigate to={target} replace />;
  }
  return <Outlet />;
}
