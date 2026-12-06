import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."),
  local = path.join(root, ".capacity-local"),
  project = "chaka-capacity-v3",
  base = "http://127.0.0.1:9090";
const keep = process.argv.includes("--keep"),
  stop = process.argv.includes("--stop");
const peak = Number(
  process.argv.find((a) => a.startsWith("--vus="))?.slice(6) || 100,
);
if (!Number.isInteger(peak) || peak < 1 || peak > 1000)
  throw new Error("--vus debe estar entre 1 y 1000.");
async function docker(args, { capture = false, allowFailure = false } = {}) {
  const child = spawn("docker", args, {
    cwd: root,
    stdio: [
      "ignore",
      capture ? "pipe" : "inherit",
      capture ? "pipe" : "inherit",
    ],
  });
  let output = "";
  if (capture) {
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (c) => (output += c));
  }
  const code = await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("exit", resolve);
  });
  if (code !== 0 && !allowFailure)
    throw new Error(
      "Falló Docker (" +
        args[0] +
        "), código " +
        code +
        (capture ? ": " + output.slice(-1500) : ""),
    );
  return { code, output };
}
const compose = (args, options) =>
  docker(
    [
      "compose",
      "-p",
      project,
      "--env-file",
      path.join(local, "settings.env"),
      "-f",
      "compose.capacity.yaml",
      ...args,
    ],
    options,
  );
async function cleanup() {
  assert.equal(
    await fs.readFile(path.join(local, "OWNED_TEST_STACK"), "utf8"),
    project,
  );
  const volumes = (
    await docker(
      [
        "volume",
        "ls",
        "--filter",
        "label=com.docker.compose.project=" + project,
        "--format",
        "{{.Name}}",
      ],
      { capture: true },
    )
  ).output
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  for (const volume of volumes) assert.ok(volume.startsWith(project + "_"));
  await compose(["down", "--volumes", "--remove-orphans"]);
  await fs.rm(path.join(local, "accounts.json"), { force: true });
}
if (stop) {
  await cleanup();
  process.exit(0);
}
await fs.mkdir(path.join(local, "results"), { recursive: true, mode: 0o700 });
const marker=await fs.readFile(path.join(local,'OWNED_TEST_STACK'),'utf8').catch(e=>{if(e.code==='ENOENT')return null;throw e});
if(marker!==null)assert.equal(marker,project,'Marcador de ensayo no válido.');
if(marker===null){
  const existing=(await docker(['ps','-a','--filter','label=com.docker.compose.project='+project,'--format','{{.ID}}'],{capture:true})).output.trim();
  const existingVolumes=(await docker(['volume','ls','--filter','label=com.docker.compose.project='+project,'--format','{{.Name}}'],{capture:true})).output.trim();
  if(existing||existingVolumes)throw new Error('Existe un proyecto con el mismo nombre sin un marcador propio. Revisa sus recursos antes de continuar.');
}
try {
  await fs.writeFile(
    path.join(local, "settings.env"),
    [
      "DATABASE_PASSWORD",
      "POSTGRES_ADMIN_PASSWORD",
      "REDIS_PASSWORD",
      "BOOTSTRAP_ADMIN_PASSWORD",
    ]
      .map((k) => k + "=" + randomBytes(32).toString("hex"))
      .join("\n") + "\n",
    { flag: "wx", mode: 0o600 },
  );
} catch (e) {
  if (e.code !== "EEXIST") throw e;
}
await fs.writeFile(path.join(local, "OWNED_TEST_STACK"), project, {
  mode: 0o600,
});
if (!process.argv.includes("--skip-build")) {
  await docker(["build", "-t", "chaka:3.0.0", "."]);
  await docker([
    "build",
    "--target",
    "capacity",
    "-t",
    "chaka:3.0.0-capacity",
    ".",
  ]);
}
async function ready(origin) {
  const end = Date.now() + 180000;
  while (Date.now() < end) {
    try {
      if (
        (
          await fetch(origin + "/actuator/health/readiness", {
            signal: AbortSignal.timeout(2000),
          })
        ).ok
      )
        return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("No inició " + origin);
}
async function call(origin, route, user, { body, csrf, status = 200 } = {}) {
  const r = await fetch(origin + route, {
    method: body ? "POST" : "GET",
    headers: {
      Cookie: user.cookie,
      ...(body
        ? { "Content-Type": "application/json", "X-CSRF-TOKEN": csrf }
        : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(r.status, status, route + " en " + origin);
  return r.headers.get("content-type")?.includes("application/json")
    ? r.json()
    : r.arrayBuffer();
}
let summary;
try {
  await compose(["up", "-d", "app", "app2", "proxy"]);
  await fs.rm(path.join(local, "results/report.json"), { force: true });
  await ready(base);
  await ready("http://127.0.0.1:9091");
  await ready("http://127.0.0.1:9092");
  const seed = (
    await docker(
      [
        "compose",
        "-p",
        project,
        "--env-file",
        path.join(local, "settings.env"),
        "-f",
        "compose.capacity.yaml",
        "ps",
        "-a",
        "-q",
        "seed",
      ],
      { capture: true },
    )
  ).output.trim();
  assert.match(seed, /^[a-f0-9]{12,64}$/);
  await docker([
    "cp",
    seed + ":/app/fixtures/accounts.json",
    path.join(local, "accounts.json"),
  ]);
  await fs.chmod(path.join(local, "accounts.json"), 0o600);
  const fixture = JSON.parse(
      await fs.readFile(path.join(local, "accounts.json"), "utf8"),
    ),
    user = fixture.users[0],
    admin = fixture.admin;
  assert.equal(fixture.registeredAccounts, 10000);
  assert.equal((await call(base, "/api/admin/operations", admin)).users, 10000);
  for (const origin of ["http://127.0.0.1:9091", "http://127.0.0.1:9092"])
    assert.equal((await call(origin, "/api/state", user)).ownerId, user.id);
  const token = (await call("http://127.0.0.1:9091", "/api/auth/csrf", user))
    .token;
  const action = {
      id: randomUUID(),
      type: "energy",
      payload: { energy: "high", minutes: 30 },
    },
    body = { ownerId: user.id, actions: [action] };
  const first = await call("http://127.0.0.1:9091", "/api/sync", user, {
      body,
      csrf: token,
    }),
    repeat = await call("http://127.0.0.1:9092", "/api/sync", user, {
      body,
      csrf: token,
    });
  assert.equal(first.state.revision, repeat.state.revision);
  assert.equal(
    (await call(base, "/api/admin/users?q=capacity-00000&role=STUDENT", admin))
      .length,
    1,
  );
  assert.equal((await call(base, "/api/admin/users?q=%25", admin)).length, 0);
  await call(base, "/api/admin/users", user, { status: 403 });
  await call(base, "/api/submissions/" + fixture.users[1].id + "/file", user, {
    status: 404,
  });
  for (let i = 0; i < 21; i++)
    await call(
      i % 2 ? "http://127.0.0.1:9091" : "http://127.0.0.1:9092",
      "/api/auth/forgot",
      user,
      {
        body: { email: "not-an-account@chaka.test" },
        csrf: token,
        status: i < 20 ? 200 : 429,
      },
    );
  console.log(
    "10 000 cuentas: permisos, filtros, sesión y CSRF entre instancias, idempotencia y límite compartido: OK.",
  );
  process.env.CAPACITY_VUS = String(peak);
  const load = await compose(["run", "--rm", "--no-deps", "load"], {
    allowFailure: true,
  });
  summary = JSON.parse(
    await fs.readFile(path.join(local, "results/summary.json"), "utf8"),
  );
  const diagnostic = await compose(
    ["logs", "--no-color", "--tail", "300", "proxy", "app", "app2"],
    { capture: true, allowFailure: true },
  );
  await fs.writeFile(path.join(local, "results/server.log"), diagnostic.output);
  await compose(["stop", "app2"]);
  await new Promise((r) => setTimeout(r, 1800));
  for (let i = 0; i < 4; i++)
    assert.equal((await call(base, "/api/state", user)).ownerId, user.id);
  await compose(["stop", "redis"]);
  await new Promise((r) => setTimeout(r, 300));
  await call("http://127.0.0.1:9091", "/api/state", user, { status: 503 });
  await compose(["start", "redis"]);
  await ready("http://127.0.0.1:9091");
  assert.equal((await call(base, "/api/state", user)).ownerId, user.id);
  const report = {
    date: new Date().toISOString(),
    registeredAccounts: 10000,
    peakVirtualUsers: peak,
    authenticatedSessionsSeeded: 1000,
    instances: 2,
    database: "PostgreSQL 17.12",
    transport: "HTTP loopback de ensayo, perfil prod en Java",
    thresholdsPassed: load.code === 0,
    requests: summary.metrics.http_reqs,
    latencyMs: summary.metrics.http_req_duration,
    failures: summary.metrics.http_req_failed,
    checks: summary.metrics.checks,
    errorCodes: Object.fromEntries(
      Object.entries(summary.metrics).filter(([name]) =>
        name.startsWith("errors_"),
      ),
    ),
    verified: [
      "sesión y CSRF entre dos instancias",
      "sin duplicar acciones entre instancias",
      "búsqueda y permisos con 10000 cuentas",
      "límites Redis compartidos",
      "continuidad al detener una instancia",
      "503 sin omitir límites al detener Redis y recuperación posterior",
    ],
    excluded: [
      "inicio de sesión masivo y hashes de contraseña",
      "pagos, correo y OpenAI reales",
      "TLS público y redes de usuarios reales",
      "10000 usuarios simultáneos",
      "alta disponibilidad de base, Redis y servidor físico",
    ],
  };
  await fs.writeFile(
    path.join(local, "results/report.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log("Ensayo terminado. Informe: .capacity-local/results/report.json");
  assert.equal(
    load.code,
    0,
    "La carga no cumplió los umbrales. Consulta summary.json.",
  );
} catch (error) {
  await compose(["logs", "--tail", "20", "proxy", "seed", "app", "app2"], {
    allowFailure: true,
  });
  throw error;
} finally {
  if (!keep) await cleanup();
  else
    console.log(
      "Entorno de ensayo conservado. Retíralo con npm run capacity:stop.",
    );
}
