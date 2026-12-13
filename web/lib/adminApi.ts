/* Client helpers for the admin panel.
   Every call goes to `/api/*` on the Next.js origin, which `next.config.mjs`
   rewrites to the Express API — so the httpOnly session cookie is sent with
   every request and there is no CORS or token handling on the client. */

import type {
  ActivityEntry,
  AdminUser,
  DashboardStats,
  Enquiry,
  EquipmentItem,
  GalleryItem,
  ListResponse,
  MembershipSettings,
  MembershipTier,
  Offer,
  Review,
  SiteCopy,
  SocialPost,
  Testimonial,
  Trainer,
  UploadResult
} from './types';

export type Role = AdminUser['role'];

export interface AdminSession {
  user: AdminUser | null;
}

export class ApiError extends Error {
  status: number;
  /** Field-level messages returned by the Zod layer, keyed by field name. */
  fields: Record<string, string>;

  constructor(message: string, status: number, fields: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

async function request<T>(path: string, method: Method = 'GET', body?: unknown): Promise<T> {
  const options: RequestInit = {
    method,
    headers: { Accept: 'application/json' },
    credentials: 'same-origin'
  };

  if (body !== undefined) {
    options.headers = { ...options.headers, 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }

  let res: Response;
  try {
    res = await fetch(path, options);
  } catch {
    throw new ApiError('The server could not be reached. Check that the API is running.', 0);
  }

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError(`Unexpected response from the server (${res.status})`, res.status);
    }
  }

  if (!res.ok || data.ok === false) {
    const fields = (data.fields && typeof data.fields === 'object' ? data.fields : {}) as Record<string, string>;
    const message =
      (typeof data.error === 'string' && data.error) ||
      (res.status === 401 ? 'Your session has expired — please sign in again.' : `Request failed (${res.status})`);
    throw new ApiError(message, res.status, fields);
  }

  return data as T;
}

/* ------------------------------------------------------------------ session */

export const session = {
  me: () => request<{ ok: boolean; authenticated: boolean; user: AdminUser | null }>('/api/auth/me'),

  login: (email: string, password: string) =>
    request<{ ok: boolean; user: AdminUser }>('/api/auth/login', 'POST', { email, password }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', 'POST'),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean; message?: string }>('/api/auth/change-password', 'POST', {
      currentPassword,
      newPassword
    })
};

/* ---------------------------------------------------------------- dashboard */

export const dashboard = {
  stats: () => request<{ ok: boolean; stats: DashboardStats }>('/api/admin/stats'),
  activity: (limit = 30) =>
    request<{ ok: boolean; items: ActivityEntry[] }>(`/api/admin/activity?limit=${limit}`)
};

/* --------------------------------------------------------------- membership */

export const membership = {
  list: () =>
    request<{ ok: boolean; items: MembershipTier[]; settings: MembershipSettings }>('/api/admin/membership'),
  save: (tiers: MembershipTier[], settings: MembershipSettings) =>
    request<{ ok: boolean; items: MembershipTier[]; settings: MembershipSettings }>(
      '/api/admin/membership',
      'PUT',
      { tiers, settings }
    )
};

/* ------------------------------------------------------------------ reviews */

export interface ReviewQuery {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}

const qs = (params: object) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
};

export const reviews = {
  list: (query: ReviewQuery = {}) =>
    request<ListResponse<Review>>(`/api/admin/reviews${qs(query)}`),

  moderate: (id: string, status: Review['status'], moderationNote = '') =>
    request<{ ok: boolean; item: Review }>(`/api/admin/reviews/${id}/status`, 'POST', {
      status,
      moderationNote
    }),

  update: (id: string, patch: Partial<Review> & { moderationNote?: string }) =>
    request<{ ok: boolean; item: Review }>(`/api/admin/reviews/${id}`, 'PATCH', patch),

  remove: (id: string) => request<{ ok: boolean }>(`/api/admin/reviews/${id}`, 'DELETE')
};

/* --------------------------------------------------------------- enquiries */

export const enquiries = {
  list: (query: { status?: string; search?: string; page?: number; limit?: number } = {}) =>
    request<ListResponse<Enquiry>>(`/api/admin/enquiries${qs(query)}`),

  update: (id: string, patch: { status?: Enquiry['status']; note?: string }) =>
    request<{ ok: boolean; item: Enquiry }>(`/api/admin/enquiries/${id}`, 'PATCH', patch),

  remove: (id: string) => request<{ ok: boolean }>(`/api/admin/enquiries/${id}`, 'DELETE')
};

/* ------------------------------------------------------------- collections */

/* The list endpoint caps `limit` at 100, so that is what the panel asks for —
     a larger value is rejected with 422 "Invalid filters". */
const MAX_LIST = 100;

export const collections = {
  trainers: () => request<ListResponse<Trainer>>(`/api/admin/trainers?limit=${MAX_LIST}`),
  gallery: () => request<ListResponse<GalleryItem>>(`/api/admin/gallery?limit=${MAX_LIST}`),
  social: () => request<ListResponse<SocialPost>>(`/api/admin/social?limit=${MAX_LIST}`),
  testimonials: () => request<ListResponse<Testimonial>>(`/api/admin/testimonials?limit=${MAX_LIST}`),
  equipment: () => request<ListResponse<EquipmentItem>>(`/api/admin/equipment?limit=${MAX_LIST}`),
  offers: () => request<ListResponse<Offer>>(`/api/admin/offers?limit=${MAX_LIST}`),
  users: () =>
    request<{ ok: boolean; items: (AdminUser & { _id?: string })[] }>('/api/admin/users')
};

export const crud = {
  create: (collection: string, body: Record<string, unknown>) =>
    request<{ ok: boolean; item: Record<string, unknown> }>(`/api/admin/${collection}`, 'POST', body),

  update: (collection: string, id: string, body: Record<string, unknown>) =>
    request<{ ok: boolean; item: Record<string, unknown> }>(`/api/admin/${collection}/${id}`, 'PATCH', body),

  remove: (collection: string, id: string) =>
    request<{ ok: boolean }>(`/api/admin/${collection}/${id}`, 'DELETE')
};

/* ------------------------------------------------------------------ uploads */

export interface UploadProgress {
  /** 0–100, or null when the browser cannot compute a total. */
  percent: number | null;
  loaded: number;
  total: number;
}

/**
 * Uploads a file and reports progress.
 *
 * `XMLHttpRequest` is used rather than `fetch` because it is the only API that
 * reports upload progress without a streaming body, and an iPhone video needs
 * that feedback. The session cookie travels with it (`withCredentials`), and
 * the request goes to the Next origin which rewrites it to the API.
 */
export async function uploadFile(
  file: File,
  onProgress?: (progress: UploadProgress) => void
): Promise<UploadResult> {
  const body = new FormData();
  body.append('file', file);

  return new Promise<UploadResult>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', '/api/upload');
    request.withCredentials = true;

    request.upload.addEventListener('progress', event => {
      if (!event.lengthComputable) {
        onProgress?.({ percent: null, loaded: event.loaded, total: event.total });
        return;
      }
      const percent = Math.round((event.loaded / event.total) * 100);
      onProgress?.({ percent, loaded: event.loaded, total: event.total });
    });

    request.addEventListener('load', () => {
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(request.responseText || '{}');
      } catch {
        reject(new ApiError('Unexpected response from the server.', request.status));
        return;
      }
      if (request.status < 200 || request.status >= 300 || data.ok !== true) {
        const fields = (data.fields as Record<string, string>) || {};
        reject(new ApiError(String(data.error || 'The upload failed.'), request.status, fields));
        return;
      }
      resolve(data as unknown as UploadResult);
    });

    request.addEventListener('error', () => {
      reject(new ApiError('The upload could not be sent. Check that the API is running.', 0));
    });

    request.addEventListener('abort', () => {
      reject(new ApiError('The upload was cancelled.', 0));
    });

    request.send(body);
  });
}

/** Convenience wrapper for stills, which are small and need no progress bar. */
export async function uploadImage(file: File): Promise<{ path: string; url: string; name: string }> {
  const result = await uploadFile(file);
  return { path: result.path, url: result.url, name: result.name };
}

/* ------------------------------------------------------------------ framing */

/** A layout slot from the API's registry — the single source of ratios. */
export interface MediaSlot {
  id: string;
  label: string;
  ratio: number;
  kind: 'image' | 'video' | 'both';
  note: string;
}

/** The framing an upload carries: which slot, and the window inside it. */
export interface UploadOptions {
  purpose?: string;
  crop?: { x: number; y: number; w: number; h: number };
  /** The ratio the administrator chose, when it is not the slot's own. */
  ratio?: number;
  posterAt?: number;
}

/** The slots the website actually has, so the cropper can offer their shapes. */
export async function mediaSlots(): Promise<MediaSlot[]> {
  const res = await request<{ ok: boolean; slots: MediaSlot[] }>('/api/upload/slots');
  return res.slots || [];
}

/**
 * Uploads a file already framed to a slot.
 *
 * The window and the poster position travel as ordinary multipart fields, so
 * the same request that carries the video can carry how it should be cropped —
 * there is no second round trip and nothing to re-send. An iPhone clip is
 * large, so progress is reported the same way `uploadFile` reports it.
 */
export async function uploadFramed(
  file: File,
  options: UploadOptions = {},
  onProgress?: (progress: UploadProgress) => void
): Promise<UploadResult> {
  const body = new FormData();
  body.append('file', file);
  if (options.purpose) body.append('purpose', options.purpose);
  if (options.crop) body.append('crop', JSON.stringify(options.crop));
  if (options.ratio) body.append('ratio', String(options.ratio));
  if (options.posterAt !== undefined) body.append('posterAt', String(options.posterAt));

  if (!onProgress) {
    const res = await fetch('/api/upload', { method: 'POST', body, credentials: 'same-origin' });
    return parseUploadResponse(await res.text(), res.status);
  }

  return new Promise<UploadResult>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', '/api/upload');
    request.withCredentials = true;

    request.upload.addEventListener('progress', event => {
      if (!event.lengthComputable) {
        onProgress({ percent: null, loaded: event.loaded, total: event.total });
        return;
      }
      onProgress({
        percent: Math.round((event.loaded / event.total) * 100),
        loaded: event.loaded,
        total: event.total
      });
    });

    request.addEventListener('load', () => {
      try {
        resolve(parseUploadResponse(request.responseText, request.status));
      } catch (error) {
        reject(error);
      }
    });
    request.addEventListener('error', () =>
      reject(new ApiError('The upload could not be sent. Check that the API is running.', 0))
    );
    request.addEventListener('abort', () => reject(new ApiError('The upload was cancelled.', 0)));

    request.send(body);
  });
}

/**
 * Re-frames a file that is already on the server.
 * The original is untouched, so a wrong crop can always be redone.
 */
export async function recropMedia(
  path: string,
  options: UploadOptions = {}
): Promise<UploadResult> {
  const res = await request<UploadResult>('/api/upload/crop', 'POST', {
    path,
    purpose: options.purpose,
    crop: options.crop,
    ratio: options.ratio,
    posterAt: options.posterAt
  });
  return res;
}

/** Reads an upload response and turns a refusal into an ApiError. */
function parseUploadResponse(text: string, status: number): UploadResult {
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError('Unexpected response from the server.', status);
    }
  }
  if (status < 200 || status >= 300 || data.ok !== true) {
    throw new ApiError(String(data.error || 'The upload failed.'), status);
  }
  return data as unknown as UploadResult;
}

/* ---------------------------------------------------------------- datetime */

export const formatDate = (value?: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const formatDateTime = (value?: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return `${formatDate(value)} · ${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};