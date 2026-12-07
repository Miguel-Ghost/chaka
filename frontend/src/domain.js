import catalog from "../../shared/catalog.json" with { type: "json" };
import { applyStudyAction } from "./study.js";
export { catalog };
export const initialState = (name = "") => ({
  profile: { name, shift: "rotativo" },
  energy: "medium",
  minutes: 15,
  paused: false,
  completed: [],
  notes: {},
  submissions: [],
  practiceCount: 0,
  learningPlans: [],
  activeLearningPlan: null,
  decision: null,
  subscription: null,
  checkins: [],
  labProgress: {},
  design: {
    name: "Café de la esquina",
    tagline: "Un buen momento, cerca de ti",
    palette: "bosque",
    symbol: "coffee",
  },
});
export function planFor(energy, minutes = 15) {
  const cap = energy === "low" ? 5 : energy === "medium" ? 15 : 30;
  const length = Math.min(
    cap,
    [5, 15, 30].includes(Number(minutes)) ? Number(minutes) : 5,
  );
  return {
    minutes: length,
    mode: length === 5 ? "Semilla" : length === 15 ? "Mínimo" : "Completo",
    steps: length === 5 ? 1 : length === 15 ? 2 : 3,
  };
}
export const nextDay = (s) => Math.min(7, s.completed.length + 1);
export function applyAction(s, a) {
  const n = structuredClone(s),
    p = a.payload || {};
  switch (a.type) {
    case "profile":
      n.profile = { ...n.profile, ...p };
      break;
    case "energy":
      n.energy = p.energy;
      n.minutes = p.minutes;
      n.checkins = [
        ...n.checkins,
        { energy: p.energy, date: a.createdAt },
      ].slice(-100);
      break;
    case "pause":
      n.paused = p.paused;
      break;
    case "complete":
      if (
        p.day >= 1 &&
        p.day <= 7 &&
        !n.completed.includes(p.day) &&
        p.day <= n.completed.length + 1
      )
        n.completed.push(p.day);
      n.notes[p.day] = p.note || "";
      break;
    case "design":
      n.design = { ...n.design, ...p };
      break;
    case "practice":
      n.practiceCount++;
      break;
    case "studyCreate":
    case "studySession":
    case "studySelect":
      applyStudyAction(n, a.type, p);
      break;
    case "submission":
      if (!n.submissions.some((x) => x.id === p.id))
        n.submissions.push({
          id: p.id,
          name: p.name,
          mime: p.mime,
          size: p.size,
          createdAt: a.createdAt,
          review: null,
          pending: true,
        });
      break;
    case "decision":
      if (n.completed.length === 7) n.decision = p.decision;
      break;
    case "labComplete": {
      n.labProgress ||= {};
      const done = n.labProgress[p.course] || [];
      if (
        p.day >= 1 &&
        p.day <= 7 &&
        p.day <= done.length + 1 &&
        !done.includes(p.day)
      )
        n.labProgress[p.course] = [...done, p.day];
      break;
    }
  }
  return n;
}
export function guidedReply(text, posture) {
  const t = text.toLowerCase();
  if (/suicid|hacerme daño|no quiero vivir/.test(t))
    return {
      pause: true,
      reply:
        "Podemos detener la práctica. Busca compañía y habla con una persona de confianza o con bienestar de tu universidad.",
    };
  return {
    guided: true,
    pause: false,
    reply:
      posture === "resistente"
        ? "Me preocupa que cambies de camino sin conocerlo bien. ¿Qué has probado y qué necesitas comprobar antes de decidir?"
        : posture === "apoyador"
          ? "Quiero comprender lo que estás explorando. Cuéntame qué descubriste con tu primera prueba y cómo puedo acompañarte."
          : "Podemos conversar sobre esa prueba. ¿Cuánto tiempo quieres dedicarle y qué resultado te ayudará a decidir el siguiente paso?",
    strength: /quiero|me interesa/.test(t)
      ? "Expresaste un interés propio en primera persona."
      : "Abriste la conversación con una frase propia.",
    improvement: /días|semana/.test(t)
      ? "Añade qué evidencia revisarás al terminar ese plazo."
      : "Propón un plazo pequeño y un próximo paso concreto.",
  };
}
export const palettes = {
  bosque: { bg: "#f4efdf", ink: "#184b42", accent: "#d79c38" },
  cafe: { bg: "#f5e9dc", ink: "#5a3225", accent: "#c27d50" },
  oceano: { bg: "#e9f1ee", ink: "#204f66", accent: "#db9753" },
  tierra: { bg: "#f6eadf", ink: "#733b2e", accent: "#67816b" },
};
const esc = (s) =>
  String(s).replace(
    /[<>&"']/g,
    (c) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
      })[c],
  );
export function designSvg(d) {
  const p = palettes[d.palette] || palettes.bosque;
  const sym =
    d.symbol === "leaf"
      ? '<path d="M0 45C-80 0-40-75 60-65C75 35 25 70 0 45ZM-5 30L40-40"/>'
      : d.symbol === "sun"
        ? '<circle r="42"/><path d="M0-70V-58M0 58V70M-70 0H-58M58 0H70M-50-50L-42-42M42 42L50 50M50-50L42-42M-42 42L-50 50"/>'
        : '<path d="M-50-35H35V15Q35 55-7 55Q-50 55-50 15ZM35-25H50Q80-25 75 0Q72 20 35 20M-68 70H65M-25-58Q-40-75-25-91M5-58Q-10-75 5-91"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 480 480"><rect width="480" height="480" rx="0" fill="${p.bg}"/><rect x="24" y="24" width="432" height="432" rx="4" fill="none" stroke="${p.ink}" opacity=".25"/><circle cx="240" cy="179" r="105" fill="${p.accent}" opacity=".18"/><g transform="translate(246 175) scale(.83)" fill="none" stroke="${p.ink}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${sym}</g><text x="240" y="337" text-anchor="middle" fill="${p.ink}" font-family="Georgia,serif" font-weight="bold" font-size="${d.name.length > 20 ? 25 : 32}">${esc(d.name.slice(0, 32))}</text><text x="240" y="376" text-anchor="middle" fill="${p.ink}" font-family="Arial,sans-serif" font-size="${d.tagline.length > 42 ? 12 : 15}">${esc(d.tagline.slice(0, 60))}</text><path d="M205 412H275" stroke="${p.accent}" stroke-width="4"/></svg>`;
}
