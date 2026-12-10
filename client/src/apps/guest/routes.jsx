import { Navigate } from 'react-router-dom';
import GuestLayout from '../../components/layouts/GuestLayout';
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
import BookingCheckout from './pages/booking/BookingCheckout';
import BookingConfirmation from './pages/booking/BookingConfirmation';
import AccountLayout from './account/AccountLayout';
import MyBookings from './account/MyBookings';
import AccountBookingDetail from './account/AccountBookingDetail';
import Profile from './account/Profile';
import MobileProfile from './account/MobileProfile';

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
      { path: 'me', element: <MobileProfile /> },
      { path: 'p/:slug', element: <PropertyPage /> },
      { path: 'terms', element: <Legal key="terms" doc="terms" /> },
      { path: 'privacy', element: <Legal key="privacy" doc="privacy" /> },
      {
        // Only signed-in visitors can book or see their trips
        element: <RequireAuth roles={['guest']} />,
        children: [
          { path: 'book/:slug', element: <BookingCheckout /> },
          { path: 'book/confirmation/:reference', element: <BookingConfirmation /> },
          {
            path: 'account',
            element: <AccountLayout />,
            children: [
              { index: true, element: <Navigate to="/account/bookings" replace /> },
              { path: 'bookings', element: <MyBookings /> },
              { path: 'bookings/:reference', element: <AccountBookingDetail /> },
              { path: 'profile', element: <Profile /> },
            ],
          },
          { path: 'my-bookings', element: <Navigate to="/account/bookings" replace /> },
        ],
      },
    ],
  },
];

export default guestRoutes;
