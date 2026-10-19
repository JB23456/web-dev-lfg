let csrfToken;

// All pages use this wrapper so credentials, CSRF headers, JSON parsing, and error messages stay consistent.
export async function request(path, options = {}) {
  const method = options.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    csrfToken ??= (
      await fetch('/api/csrf', { credentials: 'include' }).then((response) => response.json())
    ).token;
  }
  // Same-origin cookies carry the session; the token header protects every mutating request.
  const response = await fetch(path, {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(method !== 'GET' ? { 'x-csrf-token': csrfToken } : {}),
      ...(options.headers || {}),
    },
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || 'Something went wrong.');
  if (data.csrfToken) csrfToken = data.csrfToken;
  return data;
}

export const get = (path) => request(path);
export const send = (path, method, body) => request(path, { method, body: JSON.stringify(body) });
