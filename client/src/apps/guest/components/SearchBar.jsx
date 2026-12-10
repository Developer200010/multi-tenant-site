import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, Minus, Plus, MapPin } from 'lucide-react';

const today = () => new Date().toISOString().slice(0, 10);
const addDays = (iso, n) => {
  const d = new Date(iso);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

const SUGGESTIONS = ['Sardegna', 'Toscana', 'Roma', 'Venezia', 'Liguria', 'Puglia', 'Campania', 'Dolomiti', 'Lago di Como'];

function Counter({ label, sub, value, min = 0, max = 16, onChange }) {
  return (
    <div className="flex items-center justify-between py-3">
      <div>
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-xs text-gray-500">{sub}</p>
      </div>
      <div className="flex items-center gap-3">
        <button type="button" disabled={value <= min} onClick={() => onChange(value - 1)}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 text-gray-600 hover:border-gray-800 disabled:opacity-30"
          aria-label={`- ${label}`}>
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-5 text-center text-sm tabular-nums">{value}</span>
        <button type="button" disabled={value >= max} onClick={() => onChange(value + 1)}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 text-gray-600 hover:border-gray-800 disabled:opacity-30"
          aria-label={`+ ${label}`}>
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// Field shell: label on top, control below (Airbnb segmented style)
function Field({ label, children, className = '' }) {
  return (
    <label className={`flex min-w-0 flex-col justify-center rounded-2xl px-3 py-2 transition hover:bg-gray-100 focus-within:bg-white focus-within:shadow-float md:rounded-full md:px-6 md:py-2.5 ${className}`}>
      <span className="truncate text-[10px] font-bold uppercase tracking-wide text-ink md:text-[11px]">{label}</span>
      {children}
    </label>
  );
}

export default function SearchBar({ compact = false }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [where, setWhere] = useState(params.get('where') || '');
  const [checkIn, setCheckIn] = useState(params.get('checkIn') || '');
  const [checkOut, setCheckOut] = useState(params.get('checkOut') || '');
  const [guests, setGuests] = useState({
    adults: Number(params.get('adults')) || 2,
    children: Number(params.get('children')) || 0,
    pets: Number(params.get('pets')) || 0,
  });
  const [guestsOpen, setGuestsOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const guestsRef = useRef(null);
  const whereRef = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (!guestsRef.current?.contains(e.target)) setGuestsOpen(false);
      if (!whereRef.current?.contains(e.target)) setSuggestOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const onCheckIn = (v) => {
    setCheckIn(v);
    if (!checkOut || checkOut <= v) setCheckOut(addDays(v, 2));
  };

  const totalGuests = guests.adults + guests.children;
  const guestLabel = t('search.guestsCount', { count: totalGuests }) + (guests.pets ? `, ${t('search.petsCount', { count: guests.pets })}` : '');

  const submit = (e) => {
    e.preventDefault();
    const q = new URLSearchParams();
    if (where.trim()) q.set('where', where.trim());
    if (checkIn) q.set('checkIn', checkIn);
    if (checkOut) q.set('checkOut', checkOut);
    q.set('adults', guests.adults);
    if (guests.children) q.set('children', guests.children);
    if (guests.pets) q.set('pets', guests.pets);
    navigate(`/search?${q}`);
  };

  const filtered = SUGGESTIONS.filter((s) => s.toLowerCase().includes(where.toLowerCase()));
  const inputCls = 'w-full bg-transparent text-sm text-gray-700 outline-none placeholder:text-gray-400';
  // Compact date inputs on mobile; tapping anywhere opens the native picker.
  const dateCls = `${inputCls} min-w-0 cursor-pointer text-xs md:text-sm [&::-webkit-calendar-picker-indicator]:hidden md:[&::-webkit-calendar-picker-indicator]:block`;
  const openPicker = (e) => { try { e.currentTarget.showPicker?.(); } catch { /* unsupported */ } };

  return (
    <form
      onSubmit={submit}
      className={`relative flex flex-col rounded-3xl border border-gray-200 bg-white p-2 shadow-float
        md:flex-row md:items-center md:rounded-full ${compact ? 'md:mx-auto md:max-w-4xl' : ''}`}
    >
      <div className="relative flex items-center border-b border-gray-100 pb-1 md:flex-[1.4] md:border-0 md:pb-0" ref={whereRef}>
        <Field label={t('search.where')} className="flex-1">
          <input
            value={where}
            onChange={(e) => { setWhere(e.target.value); setSuggestOpen(true); }}
            onFocus={() => setSuggestOpen(true)}
            placeholder={t('search.wherePlaceholder')}
            className={inputCls}
            autoComplete="off"
          />
        </Field>
        {suggestOpen && filtered.length > 0 && (
          <ul className="absolute left-0 top-full z-30 mt-3 w-full min-w-72 rounded-3xl bg-white p-2 shadow-float animate-fade-up">
            {filtered.slice(0, 6).map((s) => (
              <li key={s}>
                <button type="button" onClick={() => { setWhere(s); setSuggestOpen(false); }}
                  className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm hover:bg-gray-50">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100"><MapPin className="h-4 w-4" /></span>
                  {s}, Italia
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="submit"
          className="ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-accent text-white transition hover:brightness-95 md:hidden"
          aria-label={t('search.submit')}>
          <Search className="h-5 w-5" strokeWidth={2.5} />
        </button>
      </div>
      <span className="hidden h-8 w-px bg-gray-200 md:block" />
      <div className="grid grid-cols-3 divide-x divide-gray-100 pt-1 md:contents md:divide-x-0">
        <Field label={t('search.checkIn')} className="md:flex-1">
          <input type="date" value={checkIn} min={today()} onChange={(e) => onCheckIn(e.target.value)} onClick={openPicker} className={dateCls} />
        </Field>
        <span className="hidden h-8 w-px bg-gray-200 md:block" />
        <Field label={t('search.checkOut')} className="md:flex-1">
          <input type="date" value={checkOut} min={checkIn ? addDays(checkIn, 1) : today()} onChange={(e) => setCheckOut(e.target.value)} onClick={openPicker} className={dateCls} />
        </Field>
        <span className="hidden h-8 w-px bg-gray-200 md:block" />
        <div className="relative flex min-w-0 items-center md:min-w-44 md:flex-[1.2] lg:min-w-64" ref={guestsRef}>
        <button type="button" onClick={() => setGuestsOpen((o) => !o)}
          className="flex min-w-0 flex-1 flex-col rounded-2xl px-3 py-2 text-left transition hover:bg-gray-100 md:rounded-full md:px-6 md:py-2.5">
          <span className="truncate text-[10px] font-bold uppercase tracking-wide md:text-[11px]">{t('search.guests')}</span>
          <span className="truncate text-xs text-gray-700 md:text-sm">{guestLabel}</span>
        </button>
        <button type="submit"
          className="ml-2 hidden items-center gap-2 rounded-full bg-brand-accent px-5 py-3.5 font-semibold text-white transition hover:brightness-95 md:flex"
          aria-label={t('search.submit')}>
          <Search className="h-5 w-5" strokeWidth={2.5} />
          <span className="md:hidden lg:inline">{t('search.submit')}</span>
        </button>
        {guestsOpen && (
          <div className="absolute right-0 top-full z-30 mt-3 w-[min(20rem,calc(100vw-2rem))] divide-y divide-gray-100 rounded-3xl bg-white px-6 py-2 shadow-float animate-fade-up">
            <Counter label={t('search.adults')} sub={t('search.adultsSub')} min={1} value={guests.adults} onChange={(v) => setGuests((g) => ({ ...g, adults: v }))} />
            <Counter label={t('search.children')} sub={t('search.childrenSub')} value={guests.children} onChange={(v) => setGuests((g) => ({ ...g, children: v }))} />
            <Counter label={t('search.pets')} sub={t('search.petsSub')} max={4} value={guests.pets} onChange={(v) => setGuests((g) => ({ ...g, pets: v }))} />
          </div>
        )}
        </div>
      </div>
    </form>
  );
}
