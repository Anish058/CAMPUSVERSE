// One place that talks to the backend. The custom header is our CSRF protection.
async function request(path, method = 'GET', body) {
  const res = await fetch('/api' + path, {
    method, credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'campusverse' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}
export const api = {
  get: (p) => request(p),
  post: (p, b = {}) => request(p, 'POST', b),
  patch: (p, b) => request(p, 'PATCH', b),
  del: (p) => request(p, 'DELETE'),
};
