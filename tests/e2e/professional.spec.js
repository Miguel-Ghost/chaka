import { test, expect } from "@playwright/test";
test("portada, acceso por teclado y búsqueda administrativa", async ({
  page,
}, info) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Tu curiosidad merece/ }),
  ).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Saltar al contenido" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
  await page.screenshot({
    path: info.outputPath("00-portada.png"),
    fullPage: true,
  });
  await page
    .getByRole("link", { name: "Conocer la experiencia", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /por dónde empiezo/ }),
  ).toBeInViewport();
  await page.locator('a[href="#/planes"]:visible').first().click();
  await expect(
    page.getByRole("heading", {
      name: "Tu siguiente paso, con un precio claro.",
    }),
  ).toBeVisible();
  await page.goto("/#/ingresar");
  await page
    .getByLabel("Correo electrónico", { exact: true })
    .fill("qa-admin@chaka.test");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill("Quality-check-only-2026!");
  await page
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Hola, Equipo Chaka." }),
  ).toBeVisible();
  if (info.project.name === "mobile") {
    await page.getByRole("button", { name: "Abrir menú" }).click();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: "Abrir menú" }),
    ).toHaveAttribute("aria-expanded", "false");
    await page.getByRole("button", { name: "Abrir menú" }).click();
  }
  await page.getByRole("link", { name: "Equipo", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Tu equipo y la operación." }),
  ).toBeVisible();
  await page.getByLabel("Buscar por nombre o correo").fill("qa-admin");
  await expect(page.locator(".team-list article")).toHaveCount(1);
  await expect(page.locator(".team-list select")).toBeDisabled();
  await page
    .getByLabel("Buscar por nombre o correo")
    .fill("una-cuenta-inexistente");
  await expect(
    page.getByText("No hay cuentas que coincidan con tu búsqueda."),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("05-equipo.png"),
    fullPage: true,
  });
});
