import { img } from '../../../utils/format';
import { STAYS } from './showcase';

// API listing → StayCard shape
export function toCard(p, lng, t) {
  return {
    slug: p.slug,
    name: p.name,
    city: p.city,
    region: p.region,
    cover: p.cover,
    rating: p.rating?.average || 0,
    priceFrom: p.priceFrom,
    compareAtFrom: p.compareAtFrom,
    typeLabel: (p.subcategory || p.category)?.name?.[lng],
    tags: (p.amenities || []).slice(0, 2).map((a) => t(`amenities.${a}`)),
  };
}

// Demo listings shown on the landing page only while no real property is live yet.
export function demoCards(t, theme) {
  return STAYS.filter((s) => !theme || s.category.includes(theme)).map((s) => ({
    slug: s.slug,
    name: s.name,
    city: s.city,
    region: s.region,
    cover: img(s.image, 600),
    rating: s.rating,
    priceFrom: s.price,
    compareAtFrom: s.otaPrice,
    tags: s.tags.map((tag) => t(`stay.tags.${tag}`)),
    topHost: s.superhost,
    href: `/search?where=${encodeURIComponent(s.city)}`,
  }));
}
