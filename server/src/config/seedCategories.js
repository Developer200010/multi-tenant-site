import Category from '../models/Category.js';
import logger from '../utils/logger.js';

// Default taxonomy, inserted on first boot. Super admin can edit everything afterwards.
const TYPES = [
  {
    slug: 'hotels', it: 'Hotel', en: 'Hotels', icon: 'Hotel',
    children: [
      ['hotel', 'Hotel', 'Hotel', 'Hotel'],
      ['boutique-hotel', 'Boutique hotel', 'Boutique hotel', 'Gem'],
      ['resort', 'Resort', 'Resort', 'TreePalm'],
      ['hostel', 'Ostello', 'Hostel', 'BedDouble'],
    ],
  },
  {
    slug: 'bnb-guesthouses', it: 'B&B e affittacamere', en: 'B&Bs & guesthouses', icon: 'Coffee',
    children: [
      ['bed-and-breakfast', 'Bed & Breakfast', 'Bed & Breakfast', 'Coffee'],
      ['guesthouse', 'Affittacamere', 'Guesthouse', 'DoorOpen'],
      ['agriturismo', 'Agriturismo', 'Farm stay (Agriturismo)', 'Wheat'],
    ],
  },
  {
    slug: 'homes', it: 'Case e appartamenti', en: 'Homes & apartments', icon: 'Home',
    children: [
      ['apartment', 'Appartamento', 'Apartment', 'Building'],
      ['holiday-home', 'Casa vacanze', 'Holiday home', 'Home'],
      ['villa', 'Villa', 'Villa', 'Castle'],
      ['chalet', 'Chalet', 'Chalet', 'Mountain'],
    ],
  },
  {
    slug: 'unique-stays', it: 'Soggiorni unici', en: 'Unique stays', icon: 'Sparkles',
    children: [
      ['masseria', 'Masseria', 'Masseria', 'Landmark'],
      ['trullo', 'Trullo', 'Trullo', 'Tent'],
      ['historic-residence', 'Dimora storica', 'Historic residence', 'Castle'],
    ],
  },
];

const THEMES = [
  ['seaside', 'Mare', 'Seaside', 'Waves'],
  ['countryside', 'Campagna', 'Countryside', 'Wheat'],
  ['historic', 'Borghi e città d’arte', 'Historic towns', 'Landmark'],
  ['mountains', 'Montagna', 'Mountains', 'Mountain'],
  ['islands', 'Isole', 'Islands', 'TreePalm'],
  ['vineyards', 'Vigneti', 'Vineyards', 'Grape'],
  ['lakes', 'Laghi', 'Lakes', 'Sailboat'],
  ['pet-friendly', 'Animali ammessi', 'Pet friendly', 'PawPrint'],
];

export async function ensureDefaultCategories() {
  if (await Category.exists({})) return;

  for (const [i, type] of TYPES.entries()) {
    const parent = await Category.create({
      group: 'type', slug: type.slug, name: { it: type.it, en: type.en }, icon: type.icon, sortOrder: i,
    });
    await Category.insertMany(type.children.map(([slug, it, en, icon], j) => ({
      group: 'type', parentId: parent._id, slug, name: { it, en }, icon, sortOrder: j,
    })));
  }
  await Category.insertMany(THEMES.map(([slug, it, en, icon], i) => ({
    group: 'theme', slug, name: { it, en }, icon, sortOrder: i,
  })));
  logger.info('Seeded default categories');
}
