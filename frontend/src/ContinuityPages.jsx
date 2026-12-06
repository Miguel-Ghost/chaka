import React, { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { useChaka, readCached, writeCached } from "./store";
const money = (value) =>
  new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(
    value,
  );
const go = (route) => {
  location.hash = "/" + route;
  window.scrollTo(0, 0);
};
function Title({ eyebrow, title, children }) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="intro">{children}</p>
      </div>
    </div>
  );
}
export function ContinuityPlans() {
  const { state, user, config, sync, tell } = useChaka(),
    [orders, setOrders] = useState([]),
    [chosen, setChosen] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const dialog = useRef(),
    requestIds = useRef({});
  useEffect(() => {
    if (user)
      api("/billing/orders")
        .then(setOrders)
        .catch((e) => setError(e.message));
  }, [user?.id]);
  useEffect(() => {
    if (chosen) {
      dialog.current.showModal();
    }
  }, [chosen]);
  const eligible = state.completed.length === 7;
  async function buy() {
    setBusy(true);
    setError("");
    try {
      requestIds.current[chosen] ||= crypto.randomUUID();
      const r = await api("/billing/checkout", {
        body: { plan: chosen, requestId: requestIds.current[chosen] },
      });
      location.assign(r.url);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Title
        eyebrow="CONTINÚA SI TE SIRVE"
        title="Tu siguiente paso, con un precio claro."
      >
        La primera ruta es gratuita. Los pases dan acceso al laboratorio de
        proyectos, sin renovación automática.
      </Title>
      {state.subscription && (
        <section className="panel active-pass">
          <h2>
            Tu pase está activo{state.subscription.paused ? " y en pausa" : ""}.
          </h2>
          <p>
            {state.subscription.paused
              ? "Conservamos el tiempo restante. Retoma tu prueba para seguir practicando."
              : "Disponible hasta " +
                new Date(state.subscription.expiresAt).toLocaleString("es-PE")}
          </p>
          <a className="button" href="#/laboratorio">
            Abrir laboratorio
          </a>
        </section>
      )}
      <div className="pricing-grid">
        {[
          ["weekly", 4, "7 días activos"],
          ["monthly", 12, "30 días activos"],
        ].map(([id, price, label]) => (
          <section
            className={"panel pricing " + (id === "weekly" ? "featured" : "")}
            key={id}
          >
            {id === "weekly" && <span className="plan-label">A TU RITMO</span>}
            <h2>{id === "weekly" ? "Pase semanal" : "Pase mensual"}</h2>
            <div className="price">
              S/ {price}
              <small>{label}</small>
            </div>
            <p>
              Tres proyectos de diseño y 21 actividades para seguir practicando.
            </p>
            <ul>
              <li>Explora marca, publicación y portafolio.</li>
              <li>Guarda tu avance y envía tus propuestas.</li>
              <li>La pausa conserva el tiempo restante.</li>
              <li>Compra única; no se renueva sola.</li>
            </ul>
            <button
              className="button"
              disabled={
                !user || !eligible || !user.verified || !config.billingEnabled
              }
              onClick={() => setChosen(id)}
            >
              {!config.billingEnabled
                ? "Pases aún no disponibles"
                : !eligible
                  ? "Primero completa el reto"
                  : !user?.verified
                    ? "Verifica tu correo para continuar"
                    : "Comprar " + label}
            </button>
          </section>
        ))}
      </div>
      {!config.billingEnabled && (
        <p className="availability-note">
          Los cobros aún no están habilitados en esta instalación. Puedes
          completar la ruta gratuita.
        </p>
      )}
      {!user && (
        <a className="button" href="#/empezar">
          Comenzar la ruta gratuita
        </a>
      )}
      {user && !user.verified && (
        <a className="text-link" href="#/ajustes">
          Verificar mi correo
        </a>
      )}
      <p className="form-hint">
        El pago se realiza en Mercado Pago. Nunca ingreses datos de tarjeta en
        formularios de Chaka.{" "}
        <a href="#/condiciones">Consulta las condiciones.</a>
      </p>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      {orders.length > 0 && (
        <section className="panel order-history">
          <h2>Tus pedidos</h2>
          {orders.map((o) => (
            <article key={o.id}>
              <div>
                <strong>
                  {o.plan === "weekly" ? "Pase semanal" : "Pase mensual"} ·{" "}
                  {money(o.amount)}
                </strong>
                <small>Pedido {o.id}</small>
              </div>
              <a className="text-link" href={"#/pago?pedido=" + o.id}>
                {{
                  approved: "Aprobado",
                  created: "Iniciado",
                  pending: "Pendiente",
                  in_process: "En revisión",
                  rejected: "Rechazado",
                  refunded: "Devuelto",
                  cancelled: "Cancelado",
                  charged_back: "Revertido",
                }[o.status] || o.status}
              </a>
            </article>
          ))}
        </section>
      )}
      {chosen && (
        <dialog
          ref={dialog}
          className="modal"
          onCancel={(e) => {
            e.preventDefault();
            if (!busy) setChosen(null);
          }}
        >
          <h2>Revisa tu compra</h2>
          <p>
            Vas a comprar{" "}
            {chosen === "weekly"
              ? "siete días activos por S/ 4"
              : "treinta días activos por S/ 12"}
            . No hay renovación automática.
          </p>
          <p>
            Te llevaremos a la página segura de Mercado Pago. El pase se
            activará cuando recibamos su confirmación.
          </p>
          {error && (
            <p className="inline-error" role="alert">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => setChosen(null)}
            >
              Volver
            </button>
            <button className="button" disabled={busy} onClick={buy}>
              {busy ? "Abriendo pago…" : "Ir a Mercado Pago"}
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
export function PaymentReturn() {
  const { sync } = useChaka(),
    [order, setOrder] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const id = useRef(
    new URLSearchParams(location.hash.split("?")[1]).get("pedido") ||
      new URLSearchParams(location.search).get("pedido"),
  ).current;
  async function refresh() {
    if (!id) {
      setError(
        "No encontramos el identificador del pedido. Revísalo desde tus planes.",
      );
      return;
    }
    setBusy(true);
    try {
      const r = await api("/billing/orders/" + encodeURIComponent(id));
      setOrder(r);
      setError("");
      if (r.status === "approved") await sync();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    refresh();
    let times = 0;
    const timer = setInterval(() => {
      if (++times <= 12) refresh();
      else clearInterval(timer);
    }, 5000);
    return () => clearInterval(timer);
  }, [id]);
  return (
    <>
      <Title
        eyebrow="TU PEDIDO"
        title={
          order?.status === "approved"
            ? "Tu pase ya está disponible."
            : "Confirmamos el estado de tu pago."
        }
      >
        Solo activamos el acceso después de recibir la confirmación del
        proveedor.
      </Title>
      <section className="panel payment-status">
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
        {order && (
          <>
            <p>
              Pedido: <strong>{order.id}</strong>
            </p>
            <h2>
              {{
                approved: "Pago aprobado",
                created: "Aún esperamos la confirmación",
                pending: "Pago pendiente",
                in_process: "El proveedor está revisando el pago",
                rejected: "El pago fue rechazado",
                refunded: "Pago devuelto",
                cancelled: "Pago cancelado",
                charged_back: "Pago revertido",
              }[order.status] || "Comprobando pago"}
            </h2>
            <p>
              {money(order.amount)} ·{" "}
              {order.plan === "weekly" ? "Pase semanal" : "Pase mensual"}
            </p>
            {order.status === "approved" ? (
              <a className="button" href="#/laboratorio">
                Entrar al laboratorio
              </a>
            ) : (
              <p>
                Si ya pagaste, espera unos momentos y actualiza el estado.
                Conserva el número de pedido para cualquier consulta.
              </p>
            )}
          </>
        )}
        <div className="modal-actions">
          <button
            className="button secondary"
            disabled={busy}
            onClick={refresh}
          >
            {busy ? "Consultando…" : "Actualizar estado"}
          </button>
          <a className="text-link" href="#/planes">
            Ver mis planes
          </a>
        </div>
      </section>
    </>
  );
}
export function Laboratory() {
  const { user, state, commit, tell } = useChaka(),
    [courses, setCourses] = useState([]),
    [course, setCourse] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const query = new URLSearchParams(location.hash.split("?")[1]),
    id = query.get("curso"),
    requested = Number(query.get("dia")) || 1;
  const access =
    !!state.subscription &&
    (state.subscription.paused || state.subscription.expiresAt > Date.now());
  useEffect(() => {
    let alive = true;
    (async () => {
      setBusy(true);
      try {
        if (id) {
          const key = "course:" + user.id + ":" + id;
          let result;
          try {
            result = await api("/library/" + encodeURIComponent(id));
            await writeCached(key, result);
          } catch (e) {
            result = access ? await readCached(key) : null;
            if (!result) throw e;
          }
          if (alive) setCourse(result);
        } else {
          const rows = await api("/library");
          if (alive) setCourses(rows);
        }
      } catch (e) {
        if (alive) setError(e.message);
      } finally {
        if (alive) setBusy(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, user.id]);
  const done = state.labProgress?.[id] || [],
    day = course?.days[Math.min(6, Math.max(0, requested - 1))];
  return (
    <>
      <Title
        eyebrow="LABORATORIO DE DISEÑO"
        title={
          course ? course.title : "Sigue descubriendo, proyecto a proyecto."
        }
      >
        {course
          ? course.description
          : "Tres proyectos para ampliar lo que probaste en tu primera semana."}
      </Title>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      {busy && <p role="status">Preparando las actividades…</p>}
      {!access && !course && (
        <section className="panel">
          <h2>Continúa con un pase</h2>
          <p>
            Completa el reto gratuito y elige un pase para acceder a las 21
            actividades del laboratorio.
          </p>
          <a className="button" href="#/planes">
            Ver opciones
          </a>
        </section>
      )}
      {course && day ? (
        <>
          <a className="text-link" href="#/laboratorio">
            Volver a los proyectos
          </a>
          <div className="lab-days">
            {course.days.map((d) => (
              <a
                key={d.day}
                href={"#/laboratorio?curso=" + id + "&dia=" + d.day}
                aria-current={d.day === day.day ? "page" : undefined}
                className={done.includes(d.day) ? "done" : ""}
              >
                Día {d.day}
                {done.includes(d.day) ? " ✓" : ""}
              </a>
            ))}
          </div>
          <section className="panel lesson-panel">
            <p className="eyebrow">ACTIVIDAD {day.day} DE 7</p>
            <h2>{day.title}</h2>
            <p>{day.goal}</p>
            <ol className="lab-steps">
              {day.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <div className="lesson-tip">
              <p>{day.reflection}</p>
            </div>
            <div className="lesson-actions">
              <button
                className="button"
                disabled={
                  state.paused ||
                  done.includes(day.day) ||
                  day.day > done.length + 1 ||
                  !access
                }
                onClick={async () => {
                  try {
                    await commit("labComplete", { course: id, day: day.day });
                    tell("Actividad guardada.");
                  } catch (e) {
                    tell(e.message);
                  }
                }}
              >
                {done.includes(day.day)
                  ? "Actividad completada"
                  : state.paused
                    ? "Retoma tu prueba para continuar"
                    : "Guardar esta actividad como completada"}
              </button>
              <a className="button secondary" href="#/taller">
                Abrir taller
              </a>
              <a className="text-link" href="#/entregables">
                Enviar una propuesta
              </a>
            </div>
          </section>
        </>
      ) : (
        <div className="course-grid">
          {courses.map((c) => (
            <article className="panel course-card" key={c.id}>
              <span className="pill">7 actividades</span>
              <h2>{c.title}</h2>
              <p>{c.description}</p>
              <small>
                {(state.labProgress?.[c.id] || []).length} de 7 completadas
              </small>
              <button
                className="button secondary"
                disabled={!c.available}
                onClick={() =>
                  go(
                    "laboratorio?curso=" +
                      c.id +
                      "&dia=" +
                      Math.min(7, (state.labProgress?.[c.id] || []).length + 1),
                  )
                }
              >
                {c.available ? "Abrir proyecto" : "Necesitas un pase activo"}
              </button>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
