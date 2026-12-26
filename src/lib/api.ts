// Admin Bearer tokens are held strictly in memory (never localStorage/sessionStorage).
let adminToken: string | null = null;

export function setAdminToken(token: string | null) {
  adminToken = token;
}

export function getAdminToken(): string | null {
  return adminToken;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit & { auth?: boolean; token?: string | null } = {}
): Promise<T> {
  const { auth = false, token, headers = {}, cache, ...rest } = options;
  const reqHeaders = new Headers(headers);

  if (!(rest.body instanceof FormData) && !reqHeaders.has('Content-Type') && rest.body) {
    reqHeaders.set('Content-Type', 'application/json');
  }

  const effectiveToken = token ?? adminToken;
  if (auth && effectiveToken) {
    reqHeaders.set('Authorization', `Bearer ${effectiveToken}`);
  }

  const res = await fetch(url, {
    ...rest,
    headers: reqHeaders,
    cache: auth ? 'no-store' : cache,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // ignore JSON parse error
    }
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return (await res.json()) as T;
}

export async function downloadReservationsCsv(token?: string | null): Promise<void> {
  const headers = new Headers();
  const effectiveToken = token ?? adminToken;
  if (effectiveToken) headers.set('Authorization', `Bearer ${effectiveToken}`);
  const res = await fetch('/api/admin/reservations/export', {
    headers,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error('Unable to export reservations.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'la-risacca-reservations.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
