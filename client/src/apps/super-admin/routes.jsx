import { LayoutDashboard, Building2, Hotel, Users, Shapes, CreditCard, History, FileCheck2, Store, CalendarCheck, BadgeEuro } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import PanelLayout from '../../components/layouts/PanelLayout';
import { RequireAuth } from '../../routes/guards';
import Overview from './pages/Overview';
import Owners from './pages/Owners';
import OwnerDetail from './pages/OwnerDetail';
import Properties from './pages/Properties';
import Storefronts from './pages/Storefronts';
import StorefrontDetail from './pages/StorefrontDetail';
import Travellers from './pages/Travellers';
import Categories from './pages/Categories';
import Payments from './pages/Payments';
import AuditLog from './pages/AuditLog';
import Consents from './pages/Consents';
import AdminLogin from './pages/AdminLogin';
import Subscriptions from './pages/Subscriptions';
import AdminBookings from './pages/Bookings';
import AdminBookingDetail from './pages/BookingDetail';
import TravellerDetail from './pages/TravellerDetail';

const BASE = '/super-admin';

const navItems = [
  { to: BASE, labelKey: 'nav.dashboard', icon: LayoutDashboard, end: true },
  { to: `${BASE}/owners`, labelKey: 'nav.b2bOwners', icon: Building2 },
  { to: `${BASE}/bookings`, labelKey: 'nav.bookings', icon: CalendarCheck },
  { to: `${BASE}/subscriptions`, labelKey: 'nav.subscriptions', icon: BadgeEuro },
  { to: `${BASE}/storefronts`, labelKey: 'sf.title', icon: Store },
  { to: `${BASE}/properties`, labelKey: 'nav.properties', icon: Hotel },
  { to: `${BASE}/travellers`, labelKey: 'nav.travellers', icon: Users },
  { to: `${BASE}/categories`, labelKey: 'nav.categories', icon: Shapes },
  { to: `${BASE}/payments`, labelKey: 'nav.payments', icon: CreditCard },
  { to: `${BASE}/consents`, labelKey: 'nav.consents', icon: FileCheck2 },
  { to: `${BASE}/audit`, labelKey: 'nav.audit', icon: History },
];

const superAdminRoutes = [
  // Dedicated Super Admin sign-in (public)
  { path: `${BASE}/login`, element: <AdminLogin /> },
  {
  element: <RequireAuth roles={['superadmin']} loginPath={`${BASE}/login`} />,
  children: [
    {
      path: BASE,
      element: <PanelLayout titleKey="nav.superAdmin" navItems={navItems} home={BASE} />,
      children: [
        { index: true, element: <Overview /> },
        { path: 'owners', element: <Owners /> },
        { path: 'owners/:id', element: <OwnerDetail /> },
        { path: 'storefronts', element: <Storefronts /> },
        { path: 'storefronts/:id', element: <StorefrontDetail /> },
        { path: 'properties', element: <Properties /> },
        { path: 'travellers', element: <Travellers /> },
        { path: 'travellers/:id', element: <TravellerDetail /> },
        { path: 'bookings', element: <AdminBookings /> },
        { path: 'bookings/:id', element: <AdminBookingDetail /> },
        { path: 'subscriptions', element: <Subscriptions /> },
        { path: 'categories', element: <Categories /> },
        { path: 'payments', element: <Payments /> },
        { path: 'consents', element: <Consents /> },
        { path: 'audit', element: <AuditLog /> },
      ],
    },
    // Old path from the first iteration
    { path: '/admin/*', element: <Navigate to={BASE} replace /> },
  ],
  },
];

export default superAdminRoutes;
