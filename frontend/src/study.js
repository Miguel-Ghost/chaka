import studyCatalog from "../../shared/study-catalog.json" with { type: "json" };

export const studyTracks = studyCatalog.tracks;
export const studyLevels = {
  beginner: "Empiezo desde cero",
  basics: "Conozco algunas bases",
  practiced: "Ya he practicado",
};
const normalize = (text) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const has = (text, alias) =>
  (" " + text + " ").includes(" " + normalize(alias) + " ");
export function selectStudyTrack(topic) {
  const text = normalize(topic);
  if (has(text, "react") && has(text, "java"))
    return studyTracks.find((t) => t.id === "fullstack");
  return (
    studyTracks.find((t) => t.aliases.some((a) => has(text, a))) ||
    studyTracks.find((t) => t.id === "general")
  );
}

export function normalizeStudyPlan(input) {
  const topic = String(input.topic || "").trim(),
    goal = String(input.goal || "").trim();
  if (topic.length < 3 || topic.length > 120)
    throw new Error("Escribe un tema de 3 a 120 caracteres.");
  if (goal.length > 240)
    throw new Error("Resume tu objetivo en hasta 240 caracteres.");
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(input.id || ""))
    throw new Error("Identificador de ruta inválido.");
  const minutes = Number(input.minutes),
    daysPerWeek = Number(input.daysPerWeek),
    weeks = Number(input.weeks);
  if (
    ![15, 30, 60].includes(minutes) ||
    ![3, 5, 7].includes(daysPerWeek) ||
    ![2, 4, 8].includes(weeks) ||
    !Object.hasOwn(studyLevels, input.level)
  )
    throw new Error("Revisa el nivel y el tiempo de tu ruta.");
  const customTopics =
    typeof input.customTopics === "string"
      ? input.customTopics
          .split(/[,;\n]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : input.customTopics || [];
  if (
    !Array.isArray(customTopics) ||
    customTopics.length > 6 ||
    customTopics.some(
      (s) => typeof s !== "string" || !s.trim() || s.trim().length > 70,
    )
  )
    throw new Error("Añade hasta seis subtemas de 70 caracteres cada uno.");
  const trackId = input.trackId || selectStudyTrack(topic).id;
  if (!studyTracks.some((t) => t.id === trackId))
    throw new Error("Elige una ruta disponible.");
  return {
    id: input.id,
    topic,
    goal,
    level: input.level,
    minutes,
    daysPerWeek,
    weeks,
    trackId,
    catalogVersion: 1,
    customTopics: customTopics.map((s) => s.trim()),
    completed: [],
    notes: {},
  };
}

export function applyStudyAction(state, type, payload) {
  state.learningPlans ||= [];
  if (type === "studyCreate") {
    const existing = state.learningPlans.find((p) => p.id === payload.id);
    if (!existing) {
      if (state.learningPlans.length >= 5)
        throw new Error(
          "Ya tienes cinco rutas guardadas. Continúa una de ellas.",
        );
      state.learningPlans.push(normalizeStudyPlan(payload));
    }
    state.activeLearningPlan = payload.id;
    return;
  }
  const plan = state.learningPlans.find((p) => p.id === payload.planId);
  if (!plan) throw new Error("No encontramos esa ruta de estudio.");
  if (type === "studySelect") {
    state.activeLearningPlan = plan.id;
    return;
  }
  if (
    !Number.isInteger(payload.session) ||
    payload.session < 0 ||
    payload.session >= plan.weeks * plan.daysPerWeek ||
    typeof payload.done !== "boolean" ||
    typeof (payload.note ?? "") !== "string" ||
    (payload.note || "").length > 600
  )
    throw new Error("Revisa la sesión y tu nota de aprendizaje.");
  plan.completed = plan.completed.filter((n) => n !== payload.session);
  if (payload.done) plan.completed.push(payload.session);
  plan.completed.sort((a, b) => a - b);
  plan.notes[String(payload.session)] = (payload.note || "").trim();
}

export function activeStudyPlan(state) {
  return (
    (state.learningPlans || []).find(
      (p) => p.id === state.activeLearningPlan,
    ) ||
    state.learningPlans?.[0] ||
    null
  );
}
export function studyProgress(state) {
  return (state.learningPlans || []).reduce(
    (sum, p) => sum + p.completed.length,
    0,
  );
}
export function studySessions(plan) {
  const track =
    studyTracks.find((t) => t.id === plan.trackId) ||
    studyTracks.find((t) => t.id === "general");
  let units = track.units.slice(
    plan.level === "practiced" ? 2 : plan.level === "basics" ? 1 : 0,
  );
  if (plan.customTopics?.length)
    units = plan.customTopics.map((title) => ({
      title,
      learn: `Identifica los conceptos y un ejemplo de ${title}.`,
      activity: `Reproduce un ejemplo de ${title} y cambia una condición. Anota el resultado.`,
      check: `Explica ${title} con tus palabras y comprueba tu explicación con la fuente que elegiste.`,
    }));
  const total = plan.weeks * plan.daysPerWeek;
  return Array.from({ length: total }, (_, index) => {
    const unitIndex = Math.floor((index * units.length) / total),
      start = Math.ceil((unitIndex * total) / units.length);
    const mode =
      index === total - 1
        ? "Comparte lo aprendido"
        : index === start
          ? "Comprende y prueba"
          : "Practica y recuerda";
    const split = { 15: [2, 4, 7, 2], 30: [4, 8, 14, 4], 60: [8, 16, 28, 8] }[
      plan.minutes
    ];
    return {
      ...units[unitIndex],
      index,
      week: Math.floor(index / plan.daysPerWeek) + 1,
      slot: (index % plan.daysPerWeek) + 1,
      mode,
      resource:
        track.resources[
          plan.trackId === "react" &&
          unitIndex === 0 &&
          plan.level === "beginner"
            ? 1
            : 0
        ],
      steps: [
        {
          title: "Recupera",
          minutes: split[0],
          text:
            index === 0
              ? "Escribe qué sabes y una pregunta que quieres resolver."
              : "Recuerda sin mirar tus apuntes dos ideas de la sesión anterior.",
        },
        { title: "Comprende", minutes: split[1], text: units[unitIndex].learn },
        {
          title: "Hazlo",
          minutes: split[2],
          text:
            (index !== start ? "Inténtalo sin copiar el ejemplo. " : "") +
            units[unitIndex].activity +
            (plan.level === "practiced" ? " " + track.extension : ""),
        },
        {
          title: "Comprueba",
          minutes: split[3],
          text:
            units[unitIndex].check +
            (index === total - 1
              ? " Revisa tu objetivo inicial y elige qué seguir estudiando."
              : ""),
        },
      ],
    };
  });
}
export function studyPlanText(
  plan,
  origin = "https://chaka-demo.onrender.com",
) {
  const sessions = studySessions(plan);
  return [
    `CHAKA · MI RUTA DE APRENDIZAJE`,
    plan.topic,
    `Objetivo: ${plan.goal || "Crear una primera evidencia de aprendizaje."}`,
    `${studyLevels[plan.level]} · ${plan.weeks} semanas · ${plan.daysPerWeek} sesiones por semana · ${plan.minutes} min por sesión`,
    "",
    ...sessions.flatMap((s) => [
      `SEMANA ${s.week} · SESIÓN ${s.slot}: ${s.title}`,
      `${plan.completed.includes(s.index) ? "Realizada" : "Pendiente"} · ${s.mode}`,
      ...s.steps.map((x) => `${x.minutes} min · ${x.title}: ${x.text}`),
      `Recurso: ${s.resource.title} — ${s.resource.url.startsWith("/") ? new URL(s.resource.url, origin).href : s.resource.url}`,
      `Mi nota: ${plan.notes[String(s.index)] || ""}`,
      "",
    ]),
  ].join("\n");
}
