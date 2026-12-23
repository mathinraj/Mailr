import { isAdmin } from '../../lib/auth.js';

const SUBJECT = /^\[(bug|feature|feedback|report)\]\s*(.*)$/;
const DAYS_30 = 30 * 24 * 60 * 60 * 1000;
const headers = () => ({ Authorization: `Bearer ${process.env.RESEND_API_KEY}` });

// Resend sends "2026-04-03 22:13:42.674981+00", which Date can't parse as-is.
export function parseResendDate(s) {
  const iso = String(s ?? '')
    .replace(' ', 'T')
    .replace(/(\.\d{3})\d+/, '$1')
    .replace(/([+-]\d{2})$/, '$1:00');
  return new Date(iso).getTime();
}

// Body format written by api/feedback.js: message, blank line, From, App.
function parseBody(text = '') {
  const m = text.match(/^([\s\S]*)\n\nFrom: (.*)\nApp: (.*)$/);
  if (!m) return { message: text, from: '', app: '' };
  return { message: m[1], from: m[2] === 'Not provided' ? '' : m[2], app: m[3] };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'method not allowed' });
  if (!isAdmin(req)) return res.status(401).json({ error: 'login required' });

  const list = await fetch('https://api.resend.com/emails', { headers: headers() });
  if (!list.ok) {
    console.error('resend list failed', list.status, await list.text());
    return res.status(502).json({ error: `Resend returned ${list.status}. Check RESEND_API_KEY in Vercel logs.` });
  }

  const { data = [] } = await list.json();
  const since = Date.now() - DAYS_30;
  const recent = data
    .filter((e) => SUBJECT.test(e.subject ?? '') && parseResendDate(e.created_at) >= since)
    .slice(0, 100);

  // The list call returns subjects only; the body needs one detail call per email.
  const items = await Promise.all(
    recent.map(async (e) => {
      const r = await fetch(`https://api.resend.com/emails/${e.id}`, { headers: headers() });
      if (!r.ok) console.error('resend detail failed', e.id, r.status);
      const d = r.ok ? await r.json() : {};
      const [, type, subjectApp] = e.subject.match(SUBJECT);
      const body = parseBody(d.text ?? '');
      return {
        id: e.id,
        at: new Date(parseResendDate(e.created_at)).toISOString(),
        type,
        app: body.app || subjectApp,
        from: body.from,
        message: body.message,
      };
    }),
  );

  items.sort((a, b) => b.at.localeCompare(a.at));
  return res.status(200).json({ items });
}
