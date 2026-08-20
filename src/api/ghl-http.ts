import { getGhlClient } from './ghl-client';

/**
 * Thin, typed wrappers over the GoHighLevel Axios instance — the GHL analog of
 * api/http.ts. Every call flows through the GHL logging + error interceptors.
 *
 * `opts.headers` allows per-request overrides (some LeadConnector endpoints —
 * calendars, conversations — require a different `Version` date than the
 * client default), and `opts.params` carries query parameters.
 */
export interface GhlRequestOpts {
  params?: Record<string, unknown>;
  headers?: Record<string, string>;
}

export async function ghlGet<T>(url: string, opts?: GhlRequestOpts): Promise<T> {
  const res = await getGhlClient().get<T>(url, { params: opts?.params, headers: opts?.headers });
  return res.data;
}

export async function ghlPost<T>(url: string, body?: unknown, opts?: GhlRequestOpts): Promise<T> {
  const res = await getGhlClient().post<T>(url, body, {
    params: opts?.params,
    headers: opts?.headers,
  });
  return res.data;
}

export async function ghlPut<T>(url: string, body?: unknown, opts?: GhlRequestOpts): Promise<T> {
  const res = await getGhlClient().put<T>(url, body, {
    params: opts?.params,
    headers: opts?.headers,
  });
  return res.data;
}

export async function ghlDelete<T>(url: string, opts?: GhlRequestOpts): Promise<T> {
  const res = await getGhlClient().delete<T>(url, {
    params: opts?.params,
    headers: opts?.headers,
  });
  return res.data;
}
