import {
  LayoutDashboard, CalendarCheck, CalendarDays, Users, Building2, Tag, Percent, RefreshCw, Bot, CreditCard, Store,
} from 'lucide-react';
import Storefronts from './pages/storefronts/Storefronts';
import StorefrontCreate from './pages/storefronts/StorefrontCreate';
import StorefrontEditor from './pages/storefronts/StorefrontEditor';
import PanelLayout from '../../components/layouts/PanelLayout';
import Placeholder from '../../components/Placeholder';
import { RequireAuth, RequireOwnerPanel, RequireOnboardingStep } from '../../routes/guards';
import Dashboard from './pages/Dashboard';
import { Navigate } from 'react-router-dom';
import PropertyEditor from './pages/property/PropertyEditor';
import Properties from './pages/properties/Properties';
import PropertyWizard from './pages/properties/PropertyWizard';
import OnboardingLayout from './onboarding/OnboardingLayout';
import Plans from './onboarding/Plans';
import Checkout from './onboarding/Checkout';
import ApplicationStatus from './onboarding/ApplicationStatus';
import CheckoutReturn from './onboarding/CheckoutReturn';
import OwnerBookings from './pages/bookings/Bookings';
import OwnerBookingDetail from './pages/bookings/BookingDetail';
import Billing from './pages/billing/Billing';

const navItems = [
  { to: '/owner', labelKey: 'nav.dashboard', icon: LayoutDashboard, end: true },
  { to: '/owner/storefronts', labelKey: 'sf.title', icon: Store },
  { to: '/owner/properties', labelKey: 'nav.properties', icon: Building2 },
  { to: '/owner/bookings', labelKey: 'nav.bookings', icon: CalendarCheck },
  { to: '/owner/calendar', labelKey: 'nav.calendar', icon: CalendarDays, soon: true },
  { to: '/owner/guests', labelKey: 'nav.guests', icon: Users, soon: true },
  { to: '/owner/pricing', labelKey: 'nav.pricing', icon: Tag, soon: true },
  { to: '/owner/promotions', labelKey: 'nav.promotions', icon: Percent, soon: true },
  { to: '/owner/ota', labelKey: 'nav.otaSync', icon: RefreshCw, soon: true },
  { to: '/owner/concierge', labelKey: 'nav.concierge', icon: Bot, soon: true },
  { to: '/owner/billing', labelKey: 'nav.billing', icon: CreditCard },
];

const placeholder = (path) => {
  const item = navItems.find((n) => n.to === `/owner/${path}`);
  return { path, element: <Placeholder titleKey={item.labelKey} /> };
};

const ownerRoutes = {
  element: <RequireAuth roles={['owner']} />,
  children: [
    {
      path: '/onboarding',
      element: <OnboardingLayout />,
      children: [
        {
          element: <RequireOnboardingStep allow={['/onboarding/plan']} />,
          children: [
            { path: 'plan', element: <Plans /> },
            { path: 'checkout', element: <Checkout /> },
            { path: 'checkout/return', element: <CheckoutReturn /> },
          ],
        },
        {
          element: <RequireOnboardingStep allow={['/onboarding/status']} />,
          children: [{ path: 'status', element: <ApplicationStatus /> }],
        },
      ],
    },
    {
      element: <RequireOwnerPanel />,
      children: [
        {
          path: '/owner',
          element: <PanelLayout titleKey="nav.owner" navItems={navItems} home="/owner" />,
          children: [
            { index: true, element: <Dashboard /> },
            { path: 'storefronts', element: <Storefronts /> },
            { path: 'storefronts/new', element: <StorefrontCreate /> },
            { path: 'storefronts/:id', element: <StorefrontEditor /> },
            { path: 'properties', element: <Properties /> },
            { path: 'properties/new', element: <PropertyWizard key="new" /> },
            { path: 'properties/:id', element: <PropertyEditor /> },
            { path: 'properties/:id/setup', element: <PropertyWizard /> },
            { path: 'property', element: <Navigate to="/owner/properties" replace /> },
            { path: 'bookings', element: <OwnerBookings /> },
            { path: 'bookings/:id', element: <OwnerBookingDetail /> },
            { path: 'billing', element: <Billing /> },
            { path: 'settings', element: <Navigate to="/owner/billing" replace /> },
            ...['calendar', 'guests', 'pricing', 'promotions', 'ota', 'concierge'].map(placeholder),
          ],
        },
      ],
    },
  ],
};

export default ownerRoutes;
