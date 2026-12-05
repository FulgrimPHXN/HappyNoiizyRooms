export type Session = { id: string; userName: string; token: string; refreshToken: string };
export type Room = { roomId: string; roomName: string; inviteCode: string; ownerId: string; players: Record<string, 'GM' | 'PLAYER'> };
export type Appearance = { cover: 'mountains' | 'forest' | 'castle'; system: string; description: string; favorite: boolean };
export const defaultAppearance: Appearance = { cover: 'mountains', system: 'Своя система', description: '', favorite: false };
export function readStored<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
}
export function store(key: string, value: unknown) { localStorage.setItem(key, JSON.stringify(value)); }
export function loadSession(): Session | null {
  try { return JSON.parse(sessionStorage.getItem('hnr-session') || 'null'); } catch { return null; }
}
let session = loadSession();
let refreshPromise: Promise<void> | null = null;
export function setSession(next: Session | null) {
  session = next;
  if (next) sessionStorage.setItem('hnr-session', JSON.stringify(next));
  else sessionStorage.removeItem('hnr-session');
  window.dispatchEvent(new Event('session-change'));
}
export class ApiError extends Error {
  constructor(message: string, public status: number, public errors: Record<string, string> = {}) { super(message); }
}
async function send<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init, headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(session ? { Authorization: `Bearer ${session.token}` } : {}), ...init.headers },
      signal: AbortSignal.timeout(15000),
    });
  } catch { throw new ApiError('Сервер не отвечает. Проверьте, запущены ли gateway и сервисы.', 0); }
  if (response.status === 401 && retry && session && !path.startsWith('/auth/')) {
    if (!refreshPromise) {
      const old = session;
      refreshPromise = send<Session>('/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: old.refreshToken }) }, false)
        .then(setSession).catch(error => { if (session === old) setSession(null); throw error; })
        .finally(() => { refreshPromise = null; });
    }
    await refreshPromise;
    return send<T>(path, init, false);
  }
  if (!response.ok) {
    let problem: { detail?: string; errors?: Record<string,string> } = {};
    try { problem = await response.json(); } catch { /* A proxy may return an empty error response. */ }
    throw new ApiError(problem.detail || (response.status >= 500 ? 'Сервис временно недоступен. Попробуйте ещё раз.' : 'Не удалось выполнить запрос.'), response.status, problem.errors);
  }
  return response.status === 204 ? undefined as T : response.json();
}
export const api = {
  login: (userName: string, rawPassword: string) => send<Session>('/auth/login', { method: 'POST', body: JSON.stringify({ userName, rawPassword }) }),
  register: (userName: string, rawPassword: string) => send('/auth/register', { method: 'POST', body: JSON.stringify({ userName, rawPassword }) }),
  logout: (refreshToken: string) => send('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }),
  rooms: () => send<Room[]>('/rooms'),
  room: (id: string) => send<Room>(`/rooms/${encodeURIComponent(id)}`),
  create: (roomName: string) => send<Room>('/rooms', { method: 'POST', body: JSON.stringify({ roomName }) }),
  rename: (id: string, roomName: string) => send<Room>(`/rooms/${id}`, { method: 'PATCH', body: JSON.stringify({ roomName }) }),
  remove: (id: string) => send<void>(`/rooms/${id}`, { method: 'DELETE' }),
  leave: (id: string) => send<void>(`/rooms/${id}/leave`, { method: 'DELETE' }),
  join: (id: string, code: string) => send<Room>(`/rooms/${encodeURIComponent(id)}/join?inviteCode=${encodeURIComponent(code)}`, { method: 'POST' }),
};
export function parseInvite(value: string): { id: string; code: string } {
  const url = new URL(value, location.origin);
  const params = new URLSearchParams(url.hash.replace(/^#/, ''));
  const id = params.get('room'); const code = params.get('invite');
  if (!id || !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id) || !code?.trim()) throw new Error('Вставьте полную ссылку-приглашение от мастера.');
  return { id, code };
}
