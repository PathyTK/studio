import { useEffect, useRef } from 'react';

interface Props { onPlans: () => void; onOwnKey: () => void; onContact: () => void; onClose: () => void }

/** Ask AI needs the user's own Claude API key or a paid plan: this pop-up offers both, plus the contact page. */
export default function AskAiDialog({ onPlans, onOwnKey, onContact, onClose }: Props) {
  const btn = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    btn.current?.focus();
    const h = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, []);

  return (
    <div className="modal-backdrop" onPointerDown={e => e.target === e.currentTarget && onClose()}>
      <div className="modal notice-dialog" role="dialog" aria-modal="true" aria-labelledby="ask-ai-title" aria-describedby="ask-ai-msg">
        <button className="modal-close" aria-label="Close" onClick={onClose}>×</button>
        <div className="notice-icon" aria-hidden>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /><path d="M19 3v4M17 5h4M5 17v4M3 19h4" /></svg>
        </div>
        <h2 id="ask-ai-title">Ask AI</h2>
        <p id="ask-ai-msg">Ask AI needs your own Claude API key, or a Premium or Ultra plan.</p>
        <button ref={btn} className="primary wide" onClick={onPlans}>See plans</button>
        <button className="wide" onClick={onOwnKey}>Use my API key</button>
        <button className="wide" onClick={onContact}>Contact us</button>
      </div>
    </div>
  );
}
