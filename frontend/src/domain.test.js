import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialState,
  planFor,
  applyAction,
  guidedReply,
  designSvg,
  catalog,
} from "./domain.js";

test("El agotamiento reduce el plan a cinco minutos aunque se disponga de treinta", () => {
  assert.deepEqual(planFor("low", 30), {
    minutes: 5,
    mode: "Semilla",
    steps: 1,
  });
  assert.equal(planFor("high", 15).minutes, 15);
  assert.equal(planFor("medium", 30).steps, 2);
});
test("No permite saltar un día ni contar dos veces el mismo concepto", () => {
  const action = (day) => ({
    type: "complete",
    payload: { day, note: "Una idea" },
  });
  let s = applyAction(initialState(), action(7));
  assert.deepEqual(s.completed, []);
  s = applyAction(s, action(1));
  s = applyAction(s, action(1));
  assert.deepEqual(s.completed, [1]);
});
test("La continuidad y la decisión se habilitan después de siete conceptos", () => {
  let s = applyAction(initialState(), {
    type: "subscribe",
    payload: { plan: "monthly" },
  });
  assert.equal(s.subscription, null);
  for (let day = 1; day <= 7; day++)
    s = applyAction(s, { type: "complete", payload: { day } });
  s = applyAction(s, { type: "decision", payload: { decision: "descartar" } });
  assert.equal(s.decision, "descartar");
  s = applyAction(s, { type: "subscribe", payload: { plan: "weekly" } });
  assert.equal(s.subscription, null); // El cliente no puede conceder acceso de pago.
});
test("Una acción no modifica el estado anterior y las entregas se identifican una sola vez", () => {
  const original = initialState(),
    a = {
      type: "submission",
      payload: { id: "entrega001", name: "propuesta.png" },
    };
  const next = applyAction(applyAction(original, a), a);
  assert.equal(original.submissions.length, 0);
  assert.equal(next.submissions.length, 1);
});
test("El diseño escapa texto escrito por el usuario", () => {
  const svg = designSvg({
    ...initialState().design,
    name: "<script>hola</script>",
    tagline: "A & B",
  });
  assert.ok(!svg.includes("<script>"));
  assert.ok(svg.includes("&lt;script&gt;"));
  assert.ok(svg.includes("A &amp; B"));
});
test("La conversación es preparada, respetuosa y ofrece pausa ante una frase de malestar", () => {
  assert.equal(
    guidedReply("Quiero probar una semana", "resistente").guided,
    true,
  );
  assert.equal(guidedReply("quiero hacerme daño", "apoyador").pause, true);
});
test("La ruta tiene siete días con una versión breve, pasos y reflexión", () => {
  assert.equal(catalog.days.length, 7);
  for (const [i, d] of catalog.days.entries()) {
    assert.equal(d.day, i + 1);
    assert.equal(d.steps.length, 3);
    assert.ok(d.seed && d.reflection && d.concept);
  }
});
