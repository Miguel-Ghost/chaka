import React from "react";
import { useChaka } from "./store";
import { studyProgress } from "./study";
const routes = [
  ["Elige qué aprender", "Escribe tu tema y lo que te gustaría poder hacer."],
  ["Encuentra tu ritmo", "Indica tu nivel y cuánto tiempo puedes dedicar."],
  ["Aprende haciendo", "Consulta, prueba y explica con tus propias palabras."],
  [
    "Haz visible tu avance",
    "Guarda una evidencia y elige tu siguiente sesión.",
  ],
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
              <Icon name="spark" size={17} /> APRENDE CON UN PLAN TUYO
            </span>
            <h1>
              Tu curiosidad merece
              <br />
              un <em>plan propio.</em>
            </h1>
            <p>
              Dinos qué quieres aprender. Chaka organiza tu estudio en temas,
              actividades y pequeños pasos que caben en tu semana.
            </p>
            <div className="pro-actions">
              <button className="button" onClick={start}>
                {user ? "Volver a mi espacio" : "Crear mi ruta, gratis"}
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
                Sesiones desde 15 minutos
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
              <span>TU PRÓXIMO APRENDIZAJE</span>
              <b>Tu ruta</b>
            </div>
            <div className="pro-studio-body">
              <div className="pro-studio-note">
                <Icon name="edit" size={18} />
                <span>
                  Una curiosidad tuya.
                  <br />
                  <strong>Un siguiente paso claro.</strong>
                </span>
              </div>
              <div className="pro-learning-sample">
                <span>QUIERO APRENDER</span>
                <strong>React</strong>
                <p>Mi meta: crear mi primera interfaz.</p>
                <div>
                  <span>
                    <Icon name="book" size={17} /> Comprender componentes
                  </span>
                  <span>
                    <Icon name="edit" size={17} /> Crear una tarjeta propia
                  </span>
                  <span>
                    <Icon name="check" size={17} /> Explicar lo que hice
                  </span>
                </div>
                <small>Una sesión, una evidencia.</small>
              </div>
              <div className="pro-studio-bottom">
                <div>
                  <small>TU PUNTO DE PARTIDA</small>
                  <b>Una ruta a tu ritmo</b>
                </div>
                <span
                  className="pro-color"
                  style={{ background: "var(--brand)" }}
                />
                <span
                  className="pro-color"
                  style={{ background: "var(--coral)" }}
                />
                <span
                  className="pro-color"
                  style={{ background: "var(--fresh)" }}
                />
              </div>
            </div>
            <div className="pro-studio-caption">
              <span>
                <Icon name="check" size={17} /> Aprende, practica y comprueba
              </span>
              <span>Tu meta · Tus tiempos</span>
            </div>
          </div>
        </section>
        <section className="pro-benefit-strip" aria-label="Tu experiencia">
          <div>
            <strong>Tú eliges el tema</strong>
            <span>empieza por tu curiosidad</span>
          </div>
          <div>
            <strong>Tu propio ritmo</strong>
            <span>15, 30 o 60 minutos por sesión</span>
          </div>
          <div>
            <strong>Un avance visible</strong>
            <span>sesiones, evidencias y preguntas</span>
          </div>
        </section>
        <section className="pro-experience" id="como-funciona">
          <div className="pro-section-heading">
            <div>
              <p className="eyebrow">DE LA CURIOSIDAD A LA PRÁCTICA</p>
              <h2>
                Menos «¿por dónde empiezo?».
                <br />
                Más pasos que puedes dar.
              </h2>
            </div>
            <p>
              Rutas guiadas de programación, inglés, Excel, diseño y álgebra.
              Para otros temas, una guía general que puedes organizar con tus
              subtemas.
            </p>
          </div>
          <div className="pro-feature-grid">
            {[
              [
                "book",
                "Temas en un orden claro",
                "Elige tu punto de partida y un ritmo sostenible. Tu ruta distribuye el trabajo en sesiones concretas.",
              ],
              [
                "edit",
                "Aprende con actividades",
                "Consulta un recurso, prueba un ejemplo y crea una evidencia con tus propias palabras.",
              ],
              [
                "spark",
                "Haz visible lo aprendido",
                "Marca sesiones realizadas, guarda tus dudas y retoma el siguiente paso cuando puedas.",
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
            <p className="eyebrow">TU META SE VUELVE UN CAMINO</p>
            <h2>Sabes qué estudiar y cómo practicarlo.</h2>
            <p>
              No hace falta resolverlo todo hoy. Define un objetivo pequeño y
              dedica cada sesión a comprender, hacer y comprobar.
            </p>
            <button className="button secondary" onClick={start}>
              Organizar mi primera ruta
            </button>
          </div>
          <ol className="pro-route-list">
            {routes.map(([title, description], i) => (
              <li key={title}>
                <span aria-label={"Paso " + (i + 1)}>{i + 1}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
                <Icon name={i === 3 ? "award" : "check"} size={19} />
              </li>
            ))}
          </ol>
        </section>
        <section className="pro-invitation">
          <div>
            <p className="eyebrow">
              ESO QUE QUIERES APRENDER PUEDE EMPEZAR HOY
            </p>
            <h2>Tu próxima sesión ya puede tener un plan.</h2>
            <p>Elige una curiosidad. Dale un espacio en tu semana.</p>
          </div>
          <button className="button" onClick={start}>
            Crear mi ruta de estudio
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
          "spark",
          "Sesiones de estudio",
          String(studyProgress(state)),
          `${(state.learningPlans || []).length} rutas guardadas`,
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
