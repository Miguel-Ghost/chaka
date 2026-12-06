import React from "react";
import { useChaka } from "./store";
const routes = [
  ["Observa una marca", "Descubre a quién le habla."],
  ["Encuentra su propósito", "Define una idea que importe."],
  ["Crea un símbolo", "Dale forma a tu propuesta."],
  ["Elige tus colores", "Prueba contraste y legibilidad."],
  ["Ordena el mensaje", "Haz que lo importante se vea."],
  ["Prepara una publicación", "Reúne lo que aprendiste."],
  ["Evalúa tu experiencia", "Elige cómo quieres continuar."],
];
export function ProfessionalLanding({ Icon }) {
  const { user } = useChaka(),
    start = () => {
      location.hash = user ? "#/inicio" : "#/empezar";
    };
  return (
    <div className="pro-site">
      <header className="pro-nav">
        <a href="#/portada" className="brand">
          <img src="/icon.svg" width="44" height="38" alt="" />
          <b>Chaka</b>
        </a>
        <nav aria-label="Navegación principal">
          <a
            href="#como-funciona"
            onClick={(e) => {
              e.preventDefault();
              document
                .getElementById("como-funciona")
                .scrollIntoView({ behavior: "smooth" });
            }}
          >
            La experiencia
          </a>
          <a href="#/planes">Planes</a>
          <a href={user ? "#/inicio" : "#/ingresar"}>
            <span className="pro-login-wide">
              {user ? "Mi espacio" : "Iniciar sesión"}
            </span>
            <span className="pro-login-compact">
              {user ? "Mi espacio" : "Entrar"}
            </span>
          </a>
          <button className="button small" onClick={start}>
            {user ? "Continuar" : "Comenzar gratis"}
          </button>
        </nav>
      </header>
      <main id="main-content" tabIndex={-1}>
        <section className="pro-hero">
          <div className="pro-hero-copy">
            <span className="pro-tag">
              <Icon name="spark" size={17} /> EXPLORA HACIENDO
            </span>
            <h1>
              Tu futuro merece
              <br />
              una <em>primera prueba.</em>
            </h1>
            <p>
              Descubre si el diseño conecta contigo. Una semana, un proyecto
              real y pequeños pasos que caben en tu día.
            </p>
            <div className="pro-actions">
              <button className="button" onClick={start}>
                {user ? "Volver a mi espacio" : "Probar mi rumbo, gratis"}
              </button>
              <a
                href="#como-funciona"
                onClick={(e) => {
                  e.preventDefault();
                  document
                    .getElementById("como-funciona")
                    .scrollIntoView({ behavior: "smooth" });
                }}
              >
                Conocer la experiencia
              </a>
            </div>
            <p className="pro-reassurance">
              <Icon name="check" size={17} /> Sin tarjeta. Tú eliges si quieres
              continuar.
            </p>
            <div className="pro-promises">
              <span>
                <Icon name="clock" />
                Desde 5 minutos
              </span>
              <span>
                <Icon name="offline" />
                Avance sin conexión
              </span>
              <span>
                <Icon name="shield" />
                Un espacio propio
              </span>
            </div>
          </div>
          <div
            className="pro-studio"
            aria-label="Ejemplo del proyecto que puedes crear"
          >
            <div className="pro-studio-bar">
              <span className="pro-window-mark" />
              <span>TU PRIMERA EXPERIENCIA</span>
              <b>Diseño</b>
            </div>
            <div className="pro-studio-body">
              <div className="pro-studio-note">
                <Icon name="edit" size={18} />
                <span>
                  Una idea pequeña.
                  <br />
                  <strong>Una posibilidad nueva.</strong>
                </span>
              </div>
              <div className="pro-design-sample">
                <span className="pro-sample-overline">UN NEGOCIO CERCANO</span>
                <svg viewBox="0 0 180 140" fill="none" aria-hidden="true">
                  <path
                    d="M55 56h67v34a33.5 33.5 0 0 1-67 0V56Z"
                    stroke="currentColor"
                    strokeWidth="5"
                  />
                  <path
                    d="M123 61h10a15 15 0 0 1 0 30h-10M44 127h91M75 36c-16-16 8-15-1-31M99 36c-16-16 8-15-1-31"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                </svg>
                <strong>Café Aurora</strong>
                <span>UN BUEN MOMENTO, CERCA DE TI</span>
                <i />
              </div>
              <div className="pro-studio-bottom">
                <div>
                  <small>TU PROYECTO</small>
                  <b>Una primera marca</b>
                </div>
                <span className="pro-color" style={{ background: "var(--brand)" }} />
                <span className="pro-color" style={{ background: "var(--coral)" }} />
                <span className="pro-color" style={{ background: "var(--fresh)" }} />
              </div>
            </div>
            <div className="pro-studio-caption">
              <span>
                <Icon name="check" size={17} /> Aprende, crea y comparte
              </span>
              <span>7 conceptos · 1 proyecto</span>
            </div>
          </div>
        </section>
        <section className="pro-benefit-strip" aria-label="Tu experiencia">
          <div>
            <strong>7 conceptos</strong>
            <span>para empezar a explorar</span>
          </div>
          <div>
            <strong>Tu propio ritmo</strong>
            <span>5, 15 o 30 minutos al día</span>
          </div>
          <div>
            <strong>Una pieza tuya</strong>
            <span>que puedes guardar y compartir</span>
          </div>
        </section>
        <section className="pro-experience" id="como-funciona">
          <div className="pro-section-heading">
            <div>
              <p className="eyebrow">UNA SEMANA PARA DESCUBRIR</p>
              <h2>
                Menos dudas.
                <br />
                Más experiencia propia.
              </h2>
            </div>
            <p>
              No necesitas saber diseñar. Empiezas observando y terminas con
              algo que creaste tú.
            </p>
          </div>
          <div className="pro-feature-grid">
            {[
              [
                "book",
                "Aprende una cosa a la vez",
                "Un concepto claro, una actividad y una reflexión. Siempre sabrás cuál es el siguiente paso.",
              ],
              [
                "edit",
                "Convierte ideas en algo visible",
                "Prueba símbolos, colores y palabras en un taller que te permite descargar tu propuesta.",
              ],
              [
                "mic",
                "Encuentra cómo contarlo",
                "Ensaya lo que quieres explorar con una guía respetuosa y escucha tu propia voz.",
              ],
            ].map(([icon, title, body]) => (
              <article key={title}>
                <span className="pro-feature-icon">
                  <Icon name={icon} size={26} />
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="pro-route-section">
          <div>
            <p className="eyebrow">DE LA CURIOSIDAD A TU PRIMERA PIEZA</p>
            <h2>Un camino que puedes ver.</h2>
            <p>
              La ruta gratuita te acompaña desde la primera observación hasta tu
              decisión de continuar, profundizar o explorar otra opción.
            </p>
            <button className="button secondary" onClick={start}>
              Explorar mi primera ruta
            </button>
          </div>
          <ol className="pro-route-list">
            {routes.map(([title, description], i) => (
              <li key={title}>
                <span aria-label={"Día " + (i + 1)}>{i + 1}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
                <Icon name={i === 6 ? "award" : "check"} size={19} />
              </li>
            ))}
          </ol>
        </section>
        <section className="pro-invitation">
          <div>
            <p className="eyebrow">NO TIENES QUE DECIDIRLO TODO HOY</p>
            <h2>Empieza con una primera prueba.</h2>
            <p>Lo que descubras te ayudará a elegir tu siguiente paso.</p>
          </div>
          <button className="button" onClick={start}>
            Empezar mi primera prueba
          </button>
        </section>
      </main>
      <footer className="pro-footer">
        <a href="#/portada" className="brand">
          <img src="/icon.svg" width="32" height="28" alt="" />
          <b>Chaka</b>
        </a>
        <span>Un paso a la vez también es avanzar.</span>
        <nav aria-label="Información">
          <a href="#/planes">Planes</a>
          <a href="#/privacidad">Privacidad</a>
          <a href="#/condiciones">Condiciones</a>
        </nav>
      </footer>
    </div>
  );
}
export function WorkspaceOverview({ state, Icon }) {
  const reviewed = state.submissions.filter((s) => s.review).length;
  return (
    <section className="pro-overview" aria-label="Resumen de mi espacio">
      {[
        [
          "book",
          "Conceptos explorados",
          state.completed.length + " de 7",
          "Tu recorrido, paso a paso",
        ],
        [
          "folder",
          "Propuestas enviadas",
          String(state.submissions.length),
          reviewed ? reviewed + " con devolución" : "Un lugar para tus ideas",
        ],
        [
          "mic",
          "Conversaciones practicadas",
          String(state.practiceCount),
          "Tu voz también se entrena",
        ],
      ].map(([icon, label, value, detail]) => (
        <div key={label}>
          <span className="pro-stat-icon">
            <Icon name={icon} />
          </span>
          <div>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{detail}</small>
          </div>
        </div>
      ))}
    </section>
  );
}
