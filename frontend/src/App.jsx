import React, { useEffect, useRef, useState } from "react";
import { useChaka } from "./store";
import {
  AuthScreen,
  AccountSetup,
  VerifyEmail,
  ResetPassword,
  AccountSettings,
  ReviewQueue,
  AdminTeam,
  Mailbox,
  Legal,
} from "./AccountPages";
import { ContinuityPlans, Laboratory, PaymentReturn } from "./ContinuityPages";
import { ProfessionalLanding, WorkspaceOverview } from "./Professional";
import { DemoEntry, DemoSettings, DemoReviewButton } from "./DemoPages";
import { catalog, planFor, nextDay, palettes, designSvg } from "./domain";
const paths = {
  home: "M3 10L12 3l9 7v10H5V10m4 10v-7h6v7",
  book: "M4 4h6l2 2 2-2h6v16h-6l-2 2-2-2H4V4m8 2v16",
  mic: "M8 5a4 4 0 018 0v7a4 4 0 01-8 0V5m-3 6a7 7 0 0014 0m-7 7v4m-4 0h8",
  award: "M7 3h10v9l-5 4-5-4V3m2 12-2 7 5-3 5 3-2-7",
  check: "M5 12l4 4L20 5",
  clock: "M12 8v5l3 2m6-3a9 9 0 11-18 0 9 9 0 0118 0",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  upload: "M12 17V5m-5 5 5-5 5 5M4 17v4h16v-4",
  edit: "M3 17L16 4l4 4L7 21H3v-4m11-11 4 4",
  settings: "M4 7h16M4 17h16M8 4v6m8 4v6",
  wifi: "M3 8a15 15 0 0118 0M6 12a10 10 0 0112 0m-9 4a5 5 0 016 0m-3 4h.01",
  offline:
    "M3 3l18 18M3 8a15 15 0 0111-3m3 1 4 2M6 12a10 10 0 017-2m-4 6a5 5 0 016 0m-3 4h.01",
  close: "M5 5l14 14M5 19L19 5",
  play: "M8 4l13 8-13 8V4",
  pause: "M8 5v14m8-14v14",
  sun: "M12 3v2m0 14v2M3 12h2m14 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2m-1 7a6 6 0 11-12 0 6 6 0 0112 0",
  leaf: "M5 19C-3 6 9 1 21 3c1 13-4 21-16 16m0 0L16 8",
  half: "M12 3a9 9 0 000 18V3Zm0 0a9 9 0 010 18",
  spark: "M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2",
  folder: "M3 6h7l2 3h9v12H3V6",
  refresh: "M20 8V3l-4 3a8 8 0 10 3 11",
  shield: "M12 2l9 4v6c0 6-9 10-9 10S3 18 3 12V6l9-4m-5 10 3 3 6-6",
  trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  menu: "M3 6h18M3 12h18M3 18h18",
  mail: "M3 5h18v14H3V5m0 0 9 8 9-8",
  coffee: "M4 5h12v7a6 6 0 01-12 0V5m12 1h2a3 3 0 010 6h-2M2 21h18",
  info: "M12 11v6m0-10h.01m9 5a9 9 0 11-18 0 9 9 0 0118 0",
  lock: "M6 10h12v11H6V10m3 0V6a3 3 0 016 0v4",
};
export function Icon({ name, size = 22, ...rest }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      <path d={paths[name] || paths.spark} />
    </svg>
  );
}
function Bridge({ light = false }) {
  return (
    <svg className="bridge" viewBox="0 0 80 50" fill="none" aria-hidden="true">
      <path
        d="M5 34Q40-13 75 34"
        stroke={light ? "var(--fresh)" : "var(--brand)"}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M5 34v12m17-31v31m18-40v40m18-31v31m17-12v12"
        stroke="var(--coral)"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
const go = (p) => {
  window.location.hash = "#/" + p;
  window.scrollTo(0, 0);
};
function useRoute() {
  const [r, set] = useState(location.hash.slice(2) || "portada");
  useEffect(() => {
    const fn = () => set(location.hash.slice(2) || "portada");
    window.addEventListener("hashchange", fn);
    return () => window.removeEventListener("hashchange", fn);
  }, []);
  return r;
}
function Button({
  children,
  secondary = false,
  small = false,
  onClick,
  ...props
}) {
  return (
    <button
      className={`button ${secondary ? "secondary" : ""} ${small ? "small" : ""}`}
      onClick={onClick}
      {...props}
    >
      {children}
    </button>
  );
}
function Modal({ title, children, onClose }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => {
      if (el.open) el.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div>
        <button
          className="icon-button modal-close"
          aria-label="Cerrar ventana"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
function Heading({ eyebrow, title, children, action }) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {children && <p className="intro">{children}</p>}
      </div>
      {action}
    </div>
  );
}
function Install({ compact = false }) {
  const [prompt, setPrompt] = useState(null),
    [help, setHelp] = useState(false),
    [installed, setInstalled] = useState(
      matchMedia("(display-mode: standalone)").matches,
    );
  useEffect(() => {
    const on = (e) => {
      e.preventDefault();
      setPrompt(e);
    };
    const done = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", on);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", on);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  if (installed) return null;
  return (
    <>
      <button
        className={compact ? "install-link" : "button secondary"}
        onClick={async () => {
          if (prompt) {
            await prompt.prompt();
            const c = await prompt.userChoice;
            if (c.outcome === "accepted") setPrompt(null);
          } else setHelp(true);
        }}
      >
        <Icon name="download" size={18} />
        Instalar Chaka
      </button>
      {help && (
        <Modal title="Lleva Chaka contigo" onClose={() => setHelp(false)}>
          <p>
            En Chrome o Edge, abre el menú del navegador y busca{" "}
            <strong>Instalar aplicación</strong>. En iPhone, usa Compartir y
            después <strong>Añadir a pantalla de inicio</strong>.
          </p>
          <p className="subtle">
            La instalación depende del navegador. En un móvil, abre la
            aplicación desde una dirección HTTPS. La versión local funciona en
            este equipo.
          </p>
          <Button onClick={() => setHelp(false)}>Entendido</Button>
        </Modal>
      )}
    </>
  );
}
const nav = [
  ["inicio", "home", "Mi espacio"],
  ["reto", "book", "Mi reto"],
  ["taller", "edit", "Taller de diseño"],
  ["practicar", "mic", "Practicar"],
  ["logros", "award", "Mi progreso"],
];
function Shell({ route, children }) {
  const { state, user, pending, online, syncing, syncError, authExpired } =
    useChaka();
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    setMenu(false);
  }, [route]);
  useEffect(() => {
    const close = (e) => {
      if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  return (
    <div className="shell">
      <aside className={"sidebar " + (menu ? "is-open" : "")}>
        <button
          className="icon-button sidebar-close"
          aria-label="Cerrar menú de navegación"
          onClick={() => setMenu(false)}
        >
          <Icon name="close" />
        </button>
        <a className="brand" href="#/inicio">
          <Bridge />
          <b>Chaka</b>
        </a>
        <p className="sidebar-label">TU PRIMERA PRUEBA</p>
        <nav>
          {nav.map(([key, ic, t]) => (
            <a
              href={"#/" + key}
              key={key}
              aria-current={route === key ? "page" : undefined}
              onClick={() => setMenu(false)}
            >
              <Icon name={ic} />
              {t}
            </a>
          ))}
        </nav>
        <div className="sidebar-week">
          <span>Una semana, a tu ritmo</span>
          <strong>{state.completed.length} de 7 días</strong>
          <div className="progress-track">
            <i style={{ width: (state.completed.length / 7) * 100 + "%" }} />
          </div>
          <small>Cada paso cuenta.</small>
        </div>
        <nav className="secondary-nav">
          {["ADMIN", "REVIEWER"].includes(user?.role) && (
            <a
              href="#/revision"
              aria-current={route === "revision" ? "page" : undefined}
            >
              <Icon name="check" />
              Revisión
            </a>
          )}
          {user?.role === "ADMIN" && (
            <a
              href="#/equipo"
              aria-current={route === "equipo" ? "page" : undefined}
            >
              <Icon name="shield" />
              Equipo
            </a>
          )}
          <a
            href="#/laboratorio"
            aria-current={route === "laboratorio" ? "page" : undefined}
          >
            <Icon name="book" />
            Laboratorio
          </a>
          <a
            href="#/entregables"
            aria-current={route === "entregables" ? "page" : undefined}
          >
            <Icon name="folder" />
            Mis entregables
          </a>
          <a
            href="#/ajustes"
            aria-current={route === "ajustes" ? "page" : undefined}
          >
            <Icon name="settings" />
            Ajustes
          </a>
        </nav>
        <div className="sidebar-bottom">
          <Install compact />
          <p>Hecho para avanzar sin prisa.</p>
        </div>
      </aside>
      {menu && (
        <button
          className="menu-shade"
          aria-label="Cerrar menú"
          onClick={() => setMenu(false)}
        />
      )}
      <div className="workspace">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            aria-label="Abrir menú"
            aria-expanded={menu}
            onClick={() => setMenu(true)}
          >
            <Icon name="menu" />
          </button>
          <span className="breadcrumb">
            Diseño <span>/</span>{" "}
            {nav.find((n) => n[0] === route)?.[2] ||
              {
                equipo: "Equipo",
                revision: "Revisión",
                laboratorio: "Laboratorio",
                ajustes: "Ajustes",
                entregables: "Mis entregables",
                planes: "Planes",
                decision: "Mi decisión",
                pago: "Pedido",
              }[route] ||
              "Diseño"}
          </span>
          <span className={"connection " + (!online ? "offline" : "")}>
            <Icon name={online ? "wifi" : "offline"} size={16} />
            {syncing
              ? "Sincronizando"
              : !online
                ? "Sin conexión"
                : pending
                  ? `${pending} cambio${pending === 1 ? "" : "s"} pendiente${pending === 1 ? "" : "s"}`
                  : "Tu avance está guardado"}
          </span>
          <a href="#/ajustes" className="avatar" aria-label="Abrir mi perfil">
            {state.profile.name.slice(0, 1).toUpperCase()}
          </a>
        </header>
        {!online && (
          <div className="offline-banner">
            <Icon name="offline" size={18} />
            Tu avance queda en este dispositivo. Lo enviaremos cuando vuelva la
            conexión.
          </div>
        )}
        {authExpired && (
          <div className="session-banner">
            Tu sesión terminó. El avance local se conserva.{" "}
            <a href="#/ingresar">Volver a iniciar sesión</a>
          </div>
        )}
        {syncError && !authExpired && (
          <div className="sync-warning" role="status">
            {syncError} <a href="#/ajustes">Revisar cambios</a>
          </div>
        )}
        {user && !user.verified && (
          <div className="verification-banner">
            Verifica tu correo para enviar tus propuestas.{" "}
            <a href="#/ajustes">Ver opciones</a>
          </div>
        )}
        <main className="app-main" id="main-content" tabIndex={-1}>
          {children}
        </main>
        <footer className="workspace-footer">
          <Bridge />
          <span>Un paso a la vez también es avanzar.</span>
        </footer>
      </div>
      <nav className="bottom-nav">
        {nav
          .filter((x) => x[0] !== "taller")
          .map(([k, ic, t]) => (
            <a
              href={"#/" + k}
              key={k}
              aria-current={route === k ? "page" : undefined}
            >
              <Icon name={ic} />
              <span>
                {k === "inicio"
                  ? "Inicio"
                  : k === "reto"
                    ? "Reto"
                    : k === "logros"
                      ? "Progreso"
                      : t}
              </span>
            </a>
          ))}
      </nav>
    </div>
  );
}
function Energy() {
  const { state, commit, tell } = useChaka();
  const plan = planFor(state.energy, state.minutes);
  return (
    <section className="panel energy-panel">
      <div className="section-title">
        <div>
          <p className="eyebrow">ANTES DE EMPEZAR</p>
          <h2>¿Cómo llegaste hoy?</h2>
        </div>
        <span className="pill">Plan de {plan.minutes} minutos</span>
      </div>
      <p className="subtle">
        No hay una respuesta correcta. Tu plan se adapta a lo que puedes dar.
      </p>
      <div className="energy-options">
        {[
          ["high", "sun", "Con energía", "Puedo concentrarme un rato"],
          ["medium", "half", "A medias", "Hoy avanzo con algo pequeño"],
          ["low", "leaf", "Agotado", "Necesito una carga muy ligera"],
        ].map(([v, ic, t, d]) => (
          <button
            key={v}
            className={state.energy === v ? "selected" : ""}
            aria-pressed={state.energy === v}
            onClick={() =>
              commit("energy", { energy: v, minutes: state.minutes }).catch(
                (e) => tell(e.message),
              )
            }
          >
            <Icon name={ic} size={26} />
            <span>
              <strong>{t}</strong>
              <small>{d}</small>
            </span>
            {state.energy === v && <Icon name="check" size={18} />}
          </button>
        ))}
      </div>
    </section>
  );
}
function Week({ interactive = false }) {
  const { state } = useChaka();
  return (
    <div className="week-days">
      {catalog.days.map((d) => (
        <button
          key={d.day}
          disabled={!interactive || d.day > state.completed.length + 1}
          className={
            state.completed.includes(d.day)
              ? "done"
              : d.day === nextDay(state)
                ? "current"
                : ""
          }
          onClick={() => go("reto?dia=" + d.day)}
          aria-label={
            "Día " +
            d.day +
            (state.completed.includes(d.day) ? ", completado" : "")
          }
        >
          <span>
            {state.completed.includes(d.day) ? (
              <Icon name="check" size={18} />
            ) : (
              d.day
            )}
          </span>
          <small>{"Día " + d.day}</small>
        </button>
      ))}
    </div>
  );
}
function Dashboard() {
  const { state, commit, tell } = useChaka();
  const d = catalog.days[nextDay(state) - 1],
    plan = planFor(state.energy, state.minutes);
  return (
    <>
      <Heading eyebrow="MI ESPACIO" title={"Hola, " + state.profile.name + "."}>
        Tu energía marca el ritmo. Tu curiosidad, el rumbo.
      </Heading>
      <WorkspaceOverview state={state} Icon={Icon} />
      <div className="dashboard-grid">
        <section className="today-card">
          <div className="today-art">
            <Bridge light />
          </div>
          <span className="light-kicker">
            {state.completed.length === 7
              ? "TU PRIMERA SEMANA, COMPLETA"
              : `DÍA ${d.day} DE 7 · DISEÑO`}
          </span>
          <h2>
            {state.completed.length === 7
              ? "Ya sabes algo que antes no sabías."
              : state.paused
                ? "Tu prueba puede esperar."
                : d.title + "."}
          </h2>
          <p>
            {state.completed.length === 7
              ? "Reúne lo que aprendiste y elige qué quieres hacer después."
              : state.paused
                ? "Lo que avanzaste sigue aquí. Retoma cuando tengas espacio."
                : d.description}
          </p>
          <div className="today-meta">
            <span>
              <Icon name="clock" size={17} />
              {plan.minutes} minutos
            </span>
            <span>
              <Icon name="book" size={17} />1 concepto
            </span>
          </div>
          <Button
            onClick={async () => {
              if (state.paused) {
                await commit("pause", { paused: false });
                tell("Retomamos a tu ritmo.");
              } else go(state.completed.length === 7 ? "decision" : "reto");
            }}
          >
            {state.paused
              ? "Retomar mi prueba"
              : state.completed.length === 7
                ? "Decidir mi siguiente paso"
                : "Ver lo que me toca hoy"}
          </Button>
        </section>
        <section className="panel week-panel">
          <p className="eyebrow">PEQUEÑOS PASOS, PROGRESO REAL</p>
          <h2>Tu primera semana</h2>
          <Week interactive />
          <div className="week-count">
            <strong>
              {state.completed.length}
              <span>/7</span>
            </strong>
            <p>
              días practicados
              <br />
              <span>Sin rachas que te presionen.</span>
            </p>
          </div>
          <a className="text-link" href="#/logros">
            Ver mi progreso
          </a>
        </section>
      </div>
      <Energy />
      <div className="bottom-pair">
        <a href="#/taller" className="feature-row">
          <span className="feature-icon">
            <Icon name="edit" />
          </span>
          <div>
            <h3>Tu primera pieza, hecha por ti</h3>
            <p>Prueba colores, un símbolo y el nombre de un negocio.</p>
          </div>
        </a>
        <a href="#/practicar" className="feature-row">
          <span className="feature-icon pale-gold">
            <Icon name="mic" />
          </span>
          <div>
            <h3>Ensaya esa conversación</h3>
            <p>Practica cómo explicar lo que quieres explorar.</p>
          </div>
        </a>
      </div>
    </>
  );
}
function DayPage() {
  const { state, commit, tell } = useChaka();
  const requested = Number(
    new URLSearchParams(location.hash.split("?")[1]).get("dia"),
  );
  const day =
    requested >= 1 && requested <= Math.min(7, state.completed.length + 1)
      ? requested
      : nextDay(state);
  const d = catalog.days[day - 1],
    plan = planFor(state.energy, state.minutes);
  const [note, setNote] = useState(state.notes[day] || ""),
    [saving, setSaving] = useState(false),
    [done, setDone] = useState(false);
  useEffect(() => {
    setNote(state.notes[day] || "");
  }, [day]);
  const complete = state.completed.includes(day);
  return (
    <>
      <Heading
        eyebrow={"MI RETO · DÍA " + day + " DE 7"}
        title={d.title}
        action={
          <a
            className="button secondary small"
            href="/kit-reto-diseno.pdf"
            download
          >
            <Icon name="download" size={18} />
            Kit del reto
          </a>
        }
      >
        {d.description}
      </Heading>
      <Week interactive />
      <div className="lesson-grid">
        <section className="panel lesson-panel">
          <div className="lesson-top">
            <span className="pill">
              <Icon name="clock" size={16} />
              {plan.minutes} minutos
            </span>
            <span className="subtle">Modo {plan.mode.toLowerCase()}</span>
          </div>
          <h2>
            {plan.minutes === 5
              ? "Hoy basta un pequeño paso."
              : "Lo que te toca hoy"}
          </h2>
          <ol className="lesson-steps">
            {(plan.minutes === 5 ? [d.seed] : d.steps.slice(0, plan.steps)).map(
              (t, j) => (
                <li key={t}>
                  <span>{j + 1}</span>
                  <p>{t}</p>
                </li>
              ),
            )}
          </ol>
          <div className="lesson-tip">
            <Icon name="spark" />
            <p>{d.tip}</p>
          </div>
          <label className="reflection-label">
            {d.reflection}
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Una idea breve es suficiente. Puedes dejarlo vacío."
              maxLength={1200}
              rows={3}
            />
          </label>
          <div className="lesson-actions">
            <Button
              disabled={saving || complete || state.paused}
              onClick={async () => {
                setSaving(true);
                try {
                  await commit("complete", { day, note });
                  setDone(true);
                } catch (e) {
                  tell(e.message);
                } finally {
                  setSaving(false);
                }
              }}
            >
              <Icon name="check" size={18} />
              {complete
                ? "Día completado"
                : saving
                  ? "Guardando…"
                  : "He practicado este concepto"}
            </Button>
            <Button secondary onClick={() => go("taller")}>
              Abrir mi taller
            </Button>
          </div>
          {state.paused && (
            <p className="form-hint">
              Tu prueba está en pausa. Retómala desde Inicio cuando quieras.
            </p>
          )}
        </section>
        <aside className="lesson-aside">
          <div className="panel">
            <p className="eyebrow">AL TERMINAR LA SEMANA</p>
            <h3>
              Una propuesta para
              <br />
              un negocio cercano.
            </h3>
            <div
              className="mini-design"
              dangerouslySetInnerHTML={{ __html: designSvg(state.design) }}
            />
            <p className="subtle">
              Un nombre, un símbolo, una paleta y una publicación. Puedes
              trabajar en el taller o en papel.
            </p>
          </div>
          <div className="gentle-note">
            <Icon name="leaf" />
            <p>Tu ritmo puede cambiar. Lo que ya hiciste no se pierde.</p>
            <button
              onClick={() =>
                commit("pause", { paused: !state.paused }).catch((e) =>
                  tell(e.message),
                )
              }
            >
              {state.paused ? "Retomar mi prueba" : "Pausar mi semana"}
            </button>
          </div>
        </aside>
      </div>
      {done && (
        <Modal
          title={
            day === 7
              ? "Completaste tu primera semana."
              : "Un paso más, a tu ritmo."
          }
          onClose={() => setDone(false)}
        >
          <div className="success-symbol">
            <Icon name="check" size={34} />
          </div>
          <p>
            Hoy practicaste <strong>{d.concept.toLowerCase()}</strong>. Este
            avance ya está guardado.
          </p>
          <Button onClick={() => go(day === 7 ? "decision" : "inicio")}>
            {day === 7 ? "Elegir mi siguiente paso" : "Volver a mi espacio"}
          </Button>
        </Modal>
      )}
    </>
  );
}
async function svgBlob(d) {
  const url = URL.createObjectURL(
    new Blob([designSvg(d)], { type: "image/svg+xml" }),
  );
  try {
    const image = new Image();
    await new Promise((res, rej) => {
      image.onload = res;
      image.onerror = rej;
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 800;
    canvas.getContext("2d").drawImage(image, 0, 0, 800, 800);
    return await new Promise((res) => canvas.toBlob(res, "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
function Workshop() {
  const { state, commit, tell } = useChaka();
  const [draft, setDraft] = useState(state.design),
    [busy, setBusy] = useState(false);
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  return (
    <>
      <Heading
        eyebrow="TALLER DE DISEÑO"
        title="Dale forma a una primera idea."
      >
        Un lugar para probar. Cambia algo, mira el resultado y descubre qué
        funciona.
      </Heading>
      <div className="workshop-grid">
        <section className="panel workshop-controls">
          <label>
            Nombre del negocio
            <input
              value={draft.name}
              onChange={(e) => set("name", e.target.value)}
              maxLength={32}
              placeholder="Nombre de tu negocio"
            />
          </label>
          <label>
            Una frase de apoyo
            <input
              value={draft.tagline}
              onChange={(e) => set("tagline", e.target.value)}
              maxLength={60}
            />
          </label>
          <fieldset>
            <legend>Elige un símbolo</legend>
            <div className="symbol-options">
              {[
                ["coffee", "Café"],
                ["leaf", "Hoja"],
                ["sun", "Sol"],
              ].map(([v, t]) => (
                <button
                  key={v}
                  aria-pressed={draft.symbol === v}
                  onClick={() => set("symbol", v)}
                >
                  <Icon name={v} size={27} />
                  {t}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Prueba una paleta</legend>
            <div className="palette-options">
              {Object.entries(palettes).map(([key, p]) => (
                <button
                  key={key}
                  aria-label={"Paleta " + key}
                  aria-pressed={draft.palette === key}
                  onClick={() => set("palette", key)}
                  style={{ background: p.bg, color: p.ink }}
                >
                  <span style={{ background: p.ink }} />
                  <span style={{ background: p.accent }} />
                  {key[0].toUpperCase() + key.slice(1)}
                </button>
              ))}
            </div>
          </fieldset>
          <Button
            onClick={async () => {
              try {
                await commit("design", draft);
                tell("Tu propuesta está guardada.");
              } catch (e) {
                tell(e.message);
              }
            }}
          >
            <Icon name="check" size={18} />
            Guardar mi propuesta
          </Button>
          <p className="form-hint">
            El taller ofrece una plantilla de práctica. Puedes añadir tus
            propias ideas en otra herramienta o en papel.
          </p>
        </section>
        <section className="workshop-result">
          <div
            className="design-preview"
            data-testid="design-preview"
            dangerouslySetInnerHTML={{ __html: designSvg(draft) }}
          />
          <div className="download-options">
            <Button
              secondary
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await commit("design", draft);
                  downloadBlob(await svgBlob(draft), "mi-propuesta-chaka.png");
                } catch (e) {
                  tell("No se pudo exportar. Intenta de nuevo.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Icon name="download" size={19} />
              {busy ? "Preparando imagen…" : "Descargar PNG"}
            </Button>
            <Button
              secondary
              onClick={() =>
                downloadBlob(
                  new Blob([designSvg(draft)], { type: "image/svg+xml" }),
                  "mi-propuesta-chaka.svg",
                )
              }
            >
              Descargar SVG
            </Button>
            <Button onClick={() => go("entregables")}>
              Enviar mi propuesta
            </Button>
          </div>
          <p className="subtle centered">
            Formato cuadrado de 800 × 800 px. Hecho en tu dispositivo.
          </p>
        </section>
      </div>
    </>
  );
}
function Practice() {
  const { commit, tell, practice, config, user } = useChaka();
  const [aiConsent, setAiConsent] = useState(false);
  const [posture, setPosture] = useState("negociador"),
    [person, setPerson] = useState("Papá"),
    [input, setInput] = useState(""),
    [messages, setMessages] = useState([]),
    [feedback, setFeedback] = useState(null),
    [busy, setBusy] = useState(false),
    [pause, setPause] = useState(false),
    [recording, setRecording] = useState(false),
    [seconds, setSeconds] = useState(0),
    [audio, setAudio] = useState("");
  const recorder = useRef(),
    timer = useRef(),
    stream = useRef(),
    audioRef = useRef(""),
    end = useRef();
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages, busy]);
  useEffect(
    () => () => {
      clearInterval(timer.current);
      stream.current?.getTracks().forEach((t) => t.stop());
      if (audioRef.current) URL.revokeObjectURL(audioRef.current);
      window.speechSynthesis?.cancel();
    },
    [],
  );
  async function record() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      tell(
        "La grabación no está disponible aquí. Puedes practicar por escrito.",
      );
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      const chunks = [];
      const r = new MediaRecorder(stream.current);
      recorder.current = r;
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        clearInterval(timer.current);
        stream.current.getTracks().forEach((t) => t.stop());
        setRecording(false);
        if (audioRef.current) URL.revokeObjectURL(audioRef.current);
        const url = URL.createObjectURL(new Blob(chunks, { type: r.mimeType }));
        audioRef.current = url;
        setAudio(url);
      };
      r.start();
      setRecording(true);
      setSeconds(0);
      let n = 0;
      timer.current = setInterval(() => {
        n++;
        setSeconds(n);
        if (n >= 30 && r.state === "recording") r.stop();
      }, 1000);
    } catch {
      tell(
        "No pudimos acceder al micrófono. Revisa el permiso o usa la práctica escrita.",
      );
    }
  }
  async function send() {
    if (input.trim().length < 5 || busy) return;
    const t = input.trim();
    setInput("");
    setMessages((m) => [...m, { role: "user", text: t }]);
    setBusy(true);
    try {
      const r = await practice(t, posture, aiConsent);
      if (r.pause) {
        setPause(true);
        return;
      }
      setMessages((m) => [...m, { role: "guide", text: r.reply }]);
      setFeedback(r);
      await commit("practice");
    } catch (e) {
      tell(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        eyebrow="PRÁCTICA DE CONVERSACIONES"
        title="Ensaya aquí. Equivocarte no cuesta nada."
      >
        Un personaje ficticio para ensayar. Puedes usar la práctica guiada o la
        IA cuando esté disponible. Tú decides cuándo parar.
      </Heading>
      <div className="practice-grid">
        <aside className="panel practice-config">
          <h3>¿Con quién quieres ensayar?</h3>
          <div className="segmented persons">
            {["Papá", "Mamá", "Otra persona"].map((v) => (
              <button
                key={v}
                aria-pressed={person === v}
                onClick={() => setPerson(v)}
              >
                {v}
              </button>
            ))}
          </div>
          <fieldset>
            <legend>Su forma de responder</legend>
            {[
              ["apoyador", "Con apertura", "Escucha y acompaña."],
              ["negociador", "Con preguntas", "Pide un plan y un plazo."],
              ["resistente", "Con dudas", "Cuestiona la decisión con respeto."],
            ].map(([v, t, d]) => (
              <button
                key={v}
                className={"posture " + (posture === v ? "selected" : "")}
                aria-pressed={posture === v}
                onClick={() => setPosture(v)}
              >
                <strong>{t}</strong>
                <small>{d}</small>
              </button>
            ))}
          </fieldset>
          <div className="privacy-note">
            <Icon name="shield" />
            <span>
              Tu grabación se queda en esta pantalla y se descarta al salir. No
              imitamos a una persona real.
            </span>
          </div>
          <button
            className="safe-exit"
            onClick={() => {
              if (recording) recorder.current.stop();
              setPause(true);
            }}
          >
            <Icon name="pause" size={18} />
            Necesito una pausa
          </button>
        </aside>
        <section className="panel practice-room">
          {config.aiEnabled && (
            <div className="ai-choice">
              <label>
                <input
                  type="checkbox"
                  checked={aiConsent}
                  disabled={!user.verified}
                  onChange={(e) => setAiConsent(e.target.checked)}
                />
                <span>
                  Usar conversación con IA de OpenAI. Acepto enviar la frase que
                  escriba para generar una respuesta de práctica.
                  <small>
                    Opcional. Hasta seis respuestas al día. No se envía el
                    audio.{" "}
                    {!user.verified && "Verifica tu correo para habilitarla."}
                  </small>
                </span>
              </label>
            </div>
          )}
          <div className="room-header">
            <span className="character-avatar">{person.slice(0, 1)}</span>
            <div>
              <strong>{person}, personaje de práctica</strong>
              <small>Escenario: explicar una exploración vocacional</small>
            </div>
          </div>
          <div className="chat-log" aria-live="polite">
            <div className="chat-bubble guide">
              Puedes empezar diciendo qué quieres probar y por qué te interesa.
              No necesitas anunciar una decisión definitiva.
            </div>
            {messages.map((m, j) => (
              <div key={j} className={"chat-bubble " + m.role}>
                {m.text}
                {m.role === "guide" && "speechSynthesis" in window && (
                  <button
                    className="listen"
                    onClick={() => {
                      speechSynthesis.cancel();
                      const u = new SpeechSynthesisUtterance(m.text);
                      u.lang = "es-PE";
                      speechSynthesis.speak(u);
                    }}
                  >
                    <Icon name="play" size={15} />
                    Escuchar
                  </button>
                )}
              </div>
            ))}
            {busy && (
              <p className="typing">Preparando una respuesta de práctica…</p>
            )}
            <span ref={end} />
          </div>
          {feedback?.fallback && (
            <p className="fallback-note" role="status">
              La IA no respondió. Esta devolución usa la práctica guiada.
            </p>
          )}
          {feedback?.offline && (
            <p className="fallback-note">
              Sin conexión: esta devolución usa la práctica guiada local.
            </p>
          )}
          {feedback && !feedback.guided && (
            <p className="form-hint">
              Respuesta generada con IA; puede contener errores.
            </p>
          )}
          {feedback && (
            <div className="feedback">
              <div>
                <Icon name="leaf" size={18} />
                <span>
                  <strong>Una fortaleza</strong>
                  {feedback.strength}
                </span>
              </div>
              <div>
                <Icon name="spark" size={18} />
                <span>
                  <strong>Un ajuste para probar</strong>
                  {feedback.improvement}
                </span>
              </div>
            </div>
          )}
          <div className="voice-practice">
            <button
              className={"record-button " + (recording ? "recording" : "")}
              onClick={record}
              aria-label={
                recording ? "Detener grabación" : "Grabar ensayo de voz"
              }
            >
              <Icon name={recording ? "pause" : "mic"} size={23} />
            </button>
            <div>
              <strong>
                {recording
                  ? `Grabando ${seconds} de 30 s`
                  : "Prueba decirlo en voz alta"}
              </strong>
              <small>
                Graba y escúchate. No se transcribe ni se envía el audio.
              </small>
              {audio && <audio controls src={audio} />}
            </div>
          </div>
          <form
            className="chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <label className="sr-only" htmlFor="message">
              Tu frase para practicar
            </label>
            <textarea
              id="message"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={1500}
              placeholder="Escribe una frase para recibir una respuesta de práctica…"
              rows={2}
            />
            <button
              aria-label="Enviar frase"
              className="button"
              disabled={busy || input.trim().length < 5}
              type="submit"
            >
              Practicar
            </button>
          </form>
          <p className="form-hint">
            La práctica guiada no es terapia ni predice cómo reaccionará tu
            familia.
          </p>
        </section>
      </div>
      {pause && (
        <Modal title="Podemos dejarlo aquí." onClose={() => setPause(false)}>
          <span className="calm-leaf">
            <Icon name="leaf" size={40} />
          </span>
          <p>
            No tienes que resolver esta conversación ahora. Haz una pausa,
            cambia de actividad o busca compañía.
          </p>
          <p>
            Si necesitas apoyo, habla con una persona de confianza o con
            bienestar de tu universidad.
          </p>
          <div className="modal-actions">
            <Button onClick={() => go("inicio")}>Volver a mi espacio</Button>
            <Button secondary onClick={() => setPause(false)}>
              Continuar con calma
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
async function toBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result.split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
function Submissions() {
  const { state, commit, tell, online, pending, sync, syncing, fileUrl, config } =
    useChaka();
  const [file, setFile] = useState(null),
    [busy, setBusy] = useState(false),
    [deleteModal, setDeleteModal] = useState(false);
  return (
    <>
      <Heading eyebrow="MIS ENTREGABLES" title="Tu trabajo ya tiene un lugar.">
        Envía una primera versión. No tiene que ser perfecta para empezar a
        aprender de ella.
      </Heading>
      <div className="submission-grid">
        <section className="panel upload-panel">
          <span className="upload-symbol">
            <Icon name="upload" size={35} />
          </span>
          <h2>Comparte tu propuesta</h2>
          <p>Una imagen de tu diseño, una foto del boceto o un PDF.</p>
          <label className="file-input">
            {file ? file.name : "Elegir un archivo"}
            <input
              type="file"
              key={file?.name || "empty-file"}
              accept="image/png,image/jpeg,application/pdf"
              onChange={(e) => {
                const f = e.target.files[0];
                if (
                  f &&
                  !["image/png", "image/jpeg", "application/pdf"].includes(
                    f.type,
                  )
                ) {
                  tell("Elige un archivo PNG, JPG o PDF.");
                  e.target.value = "";
                  return;
                }
                if (f && f.size > 1000000) {
                  tell(
                    "El archivo debe pesar menos de 1 MB. Puedes exportar el PNG del taller.",
                  );
                  e.target.value = "";
                  return;
                }
                setFile(f || null);
              }}
            />
          </label>
          <span className="subtle">
            PNG, JPG o PDF. Máximo 1 MB. Hasta 15 entregables en este piloto.
          </span>
          <Button
            disabled={!file || busy || state.submissions.length >= 15}
            onClick={async () => {
              setBusy(true);
              try {
                await commit("submission", {
                  id: crypto.randomUUID().replaceAll("-", ""),
                  name: file.name,
                  mime: file.type || "application/pdf",
                  size: file.size,
                  fileData: await toBase64(file),
                });
                setFile(null);
                tell(
                  online
                    ? "Tu entregable quedó registrado para enviar."
                    : "Guardado en este dispositivo. Se enviará cuando vuelva la conexión.",
                );
              } catch (e) {
                tell(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Guardando tu trabajo…" : "Guardar y enviar mi propuesta"}
          </Button>
          <p className="form-hint">
            {config.demo ? "En esta demo puedes abrir una devolución de ejemplo. No hay revisión humana ni calificación del archivo." : "La revisión humana queda pendiente hasta que un curador revise tu archivo. No se genera una calificación automática."}
          </p>
        </section>
        <section className="submission-list">
          <div className="section-title">
            <h2>Lo que has compartido</h2>
            <button className="text-link" disabled={syncing} onClick={sync}>
              <Icon name="refresh" size={16} />
              {syncing ? "Sincronizando…" : "Actualizar"}
            </button>
          </div>
          {!state.submissions.length ? (
            <div className="empty-state">
              <Icon name="folder" size={42} />
              <h3>Aquí aparecerá tu primera propuesta.</h3>
              <p>
                Si todavía no tienes una pieza, puedes empezar en el taller.
              </p>
              <Button secondary onClick={() => go("taller")}>
                Abrir mi taller
              </Button>
            </div>
          ) : (
            state.submissions.map((s) => (
              <article className="panel submission-item" key={s.id}>
                <div className="submission-file">
                  <Icon name="book" />
                  <div>
                    <h3>{s.name}</h3>
                    <small>
                      {Math.ceil(s.size / 1024)} KB ·{" "}
                      {s.pending
                        ? "Guardado en este dispositivo"
                        : config.demo ? "Enviado a tu demo" : "Enviado al equipo"}
                    </small>
                  </div>
                  <button
                    className="icon-button"
                    aria-label={"Descargar " + s.name}
                    onClick={async () => {
                      try {
                        const url = await fileUrl(s);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = s.name;
                        a.click();
                        if (url.startsWith("blob:"))
                          setTimeout(() => URL.revokeObjectURL(url), 3000);
                      } catch (e) {
                        tell(e.message);
                      }
                    }}
                  >
                    <Icon name="download" />
                  </button>
                </div>
                {s.review ? (
                  <div className="review-note">
                    <p>
                      <strong>Lo que funciona</strong>
                      {s.review.strength}
                    </p>
                    <p>
                      <strong>Un siguiente ajuste</strong>
                      {s.review.improvement}
                    </p>
                  </div>
                ) : (
                  config.demo ? <DemoReviewButton submission={s} /> : <p className="pending-review">
                    <Icon name="clock" size={16} />
                    Revisión humana pendiente
                  </p>
                )}
              </article>
            ))
          )}
        </section>
      </div>
    </>
  );
}
function Progress() {
  const { state } = useChaka();
  const count = state.completed.length;
  return (
    <>
      <Heading eyebrow="MI PROGRESO" title="Lo que ya has practicado.">
        Contamos conceptos y experiencias. Las horas no son una deuda contigo.
      </Heading>
      <div className="progress-overview">
        <section className="panel ring-panel">
          <div className="progress-ring">
            <svg viewBox="0 0 180 180">
              <circle cx="90" cy="90" r="74" />
              <circle
                className="ring-value"
                cx="90"
                cy="90"
                r="74"
                style={{ strokeDasharray: `${(count / 7) * 465} 465` }}
              />
            </svg>
            <span>
              <strong>{count}</strong>
              <small>CONCEPTOS</small>
            </span>
          </div>
          <div>
            <h2>
              {count === 7
                ? "Una semana de descubrimientos."
                : "Cada pequeño paso deja algo."}
            </h2>
            <p>
              {count
                ? `Has practicado ${count} de los 7 conceptos de esta ruta.`
                : "Tu primer concepto aparecerá cuando completes la tarea del día."}
            </p>
            <span className="pill">
              <Icon name="mic" size={16} />
              {state.practiceCount} ensayo{state.practiceCount === 1 ? "" : "s"}{" "}
              de conversación
            </span>
          </div>
        </section>
        <section
          className={"panel badge-panel " + (count === 7 ? "earned" : "")}
        >
          <Icon name="award" size={56} />
          <h3>
            {count === 7
              ? "Primera ruta explorada"
              : "Tu insignia está en camino"}
          </h3>
          <p>
            {count === 7
              ? "Reconoce tu participación en el reto. La calidad de la pieza se evalúa por separado."
              : "Se desbloquea cuando practiques los siete conceptos."}
          </p>
          <small>Insignia de participación, sin valor de título oficial.</small>
        </section>
      </div>
      <section className="panel concepts-panel">
        <h2>Tu recorrido, concepto a concepto</h2>
        <div className="concept-list">
          {catalog.days.map((d) => (
            <a
              href={"#/reto?dia=" + d.day}
              key={d.day}
              className={state.completed.includes(d.day) ? "completed" : ""}
              onClick={(e) => {
                if (d.day > state.completed.length + 1) e.preventDefault();
              }}
            >
              <span>
                {state.completed.includes(d.day) ? (
                  <Icon name="check" size={19} />
                ) : (
                  d.day
                )}
              </span>
              <div>
                <strong>{d.concept}</strong>
                <small>{d.title}</small>
              </div>
              {d.day > state.completed.length + 1 ? (
                <Icon name="lock" size={17} />
              ) : state.completed.includes(d.day) ? (
                <small>Practicado</small>
              ) : (
                <small>Tu siguiente paso</small>
              )}
            </a>
          ))}
        </div>
      </section>
      {count === 7 && (
        <div className="next-step-banner">
          <div>
            <h2>Ahora eliges qué sigue.</h2>
            <p>
              Lo que descubriste puede ayudarte a continuar o a descartar esta
              ruta.
            </p>
          </div>
          <Button onClick={() => go("decision")}>Tomar mi decisión</Button>
        </div>
      )}
    </>
  );
}
function Decision() {
  const { state, commit, tell } = useChaka();
  const [choice, setChoice] = useState(state.decision || "seguir"),
    [saved, setSaved] = useState(false);
  if (state.completed.length < 7)
    return (
      <>
        <Heading
          eyebrow="TU SIGUIENTE PASO"
          title="Primero, date tiempo para probar."
        >
          La decisión llega al completar el reto. Puedes avanzar a tu ritmo.
        </Heading>
        <Button onClick={() => go("reto")}>Volver a mi reto</Button>
      </>
    );
  return (
    <>
      <Heading
        eyebrow="DÍA 7 · CIERRE DEL RETO"
        title="Probaste. Ya tienes algo para decidir."
      >
        No necesitas una respuesta definitiva sobre tu futuro. Solo tu siguiente
        paso.
      </Heading>
      <div className="decision-grid">
        <section className="panel">
          <h2>¿Qué quieres hacer ahora?</h2>
          {[
            [
              "seguir",
              "Seguir practicando",
              "Otra semana para conocer mejor esta actividad.",
            ],
            [
              "profundizar",
              "Profundizar esta ruta",
              "Investigar formación, recursos y un plan realista.",
            ],
            [
              "descartar",
              "Descartar, y está bien",
              "Descubriste algo que prefieres no seguir explorando.",
            ],
          ].map(([v, t, d]) => (
            <button
              key={v}
              className={"decision-option " + (choice === v ? "selected" : "")}
              aria-pressed={choice === v}
              onClick={() => setChoice(v)}
            >
              <span className="radio-dot" />
              <div>
                <strong>{t}</strong>
                <p>{d}</p>
              </div>
            </button>
          ))}
          <Button
            onClick={async () => {
              try {
                await commit("decision", { decision: choice });
                setSaved(true);
              } catch (e) {
                tell(e.message);
              }
            }}
          >
            Guardar mi decisión
          </Button>
        </section>
        <aside className="decision-note">
          <Bridge />
          <h2>
            Descartar también
            <br />
            es saber más.
          </h2>
          <p>
            La prueba existe para que elijas con una experiencia en las manos.
            Tu avance sigue siendo tuyo, decidas lo que decidas.
          </p>
          <a className="text-link" href="#/entregables">
            Revisar mis entregables
          </a>
        </aside>
      </div>
      {saved && (
        <Modal
          title={
            choice === "descartar"
              ? "Elegiste con más información."
              : "Tu siguiente paso está guardado."
          }
          onClose={() => setSaved(false)}
        >
          <p>
            {choice === "descartar"
              ? "Probar esta ruta te ayudó a saber qué prefieres. Puedes cerrar esta etapa sin perder lo que hiciste."
              : "Puedes revisar lo que aprendiste y elegir cómo continuar. No se realizará ningún cobro sin una acción tuya."}
          </p>
          <Button onClick={() => go(choice === "seguir" ? "planes" : "logros")}>
            {choice === "seguir"
              ? "Ver opciones de continuidad"
              : "Ver lo que practiqué"}
          </Button>
        </Modal>
      )}
    </>
  );
}
export default function App() {
  const routeFull = useRoute(),
    route = routeFull.split("?")[0];
  const { state, user, ready, notice, tell, config } = useChaka();
  useEffect(() => {
    document.title =
      (route === "portada"
        ? "Prueba tu rumbo"
        : route === "practicar"
          ? "Practica con calma"
          : "Tu primera prueba") + " · Chaka";
  }, [route]);
  if (!ready)
    return (
      <div className="loading-screen">
        <Bridge />
        <h1>Chaka</h1>
        <p>Preparando tu espacio…</p>
      </div>
    );
  let body;
  const publicPages = {
    empezar: config.demo ? <DemoEntry /> : <AuthScreen mode="register" key="register" />,
    ingresar: config.demo ? <DemoEntry /> : <AuthScreen mode="login" key="login" />,
    recuperar: config.demo ? <DemoEntry /> : <AuthScreen mode="forgot" key="forgot" />,
    verificar: config.demo ? <DemoEntry /> : <VerifyEmail />,
    restablecer: config.demo ? <DemoEntry /> : <ResetPassword />,
    privacidad: <Legal privacy />,
    condiciones: <Legal />,
    planes: !user ? (
      <div className="public-plans">
        <a className="brand" href="#/portada">
          <b>Chaka</b>
        </a>
        <ContinuityPlans />
      </div>
    ) : null,
    buzon: config.localMailbox ? <Mailbox /> : <AuthScreen mode="login" />,
  };
  if (route === "portada") body = <ProfessionalLanding Icon={Icon} />;
  else if (publicPages[route]) body = publicPages[route];
  else if (!user) body = config.demo ? <DemoEntry /> : <AuthScreen mode="login" />;
  else if (route === "preferencias") body = <AccountSetup />;
  else {
    const pages = {
      inicio: <Dashboard />,
      reto: <DayPage key={routeFull} />,
      taller: <Workshop />,
      practicar: <Practice />,
      logros: <Progress />,
      entregables: <Submissions />,
      planes: <ContinuityPlans />,
      ajustes: config.demo ? <DemoSettings /> : <AccountSettings />,
      decision: <Decision />,
      revision: <ReviewQueue />,
      equipo: <AdminTeam />,
      laboratorio: <Laboratory key={routeFull} />,
      pago: <PaymentReturn />,
    };
    body = <Shell route={route}>{pages[route] || <Dashboard />}</Shell>;
  }
  return (
    <>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        Saltar al contenido
      </a>
      {config.demo && <aside className="demo-banner"><strong>DEMOSTRACIÓN GRATUITA</strong>Datos temporales · Usa un alias y archivos de ejemplo · Sin pagos ni correos reales</aside>}
      {body}
      {notice && (
        <div className="toast" role="status">
          <Icon name="info" size={20} />
          <span>{notice}</span>
          <button
            className="icon-button"
            aria-label="Cerrar aviso"
            onClick={() => tell("")}
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      )}
    </>
  );
}
