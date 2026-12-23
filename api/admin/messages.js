import { isAdmin } from '../../lib/auth.js';

const SUBJECT = /^\[(bug|feature|feedback|report)\]/;
const DAYS_30 = 30 * 24 * 60 * 60 * 1000;
const headers = () => ({ Authorization: `Bearer ${process.env.RESEND_API_KEY}` });

export default async function handler(req, res) {
  if (!isAdmin(req)) return res.status(401).json({ error: 'login required' });

  const list = await fetch('https://api.resend.com/emails', { headers: headers() });
  if (!list.ok) return res.status(502).json({ error: 'could not load emails' });

  const { data = [] } = await list.json();
  const since = Date.now() - DAYS_30;
  const recent = data
    .filter((e) => SUBJECT.test(e.subject ?? '') && new Date(e.created_at) >= since)
    .slice(0, 50);

  // The list call returns subjects only; the body needs one detail call per email.
  const items = await Promise.all(
    recent.map(async (e) => {
      const r = await fetch(`https://api.resend.com/emails/${e.id}`, { headers: headers() });
      const d = r.ok ? await r.json() : {};
      return { id: e.id, created_at: e.created_at, subject: e.subject, text: d.text ?? '' };
    }),
  );

  return res.status(200).json({ items });
}
