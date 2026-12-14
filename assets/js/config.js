// digtialcards.online product settings. Prices are placeholders: change them here.

export const BRAND = {
  name: 'digtialcards.online',
  tagline: 'Stamp cards that bring people back',
  repo: 'https://github.com/blackdevil-55/inkloop',
};

// The wordmark: the name with its web ending in the accent colour.
export const BRAND_HTML = 'digtialcards<span class="tld">.online</span>';

export const CURRENCIES = {
  INR: { symbol: '₹', locale: 'en-IN', label: 'INR · Indian rupee' },
  USD: { symbol: '$', locale: 'en-US', label: 'USD · US dollar' },
  EUR: { symbol: '€', locale: 'de-DE', label: 'EUR · Euro' },
  GBP: { symbol: '£', locale: 'en-GB', label: 'GBP · British pound' },
};

export const YEARLY_DISCOUNT = 0.2;

export const PLANS = [
  {
    id: 'solo', name: 'Solo', blurb: 'Replace the paper card.',
    monthly: { INR: 999, USD: 15, EUR: 15, GBP: 13 },
    features: ['1 location, 2 team logins', 'Up to 300 active customers', 'Card, stamp and signup designer',
      'Stamp station and team scanner', 'Stamp and reward notifications', 'Halfway bonus', 'Spin-the-wheel prizes and the bottle-spin table game', 'Last 30 days of stats'],
  },
  {
    id: 'growth', name: 'Growth', blurb: 'Regulars on autopilot.', recommended: true,
    monthly: { INR: 1999, USD: 35, EUR: 32, GBP: 28 },
    features: ['Everything in Solo', 'Unlimited customers and logins', 'Win-back autopilot', 'Birthdays and review requests',
      'Bring a friend, double-stamp hours', 'Campaigns with a writer and calendar', 'Results against a control group',
      'Session passes and Bronze-to-Diamond membership levels', 'No digtialcards.online branding, own domain'],
  },
  {
    id: 'chain', name: 'Chain', blurb: 'One card across every branch.',
    monthly: { INR: 5999, USD: 99, EUR: 95, GBP: 82 },
    included: 5,
    extra: {
      INR: [{ upTo: 10, price: 799 }, { upTo: 25, price: 599 }, { upTo: Infinity, price: 399 }],
      USD: [{ upTo: 10, price: 12 }, { upTo: 25, price: 9 }, { upTo: Infinity, price: 6 }],
      EUR: [{ upTo: 10, price: 12 }, { upTo: 25, price: 9 }, { upTo: Infinity, price: 6 }],
      GBP: [{ upTo: 10, price: 10 }, { upTo: 25, price: 8 }, { upTo: Infinity, price: 5 }],
    },
    features: ['Everything in Growth', '5 locations included', 'Stamps count in every location', 'Stats and campaigns per location',
      'Manager accounts', 'Team leaderboard', 'Personal onboarding'],
  },
];

// Industry templates: a ready card, reward and rhythm for each kind of shop.
export const INDUSTRIES = [
  { id: 'cafe', name: 'Café', symbol: 'cup', color: '#3B2416', ink: '#B4532A', stamps: 10, reward: 'Free coffee', halfway: 'Free cookie', cooldownH: 3, rhythm: 7, receipt: { INR: 320, USD: 7, EUR: 6, GBP: 5 } },
  { id: 'barber', name: 'Barber', symbol: 'scissors', color: '#1E2A3A', ink: '#C0392B', stamps: 8, reward: 'Free haircut', halfway: 'Free beard trim', cooldownH: 24, rhythm: 28, receipt: { INR: 450, USD: 35, EUR: 32, GBP: 28 } },
  { id: 'salon', name: 'Beauty', symbol: 'sparkle', color: '#4A1F3D', ink: '#D9467A', stamps: 8, reward: 'Free manicure', halfway: 'Free hand massage', cooldownH: 24, rhythm: 30, receipt: { INR: 900, USD: 45, EUR: 40, GBP: 35 } },
  { id: 'gym', name: 'Fitness & yoga', symbol: 'bolt', color: '#14342B', ink: '#2F9E6E', stamps: 12, reward: 'Free class', halfway: 'Free smoothie', cooldownH: 12, rhythm: 4, receipt: { INR: 300, USD: 15, EUR: 14, GBP: 12 } },
  { id: 'bakery', name: 'Bakery', symbol: 'heart', color: '#5A3A1A', ink: '#D98B2B', stamps: 10, reward: 'Free loaf', halfway: 'Free pastry', cooldownH: 6, rhythm: 6, receipt: { INR: 250, USD: 9, EUR: 8, GBP: 7 } },
  { id: 'carwash', name: 'Car wash', symbol: 'drop', color: '#0F3550', ink: '#2B8CD9', stamps: 8, reward: 'Free wash', halfway: 'Free air freshener', cooldownH: 24, rhythm: 14, receipt: { INR: 500, USD: 18, EUR: 16, GBP: 14 } },
  { id: 'pets', name: 'Pet grooming', symbol: 'paw', color: '#2E2A4F', ink: '#7B61D9', stamps: 6, reward: 'Free bath', halfway: 'Free treats', cooldownH: 24, rhythm: 35, receipt: { INR: 1200, USD: 55, EUR: 50, GBP: 45 } },
  { id: 'restaurant', name: 'Restaurant', symbol: 'star', color: '#3A1414', ink: '#E0662B', stamps: 8, reward: 'Free dessert', halfway: 'Free drink', cooldownH: 6, rhythm: 12, receipt: { INR: 700, USD: 28, EUR: 25, GBP: 22 } },
];

// Membership levels: customers move up by visits. Owners can rename them and change the perks.
export const VIP_LEVELS = [
  { name: 'Bronze', min: 0, perk: '', color: '#B0793F' },
  { name: 'Silver', min: 10, perk: '5% off every visit', color: '#8E99A8' },
  { name: 'Gold', min: 25, perk: '10% off every visit', color: '#D4A72C' },
  { name: 'Platinum', min: 50, perk: '15% off every visit', color: '#6B7A99' },
  { name: 'Diamond', min: 100, perk: '20% off every visit', color: '#3FA7C9' },
];
// What an older version saved as its default levels; such shops get the new five.
export const VIP_LEVELS_V1 = [
  { name: 'Bronze', min: 0, perk: '', color: '#B0793F' },
  { name: 'Silver', min: 10, perk: '5% off every visit', color: '#8E99A8' },
  { name: 'Gold', min: 25, perk: '10% off every visit', color: '#D4A72C' },
];
export const METAL_NAMES = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'];
export const METAL_COLORS = ['#B0793F', '#8E99A8', '#D4A72C', '#6B7A99', '#3FA7C9'];

// Spin the wheel: one spin per stamped visit. Slice sizes on the wheel equal their chances.
export const WHEEL_VALID_HOURS = [3, 24, 168, 336, 720];
export const WHEEL_MAX_SLICES = 8;
export function defaultWheel(industryId) {
  const t = industry(industryId);
  return {
    on: true, valid: 168,
    slices: [
      { label: '5% off', weight: 40 },
      { label: '10% off', weight: 30 },
      { label: '15% off', weight: 15 },
      { label: t.halfway, weight: 10 },
      { label: '20% off', weight: 5 },
    ],
  };
}

export function defaultPrograms(industryId) {
  return {
    vip: { on: true, levels: VIP_LEVELS.map((l) => ({ ...l })) },
    pass: { on: false, size: 10, price: 0, name: '10-visit pass' },
    streak: { on: false, weeks: 3, bonus: 1 },
    games: { wheel: defaultWheel(industryId), bottle: { on: true } },
  };
}

// A shop saved by an earlier version: add the games, and move untouched default levels to Bronze…Diamond.
// Changes the shop in place and returns it.
export function upgradeShop(shop) {
  if (!shop) return shop;
  const P = shop.programs || (shop.programs = defaultPrograms(shop.industry));
  if (!P.games) P.games = { wheel: defaultWheel(shop.industry), bottle: { on: true } };
  if (P.vip && JSON.stringify(P.vip.levels) === JSON.stringify(VIP_LEVELS_V1)) P.vip.levels = VIP_LEVELS.map((l) => ({ ...l }));
  return shop;
}

export const DEFAULT_REWARD_STUDIO = {
  finish: 'gold', effect: 'confetti', finale: 'flip', ticket: 'holo',
  headline: 'You did it, {name}!', message: '{visits} visits. Your {reward} is on us.',
  intensity: 'normal', sound: true, bg: 'dark',
};

export function industry(id) {
  return INDUSTRIES.find((i) => i.id === id) || INDUSTRIES[0];
}

// A full shop configuration built from an industry template.
export function shopFromIndustry(id, name) {
  const t = industry(id);
  return {
    name: name || 'My shop', industry: t.id, color: t.color, logo: '', banner: '',
    stamps: t.stamps, reward: t.reward,
    stampShows: 'symbol', symbol: t.symbol, initials: initialsOf(name || 'My shop'),
    shape: 'round', style: 'inked', ink: t.ink, lastSlot: 'gift',
    halfway: { on: true, at: Math.floor(t.stamps / 2), gift: t.halfway },
    welcome: 1, thankYou: 1, cooldownH: t.cooldownH,
    perVisit: { mode: 'visit', amount: 0 },
    ask: { name: true, birthday: true, contact: 'none' },
    page: {
      headline: 'Get your stamp card', text: `Collect a stamp every visit. ${t.stamps} stamps: ${t.reward}.`,
      hours: '', address: '', instagram: '', cover: '',
    },
    branding: true,
    studio: { ...DEFAULT_REWARD_STUDIO },
    programs: defaultPrograms(t.id),
  };
}

export function initialsOf(name) {
  return String(name).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase().slice(0, 3);
}
