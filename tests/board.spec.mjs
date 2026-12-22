import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test.use({ channel: "chrome" });
const task = {
  id: "sample-import",
  title: "Revisar alterações",
  description: "",
  status: "A fazer",
  priority: "Alta",
  tag: "Testes",
  due: "",
};
const button = (page, name) => page.getByRole("button", { name, exact: true });
const upload = (page, data) =>
  page
    .locator("input[type=file]")
    .setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
test.beforeEach(async ({ page }) => {
  await page.goto("http://127.0.0.1:5197/devboard/");
  await expect(page.locator("article")).toHaveCount(8);
});
test("validates, merges, replaces and undoes a backup", async ({ page }) => {
  const cards = page.locator("article");
  await button(page, "Backup").click();
  await upload(page, [task, task]);
  await expect(page.getByText(/Backup inválido/)).toBeVisible();
  await upload(page, [task]);
  await expect(page.getByText(/Total após importar: 9/)).toBeVisible();
  await button(page, "Adicionar tarefas").click();
  await expect(cards).toHaveCount(9);
  await page.reload();
  await expect(cards).toHaveCount(9);
  await button(page, "Backup").click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Exportar JSON/ }).click(),
  ]);
  const exported = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(exported).toHaveLength(9);
  expect(exported).toContainEqual(task);
  await upload(page, [task]);
  await expect(button(page, "Adicionar tarefas")).toBeDisabled();
  await page.getByLabel("Substituir o quadro inteiro").check();
  await button(page, "Confirmar substituição").click();
  await expect(cards).toHaveCount(1);
  await button(page, "Desfazer").click();
  await expect(cards).toHaveCount(9);
  await button(page, "Refazer").click();
  await expect(cards).toHaveCount(1);
});
test("mobile selection respects filters and supports keyboard history", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("Filtrar categoria").selectOption("Backend");
  await button(page, "Selecionar").click();
  await page.getByLabel(/Todas as visíveis/).check();
  await button(page, "Editar seleção").click();
  await page
    .getByRole("dialog")
    .getByRole("combobox", { name: "Etapa" })
    .selectOption("Concluído");
  await page.getByLabel("Remover prazos").check();
  await button(page, "Aplicar alterações (2)").click();
  const progress = page.getByRole("progressbar");
  await expect(progress).toHaveAttribute("value", "50");
  await expect(page.getByText("Sem prazo")).toHaveCount(2);
  await page.keyboard.press("Control+z");
  await expect(progress).toHaveAttribute("value", "25");
  await page.keyboard.press("Control+Shift+z");
  await expect(progress).toHaveAttribute("value", "50");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
