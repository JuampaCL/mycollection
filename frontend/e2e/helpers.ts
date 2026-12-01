import type { Page } from "@playwright/test";

let counter = 0;

export function makeUniqueUser(prefix: string) {
  counter += 1;
  const suffix = `${Date.now().toString(36)}${counter}`;
  const username = `${prefix}_${suffix}`.toLowerCase().slice(0, 28);
  return {
    displayName: `${prefix.charAt(0).toUpperCase()}${prefix.slice(1)} Test`,
    username,
    email: `${username}@e2e.local`,
    password: "E2ePassword123!",
  };
}

export const PNG_1X1_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

export async function registerViaUI(
  page: Page,
  user: ReturnType<typeof makeUniqueUser>
) {
  await page.goto("/register");
  await page.getByPlaceholder("Ej. Juan Pérez").fill(user.displayName);
  await page.getByPlaceholder("juanperez").fill(user.username);
  await page.getByPlaceholder("juan@ejemplo.com").fill(user.email);
  await page.getByPlaceholder("Mínimo 6 caracteres").fill(user.password);
  await page.getByRole("button", { name: "Registrarme" }).click();
  await page.waitForURL("**/dashboard");
}
