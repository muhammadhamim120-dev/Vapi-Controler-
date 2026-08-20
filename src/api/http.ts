import { getHttpClient } from './client';

/**
 * Thin, generic, typed wrappers over the shared Axios instance.
 *
 * Services call these instead of Axios directly so that:
 *  - every call automatically flows through the logging + error interceptors
 *  - services only ever deal with response *data* (typed via <T>), never the
 *    full Axios response envelope
 */

export async function get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const res = await getHttpClient().get<T>(url, { params });
  return res.data;
}

export async function post<T>(url: string, body?: unknown): Promise<T> {
  const res = await getHttpClient().post<T>(url, body);
  return res.data;
}

export async function patch<T>(url: string, body?: unknown): Promise<T> {
  const res = await getHttpClient().patch<T>(url, body);
  return res.data;
}

export async function del<T>(url: string): Promise<T> {
  const res = await getHttpClient().delete<T>(url);
  return res.data;
}
