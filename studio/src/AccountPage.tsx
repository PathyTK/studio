import { FormEvent, useEffect, useRef, useState } from 'react';
import { SlideEntry } from './api';
import { allSlidesWithAnnotations, loadAnnotations } from './storage';
import { AiStatus, ApiError, fetchAiStatus, removeAiKey, saveAiKey } from './auth';
import type { User } from './auth';

interface Props {
  user: User; slides: SlideEntry[]; demo: boolean;
  focusAiKey: boolean; // came from "Use my API key": scroll to the key field
  onBack: () => void; onSignOut: () => void; onPlans: () => void;
}

const PLAN_NAMES = { free: 'Free', premium: 'Premium', ultra: 'Ultra' } as const;

const plural = (n: number, word: string) => `${word}${n === 1 ? '' : 's'}`;

/** Account overview, laid out as a settings page: profile, usage, plan and session. */
export default function AccountPage({ user, slides, demo, focusAiKey, onBack, onSignOut, onPlans }: Props) {
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [aiError, setAiError] = useState('');
  useEffect(() => { if (!demo) fetchAiStatus().then(setAi).catch(e => setAiError((e as ApiError).message)); }, [demo]);
  const plan = ai?.plan ?? user.plan ?? 'free';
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
          <div><h3>Plan</h3><p className="muted">{plan === 'free' ? 'No AI credits included.' : 'AI included.'}</p></div>
          <div>
            <div className="settings-row"><span className="plan-tag">{PLAN_NAMES[plan]}</span><button onClick={onPlans}>See plans</button></div>
            {ai && plan === 'premium' && <p className="muted plan-usage">{ai.usedThisMonth} of {ai.premiumMonthlyLimit} AI messages used this month</p>}
            {plan === 'ultra' && <p className="muted plan-usage">Unlimited AI messages</p>}
          </div>
        </section>

        <ApiKeySection ai={ai} error={aiError} focus={focusAiKey} onChange={setAi} />

        <section className="settings-section">
          <div><h3>Session</h3></div>
          <div className="settings-row"><span className="muted">Signed in on this browser</span><button className="danger" onClick={onSignOut}>Sign out</button></div>
        </section>
      </div>
    </div>
  );
}

/** The user's own Claude API key: Ask AI runs on it first, and Anthropic bills their account. */
function ApiKeySection({ ai, error, focus, onChange }: { ai: AiStatus | null; error: string; focus: boolean; onChange: (s: AiStatus) => void }) {
  const [editing, setEditing] = useState(false);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const box = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const saved = ai?.ownKey;
  const showForm = !saved || editing;
  useEffect(() => {
    if (focus && ai) { box.current?.scrollIntoView({ block: 'center' }); input.current?.focus(); }
  }, [focus, ai]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!key.trim() || busy || !ai) return;
    setBusy(true); setMsg(null);
    try {
      const r = await saveAiKey(key.trim());
      onChange({ ...ai, ownKey: { hint: r.hint }, access: 'own_key' });
      setKey(''); setEditing(false); setMsg({ ok: true, text: 'Key saved. Ask AI now uses it.' });
    } catch (err) { setMsg({ ok: false, text: (err as ApiError).message }); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (!ai || busy) return;
    setBusy(true); setMsg(null);
    try {
      await removeAiKey();
      onChange({ ...ai, ownKey: null, access: ai.plan === 'free' ? null : 'plan' });
      setMsg({ ok: true, text: 'Key removed.' });
    } catch (err) { setMsg({ ok: false, text: (err as ApiError).message }); }
    finally { setBusy(false); }
  };

  return (
    <section className="settings-section" ref={box} id="api-key">
      <div><h3>Claude API key</h3><p className="muted">Use Ask AI with your own key, on any plan. Anthropic bills your account for each message.</p></div>
      <div>
        {error ? <p className="err">{error}</p>
          : !ai ? <p className="muted">Loading…</p>
          : !ai.ownKeysAvailable ? <p className="muted">Saving API keys is not available right now.</p>
          : (<>
            {saved && !editing && (
              <div className="settings-row">
                <span><code className="key-hint">sk-ant-…{saved.hint}</code> <span className="muted">saved</span></span>
                <span className="key-actions">
                  <button onClick={() => { setEditing(true); setMsg(null); setTimeout(() => input.current?.focus()); }} disabled={busy}>Replace</button>
                  <button className="danger" onClick={remove} disabled={busy}>Remove</button>
                </span>
              </div>
            )}
            {showForm && (
              <form className="line-form key-form" onSubmit={save}>
                <label>
                  <span>{saved ? 'New API key' : 'API key'}</span>
                  <input ref={input} type="password" autoComplete="off" spellCheck={false} placeholder="sk-ant-…" value={key} onChange={e => setKey(e.target.value)} />
                </label>
                <div className="settings-actions">
                  <button className="primary" disabled={busy || !key.trim()}>{busy ? 'Checking…' : 'Save key'}</button>
                  {editing && <button type="button" className="link" onClick={() => { setEditing(false); setKey(''); }}>Cancel</button>}
                </div>
              </form>
            )}
            {msg && <p className={msg.ok ? 'ok' : 'err'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
            <p className="muted key-help">
              Create a key in the <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">Anthropic Console</a>.
              We check it with Anthropic, store it encrypted, and never show it again.
              {ai.plan !== 'free' && ' When a key is saved, Ask AI uses it instead of your plan.'}
            </p>
          </>)}
      </div>
    </section>
  );
}
