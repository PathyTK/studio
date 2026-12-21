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
    <div className="account-page">
      <div className="account-card contact-card">
        <button className="link back" onClick={onBack}>← Back to slides</button>
        <h2>Contact us</h2>
        {sent ? (
          <div className="contact-sent" role="status">
            <p><strong>Thank you. Your message was sent.</strong></p>
            <p className="muted">{user ? `We will reply to ${user.email}.` : email.trim() ? `We will reply to ${email.trim()}.` : 'You did not leave an email address, so we cannot reply.'}</p>
            <div className="row">
              <button className="primary" onClick={onBack}>Back to slides</button>
              <button onClick={() => setSent(false)}>Send another message</button>
            </div>
          </div>
        ) : (
          <form className="page-form" onSubmit={submit}>
            <p className="muted">Questions, feedback or ideas? Send a message to the Pathy team.</p>
            {user
              ? <p className="muted">We will reply to <strong>{user.email}</strong>.</p>
              : <label><span>Your email <small>(optional, so we can reply)</small></span>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" maxLength={320} />
                </label>}
            <label>Subject
              <input required value={subject} onChange={e => setSubject(e.target.value)} maxLength={MAX_SUBJECT} />
            </label>
            <label>Message
              <textarea required value={message} onChange={e => setMessage(e.target.value)} maxLength={MAX_MESSAGE} rows={8} />
              <small className="char-count">{message.length.toLocaleString('en-US')} / {MAX_MESSAGE.toLocaleString('en-US')}</small>
            </label>
            {error && <p className="err" role="alert">{error}</p>}
            {demo && <p className="muted">The contact form does not work in demo mode.</p>}
            <button className="primary wide" disabled={busy || demo}>{busy ? 'Sending…' : 'Send message'}</button>
          </form>
        )}
      </div>
    </div>
  );
}
