import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

// Scroll to top on page change (keeps position for query-only changes)
export default function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return <Outlet />;
}
