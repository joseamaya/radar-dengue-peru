import { expect, test } from "@playwright/test";

test("el tablero muestra el corte y los indicadores", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(/Corte al/).first()).toBeVisible();
  await expect(page.getByText("Casos acumulados").first()).toBeVisible();
  await expect(page.getByRole("table").first()).toBeVisible();
});

test("la tabla de regiones enlaza a la ficha regional", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "La Libertad" }).click();

  await expect(page).toHaveURL(/\/region\/13$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/la libertad/i);
});

test("la ficha regional muestra el corte vigente", async ({ page }) => {
  await page.goto("/region/13");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/la libertad/i);
  await expect(page.getByText(/Corte al .* · Semana epidemiológica/)).toBeVisible();
});

test("la ficha de una región sin histórico lo explica", async ({ page }) => {
  await page.goto("/region/09");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/huancavelica/i);
  await expect(page.getByText(/no incluye registros históricos/)).toBeVisible();
});
