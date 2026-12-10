import { forwardRef, useId } from 'react';
import { ChevronDown } from 'lucide-react';

const fieldCls = (error) => `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:ring-4
  ${error ? 'border-red-400 focus:ring-red-100' : 'border-gray-300 focus:border-brand focus:ring-brand/10'}`;

function FieldShell({ id, label, error, hint, className, children }) {
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-gray-700">{label}</label>}
      {children}
      {error ? <p className="mt-1.5 text-xs text-red-600">{error}</p> : hint && <p className="mt-1.5 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

export const Select = forwardRef(function Select({ label, error, hint, className = '', options = [], placeholder, id, ...props }, ref) {
  const autoId = useId();
  const sid = id || autoId;
  return (
    <FieldShell id={sid} label={label} error={error} hint={hint} className={className}>
      <div className="relative">
        <select ref={ref} id={sid} className={`${fieldCls(error)} appearance-none pr-9`} {...props}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
      </div>
    </FieldShell>
  );
});

export const Textarea = forwardRef(function Textarea({ label, error, hint, className = '', id, maxLength, value, ...props }, ref) {
  const autoId = useId();
  const tid = id || autoId;
  const counter = maxLength ? `${(value || '').length}/${maxLength}` : null;
  return (
    <FieldShell id={tid} label={label} error={error} hint={hint ?? counter} className={className}>
      <textarea ref={ref} id={tid} maxLength={maxLength} value={value} className={`${fieldCls(error)} min-h-28 resize-y`} {...props} />
    </FieldShell>
  );
});

// Accessible on/off switch
export function Switch({ checked, onChange, label, description, disabled }) {
  return (
    <label className={`flex items-start justify-between gap-4 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-gray-500">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-brand' : 'bg-gray-300'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </label>
  );
}

// Pill-style status / label badge
const tones = {
  gray: 'bg-gray-100 text-gray-700',
  green: 'bg-green-50 text-green-700 ring-green-600/20',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  red: 'bg-red-50 text-red-700 ring-red-600/20',
  blue: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  brand: 'bg-brand-light text-brand ring-brand/20',
  accent: 'bg-brand-accent-light text-brand-accent ring-brand-accent/20',
};
export function Badge({ tone = 'gray', dot, children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ring-transparent ${tones[tone]} ${className}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
