// No saved directory, private point, draft or outbox belongs in browser storage.
type Member = { userId: string; role: 'editor' | 'viewer' };
let member: Member | null = null;
let ended = false;
const barrier = 'atlas-closed-workspace-v1';

function memory(): Storage {
  const data = new Map<string,string>();
  return {
    get length() { return data.size; },
    clear() { data.clear(); },
    getItem(key: string) { return data.get(key) ?? null; },
    setItem(key: string, value: string) { if (!ended) data.set(key, String(value)); },
    removeItem(key: string) { data.delete(key); },
    key(i: number) { return [...data.keys()][i] ?? null; },
  };
}
const local = memory(), tab = memory();
export function workspaceStore(session = false): Storage {
  if (member || ended) return session ? tab : local;
  const host = typeof window === 'undefined' ? globalThis : window;
  return session ? host.sessionStorage : host.localStorage;
}
export function workspaceId() { return member?.userId; }
export function workspaceRole() { return member?.role; }
export function workspaceHeaders(): Record<string,string> {
  return member ? { 'X-Atlas-Workspace': member.userId } : {};
}
export function workspaceAccessRevoked(status: number, code?: string, restricted = false): boolean {
  return status === 401 || restricted ||
    status === 403 && (code === 'workspace_access_required' || code === 'sign_in_required');
}

export async function authorizedMember(request: typeof fetch = fetch): Promise<Member | null> {
  try {
    const response = await request('/api/agencies/access', {
      credentials: 'same-origin', cache: 'no-store', redirect: 'error',
      headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (typeof data?.userId === 'string' && /^[!-~]{1,200}$/.test(data.userId)
        && (data.role === 'viewer' || data.role === 'editor')) {
      return { userId: data.userId, role: data.role };
    }
  } catch { /* A failure permits only the static directory. */ }
  return null;
}

export function endWorkspace(notify = false) {
  if (ended) return;
  ended = true;
  member = null;
  local.clear();
  tab.clear();
  if (notify) {
    // Signal other tabs without disclosing a provider ID or member identity.
    try { window.localStorage.setItem(barrier, String(Date.now())); } catch { /* recheck on focus */ }
    try { const ch = new BroadcastChannel(barrier); ch.postMessage('end'); ch.close(); } catch { /* no channel */ }
  }
  window.dispatchEvent(new Event(barrier));
}

/** Bind the whole application lifetime to one authorized identity. Never switch users in place. */
export async function startWorkspace(container: HTMLElement, dispose: () => void, request: typeof fetch = fetch) {
  const close = () => {
    container.hidden = true;
    dispose();
    const notice = document.createElement('p');
    notice.role = 'status';
    notice.textContent = 'Private workspace closed. ';
    const link = document.createElement('a');
    link.textContent = 'Return to ATLAS';
    link.href = location.pathname;
    notice.append(link);
    container.replaceChildren(notice);
    container.hidden = false;
  };
  window.addEventListener(barrier, close, { once: true });
  let opening = true;
  const onEnd = () => { if (opening || member) endWorkspace(); };
  window.addEventListener('storage', e => { if (e.key === barrier) onEnd(); });
  try { new BroadcastChannel(barrier).onmessage = onEnd; } catch { /* storage fallback */ }
  const access = await authorizedMember(request);
  if (ended) return false;
  opening = false;
  member = access;
  if (!access) {
    // Never hydrate legacy browser-persistent workspace records for a guest.
    // A transient authorization failure also fails closed to the public shell.
    ended = true;
    local.clear();
    tab.clear();
    return true;
  }
  let generation = 0;
  const hide = () => { if (!ended) { ++generation; container.hidden = true; } };
  const verify = async (cover: boolean) => {
    if (ended || document.hidden) return;
    const token = ++generation;
    if (cover) container.hidden = true;
    const now = await authorizedMember();
    if (ended || token !== generation) return;
    if (!now || access.userId !== now.userId || access.role !== now.role) endWorkspace();
    else if (!document.hidden) container.hidden = false;
  };
  window.addEventListener('pagehide', hide);
  window.addEventListener('pageshow', e => { if (e.persisted) void verify(true); });
  window.addEventListener('focus', () => void verify(true));
  document.addEventListener('visibilitychange', () => document.hidden ? hide() : void verify(true));
  const timer = window.setInterval(() => void verify(false), 30_000);
  window.addEventListener(barrier, () => window.clearInterval(timer), { once: true });
  if (document.hidden) hide();
  return true;
}
