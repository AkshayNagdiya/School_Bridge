const BASE = (import.meta.env.VITE_API_URL as string) || 'http://localhost:5000/api/v1';

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}
export function getAccessToken() {
  return accessToken;
}

export class ApiClientError extends Error {
  code: string;
  details: unknown;
  status: number;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiResult<T> {
  data: T;
  meta?: Record<string, any>;
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
      .then(async (res) => {
        if (!res.ok) return false;
        const json = await res.json();
        if (json?.data?.accessToken) {
          accessToken = json.data.accessToken;
          return true;
        }
        return false;
      })
      .catch(() => false)
      .finally(() => {
        setTimeout(() => (refreshPromise = null), 50);
      });
  }
  return refreshPromise;
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  retry = true,
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: payload,
    credentials: 'include',
  });

  if (res.status === 401 && retry && !path.startsWith('/auth/')) {
    const ok = await tryRefresh();
    if (ok) return request<T>(method, path, body, false);
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const text = await res.text();
    if (!res.ok) throw new ApiClientError(res.status, 'REQUEST_FAILED', text || 'Request failed');
    return { data: text as unknown as T };
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const err = json?.error ?? {};
    throw new ApiClientError(res.status, err.code ?? 'REQUEST_FAILED', err.message ?? 'Request failed', err.details);
  }
  return { data: json?.data as T, meta: json?.meta };
}

export function buildQuery(params: Record<string, unknown>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
  refresh: tryRefresh,
};

export interface PublicVacancy {
  slug: string;
  title: string;
  department?: string;
  subject?: string;
  jobType: string;
  qualification?: string;
  experienceMin?: number;
  experienceMax?: number;
  salaryMin?: number | null;
  salaryMax?: number | null;
  showSalary: boolean;
  openings: number;
  city?: string;
  state?: string;
  lastDate: string;
  publishedAt?: string;
  applicationsCount: number;
  school?: { id: string; name: string; logoUrl?: string; city?: string } | null;
}
