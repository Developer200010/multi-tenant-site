import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDaysIso, todayIso, nightsBetween, formatDay } from '../../utils/format';

// Month helpers on "YYYY-MM-DD" strings (UTC, so no time-zone shifts)
const monthStart = (iso) => `${iso.slice(0, 7)}-01`;
const shiftMonth = (iso, n) => {
  const d = new Date(`${monthStart(iso)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
};
// Cells for a Monday-first month grid (null = empty leading cell)
function monthCells(first) {
  const d = new Date(`${first}T00:00:00Z`);
  const lead = (d.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  return [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => addDaysIso(first, i))];
}

function useIsWide() {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}

function Month({ first, checkIn, checkOut, hover, setHover, onPick, min }) {
  const { i18n } = useTranslation();
  const loc = i18n.resolvedLanguage === 'it' ? 'it-IT' : 'en-GB';
  const weekdays = useMemo(() => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(loc, { weekday: 'narrow', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2024, 0, 1 + i)))), [loc]); // 2024-01-01 is a Monday
  const end = checkOut || (checkIn && hover > checkIn ? hover : null);

  return (
    <div className="w-full sm:w-[280px]">
      <p className="mb-3 text-center text-sm font-semibold capitalize">
        {new Intl.DateTimeFormat(loc, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${first}T00:00:00Z`))}
      </p>
      <div className="grid grid-cols-7 text-center text-[11px] font-semibold uppercase text-gray-400">
        {weekdays.map((w, i) => <span key={i} className="py-1">{w}</span>)}
      </div>
      <div className="grid grid-cols-7" onMouseLeave={() => setHover(null)}>
        {monthCells(first).map((day, i) => {
          if (!day) return <span key={`e${i}`} />;
          const disabled = day < min;
          const isStart = day === checkIn;
          const isEnd = day === end;
          const inRange = checkIn && end && day > checkIn && day < end;
          const edge = isStart || isEnd;
          return (
            <div key={day} className={`relative py-0.5 ${inRange ? 'bg-brand-light' : ''} ${isStart && end ? 'rounded-l-full bg-brand-light' : ''} ${isEnd && checkIn ? 'rounded-r-full bg-brand-light' : ''}`}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onPick(day)}
                onMouseEnter={() => setHover(day)}
                aria-pressed={edge}
                aria-label={formatDay(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm transition
                  ${edge ? 'bg-brand font-semibold text-white' : ''}
                  ${!edge && !disabled ? 'hover:ring-1 hover:ring-ink' : ''}
                  ${disabled ? 'cursor-not-allowed text-gray-300 line-through' : ''}
                  ${day === todayIso() && !edge ? 'font-bold underline underline-offset-4' : ''}`}
              >
                {Number(day.slice(8))}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Airbnb-style range calendar shown in a popover. First click = check-in, second = check-out.
export default function DateRangePicker({ checkIn, checkOut, onChange, onClose, minDate = todayIso(), className = '' }) {
  const { t } = useTranslation();
  const wide = useIsWide();
  const ref = useRef(null);
  const [view, setView] = useState(monthStart(checkIn || minDate));
  const [hover, setHover] = useState(null);
  const nights = nightsBetween(checkIn, checkOut);

  useEffect(() => {
    const out = (e) => !ref.current?.contains(e.target) && onClose();
    const esc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', out);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', esc); };
  }, [onClose]);

  const pick = (day) => {
    if (!checkIn || checkOut || day <= checkIn) { onChange({ checkIn: day, checkOut: '' }); return; }
    onChange({ checkIn, checkOut: day });
    onClose();
  };

  const canPrev = view > monthStart(minDate);
  return (
    <div ref={ref} role="dialog" aria-label={t('dates.title')}
      className={`z-40 rounded-3xl border border-gray-100 bg-white p-5 shadow-float animate-fade-up ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <p className="text-lg font-semibold">{nights ? t('propertyPage.nights', { count: nights }) : t(checkIn ? 'dates.pickCheckOut' : 'dates.pickCheckIn')}</p>
          <p className="text-sm text-gray-500">
            {checkIn ? `${formatDay(checkIn, { day: 'numeric', month: 'short', year: 'numeric' })}${checkOut ? ` – ${formatDay(checkOut, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}` : t('dates.hint')}
          </p>
        </div>
        <div className="flex gap-1">
          <button type="button" disabled={!canPrev} onClick={() => setView((v) => shiftMonth(v, -1))} aria-label={t('common.prev')}
            className="rounded-full p-2 hover:bg-gray-100 disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" onClick={() => setView((v) => shiftMonth(v, 1))} aria-label={t('common.next')}
            className="rounded-full p-2 hover:bg-gray-100"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
      <div className="flex gap-8">
        <Month first={view} checkIn={checkIn} checkOut={checkOut} hover={hover} setHover={setHover} onPick={pick} min={minDate} />
        {wide && <Month first={shiftMonth(view, 1)} checkIn={checkIn} checkOut={checkOut} hover={hover} setHover={setHover} onPick={pick} min={minDate} />}
      </div>
      <div className="mt-4 flex items-center justify-end gap-2 border-t border-gray-100 pt-3">
        <button type="button" onClick={() => onChange({ checkIn: '', checkOut: '' })} className="rounded-lg px-3 py-2 text-sm font-semibold underline hover:bg-gray-100">{t('dates.clear')}</button>
        <button type="button" onClick={onClose} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-black">{t('dates.close')}</button>
      </div>
    </div>
  );
}

// Adults / children counters in a popover, capped at the property's max guests.
export function GuestPicker({ adults, children, max, onChange, onClose, className = '' }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  useEffect(() => {
    const out = (e) => !ref.current?.contains(e.target) && onClose();
    document.addEventListener('mousedown', out);
    return () => document.removeEventListener('mousedown', out);
  }, [onClose]);
  const total = adults + children;
  const Row = ({ label, hint, value, min, onSet }) => (
    <div className="flex items-center justify-between py-3">
      <div><p className="font-semibold">{label}</p><p className="text-xs text-gray-500">{hint}</p></div>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => onSet(value - 1)} disabled={value <= min} aria-label="−"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 text-lg leading-none hover:border-ink disabled:cursor-not-allowed disabled:opacity-30">−</button>
        <span className="w-5 text-center font-semibold">{value}</span>
        <button type="button" onClick={() => onSet(value + 1)} disabled={total >= max} aria-label="+"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 text-lg leading-none hover:border-ink disabled:cursor-not-allowed disabled:opacity-30">+</button>
      </div>
    </div>
  );
  return (
    <div ref={ref} className={`z-40 rounded-2xl border border-gray-100 bg-white px-5 py-2 shadow-float animate-fade-up ${className}`}>
      <div className="divide-y divide-gray-100">
        {Row({ label: t('bk.adults'), hint: t('dates.adultsHint'), value: adults, min: 1, onSet: (v) => onChange({ adults: v, children }) })}
        {Row({ label: t('bk.children'), hint: t('dates.childrenHint'), value: children, min: 0, onSet: (v) => onChange({ adults, children: v }) })}
      </div>
      <p className="pb-2 text-xs text-gray-500">{t('dates.maxGuests', { count: max })}</p>
      <div className="flex justify-end pb-3"><button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-sm font-semibold underline hover:bg-gray-100">{t('dates.close')}</button></div>
    </div>
  );
}
