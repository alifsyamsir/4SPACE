/**
 * HTTP Client terpusat untuk 4SPACE dengan request/response interceptor dan normalisasi error backend.
 */

export class ApiClientError extends Error {
  constructor(status, message, errors = {}, data = null) {
    super(message || 'Terjadi kesalahan pada permintaan.');
    this.name = 'ApiClientError';
    this.status = status;
    this.errors = errors;
    this.data = data;
  }
}

/**
 * Menormalkan objek `errors` dari HTTP 422 backend agar selalu berbentuk { [field]: string }.
 * Mendukung format backend 4SPACE (`{ field: "pesan" }`) maupun array (`{ field: ["pesan"] }`).
 */
export function normalizeFieldErrors(rawErrors) {
  if (!rawErrors || typeof rawErrors !== 'object') return {};
  const normalized = {};
  for (const [key, value] of Object.entries(rawErrors)) {
    if (Array.isArray(value)) {
      if (value[0]) normalized[key] = String(value[0]);
    } else if (typeof value === 'string' && value.trim() !== '') {
      normalized[key] = value;
    }
  }
  return normalized;
}

function buildQueryString(params) {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }
  const str = search.toString();
  return str ? `?${str}` : '';
}

let tokenProvider = () => null;
let onUnauthorized = null;
let onForbidden = null;

const requestInterceptors = [];
const responseInterceptors = [];

export function setAuthTokenProvider(fn) {
  tokenProvider = typeof fn === 'function' ? fn : () => null;
}

export function setUnauthorizedHandler(fn) {
  onUnauthorized = typeof fn === 'function' ? fn : null;
}

export function setForbiddenHandler(fn) {
  onForbidden = typeof fn === 'function' ? fn : null;
}

export function addRequestInterceptor(fn) {
  requestInterceptors.push(fn);
  return () => {
    const idx = requestInterceptors.indexOf(fn);
    if (idx >= 0) requestInterceptors.splice(idx, 1);
  };
}

export function addResponseInterceptor(fn) {
  responseInterceptors.push(fn);
  return () => {
    const idx = responseInterceptors.indexOf(fn);
    if (idx >= 0) responseInterceptors.splice(idx, 1);
  };
}

async function request(path, options = {}) {
  const {
    method = 'GET',
    params,
    body,
    headers: customHeaders = {},
    skipAuthRedirect = false,
    signal,
  } = options;

  const url = `${path}${buildQueryString(params)}`;

  const headers = {
    Accept: 'application/json',
    ...customHeaders,
  };

  if (body !== undefined && !(body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  // Interceptor token autentikasi (mendukung Bearer token jika diset, selain HTTP-only cookie sesi)
  const token = tokenProvider?.();
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  let fetchConfig = {
    method,
    headers,
    credentials: 'same-origin',
    signal,
    ...(body !== undefined
      ? { body: body instanceof FormData ? body : JSON.stringify(body) }
      : {}),
  };

  for (const interceptor of requestInterceptors) {
    fetchConfig = (await interceptor(fetchConfig, url)) || fetchConfig;
  }

  let response;
  try {
    response = await fetch(url, fetchConfig);
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiClientError(
      0,
      'Tidak dapat terhubung ke server. Periksa koneksi jaringan Anda.'
    );
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  for (const interceptor of responseInterceptors) {
    await interceptor(response, payload);
  }

  if (!response.ok || payload?.success === false) {
    const fieldErrors = normalizeFieldErrors(payload?.errors);
    const defaultMessage =
      response.status === 401
        ? 'Sesi tidak valid. Silakan login kembali.'
        : response.status === 403
          ? 'Anda tidak memiliki akses ke sumber daya ini.'
          : response.status === 404
            ? 'Data tidak ditemukan.'
            : 'Terjadi kesalahan saat memproses permintaan.';

    const error = new ApiClientError(
      response.status,
      payload?.message || defaultMessage,
      fieldErrors,
      payload?.data ?? null
    );

    if (response.status === 401 && !skipAuthRedirect && onUnauthorized) {
      onUnauthorized(error);
    }
    if (response.status === 403 && onForbidden) {
      onForbidden(error);
    }

    throw error;
  }

  return {
    data: payload?.data ?? null,
    message: payload?.message ?? '',
    meta: payload?.meta ?? null,
    raw: payload,
  };
}

export const apiClient = {
  get: (path, options = {}) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options = {}) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options = {}) => request(path, { ...options, method: 'PUT', body }),
  delete: (path, options = {}) => request(path, { ...options, method: 'DELETE' }),
};

/**
 * Helper untuk memetakan ApiClientError ke state form (global error + field errors).
 */
export function extractFormErrors(err) {
  if (err instanceof ApiClientError) {
    return {
      message: err.message,
      fieldErrors: err.errors || {},
      status: err.status,
    };
  }
  return {
    message: err?.message || 'Terjadi kesalahan yang tidak terduga.',
    fieldErrors: {},
    status: 0,
  };
}
