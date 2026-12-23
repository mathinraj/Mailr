// Drop-in sender for any site or app. Copy this file into the project.
// Set `app` to the site's ID from the table (e.g. 'touchlock-web').
const FEEDBACK_URL = 'https://mailrio.vercel.app/api/feedback';

export async function sendFeedback({ app, type = 'feedback', message, email = '' }) {
  const res = await fetch(FEEDBACK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ app, type, message, email, website: '' }), // website = honeypot, keep empty
  });
  if (!res.ok) throw new Error(`Feedback failed (${res.status})`);
  return res.json();
}
