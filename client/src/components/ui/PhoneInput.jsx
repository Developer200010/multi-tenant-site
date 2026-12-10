import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Search, Check } from 'lucide-react';
import { getCountries, getCountryCallingCode, getExampleNumber, AsYouType } from 'libphonenumber-js/max';
import examples from 'libphonenumber-js/mobile/examples';

// Shown first in the list (Italian market first, then common origins of owners/travellers)
const PRIORITY = ['IT', 'IN', 'GB', 'DE', 'FR', 'ES', 'US', 'CH', 'AT', 'NL'];

function Flag({ code }) {
  return (
    <img
      src={`https://flagcdn.com/w40/${code.toLowerCase()}.png`}
      alt=""
      loading="lazy"
      className="h-3.5 w-5 shrink-0 rounded-[2px] object-cover ring-1 ring-black/10"
      onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
    />
  );
}

// value = { country: 'IT', number: '333 123 4567' }
export default function PhoneInput({ label, value, onChange, onBlur, error, hint, className = '', id, autoFocus }) {
  const { t, i18n } = useTranslation();
  const autoId = useId();
  const inputId = id || autoId;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);
  const searchRef = useRef(null);
  const inputRef = useRef(null);
  const country = value?.country || 'IT';

  const countries = useMemo(() => {
    const names = new Intl.DisplayNames([i18n.resolvedLanguage || 'en'], { type: 'region' });
    const all = getCountries().map((code) => ({ code, name: names.of(code) || code, dial: getCountryCallingCode(code) }));
    all.sort((a, b) => a.name.localeCompare(b.name));
    const top = PRIORITY.map((c) => all.find((x) => x.code === c)).filter(Boolean);
    return { top, rest: all.filter((x) => !PRIORITY.includes(x.code)), byCode: new Map(all.map((x) => [x.code, x])) };
  }, [i18n.resolvedLanguage]);

  const q = query.trim().toLowerCase().replace(/^\+/, '');
  const match = (c) => !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase() === q || c.dial.startsWith(q);
  const list = q ? [...countries.top, ...countries.rest].filter(match) : null;

  useEffect(() => {
    if (!open) return undefined;
    searchRef.current?.focus();
    const close = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const example = useMemo(() => getExampleNumber(country, examples)?.formatNational(), [country]);

  const pick = (code) => {
    // Re-format the digits for the new country
    onChange({ country: code, number: new AsYouType(code).input((value?.number || '').replace(/[^\d]/g, '')) });
    setOpen(false);
    setQuery('');
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const typeNumber = (e) => {
    const raw = e.target.value.replace(/[^\d\s()-]/g, '');
    // Allow deleting formatting characters naturally: only re-format when adding characters
    const formatted = raw.length < (value?.number || '').length ? raw : new AsYouType(country).input(raw);
    onChange({ country, number: formatted });
  };

  const current = countries.byCode.get(country);
  const renderOption = (c) => (
    <li key={c.code}>
      <button
        type="button"
        role="option"
        aria-selected={c.code === country}
        onClick={() => pick(c.code)}
        className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-gray-50 ${c.code === country ? 'bg-brand-light/60 font-semibold' : ''}`}
      >
        <Flag code={c.code} />
        <span className="flex-1 truncate">{c.name}</span>
        <span className="text-gray-500">+{c.dial}</span>
        {c.code === country && <Check className="h-4 w-4 text-brand" />}
      </button>
    </li>
  );

  return (
    <div className={className} ref={wrapRef}>
      {label && <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-gray-700">{label}</label>}
      <div className={`relative flex rounded-xl border bg-white transition focus-within:ring-4
        ${error ? 'border-red-400 focus-within:ring-red-100' : 'border-gray-300 focus-within:border-brand focus-within:ring-brand/10'}`}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={t('phone.selectCountry')}
          className="flex shrink-0 items-center gap-2 rounded-l-xl border-r border-gray-200 pl-3 pr-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <Flag code={country} />
          <span>+{current?.dial}</span>
          <ChevronDown className={`h-3.5 w-3.5 text-gray-400 transition ${open ? 'rotate-180' : ''}`} />
        </button>
        <input
          ref={inputRef}
          id={inputId}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          autoFocus={autoFocus}
          value={value?.number || ''}
          onChange={typeNumber}
          onBlur={onBlur}
          placeholder={example}
          aria-invalid={!!error}
          aria-describedby={error || hint ? `${inputId}-msg` : undefined}
          className="w-full min-w-0 rounded-r-xl bg-transparent px-3.5 py-2.5 text-sm outline-none placeholder:text-gray-400"
        />

        {open && (
          <div
            className="absolute left-0 top-full z-30 mt-2 w-full overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-float animate-fade-up sm:w-80"
            onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
          >
            <div className="relative border-b border-gray-100 p-2">
              <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (list?.[0]) pick(list[0].code); } }}
                placeholder={t('phone.searchCountry')}
                className="w-full rounded-lg bg-gray-50 py-2 pl-9 pr-3 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-brand/20"
              />
            </div>
            <ul role="listbox" className="max-h-64 overflow-y-auto py-1">
              {list ? (
                list.length ? list.map((c) => renderOption(c))
                  : <li className="px-3 py-6 text-center text-sm text-gray-500">{t('phone.noCountry')}</li>
              ) : (
                <>
                  {countries.top.map((c) => renderOption(c))}
                  <li aria-hidden="true" className="my-1 border-t border-gray-100" />
                  {countries.rest.map((c) => renderOption(c))}
                </>
              )}
            </ul>
          </div>
        )}
      </div>
      {error ? (
        <p id={`${inputId}-msg`} className="mt-1.5 text-xs text-red-600">{error}</p>
      ) : (
        hint && <p id={`${inputId}-msg`} className="mt-1.5 text-xs text-gray-500">{hint}</p>
      )}
    </div>
  );
}
