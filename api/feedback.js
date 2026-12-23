import { applyCors } from '../lib/cors.js';

const TYPES = ['bug', 'feature', 'feedback', 'report'];

export default async function handler(req, res) {
  applyCors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });

  const body = req.body ?? {};
  if (body.website) return res.status(204).end(); // honeypot: bots fill hidden field

  const type = TYPES.includes(body.type) ? body.type : 'feedback';
  const message = String(body.message ?? '').trim();
  // Drop malformed addresses instead of failing the send; Resend rejects bad reply_to values.
  const rawEmail = String(body.email ?? '').trim().slice(0, 200);
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : '';
  // Strip newlines so the value can't inject extra headers into the subject.
  const app = String(body.app ?? 'unknown').replace(/[\r\n]/g, '').slice(0, 50);

  if (!message || message.length > 5000) {
    return res.status(400).json({ error: 'message required (max 5000 chars)' });
  }

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'Mailr <onboarding@resend.dev>',
      to: process.env.FEEDBACK_TO,
      reply_to: email || undefined,
      subject: `[${type}] ${app}`,
      text: `${message}\n\nFrom: ${email || 'Not provided'}\nApp: ${app}`,
    }),
  });

  if (!r.ok) {
    console.error('resend send failed', r.status, await r.text());
    return res.status(502).json({ error: 'send failed' });
  }
  console.log('feedback sent', type, app); // no message text in logs
  return res.status(200).json({ ok: true });
}
