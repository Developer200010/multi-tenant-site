import axios from 'axios';

// Access token lives in memory only; the refresh token is an httpOnly cookie.
let accessToken = null;
let onSessionExpired = () => {};

export const setAccessToken = (token) => { accessToken = token; };
export const setSessionExpiredHandler = (fn) => { onSessionExpired = fn; };

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// One shared refresh request, so parallel 401s don't trigger several refreshes.
let refreshing = null;
export function refreshSession() {
  refreshing ??= api
    .post('/auth/refresh', null, { _skipAuthRetry: true })
    .then(({ data }) => {
      setAccessToken(data.accessToken);
      return data;
    })
    .finally(() => { refreshing = null; });
  return refreshing;
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && original && !original._retry && !original._skipAuthRetry && accessToken) {
      original._retry = true;
      try {
        await refreshSession();
        return api(original);
      } catch {
        setAccessToken(null);
        onSessionExpired();
      }
    }
    return Promise.reject(error);
  },
);

export function getErrorMessage(err) {
  return err?.response?.data?.error?.message || err?.message || 'Something went wrong';
}

// Field errors from the API's validation response: { email: '...', 'card.number': '...' }
export function getFieldErrors(err) {
  return err?.response?.data?.error?.details || {};
}

export default api;
