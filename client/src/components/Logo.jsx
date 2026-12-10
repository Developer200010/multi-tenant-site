import { Link } from 'react-router-dom';

// Placeholder mark until the Domia logo arrives: a "D" arch (doorway / home).
export default function Logo({ to = '/', light = false, className = '' }) {
  return (
    <Link to={to} className={`inline-flex items-center gap-2 ${className}`} aria-label="Domia">
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="9" className={light ? 'fill-white' : 'fill-brand'} />
        <path d="M10 23V9h5.5a7 7 0 010 14H10z" fill="none" strokeWidth="3" className="stroke-sun" />
        <circle cx="22.5" cy="9.5" r="2" className="fill-brand-accent" />
      </svg>
      <span className={`font-display text-2xl font-semibold tracking-tight ${light ? 'text-white' : 'text-brand'}`}>
        domia
      </span>
    </Link>
  );
}
