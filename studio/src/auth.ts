// Client for the pathy-api service (same origin via nginx: the session cookie is httpOnly, JS never sees it).
export type Plan = 'free' | 'premium' | 'ultra';
export interface User { id: number; email: string; name: string | null; plan?: Plan }
export interface AuthConfig {
  googleClientId: string | null;
  aiEnabled: boolean;              // Pathy's own AI (used by the Premium and Ultra plans) is set up
  aiMock: boolean;
  aiProvider: 'anthropic' | 'openai-compatible' | 'mock' | null; aiModel: string | null;
  aiOwnKeys: boolean;              // users can save their own Claude API key
  premiumMonthlyLimit: number;
}
/** What Ask AI runs on for the signed-in user: their own Claude API key, their plan, or nothing yet. */
export interface AiStatus {
  plan: Plan; ownKey: { hint: string } | null; ownKeysAvailable: boolean;
  premiumMonthlyLimit: number; usedThisMonth: number; access: 'own_key' | 'plan' | null;
}

export class ApiError extends Error { constructor(message: string, public code?: string, public status?: number) { super(message); } }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try { r = await fetch(path, { credentials: 'same-origin', ...init }); }
  catch { throw new ApiError('Cannot reach the server. Check your connection.'); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(data.message ?? friendly(data.error) ?? `Request failed (${r.status})`, data.error, r.status);
  return data as T;
}
const friendly = (code?: string) => ({
  invalid_email: 'Enter a valid email address.',
  weak_password: 'Use at least 10 characters for the password.',
  too_many_requests: 'Too many attempts. Wait a few minutes and try again.',
  forbidden_origin: 'This site is not allowed to reach the server.',
  invalid_google_token: 'Google sign-in failed. Try again.',
}[code ?? ''] as string | undefined);

const post = <T,>(path: string, body: unknown) =>
  call<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export const fetchConfig = () => call<AuthConfig>('/api/auth/config');
export const fetchMe = () => call<{ user: User | null }>('/api/auth/me').then(r => r.user);
export const signup = (email: string, password: string, name: string) => post<{ ok: true; message: string }>('/api/auth/signup', { email, password, name });
export const login = (email: string, password: string) => post<{ user: User }>('/api/auth/login', { email, password }).then(r => r.user);
export const resend = (email: string) => post<{ ok: true; message: string }>('/api/auth/resend', { email });
export const googleLogin = (credential: string) => post<{ user: User }>('/api/auth/google', { credential }).then(r => r.user);
export const logout = () => post<{ ok: true }>('/api/auth/logout', {});
export const sendContact = (body: { subject: string; message: string; email?: string }) => post<{ ok: true }>('/api/contact', body);
export const fetchAiStatus = () => call<AiStatus>('/api/ai/status');
export const saveAiKey = (key: string) =>
  call<{ ok: true; hint: string }>('/api/ai/key', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) });
export const removeAiKey = () => call<{ ok: true }>('/api/ai/key', { method: 'DELETE' });
export const requestPlan = (plan: Exclude<Plan, 'free'>) => post<{ ok: true }>('/api/plans/request', { plan });
/** Counts a click we want to measure (the choices in the Ask AI pop-up). Never blocks or fails the UI. */
export const track = (name: 'askai_open' | 'askai_plans' | 'askai_own_key' | 'askai_contact') => { post('/api/events', { name }).catch(() => {}); };

export interface ChatMessage { role: 'user' | 'assistant'; content: string }
export interface ChatContext {
  slideName?: string; magnification?: string; viewImage?: string;
  annotation?: { kind: string; size?: string; note?: string; image?: string };
}

/** Streams the assistant's answer; resolves with how many Premium messages are left this month (if capped) and who paid. */
export async function streamChat(messages: ChatMessage[], context: ChatContext, onText: (t: string) => void, signal?: AbortSignal): Promise<{ left: number | null; fundedBy: string | null }> {
  let r: Response;
  try {
    r = await fetch('/api/ai/chat', { method: 'POST', credentials: 'same-origin', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages, context }) });
  } catch (e) { if ((e as Error).name === 'AbortError') throw e; throw new ApiError('Cannot reach the server. Check your connection.'); }
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    throw new ApiError(d.message ?? `Request failed (${r.status})`, d.error, r.status);
  }
  const reader = r.body!.getReader(); const dec = new TextDecoder();
  for (;;) { const { done, value } = await reader.read(); if (done) break; onText(dec.decode(value, { stream: true })); }
  const left = r.headers.get('X-AI-Remaining');
  return { left: left === null ? null : Number(left), fundedBy: r.headers.get('X-AI-Funded-By') };
}
