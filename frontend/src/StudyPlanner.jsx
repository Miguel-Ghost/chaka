import React, { useRef, useState } from "react";
import { useChaka } from "./store";
import {
  activeStudyPlan,
  normalizeStudyPlan,
  selectStudyTrack,
  resolveStudyTrack,
  studyLevels,
  studyPlanText,
  studySessions,
  studyTracks,
} from "./study";
import "./study.css";

const defaults = {
  topic: "",
  goal: "",
  level: "beginner",
  minutes: 15,
  daysPerWeek: 3,
  weeks: 4,
  customTopics: "",
};
export function StudyPlanner({ Icon }) {
  const { state, commit, tell, online } = useChaka();
  const plans = state.learningPlans || [],
    plan = activeStudyPlan(state);
  const [creating, setCreating] = useState(false),
    [draft, setDraft] = useState(defaults),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [selection, setSelection] = useState(null);
  const detail = useRef(null);
  const track = selectStudyTrack(draft.topic),
    showForm = creating || !plan;
  const sessions = plan ? studySessions(plan) : [];
  const next = sessions.find((s) => !plan.completed.includes(s.index));
  const current =
    sessions[
      selection && selection.planId === plan?.id
        ? selection.index
        : (next?.index ?? 0)
    ];
  function update(key, value) {
    setDraft((d) => ({ ...d, [key]: value }));
    setError("");
  }
  async function choose(id) {
    try {
      await commit("studySelect", { planId: id });
      setSelection(null);
    } catch (e) {
      tell(e.message);
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([studyPlanText(plan, location.origin)], {
        type: "text/plain;charset=utf-8",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "chaka-mi-ruta.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  return (
    <>
      <div className="page-heading study-heading">
        <div>
          <p className="eyebrow">MI RUTA DE APRENDIZAJE</p>
          <h1>¿Qué te gustaría aprender?</h1>
          <p className="intro">
            Tú eliges el tema. Chaka lo organiza en sesiones con una actividad y
            una forma de comprobar tu avance.
          </p>
        </div>
        {!showForm && (
          <button
            className="button secondary"
            disabled={plans.length >= 5}
            onClick={() => {
              setCreating(true);
              setDraft(defaults);
              setError("");
            }}
          >
            <Icon name="spark" size={18} /> Crear otra ruta
          </button>
        )}
      </div>

      {showForm ? (
        <div className="study-setup">
          <form
            className="panel study-form"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              try {
                const input = normalizeStudyPlan({
                  ...draft,
                  id: crypto.randomUUID(),
                });
                await commit("studyCreate", input);
                setCreating(false);
                setSelection(null);
                window.scrollTo(0, 0);
                tell(
                  online
                    ? "Tu ruta quedó guardada. Empieza con una sesión."
                    : "Ruta guardada en este dispositivo. Se sincronizará al volver la conexión.",
                );
              } catch (failure) {
                setError(failure.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <span className="study-section-label">
              <Icon name="edit" size={19} /> EMPECEMOS POR TU CURIOSIDAD
            </span>
            <label htmlFor="study-topic">
              ¿Qué quieres aprender?
              <input
                id="study-topic"
                required
                minLength={3}
                maxLength={120}
                value={draft.topic}
                onChange={(e) => update("topic", e.target.value)}
                placeholder="Por ejemplo: Python para automatizar tareas"
              />
            </label>
            <div className="study-examples" aria-label="Temas de ejemplo">
              {["POO", "SQL", "React", "Java", "Excel", "Inglés"].map(
                (name) => (
                  <button
                    type="button"
                    key={name}
                    onClick={() => update("topic", name)}
                  >
                    {name}
                  </button>
                ),
              )}
            </div>
            <label htmlFor="study-goal">
              ¿Qué te gustaría poder hacer?{" "}
              <span className="subtle">Opcional</span>
              <input
                id="study-goal"
                maxLength={240}
                value={draft.goal}
                onChange={(e) => update("goal", e.target.value)}
                placeholder="Crear una página para presentar mi proyecto"
              />
            </label>
            <label htmlFor="study-level">
              ¿Desde dónde empiezas?
              <select
                id="study-level"
                value={draft.level}
                onChange={(e) => update("level", e.target.value)}
              >
                {Object.entries(studyLevels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="study-schedule">
              <legend>Un ritmo que sí cabe en tu semana</legend>
              <div>
                <label htmlFor="study-minutes">
                  Por sesión
                  <select
                    id="study-minutes"
                    value={draft.minutes}
                    onChange={(e) => update("minutes", Number(e.target.value))}
                  >
                    {[15, 30, 60].map((n) => (
                      <option key={n} value={n}>
                        {n} minutos
                      </option>
                    ))}
                  </select>
                </label>
                <label htmlFor="study-days">
                  Por semana
                  <select
                    id="study-days"
                    value={draft.daysPerWeek}
                    onChange={(e) =>
                      update("daysPerWeek", Number(e.target.value))
                    }
                  >
                    {[3, 5, 7].map((n) => (
                      <option key={n} value={n}>
                        {n} sesiones
                      </option>
                    ))}
                  </select>
                </label>
                <label htmlFor="study-weeks">
                  Duración
                  <select
                    id="study-weeks"
                    value={draft.weeks}
                    onChange={(e) => update("weeks", Number(e.target.value))}
                  >
                    {[2, 4, 8].map((n) => (
                      <option key={n} value={n}>
                        {n} semanas
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </fieldset>
            <details className="study-custom" open={track.id === "general" && draft.topic.trim().length >= 3 ? true : undefined}>
              <summary>Quiero incluir mis propios subtemas</summary>
              <label htmlFor="study-subtopics">
                {track.id === "general" ? "Entre dos y seis subtemas, separados por comas" : "Hasta seis subtemas, separados por comas"}
                <textarea
                  id="study-subtopics"
                  value={draft.customTopics}
                  maxLength={425}
                  onChange={(e) => update("customTopics", e.target.value)}
                  placeholder="Por ejemplo: funciones, listas, archivos"
                  rows={2}
                />
              </label>
            </details>
            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}
            <div className="study-form-actions">
              <button
                className="button"
                type="submit"
                disabled={busy || draft.topic.trim().length < 3}
              >
                {busy ? "Guardando tu ruta…" : "Crear mi ruta de estudio"}
              </button>
              {plan && (
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setCreating(false)}
                >
                  Volver a mi ruta
                </button>
              )}
            </div>
          </form>
          <aside className="study-preview">
            <span className="study-preview-icon">
              <Icon name="book" size={30} />
            </span>
            <p className="eyebrow">UN PLAN PARA EMPEZAR</p>
            <h2>
              {draft.topic.trim().length >= 3
                ? draft.topic
                : "Una curiosidad puede ser tu próximo proyecto."}
            </h2>
            <p>
              {track.id === "general"
                ? "Aún no tenemos un temario específico para este tema. Añade entre dos y seis subtemas para organizar ejercicios alrededor de lo que realmente necesitas aprender."
                : `Tu punto de partida será una ruta de ${track.name}, con ejercicios de Chaka y recursos para consultar.`}
            </p>
            <div className="study-preview-stats">
              <strong>
                {draft.weeks * draft.daysPerWeek}
                <small>sesiones</small>
              </strong>
              <strong>
                {draft.minutes * draft.daysPerWeek}
                <small>min / semana</small>
              </strong>
              <strong>
                {draft.weeks}
                <small>semanas</small>
              </strong>
            </div>
            {draft.topic.trim().length >= 3 && (
              <div className="study-preview-topics">
                <h3>
                  {track.id === "general"
                    ? "Añade tus subtemas para concretar la ruta"
                    : "Algunos temas de tu ruta"}
                </h3>
                {(track.id === "general" ? [] : track.units)
                  .slice(
                    draft.level === "practiced"
                      ? 2
                      : draft.level === "basics"
                        ? 1
                        : 0,
                  )
                  .slice(0, 3)
                  .map((u) => (
                    <p key={u.title}>
                      <Icon name="check" size={17} />
                      {u.title}
                    </p>
                  ))}
              </div>
            )}
            <p className="study-preview-note">
              Un plan inicial de práctica. Puedes repetir una sesión y avanzar
              cuando comprendas el tema.
            </p>
          </aside>
        </div>
      ) : (
        <>
          <div className="study-route-toolbar">
            <label htmlFor="study-saved">
              Tus rutas guardadas
              <select
                id="study-saved"
                value={plan.id}
                onChange={(e) => choose(e.target.value)}
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.topic}
                  </option>
                ))}
              </select>
            </label>
            <button className="button secondary small" onClick={download}>
              <Icon name="download" size={17} /> Descargar mi ruta
            </button>
          </div>
          <section className="study-route-hero" aria-label="Resumen de mi ruta">
            <div>
              <p className="eyebrow">TU PRÓXIMO APRENDIZAJE</p>
              <h2>{plan.topic}</h2>
              <p>
                {plan.goal ||
                  "Construir una primera evidencia de lo que puedo hacer con este tema."}
              </p>
              <span>
                {studyLevels[plan.level]} · {plan.minutes} min por sesión ·{" "}
                {plan.daysPerWeek} sesiones por semana
              </span>
            </div>
            <div className="study-route-progress">
              <strong>
                {plan.completed.length}
                <small> / {sessions.length}</small>
              </strong>
              <span>sesiones realizadas</span>
              <progress
                aria-label="Sesiones realizadas de mi ruta"
                max={sessions.length}
                value={plan.completed.length}
              />
              <small>
                {plan.weeks} semanas previstas ·{" "}
                {Math.round(((sessions.length * plan.minutes) / 60) * 10) / 10}{" "}
                horas planificadas
              </small>
            </div>
          </section>
          {plan.completed.length === sessions.length && (
            <div className="success-note" role="status">
              <strong>Completaste las sesiones de esta ruta.</strong> Revisa tus
              evidencias y tu objetivo: ¿qué puedes hacer ahora y qué te
              gustaría profundizar?
            </div>
          )}
          <div className="study-workspace">
            <aside className="study-map">
              <h2>Tu recorrido</h2>
              <p className="subtle">
                Distribuye las sesiones en los días que te convengan.
              </p>
              {Array.from({ length: plan.weeks }, (_, week) => (
                <details
                  className="study-week"
                  key={week}
                  open={current.week === week + 1}
                >
                  <summary>
                    <span>Semana {week + 1}</span>
                    <small>
                      {
                        sessions.filter(
                          (s) =>
                            s.week === week + 1 &&
                            plan.completed.includes(s.index),
                        ).length
                      }{" "}
                      de {plan.daysPerWeek}
                    </small>
                  </summary>
                  <div>
                    {sessions
                      .filter((s) => s.week === week + 1)
                      .map((s) => (
                        <button
                          key={s.index}
                          aria-label={`Semana ${s.week}, sesión ${s.slot}: ${s.title}`}
                          aria-current={
                            current.index === s.index ? "step" : undefined
                          }
                          onClick={() => {
                            setSelection({ planId: plan.id, index: s.index });
                            detail.current?.focus();
                          }}
                        >
                          <span
                            className={
                              plan.completed.includes(s.index) ? "is-done" : ""
                            }
                          >
                            {plan.completed.includes(s.index) ? (
                              <Icon name="check" size={16} />
                            ) : (
                              s.slot
                            )}
                          </span>
                          <span>
                            <strong>{s.title}</strong>
                            <small>
                              {s.mode} · {plan.minutes} min
                            </small>
                          </span>
                        </button>
                      ))}
                  </div>
                </details>
              ))}
            </aside>
            <div>
              <StudySession
                key={plan.id + ":" + current.index}
                plan={plan}
                session={current}
                Icon={Icon}
                detail={detail}
                onStay={() =>
                  setSelection({ planId: plan.id, index: current.index })
                }
                onNext={() => {
                  const following =
                    sessions.find(
                      (s) =>
                        s.index > current.index &&
                        !plan.completed.includes(s.index),
                    ) ||
                    sessions.find((s) => !plan.completed.includes(s.index));
                  if (following)
                    setSelection({ planId: plan.id, index: following.index });
                }}
              />
              <section className="panel study-sources">
                <h3>Para acompañar tu estudio</h3>
                <p>
                  {resolveStudyTrack(plan).prerequisite}
                </p>
                {resolveStudyTrack(plan).resources.map((r) => (
                    <a
                      key={r.url}
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Icon name="book" size={17} />
                      <span>
                        {r.title}
                        <small>{r.language} · Se abre en otra pestaña</small>
                      </span>
                    </a>
                  ))}
              </section>
            </div>
          </div>
          {plans.length >= 5 && (
            <p className="form-hint">
              Tienes cinco rutas guardadas. Puedes alternar entre ellas y
              retomar cualquiera.
            </p>
          )}
        </>
      )}
    </>
  );
}

function StudySession({ plan, session, Icon, detail, onNext, onStay }) {
  const { commit, tell, online } = useChaka();
  const [note, setNote] = useState(plan.notes[String(session.index)] || ""),
    [busy, setBusy] = useState(false);
  const done = plan.completed.includes(session.index);
  async function save(completed) {
    onStay();
    setBusy(true);
    try {
      await commit("studySession", {
        planId: plan.id,
        session: session.index,
        done: completed,
        note,
      });
      tell(
        online
          ? "Tu avance de estudio quedó guardado."
          : "Avance guardado en este dispositivo.",
      );
    } catch (e) {
      tell(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel study-session">
      <div className="study-session-heading">
        <div>
          <p className="eyebrow">
            SEMANA {session.week} · SESIÓN {session.slot}
          </p>
          <h2 tabIndex={-1} ref={detail}>
            {session.title}
          </h2>
          <p>{session.mode}</p>
        </div>
        <span className={"study-session-badge " + (done ? "is-done" : "")}>
          <Icon name={done ? "check" : "clock"} size={18} />
          {done ? "Realizada" : `${plan.minutes} minutos`}
        </span>
      </div>
      <ol className="study-steps">
        {session.steps.map((step, i) => (
          <li key={step.title}>
            <span>{i + 1}</span>
            <div>
              <h3>
                {step.title}
                <small>{step.minutes} min</small>
              </h3>
              <p>{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <a
        className="study-resource"
        href={session.resource.url}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Icon name="book" size={21} />
        <span>
          <strong>
            {resolveStudyTrack(plan).id === "general"
              ? "Consultar estrategias de estudio"
              : "Abrir recurso de apoyo"}
          </strong>
          <small>
            {session.resource.title} · {session.resource.language}
          </small>
        </span>
      </a>
      <label htmlFor="study-note">
        ¿Qué pudiste hacer y qué duda te queda?
        <textarea
          id="study-note"
          rows={3}
          value={note}
          maxLength={600}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Anota una evidencia, un error que corregiste o algo que quieres repasar."
        />
      </label>
      <div className="study-session-actions">
        <button
          className={"button " + (done ? "secondary" : "")}
          disabled={busy}
          onClick={() => save(!done)}
        >
          <Icon name={done ? "refresh" : "check"} size={18} />
          {done ? "Desmarcar sesión" : "Marcar sesión como realizada"}
        </button>
        <button
          className="text-link"
          disabled={busy}
          onClick={() => save(done)}
        >
          Guardar mi nota
        </button>
        {done && (
          <button className="text-link" onClick={onNext}>
            Ir a la siguiente sesión
          </button>
        )}
      </div>
      <p className="form-hint">
        Marca una sesión después de practicar. Puedes volver a cualquier tema
        para repasarlo.
      </p>
    </section>
  );
}

export function LearningOverview({ Icon }) {
  const { state } = useChaka(),
    plan = activeStudyPlan(state);
  const next = plan
    ? studySessions(plan).find((s) => !plan.completed.includes(s.index))
    : null;
  return (
    <section className="study-home-card">
      <div>
        <span className="study-section-label">
          <Icon name="spark" size={19} /> TU APRENDIZAJE, A TU RITMO
        </span>
        <h2>{plan ? plan.topic : "Una meta tuya. Un camino para empezar."}</h2>
        <p>
          {next
            ? `Tu siguiente sesión: ${next.title}. ${plan.minutes} minutos, una actividad y una evidencia.`
            : plan
              ? "Terminaste las sesiones de tu ruta. Revisa lo aprendido o elige otra curiosidad."
              : "Escribe qué quieres aprender y recibe una ruta organizada por temas, tiempo y actividades."}
        </p>
      </div>
      <a href="#/aprender" className="button">
        {plan ? "Continuar mi ruta" : "Crear mi ruta de estudio"}
      </a>
    </section>
  );
}
