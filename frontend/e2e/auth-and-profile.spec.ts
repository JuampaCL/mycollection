import { expect, test } from "@playwright/test";
import { makeUniqueUser, registerViaUI } from "./helpers";

test.describe("Autenticación, rutas protegidas y perfil", () => {
  test("redirige rutas protegidas a /login con parámetro next", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Crear cuenta" }).first()).toBeVisible();

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);

    await page.goto("/explore");
    await expect(page).toHaveURL(/\/login\?next=%2Fexplore/);

    await page.goto("/profile");
    await expect(page).toHaveURL(/\/login\?next=%2Fprofile/);
  });

  test("flujo completo de registro, logout, login, edición de perfil y cambio de contraseña", async ({
    page,
  }) => {
    const user = makeUniqueUser("ana");
    await registerViaUI(page, user);

    await expect(page.getByRole("heading", { name: "Mis Colecciones" })).toBeVisible();
    await expect(page.getByText(`@${user.username}`)).toBeVisible();

    // Logout
    await page.getByRole("button", { name: /Salir/i }).click();
    await expect(page).toHaveURL(/\/login/);

    // Invalid password shows error
    await page.getByPlaceholder("tu@email.com o @usuario").fill(`@${user.username}`);
    await page.getByPlaceholder("••••••••").fill("ClaveIncorrecta");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByText("Credenciales incorrectas.")).toBeVisible();

    // Valid login using @username
    await page.getByPlaceholder("••••••••").fill(user.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Update profile bio and display name
    await page.getByRole("link", { name: /Mi Perfil/i }).click();
    await expect(page.getByRole("heading", { name: "Mi Perfil" })).toBeVisible();

    const displayNameInput = page.locator('input[type="text"]').first();
    await displayNameInput.fill("Ana Coleccionista");
    await page
      .getByPlaceholder(/Me encantan las ediciones en vinilo/i)
      .fill("Colecciono vinilos y ciencia ficción.");
    await page.getByRole("button", { name: "Guardar perfil" }).click();
    await expect(
      page.getByText("Perfil actualizado correctamente.")
    ).toBeVisible();

    // Change password
    const newPassword = "NewE2ePassword99!";
    const passwordInputs = page.locator('input[type="password"]');
    await passwordInputs.nth(0).fill(user.password);
    await passwordInputs.nth(1).fill(newPassword);
    await page.getByRole("button", { name: "Actualizar contraseña" }).click();
    await expect(
      page.getByText("Contraseña actualizada correctamente.")
    ).toBeVisible();

    // Re-login with new password
    await page.getByRole("button", { name: /Salir/i }).click();
    await expect(page).toHaveURL(/\/login/);

    await page.getByPlaceholder("tu@email.com o @usuario").fill(user.email);
    await page.getByPlaceholder("••••••••").fill(newPassword);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
