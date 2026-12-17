import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import type { ExcalidrawCard } from "../src/card";
import type { CardEditor } from "../src/editor";
import type { Config } from "../src/model";

test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => console.error(e.message));
  page.setDefaultTimeout(6000);
});

test("the simulator updates the same drawing and persists an edited binding", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  page.on("request", (r) => {
    if (r.url().startsWith("https:")) errors.push(r.url());
  });
  await page.goto("/");
  const kitchen = page.locator('[data-entity="light.kitchen"]');
  await expect(kitchen).toHaveAttribute("role", "button");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: info.outputPath("demo.png"),
    animations: "disabled",
  });
  const path = kitchen.locator('path[fill]:not([fill="none"])').first();
  await expect(path).toHaveAttribute("fill", "#ffda70");
  await kitchen.evaluate((el) => el.setAttribute("data-marker", "first"));
  await kitchen.click();
  await expect(page.getByRole("switch", { name: "Kitchen" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await expect(path).toHaveAttribute("fill", "#eff0f7");
  await page.getByRole("slider", { name: "Temperature" }).press("ArrowRight");
  await expect(
    page.locator('[data-entity="sensor.temperature"] text'),
  ).toHaveText("23 °C");
  await expect(kitchen).toHaveAttribute("data-marker", "first");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page
    .locator("aside")
    .getByRole("button", { name: /Kitchen/ })
    .click();
  await expect(page.getByLabel("Tap action")).toHaveValue("toggle");
  await page.screenshot({
    path: info.outputPath("editor.png"),
    animations: "disabled",
  });
  await page.getByLabel("Tap action").selectOption("none");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("saved");
  await page.reload();
  await expect(kitchen).toHaveAttribute("role", "img");
  expect(errors).toEqual([]);
});

test("Marketplace ZIP opens the editor and applies a new drawing", async ({
  page,
}) => {
  // Serve the actual release artifact at the URL that Marketplace registers.
  const manifest = JSON.parse(readFileSync("hacs.json", "utf8"));
  const archive = unzipSync(
    readFileSync(manifest.filename.replace(/\.js$/, ".zip")),
  );
  const entry = "hass-excalidraw/" + manifest.filename;
  expect(archive[entry]).toBeDefined();
  const contentTypes: Record<string, string> = {
    ".js": "text/javascript",
    ".css": "text/css",
    ".html": "text/html",
    ".woff2": "font/woff2",
  };
  const missing: string[] = [];
  await page.route("**/local/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace(
      /^\/local\/community\//,
      "",
    );
    const file = archive[path];
    if (!file) {
      missing.push(path);
      return route.fulfill({ status: 404 });
    }
    await route.fulfill({
      contentType: contentTypes[extname(path)],
      body: Buffer.from(file),
    });
  });
  await page.route("**/host", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<script type="module" src="/local/community/${entry}?v=123-0.1.1"></script>`,
    }),
  );
  await page.goto("/host");
  await page.evaluate(async () => {
    await customElements.whenDefined("hass-excalidraw");
    const editor = document.createElement(
      "hass-excalidraw-editor",
    ) as CardEditor;
    const card = document.createElement("hass-excalidraw") as ExcalidrawCard;
    const win = window as Window & { calls?: unknown[]; config?: Config };
    win.calls = [];
    const hass = {
      states: {
        "light.test": {
          entity_id: "light.test",
          state: "off",
          attributes: { friendly_name: "Test light" },
        },
      },
      callService: async (...args: unknown[]) => {
        win.calls!.push(args);
      },
    };
    editor.setConfig({ type: "custom:hass-excalidraw" });
    editor.hass = hass;
    card.hass = hass;
    editor.addEventListener("config-changed", (event) => {
      win.config = (event as CustomEvent).detail.config;
      card.setConfig(win.config!);
    });
    document.body.append(editor, card);
  });
  await page.getByText("Open drawing editor").click();
  await expect(page.locator("iframe")).toHaveAttribute(
    "src",
    /local\/community\/hass-excalidraw\/index\.html\?editor$/,
  );
  const editor = page.frameLocator("iframe");
  const canvas = editor.locator("canvas.interactive");
  await expect(canvas).toBeVisible();
  await editor.locator('label[title^="Rectangle"]').first().click();
  await page.mouse.move(220, 270);
  await page.mouse.down();
  await page.mouse.move(490, 440, { steps: 10 });
  await page.mouse.up();
  await editor.getByLabel("Search entities").fill("test");
  await editor.getByRole("button", { name: /Test light/ }).click();
  await editor.getByLabel("Tap action").selectOption("toggle");
  await editor.getByRole("button", { name: "Live", exact: true }).click();
  await expect(editor.locator("[data-entity]")).toHaveAttribute("role", "img");
  await editor.getByRole("button", { name: "Apply", exact: true }).click();
  const target = page.locator("[data-entity]");
  await expect(target).toHaveAttribute("role", "button");
  await target.press("Enter");
  const calls = () =>
    page.evaluate(() => (window as Window & { calls?: unknown[] }).calls);
  expect(await calls()).toEqual([
    ["light", "toggle", { entity_id: "light.test" }],
  ]);
  await page.locator("hass-excalidraw").evaluate((el) => {
    (el as ExcalidrawCard).preview = true;
  });
  await target.click();
  expect(await calls()).toHaveLength(1);
  await page.locator("hass-excalidraw").evaluate((el) => {
    const card = el as ExcalidrawCard;
    card.preview = false;
    card.hass = { states: {}, callService: async () => {} };
  });
  await expect(target).toHaveAttribute("role", "img");
  await expect(target).toHaveAttribute("aria-label", /Missing/);
  await page.getByText("Open drawing editor").click();
  await expect(editor.getByText("Connected elements · 1")).toBeVisible();
  page.on("dialog", (d) => d.accept());
  await editor.getByRole("button", { name: "Load sample floor plan" }).click();
  await expect(editor.getByText("Connected elements · 7")).toBeVisible();
  await editor.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(target).toHaveCount(1);
  expect(await calls()).toHaveLength(1);
  expect(missing).toEqual([]);
});

test("a downloaded scene round-trips on a narrow screen", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator("[data-entity]")).toHaveCount(7);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: info.outputPath("mobile.png"),
    animations: "disabled",
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  const downloading = page.waitForEvent("download");
  await page.getByTitle("Download drawing").click();
  const downloaded = await downloading;
  expect(downloaded.suggestedFilename()).toBe("home.excalidraw");
  page.on("dialog", (d) => d.accept());
  await page.getByTitle("New drawing").click();
  await expect(page.locator("canvas.interactive")).toBeVisible();
  await page
    .locator('input[type=file][accept=".excalidraw,.json"]')
    .setInputFiles(await downloaded.path());
  await expect(page.getByText("Connected elements · 7")).toBeVisible();
  await page.getByRole("button", { name: "Live", exact: true }).click();
  await page.locator('[data-entity="sensor.co2"]').click();
  await expect(page.getByRole("status")).toContainText("612 ppm");
  await page.locator('[data-entity="light.office"]').click();
  await expect(page.getByRole("switch", { name: "Office" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});
