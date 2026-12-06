import React, { useEffect, useRef, useState } from "react";
import { api, resetCsrf } from "./api";
import { useChaka } from "./store";
const go = (route) => {
  location.hash = "/" + route;
  window.scrollTo(0, 0);
};
function Brand() {
  return (
    <a className="brand" href="#/portada">
      <img src="/icon.svg" width="43" height="35" alt="" />
      <b>Chaka</b>
    </a>
  );
}
function Frame({ eyebrow, title, children }) {
  return (
    <main className="account-page" id="main-content" tabIndex={-1}>
      <Brand />
      <section className="onboarding-card">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {children}
      </section>
      <a className="text-link" href="#/portada">
        Volver a la portada
      </a>
    </main>
  );
}
function Field({ label, ...props }) {
  return (
    <label>
      {label}
      <input {...props} />
    </label>
  );
}
function ErrorBox({ error }) {
  return error ? (
    <p className="inline-error" role="alert">
      {error}
    </p>
  ) : null;
}
function download(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
export function AuthScreen({ mode = "register" }) {
  const { authenticate, config } = useChaka(),
    [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [terms, setTerms] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [sent, setSent] = useState(false),
    [show, setShow] = useState(false);
  const register = mode === "register",
    forgot = mode === "forgot";
  return (
    <Frame
      eyebrow={
        forgot ? "RECUPERA TU ACCESO" : "UN PASO PEQUEÑO, UNA CUENTA TUYA"
      }
      title={
        forgot
          ? "Volvamos a abrir tu espacio."
          : register
            ? "Tu primera prueba empieza aquí."
            : "Qué bueno tenerte de vuelta."
      }
    >
      <p>
        {forgot
          ? "Te enviaremos un enlace de un solo uso para elegir una contraseña nueva."
          : register
            ? "Guarda tu avance y continúa desde otro dispositivo cuando lo necesites."
            : "Entra con tu correo y tu contraseña para recuperar tu avance."}
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          setBusy(true);
          try {
            if (forgot) {
              await api("/auth/forgot", { body: { email } });
              setSent(true);
            } else {
              await authenticate(mode, {
                email,
                password,
                ...(register ? { name, terms } : {}),
              });
              go(register ? "preferencias" : "inicio");
            }
          } catch (e) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {register && (
          <Field
            label="Tu nombre o alias"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={50}
            autoComplete="nickname"
            required
          />
        )}
        <Field
          label="Correo electrónico"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          maxLength={254}
          autoComplete="email"
          required
        />
        {!forgot && (
          <>
            <Field
              label="Contraseña"
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={register ? 12 : 1}
              maxLength={128}
              autoComplete={register ? "new-password" : "current-password"}
              required
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShow(!show)}
              aria-pressed={show}
            >
              {show ? "Ocultar contraseña" : "Mostrar contraseña"}
            </button>
            {register && (
              <p className="form-hint">
                Usa al menos 12 caracteres. Una frase larga que recuerdes
                también sirve.
              </p>
            )}
          </>
        )}
        {register && (
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
              required
            />
            <span>
              Acepto las{" "}
              <a href="#/condiciones" target="_blank" rel="noopener">
                condiciones
              </a>{" "}
              y la{" "}
              <a href="#/privacidad" target="_blank" rel="noopener">
                política de privacidad
              </a>
              .
            </span>
          </label>
        )}
        <ErrorBox error={error} />
        {sent && (
          <p className="success-note" role="status">
            Si existe una cuenta con ese correo, recibirás el enlace. Revisa
            también la carpeta de correo no deseado.
          </p>
        )}
        <button className="button" type="submit" disabled={busy}>
          {busy
            ? "Un momento…"
            : forgot
              ? "Enviar enlace"
              : register
                ? "Crear mi cuenta gratuita"
                : "Iniciar sesión"}
        </button>
      </form>
      <div className="auth-links">
        {forgot ? (
          <a href="#/ingresar">Volver a iniciar sesión</a>
        ) : register ? (
          <p>
            ¿Ya tienes una cuenta? <a href="#/ingresar">Inicia sesión</a>
          </p>
        ) : (
          <>
            <a href="#/recuperar">Olvidé mi contraseña</a>
            <p>
              ¿Es tu primera vez? <a href="#/empezar">Crea tu cuenta gratis</a>
            </p>
          </>
        )}
      </div>
      {config.localMailbox && (
        <p className="local-note">
          Entorno local: los correos de esta instalación se pueden consultar en
          el <a href="#/buzon">buzón local</a>.
        </p>
      )}
    </Frame>
  );
}
export function AccountSetup() {
  const { state, commit, tell } = useChaka(),
    [name, setName] = useState(state.profile.name),
    [shift, setShift] = useState(state.profile.shift),
    [minutes, setMinutes] = useState(state.minutes),
    [busy, setBusy] = useState(false);
  return (
    <Frame
      eyebrow="TU TIEMPO TAMBIÉN CUENTA"
      title="Hagamos espacio para tu curiosidad."
    >
      <p>
        Empezamos con diseño para negocios cercanos. Ajusta el ritmo de tu
        primera semana.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await commit("profile", { name, shift });
            await commit("energy", { energy: "medium", minutes });
            go("inicio");
          } catch (e) {
            tell(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field
          label="Tu nombre o alias"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={50}
          required
        />
        <label>
          Tu turno
          <select value={shift} onChange={(e) => setShift(e.target.value)}>
            {["mañana", "tarde", "noche", "rotativo"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend>Tiempo disponible hoy</legend>
          <div className="segmented">
            {[5, 15, 30].map((x) => (
              <button
                type="button"
                key={x}
                aria-pressed={minutes === x}
                onClick={() => setMinutes(x)}
              >
                {x} min
              </button>
            ))}
          </div>
        </fieldset>
        <button className="button" disabled={busy}>
          {busy ? "Guardando…" : "Comenzar mi reto"}
        </button>
      </form>
    </Frame>
  );
}
export function VerifyEmail() {
  const { user, refreshUser, config } = useChaka(),
    [status, setStatus] = useState("idle"),
    [error, setError] = useState("");
  const token = new URLSearchParams(location.hash.split("?")[1]).get("token");
  return (
    <Frame
      eyebrow="UN ENLACE PERSONAL"
      title="Confirma que este correo es tuyo."
    >
      <p>
        Verifica tu correo para enviar tu propuesta y recibir una devolución del
        equipo.
      </p>
      <ErrorBox error={error} />
      {status === "done" ? (
        <>
          <p className="success-note">Tu correo ya está verificado.</p>
          <a className="button" href={user ? "#/inicio" : "#/ingresar"}>
            Continuar
          </a>
        </>
      ) : (
        <button
          className="button"
          disabled={!token || status === "busy"}
          onClick={async () => {
            setStatus("busy");
            try {
              await api("/auth/verify", { body: { token } });
              history.replaceState(null, "", location.pathname + "#/verificar");
              setStatus("done");
              if (user) await refreshUser();
            } catch (e) {
              setError(e.message);
              setStatus("error");
            }
          }}
        >
          {status === "busy" ? "Verificando…" : "Verificar mi correo"}
        </button>
      )}
      {!token && status !== "done" && (
        <p>
          Abre el enlace que recibiste por correo o solicita uno nuevo desde
          Ajustes.
        </p>
      )}
    </Frame>
  );
}
export function ResetPassword() {
  const [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [done, setDone] = useState(false);
  const token = new URLSearchParams(location.hash.split("?")[1]).get("token");
  return (
    <Frame
      eyebrow="RECUPERACIÓN DE CUENTA"
      title="Una contraseña nueva, tu mismo avance."
    >
      {done ? (
        <>
          <p className="success-note">
            Cambiaste tu contraseña. Las sesiones anteriores se cerraron.
          </p>
          <a className="button" href="#/ingresar">
            Iniciar sesión
          </a>
        </>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (password !== confirmation) {
              setError("Las contraseñas no coinciden.");
              return;
            }
            setBusy(true);
            try {
              await api("/auth/reset", { body: { token, password } });
              resetCsrf();
              setDone(true);
              history.replaceState(
                null,
                "",
                location.pathname + "#/restablecer",
              );
            } catch (e) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field
            label="Nueva contraseña"
            type="password"
            minLength={12}
            maxLength={128}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Field
            label="Repite la contraseña"
            type="password"
            minLength={12}
            maxLength={128}
            autoComplete="new-password"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            required
          />
          <ErrorBox error={error} />
          <button className="button" disabled={busy || !token}>
            {busy ? "Guardando…" : "Guardar nueva contraseña"}
          </button>
        </form>
      )}
    </Frame>
  );
}
export function AccountSettings() {
  const {
    state,
    user,
    config,
    commit,
    pending,
    sync,
    syncing,
    logout,
    deleteAccount,
    tell,
    refreshUser,
    queue,
    discardAction,
    syncError,
  } = useChaka();
  const [name, setName] = useState(state.profile.name),
    [shift, setShift] = useState(state.profile.shift),
    [minutes, setMinutes] = useState(state.minutes),
    [current, setCurrent] = useState(""),
    [next, setNext] = useState(""),
    [password, setPassword] = useState(""),
    [remove, setRemove] = useState(false),
    [busy, setBusy] = useState(false);
  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      tell(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">TU CUENTA Y TUS DATOS</p>
          <h1>Tu espacio, bajo tu control.</h1>
          <p className="intro">
            {user.email} ·{" "}
            {user.verified ? "Correo verificado" : "Verificación pendiente"}
          </p>
        </div>
      </div>
      <div className="settings-grid">
        <div className="settings-stack">
          <section className="panel">
            <h2>Tu ritmo</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  await commit("profile", { name, shift });
                  await commit("energy", { energy: state.energy, minutes });
                  tell("Tus preferencias están guardadas.");
                });
              }}
            >
              <Field
                label="Tu nombre o alias"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={50}
                required
              />
              <label>
                Tu turno
                <select
                  value={shift}
                  onChange={(e) => setShift(e.target.value)}
                >
                  {["mañana", "tarde", "noche", "rotativo"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <fieldset>
                <legend>Tiempo disponible</legend>
                <div className="segmented">
                  {[5, 15, 30].map((x) => (
                    <button
                      type="button"
                      key={x}
                      aria-pressed={minutes === x}
                      onClick={() => setMinutes(x)}
                    >
                      {x} min
                    </button>
                  ))}
                </div>
              </fieldset>
              <button className="button" disabled={busy}>
                Guardar preferencias
              </button>
            </form>
          </section>
          <section className="panel">
            <h2>Contraseña y sesión</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  await api("/auth/password", {
                    body: { currentPassword: current, newPassword: next },
                  });
                  resetCsrf();
                  location.href = "/#/ingresar";
                  location.reload();
                });
              }}
            >
              <Field
                label="Contraseña actual"
                type="password"
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                required
              />
              <Field
                label="Nueva contraseña"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                value={next}
                onChange={(e) => setNext(e.target.value)}
                required
              />
              <button className="button secondary" disabled={busy}>
                Cambiar contraseña y cerrar sesiones
              </button>
            </form>
            <button
              className="text-link account-logout"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await logout();
                  go("portada");
                })
              }
            >
              Cerrar sesión
            </button>
          </section>
        </div>
        <div className="settings-stack">
          {!user.verified && (
            <section className="panel verification-panel">
              <h2>Verifica tu correo</h2>
              <p>
                Necesitamos confirmar que el correo es tuyo para recibir y
                revisar tus entregables.
              </p>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const r = await api("/auth/resend", { body: {} });
                    tell(r.message);
                  })
                }
              >
                Reenviar enlace
              </button>
              <button className="text-link" onClick={() => run(refreshUser)}>
                Ya verifiqué mi correo
              </button>
              {config.localMailbox && (
                <a className="text-link" href="#/buzon">
                  Abrir buzón local
                </a>
              )}
            </section>
          )}
          <section className="panel">
            <h2>Sincronización</h2>
            <p>
              {pending
                ? pending + " cambios pendientes."
                : "Tu avance está sincronizado."}
            </p>
            {syncError && <p className="inline-error">{syncError}</p>}
            <button
              className="button secondary"
              disabled={syncing}
              onClick={sync}
            >
              {syncing ? "Sincronizando…" : "Sincronizar ahora"}
            </button>
            {queue.length > 0 && (
              <details className="queue-details">
                <summary>Ver cambios pendientes</summary>
                {queue.slice(0, 20).map((a) => (
                  <div key={a.id}>
                    <span>
                      {a.type === "submission"
                        ? "Entregable: " + a.payload.name
                        : a.type === "complete"
                          ? "Avance del día " + a.payload.day
                          : "Cambio de " + a.type}
                    </span>
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            "¿Descartar este cambio local? El servidor conservará su último estado.",
                          )
                        )
                          run(() => discardAction(a.id));
                      }}
                    >
                      Descartar
                    </button>
                  </div>
                ))}
              </details>
            )}
          </section>
          <section className="panel">
            <h2>Datos y privacidad</h2>
            <p>
              Descarga tu avance local o exporta la información de tu cuenta.
              Los archivos enviados se descargan desde Mis entregables.
            </p>
            <button
              className="text-link"
              onClick={() =>
                download(
                  new Blob([JSON.stringify(state, null, 2)], {
                    type: "application/json",
                  }),
                  "chaka-progreso-local.json",
                )
              }
            >
              Descargar avance local
            </button>
            <button
              className="text-link"
              onClick={() =>
                run(async () =>
                  download(
                    new Blob(
                      [JSON.stringify(await api("/account/export"), null, 2)],
                      { type: "application/json" },
                    ),
                    "chaka-cuenta.json",
                  ),
                )
              }
            >
              Exportar datos de mi cuenta
            </button>
            <a className="text-link" href="#/privacidad">
              Política de privacidad
            </a>
            <button className="danger-link" onClick={() => setRemove(!remove)}>
              Eliminar mi cuenta
            </button>
            {remove && (
              <form
                className="delete-account-box"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => {
                    await deleteAccount(password);
                    go("portada");
                  });
                }}
              >
                <p>
                  Esto elimina tu cuenta, el progreso y los entregables.
                  Descarga antes lo que quieras conservar.
                </p>
                <Field
                  label="Confirma tu contraseña para eliminar"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
                <button className="button danger" disabled={busy}>
                  Eliminar definitivamente mi cuenta
                </button>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setRemove(false)}
                >
                  Cancelar
                </button>
              </form>
            )}
          </section>
          {["ADMIN", "REVIEWER"].includes(user.role) && (
            <a className="curator-link" href="#/revision">
              Abrir revisión de entregables
            </a>
          )}
          {user.role === "ADMIN" && (
            <a className="curator-link" href="#/equipo">
              Administrar equipo
            </a>
          )}
        </div>
      </div>
    </>
  );
}
export function ReviewQueue() {
  const { user, tell } = useChaka(),
    [rows, setRows] = useState([]),
    [page, setPage] = useState(0),
    [drafts, setDrafts] = useState({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    try {
      setRows(await api("/reviews?page=" + page));
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    load();
  }, [page]);
  if (!["ADMIN", "REVIEWER"].includes(user.role))
    return (
      <section className="panel">
        <h1>Acceso del equipo</h1>
        <p>
          Tu cuenta no tiene permisos de revisión. Contacta con la
          administración de Chaka.
        </p>
      </section>
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">REVISIÓN HUMANA</p>
          <h1>Una devolución para avanzar.</h1>
          <p className="intro">
            Descarga la propuesta y registra una fortaleza y una mejora
            concretas.
          </p>
        </div>
        <button className="button secondary" onClick={load} disabled={busy}>
          Actualizar
        </button>
      </div>
      <ErrorBox error={error} />
      {!rows.length && !busy && (
        <div className="empty-state">
          <h2>No hay entregables en esta página.</h2>
        </div>
      )}
      {rows.map((s) => {
        const d = drafts[s.id] || {
          strength: s.strength || "",
          improvement: s.improvement || "",
        };
        return (
          <form
            key={s.id}
            className="panel reviewer-card"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await api("/reviews", { body: { submissionId: s.id, ...d } });
                tell("Devolución publicada.");
                await load();
              } catch (e) {
                tell(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="section-title">
              <div>
                <p className="eyebrow">{s.ownerName}</p>
                <h2>{s.fileName}</h2>
                <p>
                  {s.reviewedAt ? "Revisado" : "Pendiente"} ·{" "}
                  {Math.ceil(s.size / 1024)} KB
                </p>
              </div>
              <button
                type="button"
                className="button secondary"
                onClick={async () => {
                  try {
                    download(
                      await api("/reviews/" + s.id + "/file", { binary: true }),
                      s.fileName,
                    );
                  } catch (e) {
                    tell(e.message);
                  }
                }}
              >
                Descargar archivo
              </button>
            </div>
            <label>
              Una fortaleza
              <textarea
                value={d.strength}
                onChange={(e) =>
                  setDrafts({
                    ...drafts,
                    [s.id]: { ...d, strength: e.target.value },
                  })
                }
                minLength={8}
                maxLength={600}
                required
              />
            </label>
            <label>
              Una mejora concreta
              <textarea
                value={d.improvement}
                onChange={(e) =>
                  setDrafts({
                    ...drafts,
                    [s.id]: { ...d, improvement: e.target.value },
                  })
                }
                minLength={8}
                maxLength={600}
                required
              />
            </label>
            <button className="button" disabled={busy}>
              Publicar devolución
            </button>
          </form>
        );
      })}
      <div className="pagination">
        <button
          className="button secondary"
          disabled={page === 0 || busy}
          onClick={() => setPage(page - 1)}
        >
          Anterior
        </button>
        <span>Página {page + 1}</span>
        <button
          className="button secondary"
          disabled={rows.length < 30 || busy}
          onClick={() => setPage(page + 1)}
        >
          Siguiente
        </button>
      </div>
    </>
  );
}
export function AdminTeam() {
  const requestVersion = useRef(0);
  const { user, tell } = useChaka(),
    [users, setUsers] = useState([]),
    [operations, setOperations] = useState(null),
    [search, setSearch] = useState(""),
    [query, setQuery] = useState(""),
    [role, setRole] = useState("ALL"),
    [page, setPage] = useState(0),
    [error, setError] = useState("");
  const load = async () => {
    const version = ++requestVersion.current;
    try {
      const [u, o] = await Promise.all([
        api(
          "/admin/users?page=" +
            page +
            "&q=" +
            encodeURIComponent(query) +
            "&role=" +
            role,
        ),
        api("/admin/operations"),
      ]);
      if (version !== requestVersion.current) return;
      setUsers(u);
      setOperations(o);
      setError("");
    } catch (e) {
      if (version === requestVersion.current) setError(e.message);
    }
  };
  useEffect(() => {
    load();
  }, [page, query, role]);
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(0);
      setQuery(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  if (user.role !== "ADMIN") return <h1>Acceso reservado a administración.</h1>;
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">ADMINISTRACIÓN</p>
          <h1>Tu equipo y la operación.</h1>
        </div>
      </div>
      <ErrorBox error={error} />
      {operations && (
        <div className="operations-grid">
          {[
            ["users", "Cuentas"],
            ["pendingReviews", "Revisiones pendientes"],
            ["pendingMail", "Correos en cola"],
            ["failedMail", "Correos con fallo"],
          ].map(([key, label]) => (
            <section className="panel" key={key}>
              <strong>{operations[key]}</strong>
              <p>{label}</p>
            </section>
          ))}
        </div>
      )}
      <section className="panel">
        <h2>Permisos del equipo</h2>
        <div className="team-search">
          <label>
            Buscar por nombre o correo
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              maxLength={100}
              placeholder="Escribe el inicio del nombre o correo"
            />
          </label>
          <label>
            Permiso
            <select
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setPage(0);
              }}
            >
              <option value="ALL">Todos</option>
              <option value="STUDENT">Participantes</option>
              <option value="REVIEWER">Revisores</option>
              <option value="ADMIN">Administradores</option>
            </select>
          </label>
        </div>
        <p>
          Un cambio de rol cierra las sesiones de esa cuenta. El revisor puede
          consultar los entregables; la administración también gestiona
          permisos.
        </p>
        <div className="team-list">
          {users.length === 0 && (
            <p role="status">No hay cuentas que coincidan con tu búsqueda.</p>
          )}
          {users.map((u) => (
            <article key={u.id}>
              <div>
                <strong>{u.name}</strong>
                <small>{u.email}</small>
              </div>
              <label>
                <span className="sr-only">Rol de {u.name}</span>
                <select
                  disabled={u.id === user.id}
                  value={u.role}
                  onChange={async (e) => {
                    try {
                      await api("/admin/users/" + u.id + "/role", {
                        body: { role: e.target.value },
                      });
                      tell("Permiso actualizado.");
                      load();
                    } catch (e) {
                      tell(e.message);
                    }
                  }}
                >
                  {[
                    ["STUDENT", "Participante"],
                    ["REVIEWER", "Revisor"],
                    ["ADMIN", "Administrador"],
                  ].map(([id, t]) => (
                    <option key={id} value={id}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </article>
          ))}
        </div>
        <div className="pagination">
          <button
            className="button secondary"
            disabled={!page}
            onClick={() => setPage(page - 1)}
          >
            Anterior
          </button>
          <span>Página {page + 1}</span>
          <button
            className="button secondary"
            disabled={users.length < 30}
            onClick={() => setPage(page + 1)}
          >
            Siguiente
          </button>
        </div>
      </section>
    </>
  );
}
export function Mailbox() {
  const [rows, setRows] = useState([]),
    [error, setError] = useState("");
  const load = () =>
    api("/dev/mail")
      .then(setRows)
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);
  return (
    <Frame eyebrow="SOLO ENTORNO LOCAL" title="Buzón de pruebas">
      <p>
        Este buzón permite probar los enlaces en tu equipo. No existe en el
        perfil de producción.
      </p>
      <ErrorBox error={error} />
      <button className="button secondary" onClick={load}>
        Actualizar buzón
      </button>
      {rows.map((r) => (
        <article className="mail-card" key={r.id}>
          <strong>{r.subject}</strong>
          <small>Para {r.recipient}</small>
          <p>
            {r.body.split(/(https?:\/\/\S+)/).map((x, j) =>
              /^https?:/.test(x) ? (
                <a key={j} href={x}>
                  {x}
                </a>
              ) : (
                <React.Fragment key={j}>{x}</React.Fragment>
              ),
            )}
          </p>
        </article>
      ))}
    </Frame>
  );
}
export function Legal({ privacy = false }) {
  const { config } = useChaka();
  return (
    <main className="legal-page" id="main-content" tabIndex={-1}>
      <Brand />
      <article className="panel">
        <p className="eyebrow">VERSIÓN 6 DE DICIEMBRE DE 2026</p>
        <h1>{privacy ? "Política de privacidad" : "Condiciones de Chaka"}</h1>
        {privacy ? (
          <>
            <h2>Qué guardamos y para qué</h2>
            <p>
              Guardamos tu correo, alias, contraseña protegida mediante una
              función de derivación, preferencias, avances, entregables,
              revisiones y los registros necesarios para administrar tu cuenta.
              Usamos esta información para prestar el servicio, recuperar el
              acceso y conservar tu progreso.
            </p>
            <h2>Tu dispositivo y los proveedores</h2>
            <p>
              El navegador guarda una copia del avance y los cambios pendientes
              para trabajar sin conexión. La sesión utiliza una cookie
              protegida. Las grabaciones de práctica permanecen en esa pantalla
              y se descartan al salir. La práctica escrita no se conserva como
              historial en el servidor.
            </p>
            <p>
              Si eliges usar la conversación con IA cuando esté habilitada, la
              frase escrita se enviará al proveedor indicado antes de comenzar.
              El pago se realiza en la página del proveedor de pagos; Chaka no
              recibe números de tarjeta. El proveedor de correo recibe la
              dirección y el mensaje necesario para verificar o recuperar tu
              cuenta.
            </p>
            <h2>Conservación y control</h2>
            <p>
              Desde Ajustes puedes exportar los datos y eliminar la cuenta, el
              progreso y los entregables. Los enlaces de acceso caducan y los
              correos enviados se eliminan de la cola a los siete días. Las
              copias de seguridad operativas pueden conservar temporalmente
              información hasta su rotación; el equipo debe atender las
              solicitudes pendientes al restaurarlas.
            </p>
            <p>
              No subas documentos de identidad, datos financieros ni información
              de otras personas en tus propuestas. Los revisores autorizados
              pueden consultar el contenido de los entregables.
            </p>
          </>
        ) : (
          <>
            <h2>Una experiencia para explorar</h2>
            <p>
              Chaka ofrece actividades de práctica vocacional, un taller y
              revisión de entregables. La primera ruta es gratuita. Completar
              actividades reconoce participación; no equivale a un título, una
              acreditación profesional ni una garantía de empleo o ingresos.
            </p>
            <h2>Tu cuenta y tus trabajos</h2>
            <p>
              Cuida tu acceso y utiliza contenido propio o que tengas permiso
              para compartir. Conservas la autoría de tus trabajos. Permites que
              el equipo los consulte exclusivamente para prestar el servicio y
              revisarlos.
            </p>
            <h2>Pases y continuidad</h2>
            <p>
              Cuando los cobros estén habilitados, el pase semanal cuesta S/ 4 y
              da acceso durante siete días; el mensual cuesta S/ 12 y da acceso
              durante treinta días. Son compras de una sola vez, sin renovación
              automática. El acceso comienza al confirmarse el pago. Las pausas
              conservan el progreso y el tiempo restante del pase; al retomar se
              ajusta su fecha de vencimiento.
            </p>
            <p>
              Si un pago queda pendiente, el acceso se activa cuando el
              proveedor lo aprueba. Conserva el identificador del pedido para
              consultas o solicitudes de devolución. El equipo tramitará estas
              solicitudes con el proveedor, según las condiciones aplicables; la
              aplicación no ejecuta reembolsos automáticos.
            </p>
            <h2>Práctica de conversaciones</h2>
            <p>
              La práctica representa situaciones generales con respeto. No imita
              a una persona real, no predice su reacción ni sustituye atención
              profesional. Puedes detenerla cuando lo necesites.
            </p>
          </>
        )}
        <h2>Contacto</h2>
        {config.supportEmail ? (
          <p>
            Para consultas sobre el servicio o tus datos:{" "}
            <a href={"mailto:" + config.supportEmail}>{config.supportEmail}</a>.
          </p>
        ) : (
          <p>
            Esta instalación local aún no tiene configurado un correo de
            soporte.
          </p>
        )}
        <a className="text-link" href="#/portada">
          Volver a Chaka
        </a>
      </article>
    </main>
  );
}
