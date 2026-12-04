/* Tiny JSON client for the Express API. Every write is sent as JSON (the server requires it). */

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data: Record<string, unknown> = {}
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = init.method ?? (init.body === undefined ? "GET" : "POST");
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: method === "GET" ? { Accept: "application/json" } : { "Content-Type": "application/json", Accept: "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(init.body ?? {}),
  });
  let data: Record<string, unknown> = {};
  try {
    data = await res.json();
  } catch {
    /* empty or non-JSON body */
  }
  if (!res.ok) {
    // A lapsed admin session sends you back to sign-in.
    if (res.status === 401 && path.startsWith("/api/admin") && !path.endsWith("/login") && location.pathname !== "/admin/login") {
      const next = encodeURIComponent(location.pathname + location.search);
      location.assign(`/admin/login?next=${next}`);
    }
    const message = (data.error as string) || (data.message as string) || `Request failed (${res.status})`;
    throw new ApiError(message, res.status, data);
  }
  return data as T;
}

/** Form fields as a plain object (unchecked checkboxes are simply absent, as with FormData). */
export function formObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") out[k] = v;
  return out;
}
