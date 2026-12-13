// Offline campaign writer: turns one sentence into a short Wallet-style message.
// It works without a server; an LLM can replace it in the backend phase.

const EMOJI = { cafe: '☕', barber: '✂️', salon: '💅', gym: '💪', bakery: '🥐', carwash: '🚗', pets: '🐾', restaurant: '🍽️' };

const INTENTS = [
  { id: 'winback', re: /\b(away|miss|lapsed|lost|haven'?t|not (been|seen|come)|come back|weeks?|days?|inactive|overdue)\b/i, audience: 'at risk',
    lines: ['Long time no see, {name}! {bonus} We’d love to have you back {e}', 'We miss you at {shop}, {name}. {bonus} See you soon {e}', '{name}, your card misses you! {bonus} Drop by this week {e}'] },
  { id: 'birthday', re: /\b(birthday|b-?day)\b/i, audience: 'birthday this week',
    lines: ['Happy birthday, {name}! 🎉 A birthday stamp is waiting at {shop}.', 'It’s your day, {name}! 🎂 {bonus} Come celebrate at {shop}.'] },
  { id: 'rain', re: /\b(rain|rainy|monsoon|wet)\b/i, audience: 'everyone nearby',
    lines: ['Rainy day? {shop} is warm and dry {e} {bonus}', 'Rain outside, cosy inside. {bonus} See you at {shop} {e}'] },
  { id: 'heat', re: /\b(hot|heat|summer|sunny|sun)\b/i, audience: 'everyone nearby',
    lines: ['Hot one today! Cool off at {shop} {e} {bonus}', 'Sunshine and {shop}: perfect match. {bonus}'] },
  { id: 'cold', re: /\b(cold|winter|chilly)\b/i, audience: 'everyone nearby',
    lines: ['Chilly out there, {name}. Warm up at {shop} {e} {bonus}'] },
  { id: 'quiet', re: /\b(quiet|slow|empty|afternoon|happy hour|double|off-?peak)\b/i, audience: 'regulars',
    lines: ['Double stamps {when} at {shop}! {e}', 'Every visit counts twice {when}. See you at {shop} {e}'] },
  { id: 'new', re: /\b(new|launch|menu|try|introduc|fresh)\b/i, audience: 'regulars',
    lines: ['Something new at {shop}! Come try it {when} {e} {bonus}', '{name}, we just added something you’ll like. {bonus} {e}'] },
  { id: 'festival', re: /\b(diwali|christmas|eid|holi|new year|valentine|sankranti|onam|pongal|festival|holiday|navratri|ramadan)\b/i, audience: 'everyone',
    lines: ['Happy {festival} from {shop}! {bonus} {e}', '{festival} treats are here at {shop}. {bonus} {e}'] },
  { id: 'friend', re: /\b(friend|refer|bring)\b/i, audience: 'regulars',
    lines: ['Bring a friend to {shop}: you both get a bonus stamp on their first visit {e}', 'Share your card link with a friend. First visit = a stamp for both of you {e}'] },
  { id: 'review', re: /\b(review|google|rating|stars)\b/i, audience: 'after the 3rd visit',
    lines: ['Enjoying {shop}, {name}? A quick review helps us a lot ⭐ Thank you!'] },
];

const GENERIC = { id: 'visit', audience: 'regulars', lines: ['{name}, {shop} has a little something for you this week. {bonus} {e}'] };

export function detectIntent(prompt) {
  return INTENTS.find((i) => i.re.test(prompt)) || GENERIC;
}

export function writeMessage(prompt, { shop, bonus = 1, variant = 0, name = '{name}' } = {}) {
  const intent = detectIntent(prompt || '');
  const lines = intent.lines;
  const fest = (prompt.match(INTENTS.find((i) => i.id === 'festival').re) || [''])[0];
  const when = (prompt.match(/\b(today|tomorrow|this week(end)?|on (mon|tues|wednes|thurs|fri|satur|sun)day|(mon|tues|wednes|thurs|fri|satur|sun)day( afternoon| evening)?)\b/i) || ['this week'])[0];
  const bonusText = bonus >= 2 ? `${bonus} bonus stamps on your next visit.` : bonus === 1 ? 'A bonus stamp is waiting.' : '';
  const text = lines[variant % lines.length]
    .replace(/\{shop\}/g, shop.name)
    .replace(/\{name\}/g, name)
    .replace(/\{bonus\}/g, bonusText)
    .replace(/\{when\}/g, when.toLowerCase())
    .replace(/\{festival\}/g, fest ? fest[0].toUpperCase() + fest.slice(1).toLowerCase() : 'holidays')
    .replace(/\{e\}/g, EMOJI[shop.industry] || '✨')
    .replace(/\s+/g, ' ')
    .trim();
  return { text, intent: intent.id, audience: intent.audience, variants: lines.length };
}

// Ready-made ideas for a campaign calendar.
export const CALENDAR = [
  { month: 0, title: 'New year, new card', prompt: 'New year: welcome back everyone with a bonus stamp' },
  { month: 0, title: 'Sankranti / Pongal', prompt: 'Sankranti festival treat with a bonus stamp' },
  { month: 1, title: 'Bring your valentine', prompt: 'Valentine week: bring a friend' },
  { month: 2, title: 'Holi colours', prompt: 'Holi festival double stamps this weekend' },
  { month: 3, title: 'Summer starts', prompt: 'Hot summer days: cool off with a bonus stamp' },
  { month: 5, title: 'Monsoon is here', prompt: 'Rainy day invite with a bonus stamp' },
  { month: 7, title: 'Quiet afternoons', prompt: 'Double stamps on quiet afternoons this week' },
  { month: 9, title: 'Navratri nights', prompt: 'Navratri festival bonus stamp' },
  { month: 10, title: 'Diwali treats', prompt: 'Diwali festival treats with 2 bonus stamps' },
  { month: 11, title: 'Year-end thank you', prompt: 'Christmas and new year thank you with a bonus stamp' },
];
