import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";

test("un tema propio conserva subtemas, notas y descarga después de recargar", async ({
  page,
  context,
}, info) => {
  const token = (await (await context.request.get("/api/auth/csrf")).json())
    .token;
  const registered = await context.request.post("/api/auth/register", {
    headers: { "X-CSRF-TOKEN": token },
    data: {
      email: `study-${info.project.name}-${Date.now()}@chaka.test`,
      name: "Exploradora",
      password: "Only-a-test-password-2026!",
      terms: true,
    },
  });
  expect(registered.status()).toBe(201);
  await page.goto("/#/aprender");
  await page
    .getByLabel("¿Qué quieres aprender?", { exact: true })
    .fill("Fotografía de naturaleza");
  await page
    .getByLabel("¿Qué te gustaría poder hacer? Opcional", { exact: true })
    .fill("Preparar una serie de fotografías");
  await page.getByRole("combobox", { name: "Por sesión", exact: true }).selectOption("60");
  await page.getByRole("combobox", { name: "Por semana", exact: true }).selectOption("5");
  await page.getByRole("combobox", { name: "Duración", exact: true }).selectOption("2");
  await page
    .getByText("Quiero incluir mis propios subtemas", { exact: true })
    .click();
  await page
    .getByLabel("Hasta seis subtemas, separados por comas", { exact: true })
    .fill("Luz, Encuadre, Composición");
  await page
    .getByRole("button", { name: "Crear mi ruta de estudio", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Luz", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/Esta es una guía general de estudio/),
  ).toBeVisible();
  await page
    .getByLabel("¿Qué pudiste hacer y qué duda te queda?", { exact: true })
    .fill("Comparé dos encuadres y anoté una duda.");
  await page
    .getByRole("button", { name: "Marcar sesión como realizada", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Desmarcar sesión", exact: true }),
  ).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Descargar mi ruta", exact: true })
    .click();
  const text = await fs.readFile(await (await downloaded).path(), "utf8");
  expect(text).toContain("Fotografía de naturaleza");
  expect(text).toContain("Comparé dos encuadres");
  expect(text).toContain("SEMANA 2 · SESIÓN 5");
  await expect
    .poll(
      async () =>
        (
          (await (await context.request.get("/api/state")).json())
            .learningPlans?.[0]?.completed || []
        ).length,
    )
    .toBe(1);
  await page.reload();
  await expect(
    page.getByLabel("Sesiones realizadas de mi ruta", { exact: true }),
  ).toHaveAttribute("value", "1");
  await page.goto("/#/practicar");
  await expect(
    page.getByRole("heading", {
      name: "¿Qué te gustaría aprender?",
      exact: true,
    }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("06-ruta-propia.png"),
    fullPage: true,
  });
});
