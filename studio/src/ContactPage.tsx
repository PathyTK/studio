import { FormEvent, useState } from 'react';
import { User, sendContact } from './auth';

interface Props { user: User | null; demo: boolean; initialSubject?: string; onBack: () => void }

const MAX_SUBJECT = 200;
const MAX_MESSAGE = 5000;

/** Contact form: the server emails the message to the Pathy team. */
export default function ContactPage({ user, demo, initialSubject = '', onBack }: Props) {
  const [subject, setSubject] = useState(initialSubject);
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      await sendContact({ subject, message, ...(!user && email.trim() ? { email: email.trim() } : {}) });
      setSent(true); setSubject(''); setMessage('');
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <div className="settings-page">
      <div className="settings-wrap">
        <button className="link back" onClick={onBack}>← Back to slides</button>
        <h1>Get in touch</h1>
        {sent ? (
          <div className="contact-sent" role="status">
            <p className="settings-lead"><strong>Thank you. Your message was sent.</strong></p>
            <p className="muted">{user ? `We will reply to ${user.email}.` : email.trim() ? `We will reply to ${email.trim()}.` : 'You did not leave an email address, so we cannot reply.'}</p>
            <div className="settings-actions">
              <button className="primary" onClick={onBack}>Back to slides</button>
              <button onClick={() => setSent(false)}>Send another message</button>
            </div>
          </div>
        ) : (<>
          <p className="settings-lead muted">Questions, feedback, or interested in Ask AI? Write to the Pathy team.</p>
          <form className="line-form" onSubmit={submit}>
            {user
              ? <p className="muted">We will reply to <strong>{user.email}</strong>.</p>
              : <label><span>Your email <small>Optional, so we can reply</small></span>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" maxLength={320} />
                </label>}
            <label><span>Subject</span>
              <input required value={subject} onChange={e => setSubject(e.target.value)} maxLength={MAX_SUBJECT} />
            </label>
            <label><span>Message</span>
              <textarea required value={message} onChange={e => setMessage(e.target.value)} maxLength={MAX_MESSAGE} rows={5} placeholder="Write your message…" />
              <small className="char-count">{message.length.toLocaleString('en-US')} / {MAX_MESSAGE.toLocaleString('en-US')}</small>
            </label>
            {error && <p className="err" role="alert">{error}</p>}
            {demo && <p className="muted">The contact form does not work in demo mode.</p>}
            <div className="settings-actions">
              <button className="primary big" disabled={busy || demo}>{busy ? 'Sending…' : 'Send message'}</button>
            </div>
          </form>
        </>)}
      </div>
    </div>
  );
}
