import axios, { AxiosRequestConfig, AxiosResponse, AxiosRequestHeaders } from 'axios';
import Cookies from 'js-cookie';

const api = axios.create({
  baseURL: 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json'
  }
});

const inflight = new Map<string, Promise<AxiosResponse<unknown>>>();
const cache = new Map<string, { ts: number; data: unknown }>();
const TTL = 60000;

api.interceptors.request.use((config) => {
  const token = Cookies.get('token');
  if (token) {
    const headers: AxiosRequestHeaders = (config.headers as AxiosRequestHeaders) || {};
    headers['x-auth-token'] = token as unknown as string;
    config.headers = headers;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
      // Global Logout on Unauthorized/Forbidden
      Cookies.remove('token');
      localStorage.removeItem('token');
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export async function getCached<T = unknown, D = unknown>(url: string, config?: AxiosRequestConfig<D>): Promise<AxiosResponse<T, D>> {
  const base = api.defaults.baseURL || '';
  const fullUrl = base + url;
  const key = `${fullUrl}:${JSON.stringify((config && config.params) || {})}`;
  const now = Date.now();
  const cached = cache.get(key);
  if (cached && now - cached.ts < TTL) {
    return {
      data: cached.data as T,
      status: 200,
      statusText: 'OK',
      headers: {},
      config: (config || {}) as AxiosRequestConfig<D>,
      request: {}
    } as AxiosResponse<T, D>;
  }
  const pending = inflight.get(key);
  if (pending) {
    return pending as Promise<AxiosResponse<T, D>>;
  }
  const p = api.get<T, AxiosResponse<T, D>, D>(url, config)
    .then((res) => {
      cache.set(key, { ts: Date.now(), data: res.data });
      inflight.delete(key);
      return res;
    })
    .catch((err) => {
      inflight.delete(key);
      throw err;
    });
  inflight.set(key, p as Promise<AxiosResponse<unknown>>);
  return p;
}

export default api;
