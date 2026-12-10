// DEMO DATA for the landing page until real properties exist (Steps 3–4).
// Replace with GET /api/public/properties once owners publish their pages.
// Prices in EUR cents per night. otaPrice = typical price on OTAs (incl. commission markup).

export const CATEGORIES = [
  { id: 'seaside', icon: 'Waves' },
  { id: 'countryside', icon: 'Wheat' },
  { id: 'historic', icon: 'Landmark' },
  { id: 'mountains', icon: 'Mountain' },
  { id: 'islands', icon: 'TreePalm' },
  { id: 'vineyards', icon: 'Grape' },
  { id: 'lakes', icon: 'Sailboat' },
  { id: 'petFriendly', icon: 'PawPrint' },
];

export const STAYS = [
  {
    slug: 'casa-del-mare', name: 'Casa del Mare', city: 'Cagliari', region: 'Sardegna',
    category: ['seaside', 'islands'], rating: 4.96, reviews: 128, price: 11800, otaPrice: 13900,
    image: '1566073771259-6a8506099945', tags: ['seaView', 'breakfast'], superhost: true,
  },
  {
    slug: 'agriturismo-le-querce', name: 'Agriturismo Le Querce', city: 'Montepulciano', region: 'Toscana',
    category: ['countryside', 'vineyards', 'pet-friendly'], rating: 4.91, reviews: 214, price: 9500, otaPrice: 11200,
    image: '1600596542815-ffad4c1539a9', tags: ['pool', 'breakfast'], superhost: true,
  },
  {
    slug: 'palazzo-lumi', name: 'Palazzo Lumi', city: 'Roma', region: 'Lazio',
    category: ['historic'], rating: 4.88, reviews: 342, price: 14500, otaPrice: 17000,
    image: '1582719508461-905c673771fd', tags: ['cityCentre', 'aircon'],
  },
  {
    slug: 'baita-dolomiti', name: 'Baita Dolomiti', city: 'Cortina d’Ampezzo', region: 'Veneto',
    category: ['mountains', 'pet-friendly'], rating: 4.97, reviews: 87, price: 16500, otaPrice: 19400,
    image: '1600585154340-be6161a56a0c', tags: ['fireplace', 'mountainView'], superhost: true,
  },
  {
    slug: 'villa-limoni', name: 'Villa dei Limoni', city: 'Positano', region: 'Campania',
    category: ['seaside'], rating: 4.93, reviews: 176, price: 21000, otaPrice: 24500,
    image: '1613490493576-7fde63acd811', tags: ['seaView', 'pool'],
  },
  {
    slug: 'locanda-sul-lago', name: 'Locanda sul Lago', city: 'Bellagio', region: 'Lombardia',
    category: ['lakes', 'historic'], rating: 4.85, reviews: 98, price: 12800, otaPrice: 14900,
    image: '1571896349842-33c89424de2d', tags: ['lakeView', 'breakfast'],
  },
  {
    slug: 'masseria-ulivi', name: 'Masseria degli Ulivi', city: 'Ostuni', region: 'Puglia',
    category: ['countryside', 'pet-friendly'], rating: 4.94, reviews: 151, price: 10900, otaPrice: 12800,
    image: '1512917774080-9991f1c4c750', tags: ['pool', 'parking'], superhost: true,
  },
  {
    slug: 'ca-dei-dogi', name: 'Ca’ dei Dogi', city: 'Venezia', region: 'Veneto',
    category: ['historic'], rating: 4.87, reviews: 263, price: 15900, otaPrice: 18600,
    image: '1505693416388-ac5ce068fe85', tags: ['cityCentre', 'breakfast'],
  },
];

export const DESTINATIONS = [
  { id: 'cinqueTerre', query: 'Liguria', image: '1534445867742-43195f401b6c', stays: 48 },
  { id: 'rome', query: 'Roma', image: '1529260830199-42c24126f198', stays: 126 },
  { id: 'venice', query: 'Venezia', image: '1523906834658-6e24ef2386f9', stays: 73 },
];

// Home hero slideshow (crossfades every few seconds)
export const HERO_SLIDES = [
  { image: '1516483638261-f4dbaf036963', place: 'Manarola, Cinque Terre', position: 'center 35%' },
  { image: '1518098268026-4e89f1a2cd8e', place: 'Val d’Orcia, Toscana', position: 'center 60%' },
  { image: '1612698093158-e07ac200d44e', place: 'Costiera Amalfitana', position: 'center 45%' },
  { image: '1520175480921-4edfa2983e0f', place: 'Canal Grande, Venezia', position: 'center 50%' },
];
export const AUTH_IMAGES = {
  guest: '1534113414509-0eec2bfb493f',
  owner: '1600596542815-ffad4c1539a9',
};
