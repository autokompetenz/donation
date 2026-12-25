import type {
  AdvisorUser,
  DossierDetail,
  DossierStatus,
  DossierSummary,
  DocumentStatus,
  HealthStatus,
  PublicDossierView,
  StepStatus,
} from './types';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}, auth = false): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (auth && inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }
  if (!res.ok) {
    const msg = typeof data.error === 'string'
      ? data.error
      : 'Une erreur est survenue lors de la communication avec le serveur.';
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

export async function fetchHealth(): Promise<HealthStatus> {
  return requestJson<HealthStatus>('/api/health');
}

export async function registerAdvisor(payload: {
  name: string;
  organization: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: AdvisorUser }> {
  const data = await requestJson<{ token: string; user: AdvisorUser }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(data.token);
  return data;
}

export async function loginAdvisor(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: AdvisorUser }> {
  const data = await requestJson<{ token: string; user: AdvisorUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(data.token);
  return data;
}

export async function fetchCurrentAdvisor(): Promise<{ user: AdvisorUser }> {
  return requestJson<{ user: AdvisorUser }>('/api/auth/me', {}, true);
}

export async function fetchDossiers(): Promise<DossierSummary[]> {
  const data = await requestJson<{ dossiers: DossierSummary[] }>('/api/dossiers', {}, true);
  return data.dossiers;
}

export async function fetchDossierDetail(id: string): Promise<DossierDetail> {
  const data = await requestJson<{ dossier: DossierDetail }>(`/api/dossiers/${encodeURIComponent(id)}`, {}, true);
  return data.dossier;
}

export async function seedDossiers(): Promise<{ created: number; trackingCodes: string[] }> {
  return requestJson<{ created: number; trackingCodes: string[] }>('/api/dossiers/seed', { method: 'POST' }, true);
}

export async function createDossier(payload: {
  title: string;
  category: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  summary?: string;
  internalNote?: string;
  meritScore?: number | null;
  dueDate?: string | null;
  initialSteps?: string[];
  initialDocuments?: string[];
}): Promise<DossierDetail> {
  const data = await requestJson<{ dossier: DossierDetail }>('/api/dossiers', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, true);
  return data.dossier;
}

export async function updateDossier(
  id: string,
  payload: {
    title?: string;
    category?: string;
    clientName?: string;
    clientEmail?: string;
    clientPhone?: string;
    status?: DossierStatus;
    summary?: string;
    internalNote?: string;
    meritScore?: number | null;
    dueDate?: string | null;
  },
): Promise<DossierDetail> {
  const data = await requestJson<{ dossier: DossierDetail }>(`/api/dossiers/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }, true);
  return data.dossier;
}

export async function deleteDossier(id: string): Promise<void> {
  await requestJson<{ ok: boolean }>(`/api/dossiers/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  }, true);
}

export async function addStep(
  dossierId: string,
  payload: { title: string; description?: string; status?: StepStatus },
): Promise<DossierDetail> {
  const data = await requestJson<{ dossier: DossierDetail }>(
    `/api/dossiers/${encodeURIComponent(dossierId)}/steps`,
    { method: 'POST', body: JSON.stringify(payload) },
    true,
  );
  return data.dossier;
}

export async function updateStep(
  dossierId: string,
  stepId: string,
  payload: { title?: string; description?: string; status?: StepStatus },
): Promise<DossierDetail> {
  const data = await requestJson<{ dossier: DossierDetail }>(
    `/api/dossiers/${encodeURIComponent(dossierId)}/steps/${encodeURIComponent(stepId)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    true,
  );
  return data.dossier;
}

export async function deleteStep(dossierId: string, stepId: string): Promise<DossierDetail> {
  const data = await requestJson<{ dossier: DossierDetail }>(
    `/api/dossiers/${encodeURIComponent(dossierId)}/steps/${encodeURIComponent(stepId)}`,
    { method: 'DELETE' },
    true,
  );
  return data.dossier;
}

export async function addDocument(
  dossierId: string,
  payload: { label: string; description?: string },
): Promise<DossierDetail> {
  const data = await requestJson<{ dossier: DossierDetail }>(
    `/api/dossiers/${encodeURIComponent(dossierId)}/documents`,
    { method: 'POST', body: JSON.stringify(payload) },
    true,
  );
  return data.dossier;
}

export async function updateDocumentAdvisor(
  dossierId: string,
  docId: string,
  payload: { label?: string; description?: string; status?: DocumentStatus; referenceUrl?: string },
): Promise<DossierDetail> {
  const data = await requestJson<{ dossier: DossierDetail }>(
    `/api/dossiers/${encodeURIComponent(dossierId)}/documents/${encodeURIComponent(docId)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    true,
  );
  return data.dossier;
}

export async function deleteDocument(dossierId: string, docId: string): Promise<DossierDetail> {
  const data = await requestJson<{ dossier: DossierDetail }>(
    `/api/dossiers/${encodeURIComponent(dossierId)}/documents/${encodeURIComponent(docId)}`,
    { method: 'DELETE' },
    true,
  );
  return data.dossier;
}

export async function sendAdvisorMessage(dossierId: string, body: string): Promise<DossierDetail> {
  const data = await requestJson<{ dossier: DossierDetail }>(
    `/api/dossiers/${encodeURIComponent(dossierId)}/messages`,
    { method: 'POST', body: JSON.stringify({ body }) },
    true,
  );
  return data.dossier;
}

// Public client endpoints
export async function fetchPublicDossier(code: string): Promise<PublicDossierView> {
  const data = await requestJson<{ dossier: PublicDossierView }>(
    `/api/public/dossiers/${encodeURIComponent(code.trim().toUpperCase())}`,
  );
  return data.dossier;
}

export async function sendClientMessage(
  code: string,
  payload: { body: string; authorName?: string },
): Promise<void> {
  await requestJson<{ ok: boolean }>(
    `/api/public/dossiers/${encodeURIComponent(code.trim().toUpperCase())}/messages`,
    { method: 'POST', body: JSON.stringify(payload) },
  );
}

export async function updateClientDocument(
  code: string,
  docId: string,
  payload: { status: 'transmis' | 'a_fournir'; referenceUrl?: string; clientNote?: string },
): Promise<void> {
  await requestJson<{ ok: boolean }>(
    `/api/public/dossiers/${encodeURIComponent(code.trim().toUpperCase())}/documents/${encodeURIComponent(docId)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
  );
}
