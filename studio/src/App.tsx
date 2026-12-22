import { useEffect, useRef, useState } from 'react';
import { DEMO, SlideEntry, SlideMetadata, isFsPath, listSlides, openSlide, setSlidesUser } from './api';
import { allSlidesWithAnnotations, onAnnotationsSaved } from './storage';
import { SyncState, onSyncState, signOutCleanup, startSync, stopSync } from './sync';
import { LONG_LINK, buildShareLink, consumeShareLink } from './share';
import Viewer from './Viewer';
import { Theme, applyTheme, initialTheme } from './theme';
import ThemeToggle from './ThemeToggle';
import UploadBox from './UploadBox';
import AuthPage from './AuthPage';
import AccountPage from './AccountPage';
import SlideTree from './SlideTree';
import ErrorDialog from './ErrorDialog';
import ContactPage from './ContactPage';
import AskAiDialog from './AskAiDialog';
import Loader from './Loader';
import { currentPath, slideSource } from './public-slides';
import { AiStatus, AuthConfig, User, fetchAiStatus, fetchConfig, fetchMe, logout, track } from './auth';
import PlansPage from './PlansPage';

type Page = 'studio' | 'account' | 'contact' | 'plans';
// The account, contact and plans pages have their own address (pathy.ai/account, …), so they can be linked to.
const PATHS: Record<Page, string> = { studio: '/', account: '/account', contact: '/contact', plans: '/plans' };
const pageFromUrl = (): Page => {
  const path = location.pathname.replace(/\/+$/, '');
  return path === PATHS.account ? 'account' : path === PATHS.contact ? 'contact' : path === PATHS.plans ? 'plans' : 'studio';
};

// Below these widths the slide list stops pushing the viewer aside: a drawer over it (tablet), a bottom sheet (phone).
const COMPACT = '(max-width: 1023px)', PHONE = '(max-width: 760px)';
const useMedia = (q: string) => {
  const [m, setM] = useState(() => matchMedia(q).matches);
  useEffect(() => { const l = matchMedia(q); const h = () => setM(l.matches); l.addEventListener('change', h); return () => l.removeEventListener('change', h); }, [q]);
  return m;
};
const storedSidebarOpen = () => { try { return localStorage.getItem('pathy.sidebar') !== 'closed'; } catch { return true; } };
// A link that opens a slide right away: on small screens, show that slide rather than the list.
const hasDeepLink = () => new URLSearchParams(location.search).has('open') || location.hash.startsWith('#share=');

/** Readable slide label: drops the file extension and tidies separators; the full name stays in the tooltip. */
const shortName = (name: string) => name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim() || name;

export default function App() {
  const [slides, setSlides] = useState<SlideEntry[]>([]);
  const [current, setCurrent] = useState<SlideMetadata | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem('pathy.collapsed') ?? '{}'); } catch { return {}; }
  });
  const compact = useMedia(COMPACT), phone = useMedia(PHONE);
  const [sidebarOpen, setSidebarOpen] = useState(() => matchMedia(COMPACT).matches ? !hasDeepLink() : storedSidebarOpen());
  const toggleSidebar = () => setSidebarOpen(o => {
    if (!matchMedia(COMPACT).matches) try { localStorage.setItem('pathy.sidebar', o ? 'closed' : 'open'); } catch { /* storage blocked */ }
    return !o;
  });
  // Crossing the breakpoint (rotating a tablet, resizing a window): small screens start with the list closed,
  // large ones get back the choice saved there.
  const firstMedia = useRef(true);
  useEffect(() => { if (firstMedia.current) { firstMedia.current = false; return; } setSidebarOpen(compact ? false : storedSidebarOpen()); }, [compact]);
  // Phone bottom sheet: swipe its header up to open, down to close; a tap toggles it.
  const swipe = useRef<{ y: number; swiped: boolean }>({ y: 0, swiped: false });
  const onSheetPointerDown = (e: React.PointerEvent) => { swipe.current = { y: e.clientY, swiped: false }; };
  const onSheetPointerUp = (e: React.PointerEvent) => {
    const dy = e.clientY - swipe.current.y;
    if (Math.abs(dy) < 30) return;
    swipe.current.swiped = true;
    setSidebarOpen(dy < 0);
  };
  const onSheetClick = () => { if (swipe.current.swiped) { swipe.current.swiped = false; return; } toggleSidebar(); };
  // Let the viewer re-measure its container after the bar slides in or out.
  useEffect(() => { window.dispatchEvent(new Event('resize')); }, [sidebarOpen]);
  const toggleSection = (scope: string) => setCollapsed(c => {
    const n = { ...c, [scope]: !c[scope] };
    try { localStorage.setItem('pathy.collapsed', JSON.stringify(n)); } catch { /* storage blocked */ }
    return n;
  });
  const [count, setCount] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [user, setUser] = useState<User | null>(null);
  const [page, setPage] = useState<Page>(pageFromUrl);
  const studioSearch = useRef(''); // the studio's query (e.g. ?open=…), put back when coming back to it
  /** Show a page and give it its address. `replace`: no new history entry (used after signing in). */
  const go = (p: Page, replace = false) => {
    if (page === 'studio') studioSearch.current = location.search;
    setPage(p);
    const url = PATHS[p] + (p === 'studio' ? studioSearch.current : '');
    if (location.pathname + location.search !== url) history[replace ? 'replaceState' : 'pushState'](null, '', url);
  };
  useEffect(() => {
    const onPop = () => setPage(pageFromUrl());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const [authCfg, setAuthCfg] = useState<AuthConfig | null>(null);
  const [authChecked, setAuthChecked] = useState(DEMO); // false until the server said who is signed in
  // What the sign-in page opens with: the tab, and why we ask (e.g. "keep your annotations").
  const [authIntent, setAuthIntent] = useState<{ mode: 'signin' | 'signup'; reason?: string }>({ mode: 'signin' });
  const openAuth = (mode: 'signin' | 'signup', reason?: string) => { setAuthIntent({ mode, reason }); go('account'); };
  const [contactSubject, setContactSubject] = useState(''); // filled in when the contact page is opened for a reason (Ask AI)
  const openContact = (subject = '') => { setContactSubject(subject); go('contact'); };
  const [focusAiKey, setFocusAiKey] = useState(false); // "Use my API key": the account page scrolls to the key field
  useEffect(() => { if (page !== 'account') setFocusAiKey(false); }, [page]);
  const openAiKey = () => { if (!user) return openAuth('signup', 'Sign up, then add your Claude API key.'); setFocusAiKey(true); go('account'); };
  /** Ask AI: open the panel when the user has a key or a paid plan; otherwise explain how to get AI. */
  const askAi = async (): Promise<AiStatus | null> => {
    if (user) {
      try { const s = await fetchAiStatus(); if (s.access) return s; }
      catch { /* show the options instead */ }
    }
    track('askai_open'); setAskAiOpen(true);
    return null;
  };
  const [askAiOpen, setAskAiOpen] = useState(false); // the Ask AI pop-up: how to get AI
  const [sync, setSync] = useState<SyncState>('idle');
  useEffect(() => onSyncState(setSync), []);
  useEffect(() => applyTheme(theme), [theme]);

  // Accounts live on the pathy-api service. Demo mode has no backend, so no sign-in there.
  useEffect(() => {
    if (DEMO) return;
    fetchConfig().then(setAuthCfg).catch(() => setAuthCfg(null));
    fetchMe().then(setUser).catch(() => setUser(null)).finally(() => setAuthChecked(true));
    const q = new URLSearchParams(location.search);
    if (q.has('verified') || q.has('verify_error')) {
      if (q.has('verified')) { flash('Email confirmed. You are signed in.'); fetchMe().then(setUser).catch(() => {}); }
      else setError('That confirmation link is invalid or has expired. Sign in to get a new one.');
      q.delete('verified'); q.delete('verify_error');
      history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : ''));
    }
  }, []);

  // Signed in: save annotations to the account and restore what it already has (also uploads anything drawn before signing up).
  useEffect(() => {
    if (!user) { stopSync(); return; }
    startSync()
      .then(r => { setReloadKey(k => k + 1); if (r.pulled) flash(`Restored your annotations on ${r.pulled} slide${r.pulled === 1 ? '' : 's'}`); })
      .catch(() => setError('Could not sync your annotations. They are still saved in this browser.'));
  }, [user?.id]);

  // Anonymous users: say once, on their first annotation, that nothing is saved beyond this browser.
  useEffect(() => onAnnotationsSaved(() => {
    if (user) return;
    try { if (sessionStorage.getItem('pathy:local-hint') === '1') return; sessionStorage.setItem('pathy:local-hint', '1'); } catch { /* ignore */ }
    flash(DEMO ? 'Annotations stay in this browser tab only.' : 'Annotations are saved only in this browser. Create your Pathy account to keep them.');
  }), [user]);

  // Until the first list arrives, the sidebar shows a loader (not "No slides found"): a sleeping slide server takes a few seconds.
  const [listed, setListed] = useState(false);
  const refresh = () => listSlides().then(setSlides).catch(e => setError(e.message)).finally(() => setListed(true));
  // Whoever is signed in decides which fs-slides folder is read and written; re-list when that changes.
  useEffect(() => {
    setSlidesUser(user);
    setCurrent(c => (c && isFsPath(c.path) ? null : c)); // an open private/guest slide belongs to the previous identity
    refresh();
  }, [user?.id]);
  useEffect(() => {
    (async () => {
      let target = new URLSearchParams(location.search).get('open'); // deep link: ?open=public/Case 01.svs
      try {
        const shared = await consumeShareLink(); // annotations from a share link land in this session
        if (shared.found) { target = shared.open ?? target; setReloadKey(k => k + 1); flash('Shared session loaded'); }
      } catch { setError('This share link is damaged or incomplete.'); }
      if (target) open(target);
    })();
  }, []);

  const onUploaded = async (path: string) => {
    await refresh();
    open(path);
  };

  // Anonymous annotations vanish with the tab: warn before leaving. Signed-in users have them saved in their account.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (!user && allSlidesWithAnnotations().length) { e.preventDefault(); e.returnValue = ''; }
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [user]);

  const opening = useRef(0); // the latest open(): an older, slower one must not replace it, or reopen a slide after going home
  const open = async (requested: string) => {
    const path = currentPath(requested); // an old link to a public slide that was moved
    if (matchMedia(COMPACT).matches) setSidebarOpen(false); // small screens: get the list out of the way of the slide
    const n = ++opening.current;
    setError(''); setLoading(true);
    try { const s = await openSlide(path); if (n === opening.current) setCurrent(s); }
    catch (e) { if (n === opening.current) setError((e as Error).message); }
    finally { if (n === opening.current) setLoading(false); }
  };

  /** The logo: back to the start screen, with no slide open, from any page. */
  const goHome = () => {
    opening.current++; setLoading(false); setCurrent(null);
    studioSearch.current = '';
    setPage('studio');
    if (location.pathname + location.search !== '/') history.pushState(null, '', '/');
  };

  const flash = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 4000); };

  const share = async () => {
    try {
      const link = await buildShareLink(current?.path);
      try { await navigator.clipboard.writeText(link); }
      catch { window.prompt('Copy this link to share your session:', link); }
      flash(link.length > LONG_LINK ? `Link copied, but it is long (${link.length.toLocaleString()} characters): some apps may cut it off` : 'Link copied. Anyone who opens it sees your annotations');
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <div className={`app ${page === 'studio' ? 'on-studio' : ''}`}>
      <header className="topbar">
        <a className="topbar-brand" href="/" aria-label="Pathy home page"
           onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); goHome(); }}>
          <img className="logo" src="/logo.png" alt="" />
          <span className="logo-text" aria-hidden />
        </a>
        <div className="topbar-context">
          {DEMO ? <span className="muted">DEMO MODE · static sample images, no backend</span>
            : current && page === 'studio' && (<>
              <span className="ctx-label">Viewing</span>
              <span className="ctx-name" title={current.path.split('/').pop()}>{shortName(current.path.split('/').pop() ?? '')}</span>
            </>)}
        </div>
        <div className="topbar-actions">
          <button className="primary share-btn" onClick={share} aria-label="Share" title="Copy a link that opens this session, with your annotations, for anyone">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
            <span>Share</span>
          </button>
          <ThemeToggle theme={theme} onChange={setTheme} />
          {!DEMO && authCfg && (
            <button className={`account-btn ${user ? 'in' : ''}`}
                    title={user ? `Your account (${user.email})` : 'Sign up or sign in'}
                    aria-label={user ? 'Open your account' : 'Sign up or sign in'}
                    onClick={() => user ? go('account') : openAuth('signin')}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" /></svg>
              <span className="account-label">{user ? (user.name?.trim() || user.email) : 'Sign in'}</span>
            </button>
          )}
        </div>
      </header>
      {page === 'account' && (user
        ? <AccountPage user={user} slides={slides} demo={DEMO} focusAiKey={focusAiKey} onBack={() => go('studio')} onPlans={() => go('plans')}
                       onSignOut={async () => { await logout().catch(() => {}); signOutCleanup(); setUser(null); go('studio'); setReloadKey(k => k + 1); flash('Signed out'); }} />
        : !authChecked
          ? <div className="account-page"><Loader label="Loading your account…" slowLabel="The server is waking up. This can take a few seconds." /></div>
          : <AuthPage key={`${authIntent.mode}:${authIntent.reason ?? ''}`} reason={authIntent.reason} initialMode={authIntent.mode} config={authCfg} demo={DEMO}
                      onBack={() => go('studio')} onAuthed={u => { setUser(u); go('studio', true); flash(`Signed in as ${u.email}`); }} />)}
      {page === 'contact' && <ContactPage key={contactSubject} initialSubject={contactSubject} user={user} demo={DEMO} onBack={() => go('studio')} />}
      {page === 'plans' && <PlansPage user={user} demo={DEMO} premiumLimit={authCfg?.premiumMonthlyLimit ?? 300} onBack={() => go('studio')}
                                      onSignUp={reason => openAuth('signup', reason)} onOwnKey={openAiKey} />}
      <div className="body" hidden={page !== 'studio'}>
        <button className={`sidebar-handle ${sidebarOpen ? 'open' : ''}`} onClick={toggleSidebar} aria-expanded={sidebarOpen}
                title={sidebarOpen ? 'Hide the slide list' : 'Show the slide list'}
                aria-label={sidebarOpen ? 'Hide the slide list' : 'Show the slide list'}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 18-6-6 6-6" /></svg>
        </button>
        {compact && sidebarOpen && <div className="sidebar-backdrop" onClick={toggleSidebar} aria-hidden />}
        <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} hidden={!sidebarOpen && !phone} aria-label="Slides">
          {phone && (
            <button className="sheet-head" aria-expanded={sidebarOpen} onClick={onSheetClick}
                    onPointerDown={onSheetPointerDown} onPointerUp={onSheetPointerUp}
                    aria-label={sidebarOpen ? 'Hide the slide list' : 'Show the slide list'}>
              <span className="sheet-grip" aria-hidden />
              <span className="sheet-title">
                <strong>Slides</strong>
                {current && <span className="sheet-current">{shortName(current.path.split('/').pop() ?? '')}</span>}
              </span>
              <svg className="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 15 6-6 6 6" /></svg>
            </button>
          )}
          <div className="sidebar-content" hidden={!sidebarOpen}>
          {current && (<div className="sidebar-current">
            <h3>Current slide</h3>
            <p className="current-name" title={current.path.split('/').pop()}>{shortName(current.path.split('/').pop() ?? '')}</p>
            <p className="muted">{current.width.toLocaleString()} × {current.height.toLocaleString()} px · {count} annotation{count === 1 ? '' : 's'}</p>
            {(() => { const src = slideSource(current.path); return src && <p className="muted slide-source">Source: <a href={src.url} target="_blank" rel="noreferrer">{src.text}</a></p>; })()}
            {user ? (
              <div className="save-note ok">
                <strong>Saved to your account</strong>
                <span>{sync === 'saving' ? 'Saving…' : sync === 'error' ? 'Could not save just now. Your latest changes are kept in this browser and retried on the next edit.' : 'Your annotations follow you to any device.'}</span>
              </div>
            ) : (
              <div className="save-note warn">
                <strong>Saved only in this browser</strong>
                <span>{DEMO ? 'Demo mode: annotations stay in this browser tab and disappear when you close it.'
                  : 'Your annotations stay in this browser tab and disappear when you close it. Sign up to keep them in your account.'}</span>
                {!DEMO && authCfg && <button className="primary" onClick={() => openAuth('signup', 'Keep your annotations in your account.')}>Sign up free</button>}
              </div>
            )}
          </div>)}
          <div className="sidebar-scroll">
          {!listed ? <Loader className="sidebar-loader" size={40} label="Loading slides…" /> : (['mine', 'public'] as const).map(scope => {
            if (scope === 'mine' && DEMO) return null; // no backend, no personal slides
            const list = slides.filter(x => (x.scope ?? 'public') === scope);
            return (
              <div key={scope}>
                <div className="section-head">
                  <button className="section-toggle" aria-expanded={!collapsed[scope]} onClick={() => toggleSection(scope)}>
                    <svg className="chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
                    <h3>{scope === 'public' ? 'Public slides' : 'Your slides'}</h3>
                    <span className="count">{list.length}</span>
                  </button>
                </div>
                {!collapsed[scope] && (<>
                {scope === 'mine' && !user && (
                  <p className="muted empty-note">
                    Create an account to persist your slides across devices.
                    {authCfg && <> <a href="/account" onClick={e => { e.preventDefault(); openAuth('signup', 'Keep your slides across devices.'); }}>Sign up free</a></>}
                  </p>
                )}
                {scope === 'mine' && user && list.length === 0 && (
                  <div className="empty-slides">
                    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
                    <span>No slides yet</span>
                  </div>
                )}
                {list.length === 0 && scope === 'public' && !error && <p className="muted">No slides found.</p>}
                {scope === 'public'
                  ? <SlideTree slides={list} prefix="public/" currentPath={current?.path} label={shortName} onOpen={open} />
                  : <ul>
                      {list.map(s => (
                        <li key={s.path}>
                          <button className={current?.path === s.path ? 'active' : ''} onClick={() => open(s.path)}>
                            <span className="slide-name" title={s.name}>{shortName(s.name)}</span>{s.size > 0 && <small>{(s.size / 1e6).toFixed(1)} MB</small>}
                          </button>
                        </li>
                      ))}
                    </ul>}
                </>)}
              </div>
            );
          })}
          </div>
          {!DEMO && (
            <div className={`sidebar-upload ${current || phone ? 'compact' : ''}`}>
              <UploadBox compact={!!current || phone} onUploaded={onUploaded} onError={setError} />
            </div>
          )}
          {phone && (
            <p className="sheet-footer">© {new Date().getFullYear()} Pathy · <a href="/plans" onClick={e => { e.preventDefault(); go('plans'); }}>Plans</a> · <a href="/contact" onClick={e => { e.preventDefault(); openContact(); }}>Contact</a></p>
          )}
          </div>
        </aside>
        <main>
          {loading && <div className="overlay busy"><Loader label="Opening slide…" /></div>}
          {current
            ? <Viewer slide={current} onCount={setCount} reloadKey={reloadKey} user={user} ai={DEMO ? null : authCfg}
                    onAskAi={askAi} onSignedOut={() => setUser(null)} onError={setError} />
            : <div className="empty">
                <UploadBox large onUploaded={onUploaded} onError={setError} />
                <p className="muted">…or pick a public slide from the list.</p>
              </div>}
        </main>
      </div>
      {error && <ErrorDialog message={error} onClose={() => setError('')} />}
      {askAiOpen && <AskAiDialog onClose={() => setAskAiOpen(false)}
        onPlans={() => { track('askai_plans'); setAskAiOpen(false); go('plans'); }}
        onOwnKey={() => { track('askai_own_key'); setAskAiOpen(false); openAiKey(); }}
        onContact={() => { track('askai_contact'); setAskAiOpen(false); openContact('Ask AI'); }} />}
      {toast && <div className="toast" role="status">{toast}</div>}
      <footer>
        <span>© {new Date().getFullYear()} Pathy. All rights reserved.</span>
        <span className="footer-links">
          <a href="/plans" onClick={e => { e.preventDefault(); go('plans'); }}>Plans</a>
          <a href="/contact" onClick={e => { e.preventDefault(); openContact(); }}>Contact</a>
        </span>
      </footer>
    </div>
  );
}
