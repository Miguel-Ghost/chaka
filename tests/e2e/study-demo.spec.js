import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";

test("una sesión de demo caducada permite exportar el avance y volver a entrar", async ({
  page,
  context,
}) => {
  const config = await (await context.request.get("/api/config")).json();
  test.skip(!config.demo, "Este caso requiere el perfil demo.");
  await page.goto("/#/ingresar");
  await page
    .getByRole("button", { name: "Entrar a la demostración", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Abrir mi espacio", exact: true })
    .click();
  await page.goto("/#/aprender");
  await page
    .getByLabel("¿Qué quieres aprender?", { exact: true })
    .fill("Python");
  await page
    .getByRole("button", { name: "Crear mi ruta de estudio", exact: true })
    .click();
  await expect
    .poll(
      async () =>
        (await (await context.request.get("/api/state")).json()).learningPlans
          ?.length,
    )
    .toBe(1);
  const token = (await (await context.request.get("/api/auth/csrf")).json())
    .token;
  await context.request.post("/api/auth/logout", {
    headers: { "X-CSRF-TOKEN": token },
    data: {},
  });
  await page.reload();
  await page
    .getByRole("link", { name: "Volver a iniciar sesión", exact: true })
    .click();
  await expect(
    page.getByText("Tu sesión temporal terminó.", { exact: true }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Descargar mi avance anterior", exact: true })
    .click();
  const saved = JSON.parse(
    await fs.readFile(await (await download).path(), "utf8"),
  );
  expect(saved.learningPlans[0].topic).toBe("Python");
  await expect(
    page.getByRole("button", { name: "Entrar a la demostración", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("checkbox", {
      name: "Quiero empezar otra demo y reemplazar el avance local anterior.",
      exact: true,
    })
    .check();
  await page
    .getByRole("button", { name: "Entrar a la demostración", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Abrir mi espacio", exact: true })
    .click();
  await page.goto("/#/aprender");
  await expect(
    page.getByRole("button", { name: "Crear mi ruta de estudio", exact: true }),
  ).toBeVisible();
});
