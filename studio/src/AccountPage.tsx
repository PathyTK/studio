import { SlideEntry } from './api';
import { allSlidesWithAnnotations, loadAnnotations } from './storage';
import type { User } from './auth';

interface Props { user: User; slides: SlideEntry[]; onBack: () => void; onSignOut: () => void; onContact: () => void }

const plural = (n: number, word: string) => `${word}${n === 1 ? '' : 's'}`;

/** Account overview, laid out as a settings page: profile, usage, plan and session. */
export default function AccountPage({ user, slides, onBack, onSignOut, onContact }: Props) {
  const mine = slides.filter(s => s.scope === 'mine');
  const annotated = allSlidesWithAnnotations();
  const annotations = annotated.reduce((n, p) => n + loadAnnotations(p).length, 0);
  const display = user.name || user.email;

  return (
    <div className="settings-page">
      <div className="settings-wrap">
        <button className="link back" onClick={onBack}>← Back to slides</button>
        <div className="settings-head">
          <span className="avatar big">{display[0].toUpperCase()}</span>
          <div>
            <h1>{display}</h1>
            {user.name && <p className="muted">{user.email}</p>}
          </div>
        </div>
        <p className="settings-lead muted">Your slides and annotations are saved to this account.</p>

        <section className="settings-section">
          <div><h3>Profile</h3><p className="muted">How you appear in Pathy.</p></div>
          <dl className="settings-lines">
            {user.name && <div><dt>Name</dt><dd>{user.name}</dd></div>}
            <div><dt>Email</dt><dd>{user.email}</dd></div>
          </dl>
        </section>

        <section className="settings-section">
          <div><h3>Usage</h3><p className="muted">Kept in your account.</p></div>
          <div className="settings-numbers">
            <div><strong>{mine.length}</strong><span>{plural(mine.length, 'Your slide')}</span></div>
            <div><strong>{annotated.length}</strong><span>{plural(annotated.length, 'Annotated slide')}</span></div>
            <div><strong>{annotations}</strong><span>{plural(annotations, 'Annotation')}</span></div>
          </div>
        </section>

        <section className="settings-section">
          <div><h3>Plan</h3><p className="muted">Ask AI needs a subscription.</p></div>
          <div className="settings-row"><span className="plan-tag">Free</span><button onClick={onContact}>Contact us</button></div>
        </section>

        <section className="settings-section">
          <div><h3>Session</h3></div>
          <div className="settings-row"><span className="muted">Signed in on this browser</span><button className="danger" onClick={onSignOut}>Sign out</button></div>
        </section>
      </div>
    </div>
  );
}
