export async function api(url, body) {
  let res;
  try {
    res = await fetch(url, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('Cannot reach the server. Check that it is running, then try again.');
  }
  const data = await res.json().catch(() => ({ error: 'The server sent an unreadable reply.' }));
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status });
  return data;
}
