import { createBrowserRouter } from 'react-router-dom';
import superAdminRoutes from '../apps/super-admin/routes';
import ownerRoutes from '../apps/owner/routes';
import guestRoutes from '../apps/guest/routes';
import ScrollToTop from './ScrollToTop';
import NotFound from './NotFound';

const router = createBrowserRouter([
  {
    element: <ScrollToTop />,
    children: [
      ...superAdminRoutes,
      ownerRoutes,
      ...guestRoutes,
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export default router;
