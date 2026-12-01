// @ts-check
const { test, expect } = require("@playwright/test");

const heading = (page) => page.getByRole("heading", { level: 2 });

async function expectLanguage(page, lang) {
  await expect(page.locator("html")).toHaveAttribute("lang", lang);
  // innerText skips hidden elements, so this is the text a visitor actually sees.
  await expect.poll(() => heading(page).innerText()).toBe(lang === "da" ? "PROJEKTER" : "PROJECTS");
  await expect(page.locator(`[data-set-lang="${lang}"]`)).toHaveAttribute("aria-pressed", "true");
  const other = lang === "da" ? "en" : "da";
  await expect(page.locator(`[data-set-lang="${other}"]`)).toHaveAttribute("aria-pressed", "false");
}

test.describe("language from the browser", () => {
  for (const [locale, lang] of [
    ["da-DK", "da"],
    ["nb-NO", "da"],
    ["sv-SE", "da"],
    ["en-US", "en"],
    ["de-DE", "en"],
  ]) {
    test.describe(locale, () => {
      test.use({ locale });
      test(`shows ${lang}`, async ({ page }) => {
        await page.goto("/");
        await expectLanguage(page, lang);
      });
    });
  }
});

test.describe("?lang= parameter", () => {
  test.use({ locale: "da-DK" });

  test("overrides the browser language", async ({ page }) => {
    await page.goto("/?lang=en");
    await expectLanguage(page, "en");
  });

  test("overrides a saved choice", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "EN" }).click();
    await page.goto("/?lang=da");
    await expectLanguage(page, "da");
  });

  test("ignores unknown values", async ({ page }) => {
    await page.goto("/?lang=fr");
    await expectLanguage(page, "da");
  });
});

test.describe("toggle", () => {
  test.use({ locale: "en-US" });

  test("switches language and remembers it across reloads", async ({ page }) => {
    await page.goto("/");
    await expectLanguage(page, "en");

    await page.getByRole("button", { name: "DA" }).click();
    await expectLanguage(page, "da");
    await page.reload();
    await expectLanguage(page, "da");

    await page.getByRole("button", { name: "EN" }).click();
    await expectLanguage(page, "en");
    await page.reload();
    await expectLanguage(page, "en");
  });

  test("both buttons stay visible in either language", async ({ page }) => {
    for (const lang of ["da", "en"]) {
      await page.goto(`/?lang=${lang}`);
      await expect(page.getByRole("button", { name: "DA" })).toBeVisible();
      await expect(page.getByRole("button", { name: "EN" })).toBeVisible();
    }
  });

  test("still works when storage is blocked", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new Error("blocked");
        },
      });
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e));
    await page.goto("/");
    await expectLanguage(page, "en");
    await page.getByRole("button", { name: "DA" }).click();
    await expectLanguage(page, "da");
    expect(errors).toEqual([]);
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, locale: "en-US" });

  test("falls back to Danish with English hidden", async ({ page }) => {
    await page.goto("/");
    expect(await heading(page).innerText()).toBe("PROJEKTER");
    await expect(page.getByText("Projects", { exact: true })).toBeHidden();
  });
});
