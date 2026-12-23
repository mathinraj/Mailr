import { makeSessionCookie, safeEqual } from '../../lib/auth.js';

export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });

  const expected = process.env.ADMIN_PASSWORD ?? '';
  const password = String(req.body?.password ?? '');
  // Refuse outright if no password is configured, so an empty input can't match.
  if (!expected || !safeEqual(password, expected)) {
    return res.status(401).json({ error: 'wrong password' });
  }

  res.setHeader('Set-Cookie', makeSessionCookie());
  return res.status(200).json({ ok: true });
}
