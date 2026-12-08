import { test } from "node:test";
import assert from "node:assert/strict";
import { initialState, applyAction } from "./domain.js";
import {
  normalizeStudyPlan,
  selectStudyTrack,
  studySessions,
  studyPlanText,
  studyTracks,
  activeStudyPlan,
} from "./study.js";

const input = (extra = {}) =>
  normalizeStudyPlan({
    id: "study-plan-one",
    topic: "Quiero aprender React",
    goal: "Crear mi primera interfaz",
    level: "beginner",
    minutes: 15,
    daysPerWeek: 3,
    weeks: 4,
    ...extra,
  });

test("Reconoce temas completos sin confundir JavaScript con Java", () => {
  assert.equal(selectStudyTrack("JavaScript desde cero").id, "web");
  assert.equal(selectStudyTrack("Quiero aprender Java").id, "java");
  assert.equal(selectStudyTrack("React + Java").id, "fullstack");
  assert.equal(selectStudyTrack("Diseño gráfico").id, "design");
  assert.equal(selectStudyTrack("Álgebra para mi curso").id, "math");
  assert.equal(selectStudyTrack("Cocina vegetariana").id, "general");
});
test("El calendario cubre cada sesión y sus minutos para todos los ritmos", () => {
  for (const track of studyTracks)
    for (const level of ["beginner", "basics", "practiced"])
      for (const minutes of [15, 30, 60])
        for (const daysPerWeek of [3, 5, 7])
          for (const weeks of [2, 4, 8]) {
            const plan = input({
              trackId: track.id,
              level,
              minutes,
              daysPerWeek,
              weeks,
              ...(track.id === "general" ? {customTopics:["Fundamentos", "Proyecto propio"]} : {}),
            });
            const sessions = studySessions(plan);
            assert.equal(sessions.length, weeks * daysPerWeek);
            assert.equal(
              new Set(sessions.map((s) => s.index)).size,
              sessions.length,
            );
            assert.equal(
              new Set(sessions.map((s) => s.title)).size,
              sessions.length,
            );
            for (const session of sessions) {
              assert.equal(
                session.steps.reduce((sum, s) => sum + s.minutes, 0),
                minutes,
              );
              assert.ok(session.week >= 1 && session.week <= weeks);
              assert.ok(session.slot >= 1 && session.slot <= daysPerWeek);
              assert.ok(
                session.resource.url.startsWith("https://") ||
                  session.resource.url === "/#/reto",
              );
            }
          }
});
test("La temática cambia las actividades y los subtemas propios se conservan", () => {
  assert.notEqual(
    studySessions(input())[3].activity,
    studySessions(input({ topic: "Inglés" }))[3].activity,
  );
  const custom = input({
    topic: "Cocina vegetariana",
    customTopics: "Legumbres, Cereales\nSalsas",
  });
  assert.equal(custom.trackId, "general");
  assert.deepEqual(custom.customTopics, ["Legumbres", "Cereales", "Salsas"]);
  assert.deepEqual(
    [...new Set(studySessions(custom).map((s) => s.unitTitle))],
    custom.customTopics,
  );
});
test("POO y SQL tienen temarios propios y las sesiones no duplican ejercicios", () => {
  for (const topic of ["POO", "POO en Java", "Programación orientada a objetos", "OOP con Python"])
    assert.equal(selectStudyTrack(topic).id, "oop");
  assert.equal(selectStudyTrack("SQL con Java").id, "sql");
  const plan = input({topic:"POO"});
  const sessions = studySessions(plan);
  assert.match(sessions[0].title, /Clases y objetos/);
  assert.ok(sessions.some((s) => /Polimorfismo/.test(s.title)));
  assert.ok(sessions.every((s) => !s.title.includes("Define tus fundamentos")));
  const extended=studySessions(input({topic:"POO",weeks:8,daysPerWeek:7}));
  assert.equal(new Set(extended.map((s)=>s.title)).size,extended.length);
  assert.notEqual(extended[0].steps[2].text,extended[1].steps[2].text);
  assert.throws(()=>input({topic:"Historia de mi distrito"}),/dos y seis subtemas/);
  const legacy={...plan,trackId:"general",completed:[],notes:{}};
  assert.match(studySessions(legacy)[0].title,/Clases y objetos/);
  legacy.completed=[0];
  assert.match(studySessions(legacy)[0].title,/Define tus fundamentos/);
});
test("El avance offline es inmutable, idempotente y pertenece a una ruta concreta", () => {
  const original = initialState("Andrea");
  let state = applyAction(original, { type: "studyCreate", payload: input() });
  const action = {
    type: "studySession",
    payload: {
      planId: "study-plan-one",
      session: 0,
      done: true,
      note: "Creé una tarjeta propia.",
    },
  };
  state = applyAction(applyAction(state, action), action);
  state = applyAction(state, { type: "studyCreate", payload: input() });
  assert.equal(original.learningPlans.length, 0);
  assert.deepEqual(activeStudyPlan(state).completed, [0]);
  state = applyAction(state, {
    type: "studyCreate",
    payload: input({ id: "study-plan-two", topic: "Excel" }),
  });
  assert.equal(activeStudyPlan(state).trackId, "excel");
  assert.deepEqual(activeStudyPlan(state).completed, []);
  state = applyAction(state, {
    type: "studySelect",
    payload: { planId: "study-plan-one" },
  });
  assert.equal(activeStudyPlan(state).notes["0"], "Creé una tarjeta propia.");
  state = applyAction(state, {
    type: "studySession",
    payload: { ...action.payload, done: false },
  });
  assert.deepEqual(activeStudyPlan(state).completed, []);
  assert.throws(() =>
    applyAction(state, {
      type: "studySession",
      payload: { ...action.payload, planId: "missing-plan" },
    }),
  );
});
test("Rechaza horarios, notas y subtemas que exceden los límites", () => {
  assert.throws(() => input({ minutes: 5 }));
  assert.throws(() => input({ weeks: 1000 }));
  assert.throws(() => input({ topic: "a" }));
  assert.throws(() => input({ customTopics: Array(7).fill("tema") }));
  assert.throws(() => input({ customTopics: ["a".repeat(71)] }));
  const state = applyAction(initialState(), {
    type: "studyCreate",
    payload: input(),
  });
  assert.throws(() =>
    applyAction(state, {
      type: "studySession",
      payload: { planId: input().id, session: 12, done: true },
    }),
  );
  assert.throws(() =>
    applyAction(state, {
      type: "studySession",
      payload: {
        planId: input().id,
        session: 0,
        done: true,
        note: "a".repeat(601),
      },
    }),
  );
});
test("La descarga incluye actividades, fuentes y notas del usuario", () => {
  const plan = input();
  plan.completed = [0];
  plan.notes["0"] = "Mi primera tarjeta funciona.";
  const text = studyPlanText(plan);
  assert.ok(text.includes(plan.goal));
  assert.ok(text.includes("https://react.dev/learn"));
  assert.ok(text.includes(plan.notes["0"]));
  assert.equal((text.match(/SEMANA \d+ · SESIÓN/g) || []).length, 12);
});
