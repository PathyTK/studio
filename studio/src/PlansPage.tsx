import { useState } from 'react';
import { ApiError, Plan, User, requestPlan } from './auth';

interface Props {
  user: User | null;
  premiumLimit: number;
  demo: boolean;
  onBack: () => void;
  onSignUp: (reason: string) => void;
  onOwnKey: () => void;
}

const PLANS: { id: Plan; name: string; tagline: string; features: string[] }[] = [
  { id: 'free', name: 'Free', tagline: 'Use the studio and save your work.',
    features: ['View and annotate slides', 'Upload your own slides', 'Save your slides and annotations to your account', 'No AI credits included', 'Ask AI with your own Claude API key'] },
  { id: 'premium', name: 'Premium', tagline: 'AI credits included, for regular use.',
    features: ['Everything in Free', 'AI_LIMIT AI messages a month', 'AI by Claude, from Anthropic', 'No API key needed'] },
  { id: 'ultra', name: 'Ultra', tagline: 'Unlimited AI.',
    features: ['Everything in Free', 'Unlimited AI messages', 'AI by Claude, from Anthropic', 'No API key needed'] },
];

/** The plans, side by side. Paid plans are activated by the team: choosing one emails them the request. */
export default function PlansPage({ user, premiumLimit, demo, onBack, onSignUp, onOwnKey }: Props) {
  const current: Plan = user?.plan ?? 'free';
  const [sending, setSending] = useState<Plan | null>(null);
  const [sent, setSent] = useState<Plan | null>(null);
  const [error, setError] = useState<{ plan: Plan; message: string } | null>(null);

  const choose = async (plan: Exclude<Plan, 'free'>) => {
    if (!user) return onSignUp('Sign up first, then choose your plan.');
    setSending(plan); setError(null);
    try { await requestPlan(plan); setSent(plan); }
    catch (e) { setError({ plan, message: (e as ApiError).message }); }
    finally { setSending(null); }
  };

  return (
    <div className="settings-page">
      <div className="settings-wrap plans-wrap">
        <button className="link back" onClick={onBack}>← Back to slides</button>
        <h1>Plans</h1>
        <p className="settings-lead muted">
          The studio is free. For Ask AI, add your own Claude API key on any plan, or choose Premium or Ultra and the AI is included.
        </p>
        <div className="plans">
          {PLANS.map(p => {
            const mine = user && current === p.id;
            return (
              <section key={p.id} className={`plan-card ${p.id} ${mine ? 'current' : ''}`} aria-labelledby={`plan-${p.id}`}>
                <div className="plan-top">
                  <h2 id={`plan-${p.id}`}>{p.name}</h2>
                  {mine && <span className="plan-tag">Your plan</span>}
                </div>
                <p className="muted">{p.tagline}</p>
                <ul>
                  {p.features.map(f => (
                    <li key={f} className={f.startsWith('No AI') ? 'no' : ''}>{f.replace('AI_LIMIT', String(premiumLimit))}</li>
                  ))}
                </ul>
                <div className="plan-action">
                  {p.id === 'free'
                    ? (mine ? <button onClick={onOwnKey}>Add my API key</button>
                      : !user && !demo ? <button onClick={() => onSignUp('Create your free account.')}>Sign up free</button> : null)
                    : sent === p.id
                      ? <p className="plan-sent" role="status"><strong>Request sent.</strong> We will get back to you in less than 24 hours{user ? ` at ${user.email}` : ''}.</p>
                      : mine ? null
                      : <button className="primary" disabled={demo || sending !== null} onClick={() => choose(p.id as Exclude<Plan, 'free'>)}>
                          {sending === p.id ? 'Sending…' : `Request ${p.name}`}
                        </button>}
                  {error?.plan === p.id && <p className="err" role="alert">{error.message}</p>}
                </div>
              </section>
            );
          })}
        </div>
        <p className="muted plans-note">
          Choosing Premium or Ultra sends your request to the Pathy team. We will get back to you in less than 24 hours.
        </p>
      </div>
    </div>
  );
}
