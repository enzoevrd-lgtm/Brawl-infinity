import type {
  Character,
  EngineSettings,
  EngineStatus,
  GenerateRequest,
  Manga,
  MangaSummary,
} from '../../shared/types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    let message = `Erreur ${res.status}`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      /* réponse non JSON */
    }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  characters: {
    list: () => request<Character[]>('/api/characters'),
    save: (character: Partial<Character>) =>
      request<Character>('/api/characters', { method: 'POST', body: JSON.stringify(character) }),
    remove: (id: string) => request<void>(`/api/characters/${id}`, { method: 'DELETE' }),
    imageUrl: (id: string) => `/api/characters/${id}/image`,
  },
  mangas: {
    list: () => request<MangaSummary[]>('/api/mangas'),
    get: (id: string) => request<Manga>(`/api/mangas/${id}`),
    create: (payload: GenerateRequest) => request<Manga>('/api/mangas', { method: 'POST', body: JSON.stringify(payload) }),
    update: (
      id: string,
      payload: { title?: string; synopsis?: string; pages?: Manga['pages']; chapters?: Manga['chapters']; rerenderPageIds?: string[] },
    ) => request<Manga>(`/api/mangas/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
    regenerate: (id: string) => request<{ status: string }>(`/api/mangas/${id}/generate`, { method: 'POST' }),
    regeneratePanel: (id: string, pageId: string, panelId: string) =>
      request<Manga>(`/api/mangas/${id}/pages/${pageId}/panels/${panelId}/regenerate`, { method: 'POST' }),
    remove: (id: string) => request<void>(`/api/mangas/${id}`, { method: 'DELETE' }),
    fileUrl: (id: string, file: string, version: string | number = 1) => `/api/mangas/${id}/files/${file}?v=${version}`,
  },
  settings: {
    get: () => request<EngineSettings>('/api/settings'),
    save: (patch: Partial<EngineSettings>) =>
      request<EngineSettings>('/api/settings', { method: 'PUT', body: JSON.stringify(patch) }),
  },
  engines: {
    status: () => request<EngineStatus>('/api/engines/status'),
  },
};
