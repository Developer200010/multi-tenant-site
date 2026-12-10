import GuestLayout from '../../components/layouts/GuestLayout';
import Placeholder from '../../components/Placeholder';
import { RequireAuth, GuestOnly } from '../../routes/guards';
import Home from './pages/Home';
import Search from './pages/Search';
import PropertyPage from './pages/PropertyPage';
import Legal from './pages/Legal';
import Storefronts from './pages/Storefronts';
import StorefrontPage from './pages/StorefrontPage';
import Login from '../auth/Login';
import Signup from '../auth/Signup';
import ForgotPassword from '../auth/ForgotPassword';
import ResetPassword from '../auth/ResetPassword';

const guestRoutes = [
  // Auth pages (full-screen, no site header)
  {
    element: <GuestOnly />,
    children: [
      { path: '/login', element: <Login /> },
      { path: '/signup', element: <Signup /> },
      { path: '/forgot-password', element: <ForgotPassword /> },
    ],
  },
  { path: '/reset-password', element: <ResetPassword /> },

  // A host's storefront: its own branded site (own header & footer, no Domia chrome)
  { path: '/s/:slug', element: <StorefrontPage /> },

  // Public site
  {
    path: '/',
    element: <GuestLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'search', element: <Search /> },
      { path: 'storefronts', element: <Storefronts /> },
      { path: 'p/:slug', element: <PropertyPage /> },
      { path: 'terms', element: <Legal key="terms" doc="terms" /> },
      { path: 'privacy', element: <Legal key="privacy" doc="privacy" /> },
      {
        element: <RequireAuth roles={['guest']} />,
        children: [
          { path: 'my-bookings', element: <div className="mx-auto max-w-7xl px-4 py-10"><Placeholder titleKey="nav.myBookings" /></div> },
        ],
      },
    ],
  },
];

export default guestRoutes;
