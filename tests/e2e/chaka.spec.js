import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";
const PASSWORD = "A-test-password-for-browser-2026!";
test("cuenta, verificación, reto, archivos, revisión, rutas de estudio, múltiples pestañas offline y recuperación", async ({
  page,
  context,
  browser,
  baseURL,
}, testInfo) => {
  const email =
      "qa-" + testInfo.project.name + "-" + Date.now() + "@chaka.test",
    fileName = "propuesta-" + Date.now() + ".png",
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Tu curiosidad merece/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Comenzar gratis", exact: true })
    .click();
  await page.getByLabel("Tu nombre o alias", { exact: true }).fill("Andrea");
  await page.getByLabel("Correo electrónico", { exact: true }).fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
  await page.getByLabel(/Acepto las/).check();
  await page.getByRole("button", { name: "Crear mi cuenta gratuita" }).click();
  await page
    .getByRole("button", { name: "Abrir mi espacio", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Hola, Andrea." }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("01-inicio.png"),
    fullPage: true,
  });
  await page.goto("/#/buzon");
  const mail = page
    .locator(".mail-card")
    .filter({ hasText: email })
    .filter({ hasText: "Verifica tu correo" });
  await mail.locator('a[href*="verificar?token="]').first().click();
  await page
    .getByRole("button", { name: "Verificar mi correo", exact: true })
    .click();
  await expect(
    page.getByText("Tu correo ya está verificado.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Continuar", exact: true }).click();
  await page.getByRole("button", { name: /Agotado/ }).click();
  await expect(
    page.getByText("Plan de 5 minutos", { exact: true }),
  ).toBeVisible();
  await page.goto("/#/reto");
  await page
    .getByRole("button", { name: "He practicado este concepto" })
    .click();
  await page
    .getByRole("button", { name: "Volver a mi espacio", exact: true })
    .click();
  await page.goto("/#/taller");
  await page.getByLabel("Nombre del negocio").fill("Café Aurora");
  await page.getByRole("button", { name: "Paleta cafe" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Descargar PNG", exact: true })
    .click();
  const download = await downloadPromise;
  const image = await fs.readFile(await download.path());
  expect(image.length).toBeGreaterThan(1000);
  await page.screenshot({
    path: testInfo.outputPath("02-taller.png"),
    fullPage: true,
  });
  await page.goto("/#/entregables");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: fileName, mimeType: "image/png", buffer: image });
  await page
    .getByRole("button", { name: "Guardar y enviar mi propuesta" })
    .click();
  await expect(page.getByRole("heading", { name: fileName })).toBeVisible();
  await expect(
    page.getByText("Enviado al equipo", { exact: false }),
  ).toBeVisible();
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await admin.goto(baseURL + "/#/ingresar");
  await admin
    .getByLabel("Correo electrónico", { exact: true })
    .fill("qa-admin@chaka.test");
  await admin
    .getByLabel("Contraseña", { exact: true })
    .fill("Quality-check-only-2026!");
  await admin
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .click();
  await expect(
    admin.getByRole("heading", { name: "Hola, Equipo Chaka." }),
  ).toBeVisible();
  await admin.goto(baseURL + "/#/revision");
  const review = admin
    .locator(".reviewer-card")
    .filter({ has: admin.getByRole("heading", { name: fileName }) });
  await review
    .getByLabel("Una fortaleza", { exact: true })
    .fill("La marca mantiene una forma reconocible.");
  await review
    .getByLabel("Una mejora concreta")
    .fill("Aumenta el contraste de la frase de apoyo.");
  await review.getByRole("button", { name: "Publicar devolución" }).click();
  await expect(review.getByText("Revisado", { exact: false })).toBeVisible();
  await adminContext.close();
  await page.getByRole("button", { name: "Actualizar", exact: true }).click();
  await expect(
    page.getByText("Aumenta el contraste de la frase de apoyo.", {
      exact: false,
    }),
  ).toBeVisible();
  await page.goto("/#/aprender");
  await page
    .getByLabel("¿Qué quieres aprender?", { exact: true })
    .fill("React");
  await page.getByRole("combobox", { name: "Duración", exact: true }).selectOption("2");
  await page
    .getByRole("button", { name: "Crear mi ruta de estudio", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "JavaScript para entender React",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByLabel("¿Qué pudiste hacer y qué duda te queda?", { exact: true })
    .fill("Creé mi primera tarjeta.");
  await page
    .getByRole("button", { name: "Marcar sesión como realizada", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Desmarcar sesión", exact: true }),
  ).toBeVisible();
  await page.goto("/#/inicio");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Hola, Andrea." }),
  ).toBeVisible();
  await page.goto("/#/reto");
  await page
    .getByRole("button", { name: "He practicado este concepto" })
    .click();
  await page
    .getByRole("button", { name: "Volver a mi espacio", exact: true })
    .click();
  const second = await context.newPage();
  await second.goto(baseURL + "/#/inicio");
  await second.getByRole("button", { name: /Con energía/ }).click();
  await page.goto("/#/aprender");
  await page
    .getByRole("button", { name: "Crear otra ruta", exact: true })
    .click();
  await page
    .getByLabel("¿Qué quieres aprender?", { exact: true })
    .fill("Excel");
  await page.getByRole("combobox", { name: "Duración", exact: true }).selectOption("2");
  await page
    .getByRole("button", { name: "Crear mi ruta de estudio", exact: true })
    .click();
  await page
    .getByLabel("¿Qué pudiste hacer y qué duda te queda?", { exact: true })
    .fill("Organicé una tabla de ejemplo sin conexión.");
  await page
    .getByRole("button", { name: "Marcar sesión como realizada", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Desmarcar sesión", exact: true }),
  ).toBeVisible();
  await page.goto("/#/inicio");
  await page.reload();
  await expect(page.getByText("2/7", { exact: true })).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("03-offline.png"),
    fullPage: true,
  });
  await context.setOffline(false);
  await page.goto("/#/ajustes");
  await page
    .getByRole("button", { name: "Sincronizar ahora", exact: true })
    .click();
  await expect(
    page.getByText("Tu avance está sincronizado.", { exact: true }),
  ).toBeVisible();
  let saved = await (await context.request.get("/api/state")).json();
  expect(saved.completed).toEqual([1, 2]);
  expect(saved.learningPlans).toHaveLength(2);
  expect(saved.learningPlans.map((p) => p.completed)).toEqual([[0], [0]]);
  expect(saved.learningPlans[1].notes["0"]).toBe(
    "Organicé una tabla de ejemplo sin conexión.",
  );
  expect(saved.energy).toBe("high");
  await second.close();
  for (let day = 3; day <= 7; day++) {
    await page.goto("/#/reto?dia=" + day);
    await page
      .getByRole("button", { name: "He practicado este concepto" })
      .click();
    await page
      .getByRole("button", {
        name: day === 7 ? "Elegir mi siguiente paso" : "Volver a mi espacio",
        exact: true,
      })
      .click();
  }
  await page.getByRole("button", { name: "Guardar mi decisión" }).click();
  await page
    .getByRole("button", { name: "Ver opciones de continuidad" })
    .click();
  await expect(
    page.getByText(/Los cobros aún no están habilitados/),
  ).toBeVisible();
  for (const route of [
    "inicio",
    "taller",
    "aprender",
    "logros",
    "entregables",
    "ajustes",
    "laboratorio",
    "planes",
  ]) {
    await page.goto("/#/" + route);
    await page.locator("h1").waitFor();
    await page.waitForTimeout(100);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      route + " sin desbordamiento",
    ).toBe(true);
  }
  await page.goto("/#/logros");
  await page.screenshot({
    path: testInfo.outputPath("04-progreso.png"),
    fullPage: true,
  });
  await page.goto("/#/recuperar");
  await page.getByLabel("Correo electrónico", { exact: true }).fill(email);
  await page
    .getByRole("button", { name: "Enviar enlace", exact: true })
    .click();
  await expect(
    page.getByText(/Si existe una cuenta con ese correo/).last(),
  ).toBeVisible();
  await page.goto("/#/buzon");
  await page
    .locator(".mail-card")
    .filter({ hasText: email })
    .filter({ hasText: "Recupera tu acceso" })
    .locator('a[href*="restablecer?token="]')
    .first()
    .click();
  const next = PASSWORD + "new";
  await page.getByLabel("Nueva contraseña", { exact: true }).fill(next);
  await page.getByLabel("Repite la contraseña", { exact: true }).fill(next);
  await page.getByRole("button", { name: "Guardar nueva contraseña" }).click();
  await expect(page.getByText(/Cambiaste tu contraseña/)).toBeVisible();
  const device = await browser.newContext();
  const other = await device.newPage();
  await other.goto(baseURL + "/#/ingresar");
  await other.getByLabel("Correo electrónico", { exact: true }).fill(email);
  await other.getByLabel("Contraseña", { exact: true }).fill(next);
  await other
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .click();
  await expect(
    other.getByRole("heading", { name: "Hola, Andrea." }),
  ).toBeVisible();
  await expect(other.getByText("7/7", { exact: true })).toBeVisible();
  await other.goto(baseURL + "/#/aprender");
  await expect(other.getByRole("combobox", { name: "Tus rutas guardadas", exact: true }).locator("option")).toHaveCount(2);
  await expect(other.getByLabel("Sesiones realizadas de mi ruta", { exact: true })).toHaveAttribute("value", "1");
  await other.goto(baseURL + "/#/ajustes");
  await other
    .getByRole("button", { name: "Eliminar mi cuenta", exact: true })
    .click();
  await other.getByLabel("Confirma tu contraseña para eliminar").fill(next);
  await other
    .getByRole("button", { name: "Eliminar definitivamente mi cuenta" })
    .click();
  await expect(
    other.getByRole("heading", { name: /Tu curiosidad merece/ }),
  ).toBeVisible();
  await device.close();
  expect(errors).toEqual([]);
});
