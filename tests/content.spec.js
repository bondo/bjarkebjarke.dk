// @ts-check
const fs = require("node:fs");
const path = require("node:path");
const { test, expect } = require("@playwright/test");

const root = path.join(__dirname, "..");

test("every Danish text has an English counterpart and vice versa", async ({ page }) => {
  await page.goto("/");
  const unpaired = await page.evaluate(() => {
    const problems = [];
    for (const el of document.body.querySelectorAll("[lang]")) {
      const other = el.lang === "da" ? "en" : el.lang === "en" ? "da" : null;
      if (!other) {
        problems.push(`unexpected lang="${el.lang}" on <${el.tagName.toLowerCase()}>`);
        continue;
      }
      const siblings = [...el.parentElement.children].filter((s) => s.lang === other);
      if (siblings.length === 0) problems.push(`no ${other} sibling for: ${el.textContent.trim()}`);
      if (!el.textContent.trim()) problems.push(`empty ${el.lang} text in <${el.parentElement.tagName.toLowerCase()}>`);
    }
    const da = document.body.querySelectorAll('[lang="da"]').length;
    const en = document.body.querySelectorAll('[lang="en"]').length;
    if (da !== en) problems.push(`${da} Danish vs ${en} English elements`);
    return problems;
  });
  expect(unpaired).toEqual([]);
});

for (const lang of ["da", "en"]) {
  test(`only ${lang} text is visible in ${lang} mode`, async ({ page }) => {
    await page.goto(`/?lang=${lang}`);
    const other = lang === "da" ? "en" : "da";
    for (const el of await page.locator(`body [lang="${other}"]`).all()) {
      await expect(el).toBeHidden();
    }
    for (const el of await page.locator(`body [lang="${lang}"]`).all()) {
      await expect(el).toBeVisible();
    }
  });
}

test("projects link to the right places", async ({ page }) => {
  await page.goto("/");
  const hrefs = await page.locator("main a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  for (const expected of [
    "https://dnd.bjarkebjarke.dk",
    "https://github.com/bondo/dnd-rs",
    "https://tally.bjarkebjarke.dk",
    "https://github.com/bondo/tally",
  ]) {
    expect(hrefs).toContain(expected);
  }
  for (const href of hrefs) {
    expect(href, "every link is absolute https").toMatch(/^https:\/\/[^\s]+$/);
  }
});

test("page has a title, description and no console errors", async ({ page }) => {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/");
  await expect(page).toHaveTitle("BjarkeBjarke.dk");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /\S/);
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /width=device-width/);
  expect(errors).toEqual([]);
});

// Fonts differ between machines (system-ui is Inter on some, DejaVu Sans on Ubuntu CI), so check the
// layout with the default font and with wide fallbacks too.
const fonts = [null, "DejaVu Sans", "monospace"];

for (const width of [320, 390, 768, 1280]) {
  for (const lang of ["da", "en"]) {
    for (const font of fonts) {
      test(`no horizontal scroll at ${width}px (${lang}, ${font ?? "default font"})`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/?lang=${lang}`);
        if (font) await page.addStyleTag({ content: `body { font-family: ${font} !important; }` });
        const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(scrollWidth).toBeLessThanOrEqual(width);
      });
    }
  }
}

test("GitHub Pages files are in place", () => {
  expect(fs.readFileSync(path.join(root, "CNAME"), "utf8").trim()).toBe("bjarkebjarke.dk");
  expect(fs.existsSync(path.join(root, ".nojekyll"))).toBe(true);
});
