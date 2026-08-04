const API = '/api';

let serverOk: boolean | null = null;
let checkPromise: Promise<boolean> | null = null;

export async function isServerAvailable(): Promise<boolean> {
  if (serverOk !== null) return serverOk;
  if (checkPromise) return checkPromise;
  checkPromise = (async () => {
    try {
      const r = await fetch(`${API}/health`, { signal: AbortSignal.timeout(2500) });
      serverOk = r.ok;
    } catch {
      serverOk = false;
    }
    checkPromise = null;
    return serverOk;
  })();
  return checkPromise;
}

export function resetServerCheck(): void {
  serverOk = null;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  });
  if (!r.ok) throw new Error(`API ${r.status}: ${path}`);
  if (r.status === 204) return undefined as T;
  return r.json() as Promise<T>;
}

export const api = {
  getData: () => request<unknown | null>('/data'),
  putData: (data: unknown) => request<{ ok: boolean }>('/data', { method: 'PUT', body: JSON.stringify(data) }),
  deleteData: () => request<{ ok: boolean }>('/data', { method: 'DELETE' }),

  getUsers: () => request<unknown[]>('/users'),
  putUsers: (users: unknown[]) => request<{ ok: boolean }>('/users', { method: 'PUT', body: JSON.stringify(users) }),

  getNetcardTemplates: () => request<Record<string, unknown>>('/netcard/templates'),
  putNetcardTemplate: (id: string, entry: unknown) =>
    request<{ ok: boolean }>(`/netcard/templates/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(entry),
    }),
  deleteNetcardTemplate: (id: string) =>
    request<{ ok: boolean }>(`/netcard/templates/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getNetcardCustom: () => request<unknown[]>('/netcard/custom'),
  putNetcardCustom: (entry: unknown) =>
    request<{ ok: boolean }>('/netcard/custom', { method: 'PUT', body: JSON.stringify(entry) }),
  deleteNetcardCustom: (id: string) =>
    request<{ ok: boolean }>(`/netcard/custom/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
