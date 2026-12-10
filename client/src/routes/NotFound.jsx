import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-sand px-4 text-center">
      <p className="font-display text-7xl font-semibold text-brand">404</p>
      <p className="mt-3 text-gray-600">Page not found · Pagina non trovata</p>
      <Link to="/" className="mt-6 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white">Domia</Link>
    </div>
  );
}
