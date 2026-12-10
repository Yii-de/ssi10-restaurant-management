import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export const TOKEN_KEY = 'ssi10_token';
export const USER_KEY = 'ssi10_user';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      // A failed login attempt also returns 401: let the login form show its own error.
      const isLoginRequest = (error.config?.url ?? '').includes('/auth/login');
      if (!isLoginRequest) {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        if (window.location.pathname !== '/login') {
          window.location.assign('/login');
        }
      }
    }
    return Promise.reject(error);
  },
);

interface ApiErrorBody {
  message?: unknown;
  detail?: unknown;
  title?: unknown;
  errors?: Record<string, unknown>;
}

const asText = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value : null;

/**
 * Extract a human-readable message from an API error.
 * Supports `{ message }` (controllers) and ASP.NET ProblemDetails (`detail`, `title`, `errors`).
 */
export const getApiErrorMessage = (
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string => {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return 'Cannot reach the server. Check your connection or that the API is running.';
    }
    const body = error.response.data as ApiErrorBody | string | undefined;
    if (typeof body === 'string') return asText(body) ?? fallback;
    if (body && typeof body === 'object') {
      const direct = asText(body.message) ?? asText(body.detail);
      if (direct) return direct;
      if (body.errors && typeof body.errors === 'object') {
        const first = Object.values(body.errors).flat().map(asText).find(Boolean);
        if (first) return first;
      }
      return asText(body.title) ?? fallback;
    }
    return fallback;
  }
  if (error instanceof Error) return asText(error.message) ?? fallback;
  return fallback;
};
