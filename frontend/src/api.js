export default async function api(path, method = "GET", body) {
  const r = await fetch("/api/" + path, {
    method,
    headers: { "X-Garage": "1" },
    body,
  }).catch(() => {
    throw Error("Сервер недоступен. Попробуйте ещё раз");
  });
  const result = await r.json();
  if (!r.ok) {
    if (r.status === 401 && !["me", "login"].includes(path)) location.reload();
    throw Error(result.error);
  }
  return result;
}
