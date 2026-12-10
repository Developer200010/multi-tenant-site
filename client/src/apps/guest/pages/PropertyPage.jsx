import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Star, MapPin, Share2, Heart, Grid3x3, Users, BedDouble, Ruler, Clock, ShieldCheck, Baby, PawPrint, Cigarette,
  PartyPopper, Check, X, ChevronDown, Phone, Mail, Globe, Eye, Languages, ExternalLink, Building2, Info, BadgeCheck, Store,
} from 'lucide-react';
import { StorefrontAvatar } from '../storefront/StorefrontCard';
import { PageLoader, Modal, useToast } from '../../../components/ui';
import { publicApi } from '../../../services/catalog';
import { formatMoney, formatDate, formatDay } from '../../../utils/format';
import { useAuth } from '../../../store/AuthContext';
import DateRangePicker, { GuestPicker } from '../../../components/booking/DateRangePicker';
import { amenityIcon, categoryIcon } from '../../../utils/icons';


function PhotoGrid({ photos, name, onShowAll }) {
  const { t } = useTranslation();
  if (!photos.length) {
    return <div className="flex aspect-[2.4] items-center justify-center rounded-3xl bg-gray-100 text-gray-300"><Building2 className="h-12 w-12" /></div>;
  }
  const [main, ...rest] = photos;
  return (
    <div className="relative grid h-[280px] gap-2 overflow-hidden rounded-3xl sm:h-[420px] md:grid-cols-4 md:grid-rows-2">
      <button onClick={onShowAll} className="md:col-span-2 md:row-span-2"><img src={main.url} alt={main.caption || name} className="h-full w-full object-cover transition hover:brightness-95" /></button>
      {rest.slice(0, 4).map((p, i) => (
        <button key={p.url} onClick={onShowAll} className="hidden md:block">
          <img src={p.url} alt={p.caption || `${name} ${i + 2}`} loading="lazy" className="h-full w-full object-cover transition hover:brightness-95" />
        </button>
      ))}
      {photos.length > 1 && (
        <button onClick={onShowAll} className="absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-xl border border-ink bg-white px-3.5 py-2 text-sm font-semibold shadow hover:bg-gray-50">
          <Grid3x3 className="h-4 w-4" /> {t('propertyPage.showAll', { count: photos.length })}
        </button>
      )}
    </div>
  );
}

function Section({ title, children, id }) {
  return (
    <section id={id} className="scroll-mt-24 border-b border-gray-200 py-8 last:border-0">
      {title && <h2 className="mb-5 text-xl font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

function BookingCard({ property, rooms, selectedRoom, setSelectedRoom, slug }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [params] = useSearchParams();
  const [switchTo, setSwitchTo] = useState(null); // checkout URL to resume after switching account
  const [avail, setAvail] = useState(null); // { [roomId]: units free } for the chosen dates
  const [checkIn, setCheckIn] = useState(params.get('checkIn') || '');
  const [checkOut, setCheckOut] = useState(params.get('checkOut') || '');
  const [adults, setAdults] = useState(Math.max(1, Number(params.get('adults')) || 2));
  const [children, setChildren] = useState(Math.max(0, Number(params.get('children')) || 0));
  const [open, setOpen] = useState(null); // 'dates' | 'guests'
  const guests = adults + children;
  const room = rooms.find((r) => r.id === selectedRoom) || rooms[0];
  const nights = checkIn && checkOut ? Math.max(0, Math.round((new Date(checkOut) - new Date(checkIn)) / 86400000)) : 0;
  const price = room?.basePrice || property.priceFrom;
  const compare = room?.compareAtPrice || property.compareAtFrom;
  const total = price * Math.max(nights, 0);
  const savings = compare > price ? (compare - price) * Math.max(nights, 1) : 0;
  const bookable = property.booking?.bookable !== false;
  const online = property.booking?.paymentMode === 'online';

  // Live availability for the chosen dates
  useEffect(() => {
    if (!checkIn || !checkOut || checkOut <= checkIn || !bookable) { setAvail(null); return undefined; }
    let alive = true;
    publicApi.availability(slug, { checkIn, checkOut, adults: guests })
      .then((q) => alive && setAvail(Object.fromEntries(q.rooms.map((r) => [r.id, r.available]))))
      .catch(() => alive && setAvail(null));
    return () => { alive = false; };
  }, [slug, checkIn, checkOut, guests, bookable]);
  const soldOut = avail && room && avail[room.id] === 0;

  const reserve = () => {
    if (!checkIn || !checkOut || nights < 1) { setOpen('dates'); return; }
    const target = `/book/${slug}?${new URLSearchParams({ room: room.id, checkIn, checkOut, adults: String(adults), children: String(children) })}`;
    if (!user) { navigate('/login', { state: { from: target } }); return; }
    if (user.role !== 'guest') { setSwitchTo(target); return; }
    navigate(target);
  };

  return (
    <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-float">
      <div className="flex items-baseline gap-2">
        {compare > price && <span className="text-gray-400 line-through">{formatMoney(compare)}</span>}
        <span className="text-2xl font-bold">{formatMoney(price)}</span>
        <span className="text-gray-600">{t('stay.perNight')}</span>
      </div>
      {savings > 0 && <p className="mt-1 text-sm font-semibold text-green-700">{t('propertyPage.directSave', { amount: formatMoney(savings) })}</p>}

      <div className="relative mt-5">
        <div className="rounded-2xl border border-gray-300">
          <button type="button" onClick={() => setOpen(open === 'dates' ? null : 'dates')}
            className={`grid w-full grid-cols-2 divide-x divide-gray-300 rounded-t-2xl text-left transition hover:bg-gray-50 ${open === 'dates' ? 'ring-2 ring-ink' : ''}`}>
            <span className="block px-3.5 py-2.5">
              <span className="block text-[10px] font-bold uppercase tracking-wide">{t('search.checkIn')}</span>
              <span className={`block text-sm ${checkIn ? 'font-medium' : 'text-gray-400'}`}>{checkIn ? formatDay(checkIn, { day: 'numeric', month: 'short', year: 'numeric' }) : t('dates.add')}</span>
            </span>
            <span className="block px-3.5 py-2.5">
              <span className="block text-[10px] font-bold uppercase tracking-wide">{t('search.checkOut')}</span>
              <span className={`block text-sm ${checkOut ? 'font-medium' : 'text-gray-400'}`}>{checkOut ? formatDay(checkOut, { day: 'numeric', month: 'short', year: 'numeric' }) : t('dates.add')}</span>
            </span>
          </button>
          <button type="button" onClick={() => setOpen(open === 'guests' ? null : 'guests')}
            className={`flex w-full items-center justify-between border-t border-gray-300 px-3.5 py-2.5 text-left transition hover:bg-gray-50 ${open === 'guests' ? 'ring-2 ring-ink' : ''}`}>
            <span>
              <span className="block text-[10px] font-bold uppercase tracking-wide">{t('search.guests')}</span>
              <span className="block text-sm font-medium">{t('search.guestsCount', { count: guests })}</span>
            </span>
            <ChevronDown className={`h-4 w-4 transition ${open === 'guests' ? 'rotate-180' : ''}`} />
          </button>
          <label className="block border-t border-gray-300 px-3.5 py-2.5">
            <span className="block text-[10px] font-bold uppercase tracking-wide">{t('propertyPage.room')}</span>
            <select value={room?.id || ''} onChange={(e) => setSelectedRoom(e.target.value)} className="block w-full truncate bg-transparent text-sm font-medium outline-none">
              {rooms.map((r) => <option key={r.id} value={r.id} disabled={r.maxGuests < guests || avail?.[r.id] === 0}>{r.name}{avail?.[r.id] === 0 ? ` — ${t('book.soldOut')}` : r.maxGuests < guests ? ` — ${t('book.tooManyGuests')}` : ''}</option>)}
            </select>
          </label>
        </div>
        {open === 'dates' && (
          <DateRangePicker className="absolute left-0 right-0 top-full mt-2 sm:left-auto sm:right-0" checkIn={checkIn} checkOut={checkOut}
            onChange={(v) => { setCheckIn(v.checkIn); setCheckOut(v.checkOut); }} onClose={() => setOpen(null)} />
        )}
        {open === 'guests' && (
          <GuestPicker className="absolute left-0 right-0 top-full mt-2" adults={adults} children={children} max={Math.max(property.maxGuests, 1)}
            onChange={(v) => { setAdults(v.adults); setChildren(v.children); }} onClose={() => setOpen(null)} />
        )}
      </div>

      {soldOut && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-center text-sm font-medium text-red-700">{t('book.roomSoldOut')}</p>}
      <button
        onClick={reserve}
        disabled={!bookable || !rooms.length || soldOut}
        className="mt-4 w-full rounded-xl bg-brand-accent py-3.5 font-semibold text-white transition hover:brightness-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {t(property.booking?.instantBook === false ? 'book.requestToBook' : 'propertyPage.reserve')}
      </button>
      <p className="mt-2 text-center text-xs text-gray-500">{!bookable ? t('book.previewOnly') : t(online ? 'book.payOnlineNext' : 'book.payAtPropertyNote')}</p>

      {nights > 0 && (
        <dl className="mt-5 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-gray-600 underline">{formatMoney(price)} × {t('propertyPage.nights', { count: nights })}</dt><dd>{formatMoney(total)}</dd></div>
          <div className="flex justify-between"><dt className="text-gray-600">{t('propertyPage.bookingFee')}</dt><dd className="font-semibold text-green-700">{formatMoney(0)}</dd></div>
          <div className="flex justify-between border-t border-gray-200 pt-3 text-base font-bold"><dt>{t('propertyPage.total')}</dt><dd>{formatMoney(total)}</dd></div>
        </dl>
      )}
      <Modal open={!!switchTo} onClose={() => setSwitchTo(null)} title={t('book.switchTitle')}>
        <p className="text-sm text-gray-600">{t('book.switchText', { email: user?.email })}</p>
        <p className="mt-2 text-sm text-gray-600">{t('book.switchKeep')}</p>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={async () => { const from = switchTo; setSwitchTo(null); await logout(); navigate('/login', { state: { from } }); }}
            className="rounded-xl border border-ink px-4 py-2.5 text-sm font-semibold hover:bg-gray-50">{t('book.switchLogin')}</button>
          <button type="button" onClick={async () => { const from = switchTo; setSwitchTo(null); await logout(); navigate('/signup?type=guest', { state: { from } }); }}
            className="rounded-xl bg-brand-accent px-4 py-2.5 text-sm font-semibold text-white hover:brightness-95">{t('book.switchSignup')}</button>
        </div>
      </Modal>
    </div>
  );
}

export default function PropertyPage() {
  const { slug } = useParams();
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage === 'en' ? 'en' : 'it';
  const toast = useToast();
  const [data, setData] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [gallery, setGallery] = useState(false);
  const [allAmenities, setAllAmenities] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setData(null);
    setNotFound(false);
    publicApi.property(slug).then((d) => { setData(d); setSelectedRoom(d.rooms[0]?.id || null); }).catch(() => setNotFound(true));
  }, [slug]);

  useEffect(() => { if (data) document.title = `${data.property.name} — Domia`; return () => { document.title = 'Domia — Book direct, stay local'; }; }, [data]);

  const mapsUrl = useMemo(() => {
    const a = data?.property.address;
    return a ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([a.line1, a.city, a.postalCode, 'Italia'].filter(Boolean).join(', '))}` : null;
  }, [data]);

  if (notFound) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100 text-gray-400"><Building2 className="h-8 w-8" /></span>
        <h1 className="mt-6 font-display text-3xl font-semibold">{t('propertyPage.notFound')}</h1>
        <p className="mt-2 text-gray-600">{t('propertyPage.notFoundText')}</p>
        <Link to="/search" className="mt-6 inline-block rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white">{t('propertyPage.browse')}</Link>
      </div>
    );
  }
  if (!data) return <PageLoader />;

  const { property: p, rooms, preview, storefront: sf } = data;
  const typeLabel = (p.subcategory || p.category)?.name?.[lng];
  const desc = p.description || '';
  const longDesc = desc.length > 420;

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: p.name, url: window.location.href });
      else { await navigator.clipboard.writeText(window.location.href); toast(t('dashboard.copied'), 'success'); }
    } catch { /* user cancelled */ }
  };

  const rules = [
    { key: 'childrenAllowed', Icon: Baby },
    { key: 'petsAllowed', Icon: PawPrint },
    { key: 'smokingAllowed', Icon: Cigarette },
    { key: 'partiesAllowed', Icon: PartyPopper },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6 lg:px-8">
      {preview && (
        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <Eye className="h-5 w-5 shrink-0" /> {t('propertyPage.previewBanner')}
        </div>
      )}

      {sf?.live && (
        <nav className="mb-4 flex items-center gap-2 text-sm text-gray-500" aria-label="breadcrumb">
          <Link to={`/s/${sf.slug}`} className="inline-flex items-center gap-2 font-semibold text-ink hover:underline">
            <StorefrontAvatar sf={sf} className="h-6 w-6 text-[10px]" ring="ring-1 ring-gray-200" /> {sf.name}
          </Link>
          <span>/</span>
          <span className="truncate">{p.name}</span>
        </nav>
      )}

      {/* Title */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold sm:text-4xl">{p.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {p.rating?.average > 0
              ? <span className="flex items-center gap-1 font-semibold"><Star className="h-4 w-4 fill-current" /> {p.rating.average.toFixed(2)} · <span className="underline">{t('propertyPage.reviews', { count: p.rating.count })}</span></span>
              : <span className="rounded-md bg-brand-light px-2 py-0.5 text-xs font-bold text-brand">{t('stay.new')}</span>}
            {p.starRating > 0 && <span className="flex">{Array.from({ length: p.starRating }, (_, i) => <Star key={i} className="h-3.5 w-3.5 fill-sun text-sun" />)}</span>}
            <a href="#location" className="flex items-center gap-1 font-medium underline"><MapPin className="h-4 w-4" />{[p.city, p.region].filter(Boolean).join(', ')}</a>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={share} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold underline hover:bg-gray-100"><Share2 className="h-4 w-4" /> {t('propertyPage.share')}</button>
          <button onClick={() => setSaved((s) => !s)} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold underline hover:bg-gray-100">
            <Heart className={`h-4 w-4 ${saved ? 'fill-brand-accent text-brand-accent' : ''}`} /> {t('propertyPage.save')}
          </button>
        </div>
      </div>

      <PhotoGrid photos={p.photos} name={p.name} onShowAll={() => setGallery(true)} />

      <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          {/* Overview */}
          <Section>
            <h2 className="text-2xl font-semibold">{typeLabel ? t('propertyPage.typeIn', { type: typeLabel, city: p.city }) : p.city}</h2>
            <p className="mt-1 text-gray-600">
              {t('propertyPage.upTo', { count: p.maxGuests })} · {t('propertyPage.roomTypes', { count: rooms.length })}
              {p.languages?.length > 0 && <> · <Languages className="inline h-4 w-4" /> {p.languages.map((l) => t(`languages.${l}`)).join(', ')}</>}
            </p>
            {p.themeNames?.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {p.themeNames.map((th) => {
                  const Icon = categoryIcon(th.icon);
                  return <span key={th.slug} className="inline-flex items-center gap-2 rounded-full border border-gray-200 px-3 py-1.5 text-sm"><Icon className="h-4 w-4 text-brand" />{th.name[lng]}</span>;
                })}
              </div>
            )}
            {sf ? (
              <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-gray-200 p-4 sm:flex-row sm:items-center">
                <Link to={`/s/${sf.slug}`} className="flex min-w-0 flex-1 items-center gap-4">
                  <StorefrontAvatar sf={sf} className="h-14 w-14 text-lg" ring="ring-1 ring-gray-200" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-semibold">{t('propertyPage.hostedBy', { name: sf.name })} <BadgeCheck className="h-4 w-4 shrink-0 text-brand" /></p>
                    <p className="truncate text-sm text-gray-500">{sf.tagline || `@${sf.slug}`}</p>
                    <p className="text-xs text-gray-500">{t('propertyPage.hostSince', { date: formatDate(p.hostSince, { month: 'long', year: 'numeric' }) })} · {t('propertyPage.bookDirect')}</p>
                  </div>
                </Link>
                {sf.live && (
                  <Link to={`/s/${sf.slug}`} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-ink px-4 py-2 text-sm font-semibold transition hover:bg-ink hover:text-white">
                    <Store className="h-4 w-4" /> {t('sf.visit')}
                  </Link>
                )}
              </div>
            ) : (
              <div className="mt-6 flex items-center gap-4 rounded-2xl border border-gray-200 p-4">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand font-display text-lg font-semibold text-white">{p.name[0]}</span>
                <div>
                  <p className="font-semibold">{t('propertyPage.hostedBy', { name: p.name })}</p>
                  <p className="text-sm text-gray-500">{t('propertyPage.hostSince', { date: formatDate(p.hostSince, { month: 'long', year: 'numeric' }) })} · {t('propertyPage.bookDirect')}</p>
                </div>
              </div>
            )}
          </Section>

          {desc && (
            <Section title={t('propertyPage.about')}>
              {p.tagline && <p className="mb-3 font-medium">{p.tagline}</p>}
              <p className="whitespace-pre-line leading-relaxed text-gray-700">{longDesc && !expanded ? `${desc.slice(0, 420)}…` : desc}</p>
              {longDesc && <button onClick={() => setExpanded((e) => !e)} className="mt-3 font-semibold underline">{t(expanded ? 'propertyPage.showLess' : 'propertyPage.showMore')}</button>}
            </Section>
          )}

          {p.amenities?.length > 0 && (
            <Section title={t('propertyPage.offers')}>
              <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                {p.amenities.slice(0, 10).map((a) => {
                  const Icon = amenityIcon(a);
                  return <li key={a} className="flex items-center gap-3 text-gray-700"><Icon className="h-5 w-5 text-gray-600" />{t(`amenities.${a}`)}</li>;
                })}
              </ul>
              {p.amenities.length > 10 && (
                <button onClick={() => setAllAmenities(true)} className="mt-6 rounded-xl border border-ink px-5 py-2.5 text-sm font-semibold hover:bg-gray-50">
                  {t('propertyPage.allAmenities', { count: p.amenities.length })}
                </button>
              )}
            </Section>
          )}

          <Section title={t('propertyPage.rooms')} id="rooms">
            {rooms.length === 0 ? <p className="text-gray-500">{t('propertyPage.noRooms')}</p> : (
              <ul className="space-y-4">
                {rooms.map((r) => {
                  const active = selectedRoom === r.id;
                  const savePct = r.compareAtPrice > r.basePrice ? Math.round((1 - r.basePrice / r.compareAtPrice) * 100) : 0;
                  return (
                    <li key={r.id} className={`flex flex-col gap-4 rounded-2xl border-2 p-4 transition sm:flex-row ${active ? 'border-brand bg-brand-light/40' : 'border-gray-200'}`}>
                      {r.photos[0] && <img src={r.photos[0]} alt={r.name} className="h-32 w-full rounded-xl object-cover sm:w-44" loading="lazy" />}
                      <div className="flex-1">
                        <p className="text-xs font-semibold uppercase tracking-wide text-brand-accent">{t(`roomTypes.${r.type}`)}</p>
                        <h3 className="text-lg font-semibold">{r.name}</h3>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
                          <span className="flex items-center gap-1.5"><Users className="h-4 w-4" /> {t('rooms.guestsN', { count: r.maxGuests })}</span>
                          <span className="flex items-center gap-1.5"><BedDouble className="h-4 w-4" /> {r.beds.map((b) => `${b.count}× ${t(`bedTypes.${b.type}`)}`).join(', ')}</span>
                          {r.sizeSqm ? <span className="flex items-center gap-1.5"><Ruler className="h-4 w-4" /> {r.sizeSqm} m²</span> : null}
                        </div>
                        {r.description && <p className="mt-2 line-clamp-2 text-sm text-gray-600">{r.description}</p>}
                        {r.amenities?.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                            {r.amenities.slice(0, 6).map((a) => { const Icon = amenityIcon(a); return <span key={a} className="inline-flex items-center gap-1 text-xs text-gray-600"><Icon className="h-3.5 w-3.5" />{t(`amenities.${a}`)}</span>; })}
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-row items-center justify-between gap-3 sm:w-36 sm:flex-col sm:items-end sm:justify-center sm:text-right">
                        <div>
                          {savePct > 0 && <p className="text-xs font-bold text-green-700">−{savePct}%</p>}
                          {r.compareAtPrice > r.basePrice && <p className="text-sm text-gray-400 line-through">{formatMoney(r.compareAtPrice)}</p>}
                          <p className="text-xl font-bold">{formatMoney(r.basePrice)}</p>
                          <p className="text-xs text-gray-500">{t('stay.perNight')}</p>
                        </div>
                        <button onClick={() => setSelectedRoom(r.id)}
                          className={`rounded-xl px-4 py-2 text-sm font-semibold ${active ? 'bg-brand text-white' : 'border border-gray-300 hover:border-ink'}`}>
                          {active ? <span className="inline-flex items-center gap-1"><Check className="h-4 w-4" /> {t('propertyPage.selected')}</span> : t('propertyPage.select')}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>

          <Section title={t('propertyPage.policies')}>
            <div className="grid gap-6 sm:grid-cols-3">
              <div className="flex gap-3"><Clock className="mt-0.5 h-5 w-5 text-gray-600" /><div><p className="font-semibold">{t('propertyPage.checkIn')}</p><p className="text-sm text-gray-600">{p.checkIn?.from} – {p.checkIn?.until}</p></div></div>
              <div className="flex gap-3"><Clock className="mt-0.5 h-5 w-5 text-gray-600" /><div><p className="font-semibold">{t('propertyPage.checkOut')}</p><p className="text-sm text-gray-600">{t('propertyPage.until', { time: p.checkOut?.until })}</p></div></div>
              <div className="flex gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 text-gray-600" /><div><p className="font-semibold">{t(`cancellation.${p.policies?.cancellation || 'moderate'}.name`)}</p><p className="text-sm text-gray-600">{t(`cancellation.${p.policies?.cancellation || 'moderate'}.text`)}</p></div></div>
            </div>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {rules.map(({ key, Icon }) => {
                const ok = p.policies?.[key];
                return (
                  <li key={key} className="flex items-center gap-3 text-sm">
                    <Icon className="h-5 w-5 text-gray-500" />
                    <span className="flex-1">{t(`property.policies.${key}`)}</span>
                    {ok ? <Check className="h-4 w-4 text-green-600" /> : <X className="h-4 w-4 text-red-500" />}
                  </li>
                );
              })}
            </ul>
            {p.houseRules && (
              <div className="mt-6 rounded-2xl bg-sand p-4">
                <p className="mb-1 flex items-center gap-2 font-semibold"><Info className="h-4 w-4" /> {t('property.policies.houseRules')}</p>
                <p className="whitespace-pre-line text-sm text-gray-700">{p.houseRules}</p>
              </div>
            )}
          </Section>

          <Section title={t('propertyPage.location')} id="location">
            <p className="flex items-start gap-2 text-gray-700"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
              {[p.address?.line1, [p.address?.postalCode, p.city].filter(Boolean).join(' '), p.region, 'Italia'].filter(Boolean).join(', ')}
            </p>
            {mapsUrl && (
              <a href={mapsUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
                {t('propertyPage.openMaps')} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            {(p.contact?.phone || p.contact?.email || p.contact?.website) && (
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                {p.contact.phone && <a href={`tel:${p.contact.phone}`} className="flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-3 text-sm hover:border-ink"><Phone className="h-4 w-4" />{p.contact.phone}</a>}
                {p.contact.email && <a href={`mailto:${p.contact.email}`} className="flex items-center gap-2 truncate rounded-xl border border-gray-200 px-4 py-3 text-sm hover:border-ink"><Mail className="h-4 w-4 shrink-0" /><span className="truncate">{p.contact.email}</span></a>}
                {p.contact.website && <a href={p.contact.website} target="_blank" rel="noreferrer noopener" className="flex items-center gap-2 truncate rounded-xl border border-gray-200 px-4 py-3 text-sm hover:border-ink"><Globe className="h-4 w-4 shrink-0" /><span className="truncate">{p.contact.website.replace(/^https?:\/\//, '')}</span></a>}
              </div>
            )}
          </Section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:h-fit">
          <BookingCard property={p} rooms={rooms} selectedRoom={selectedRoom} setSelectedRoom={setSelectedRoom} slug={slug} />
          <p className="mt-4 flex items-center justify-center gap-2 text-sm text-gray-500"><ShieldCheck className="h-4 w-4 text-brand" /> {t('propertyPage.bestPrice')}</p>
        </aside>
      </div>

      <Modal size="lg" open={gallery} onClose={() => setGallery(false)} title={t('propertyPage.photos', { name: p.name })}>
        <div className="max-h-[75vh] space-y-3 overflow-y-auto">
          {p.photos.map((ph) => <img key={ph.url} src={ph.url} alt={ph.caption || p.name} className="w-full rounded-xl" loading="lazy" />)}
        </div>
      </Modal>
      <Modal size="lg" open={allAmenities} onClose={() => setAllAmenities(false)} title={t('propertyPage.offers')}>
        <ul className="grid max-h-[65vh] gap-4 overflow-y-auto sm:grid-cols-2">
          {p.amenities.map((a) => { const Icon = amenityIcon(a); return <li key={a} className="flex items-center gap-3"><Icon className="h-5 w-5 text-gray-600" />{t(`amenities.${a}`)}</li>; })}
        </ul>
      </Modal>
    </div>
  );
}
