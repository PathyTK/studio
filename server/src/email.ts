import type { Config } from './config.js';

export type EmailSender = (to: string | string[], subject: string, html: string, text: string, opts?: { replyTo?: string }) => Promise<void>;

/** Resend (https://resend.com) when RESEND_API_KEY is set. Without a key, dev mode prints emails to the log. */
export function makeEmailSender(cfg: Config): EmailSender {
  if (cfg.resendApiKey) {
    const key = cfg.resendApiKey;
    return async (to, subject, html, text, opts) => {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: cfg.emailFrom, to: [to].flat(), subject, html, text, ...(opts?.replyTo ? { reply_to: opts.replyTo } : {}) }),
      });
      if (!r.ok) throw new Error(`Resend rejected the email (${r.status}): ${(await r.text()).slice(0, 200)}`);
    };
  }
  if (!cfg.production) {
    return async (to, subject, _html, text, opts) => {
      console.log(`\n[dev email] To: ${[to].flat().join(', ')}${opts?.replyTo ? `\n[dev email] Reply-To: ${opts.replyTo}` : ''}\n[dev email] Subject: ${subject}\n${text}\n`);
    };
  }
  return async () => { throw new Error('RESEND_API_KEY is not configured'); };
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export function verificationEmail(link: string, name?: string | null) {
  const hi = name ? `Hi ${name},` : 'Hi,';
  return {
    subject: 'Confirm your email for Pathy Studio',
    text: `${hi}\n\nConfirm your email to activate your Pathy account and use the AI features:\n${link}\n\nThe link expires in 24 hours. If you didn't sign up, you can ignore this email.`,
    html: `<p>${esc(hi)}</p><p>Confirm your email to activate your Pathy account and use the AI features:</p>
<p><a href="${esc(link)}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#4282c9;color:#fff;text-decoration:none">Confirm my email</a></p>
<p style="color:#666;font-size:13px">Or paste this link into your browser:<br>${esc(link)}<br>It expires in 24 hours. If you didn't sign up, ignore this email.</p>`,
  };
}

/** A message from the contact form, for the Pathy team. A visitor can type any address, so the email says whether it was checked. */
export function contactEmail(subject: string, message: string, from: { email: string | null; name: string | null; account: boolean }) {
  const who = !from.email ? 'a visitor who left no email address'
    : from.account ? `${from.name ? `${from.name} <${from.email}>` : from.email} (signed-in account)`
    : `${from.email} (typed by the visitor, not checked)`;
  const footer = from.email ? 'Reply to this email to answer.' : 'There is no address to reply to.';
  return {
    subject: `[Pathy contact] ${subject}`,
    text: `From: ${who}\n\n${message}\n\n--\n${footer}`,
    html: `<p style="color:#666;font-size:13px">From: ${esc(who)}</p>
<div style="white-space:pre-wrap">${esc(message)}</div>
<p style="color:#666;font-size:13px">${esc(footer)}</p>`,
  };
}
