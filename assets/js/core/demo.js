// Deterministic sample data for the demo shop: customers with their own visit
// rhythm, lapses, and win-back / birthday / friend messages with a control group.
import { DAY, WINBACK_FACTOR, MARKETING_GAP_DAYS, inControlGroup } from './logic.js';

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ['Ananya', 'Rohan', 'Priya', 'Arjun', 'Meera', 'Karthik', 'Sneha', 'Vikram', 'Divya', 'Rahul', 'Lakshmi', 'Siddharth', 'Neha', 'Aditya', 'Kavya', 'Harsha', 'Pooja', 'Varun', 'Ishita', 'Nikhil', 'Sanjana', 'Rajesh', 'Deepika', 'Akash', 'Swathi', 'Teja', 'Bhavana', 'Manoj', 'Keerthi', 'Pranav', 'Farah', 'Imran', 'Zoya', 'Daniel', 'Maria', 'Sara', 'Leo', 'Nina', 'Omar', 'Aisha', 'Chen', 'Yuki', 'Ravi', 'Sita', 'Gautam', 'Tanvi', 'Kiran', 'Asha', 'Vivek', 'Nandini', 'Abhinav', 'Charvi', 'Dev', 'Esha', 'Faisal', 'Gita', 'Hari', 'Ira', 'Jay', 'Kriti'];
const LAST = 'ABCDGHIJKLMNPRSTVY';
export const STAFF = ['Sana', 'Ravi', 'Meghna', 'Tom'];

export function generateDemo(shop, now, { count = 240, seed = 11, receipt = 320, rhythm = 7 } = {}) {
  const R = mulberry32(seed);
  const logn = () => Math.exp((R() + R() + R() - 1.5) * 0.45);
  const customers = [];
  const messages = [];
  const locs = (shop.locations || [{ id: 0 }]).length;

  for (let i = 0; i < count; i++) {
    const id = 'd' + i.toString(36);
    const control = inControlGroup(id);
    const myRhythm = rhythm * (0.45 + R() * 2.4);
    const joinedAt = now - (10 + R() * 210) * DAY;
    const home = R() < 0.62 ? 0 : Math.floor(R() * locs);
    const visits = [];
    const lapse = 0.08 + R() * 0.1;
    let t = joinedAt;
    let lastMsg = 0;
    const visit = (at, extra = {}) => visits.push({ at, amount: Math.round(receipt * logn()), loc: R() < 0.86 ? home : Math.floor(R() * locs), source: R() < 0.72 ? 'station' : 'team', staff: Math.floor(R() * STAFF.length), ...extra });

    while (t < now) {
      visit(t);
      let gap = myRhythm * (0.65 + R() * 0.7);
      let churn = false;
      if (R() < lapse) { gap *= 2.4 + R() * 4; churn = R() < 0.22; }
      if (visits.length >= 3 && gap > myRhythm * WINBACK_FACTOR) {
        const at = t + (myRhythm * WINBACK_FACTOR + 1) * DAY;
        if (at < now && at - lastMsg >= MARKETING_GAP_DAYS * DAY) {
          lastMsg = at;
          const m = { kind: 'winback', customerId: id, at, control, returnedAt: null, revenue: 0 };
          if (R() < (control ? 0.12 : 0.4)) {
            const back = at + (0.5 + R() * 9) * DAY;
            if (back < now) { m.returnedAt = back; gap = (back - t) / DAY; churn = false; }
          }
          messages.push(m);
        }
      }
      if (churn) break;
      t += gap * DAY;
    }

    const bm = 1 + Math.floor(R() * 12);
    const bd = 1 + Math.floor(R() * 28);
    const birthday = `${String(bm).padStart(2, '0')}-${String(bd).padStart(2, '0')}`;
    // Birthday treats inside the data window
    for (const y of [new Date(now).getUTCFullYear() - 1, new Date(now).getUTCFullYear()]) {
      const at = Date.UTC(y, bm - 1, bd, 3, 30);
      if (at > joinedAt && at < now && R() < 0.8) {
        const m = { kind: 'birthday', customerId: id, at, control, returnedAt: null, revenue: 0 };
        if (R() < (control ? 0.1 : 0.32)) {
          const back = at + R() * 6 * DAY;
          if (back < now) { m.returnedAt = back; visit(back); }
        }
        messages.push(m);
      }
    }

    visits.sort((a, b) => a.at - b.at);
    // revenue of each message = amount of the visit it brought back
    for (const m of messages) {
      if (m.customerId === id && m.returnedAt) {
        const v = visits.find((x) => Math.abs(x.at - m.returnedAt) < DAY / 2) || visits.find((x) => x.at >= m.returnedAt);
        if (v) { v.broughtBy = m.kind; m.revenue = v.amount; }
      }
    }
    const referrer = i > 10 && R() < 0.12 ? 'd' + Math.floor(R() * i).toString(36) : null;
    if (referrer && visits[0]) {
      visits[0].broughtBy = 'friend';
      messages.push({ kind: 'friend', customerId: id, at: visits[0].at - DAY, control: false, returnedAt: visits[0].at, revenue: visits[0].amount });
    }
    const total = visits.length + (shop.welcome || 0);
    customers.push({
      id, name: `${FIRST[(i * 7 + 3) % FIRST.length]} ${LAST[(i * 5) % LAST.length]}.`, birthday, home, joinedAt, visits, control, referrer,
      contact: R() < 0.5 ? `+91 9${String(Math.floor(R() * 1e9)).padStart(9, '0')}` : '',
      card: { stamps: total % shop.stamps, cardNo: 1 + Math.floor(total / shop.stamps) },
      rewards: Math.floor(total / shop.stamps), lastMarketingAt: lastMsg || null, demo: true,
    });
  }
  return { customers, messages };
}
