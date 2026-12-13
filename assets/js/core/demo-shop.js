// The public demo shop used on the website and in the app's demo mode.
// Its secret is public on purpose: it only signs codes for this demo card.
import { shopFromIndustry } from '../config.js';

export const DEMO_SECRET = 'ADzOosMucpFo86KMvIxlW4XQrEshFCGZxe131F2DKwA';

export const DEMO_SHOP = {
  ...shopFromIndustry('cafe', 'Marigold Café'),
  id: 'demo-marigold',
  color: '#2B1D14',
  ink: '#C4572B',
  initials: 'MC',
  cooldownH: 0,
  halfway: { on: true, at: 5, gift: 'Free cookie' },
  page: {
    headline: 'Get your stamp card',
    text: 'One stamp every visit. Ten stamps and your coffee is on us.',
    hours: 'Every day 8:00–21:00',
    address: 'Road No. 12, Banjara Hills, Hyderabad',
    instagram: '@marigold.cafe',
    cover: '',
  },
  locations: [
    { id: 0, name: 'Banjara Hills', lat: 17.4126, lng: 78.4392 },
    { id: 1, name: 'Jubilee Hills', lat: 17.4325, lng: 78.4071 },
    { id: 2, name: 'Gachibowli', lat: 17.4401, lng: 78.3489 },
  ],
  currency: 'INR',
};
