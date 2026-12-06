function network(url, options) {
  return fetch(url, options).catch(() => {
    throw new Error(
      "No pudimos conectar con el servidor. Revisa tu conexión e intenta nuevamente.",
    );
  });
}
let csrf;
async function token() {
  const r = await network("/api/auth/csrf", {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!r.ok) throw new Error("No pudimos iniciar una sesión segura.");
  csrf = await r.json();
  return csrf;
}
export async function api(
  path,
  {
    body,
    method = body ? "POST" : "GET",
    binary = false,
    retry = true,
    signal,
  } = {},
) {
  const mutation = !["GET", "HEAD"].includes(method);
  if (mutation && !csrf) await token();
  const r = await network("/api" + path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(mutation ? { [csrf.headerName]: csrf.token } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: signal || AbortSignal.timeout(20000),
  });
  if (r.ok) return binary ? r.blob() : r.status === 204 ? null : r.json();
  let data;
  try {
    data = await r.json();
  } catch {
    data = { error: "El servidor no está disponible. Intenta nuevamente." };
  }
  if (r.status === 403 && data.code === "FORBIDDEN" && mutation && retry) {
    await token();
    return api(path, { body, method, binary, retry: false, signal });
  }
  const error = new Error(data.error || "No pudimos completar la solicitud.");
  error.status = r.status;
  error.code = data.code;
  if (r.status === 429 || r.status === 503)
    error.retryAfterMs = Math.min(
      300000,
      Math.max(
        1000,
        Number(r.headers.get("Retry-After") || (r.status === 429 ? 60 : 5)) *
          1000,
      ),
    );
  throw error;
}
export function resetCsrf() {
  csrf = undefined;
}
