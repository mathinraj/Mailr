import { createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'mailr_admin';
const TTL_MS = 12 * 60 * 60 * 1000;
const secret = () => process.env.ADMIN_PASSWORD ?? '';

// Hash both sides first so timingSafeEqual gets equal-length inputs.
export function safeEqual(a, b) {
  const h = (v) => createHmac('sha256', 'cmp').update(String(v)).digest();
  return timingSafeEqual(h(a), h(b));
}

const sign = (value) => createHmac('sha256', secret()).update(value).digest('hex');

export function makeSessionCookie() {
  const exp = String(Date.now() + TTL_MS);
  return `${COOKIE}=${exp}.${sign(exp)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${TTL_MS / 1000}`;
}

export function isAdmin(req) {
  if (!secret()) return false;
  const match = (req.headers.cookie ?? '').match(new RegExp(`${COOKIE}=([^;]+)`));
  if (!match) return false;
  const [exp, sig] = match[1].split('.');
  return Number(exp) > Date.now() && safeEqual(sig, sign(exp));
}
