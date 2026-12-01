// @ts-check
const fs = require("node:fs");
const path = require("node:path");
const { test, expect } = require("@playwright/test");

const configPath = path.join(__dirname, "..", ".github", "dependabot.yml");

// Splits the `updates:` list into one text block per `- package-ecosystem:` entry.
function updateEntries(text) {
  const updates = text.split(/^updates:\s*$/m)[1] ?? "";
  return updates
    .split(/^\s*-\s+(?=package-ecosystem:)/m)
    .slice(1)
    .map((block) => ({
      ecosystem: block.match(/^package-ecosystem:\s*["']?([\w-]+)["']?/)?.[1],
      directory: block.match(/^\s*directory:\s*["']?([^"'\s#]+)["']?/m)?.[1],
      interval: block.match(/^\s*schedule:\s*\n\s+interval:\s*["']?(\w+)["']?/m)?.[1],
    }));
}

test("Dependabot config exists and declares version 2", () => {
  expect(fs.existsSync(configPath), ".github/dependabot.yml is missing").toBe(true);
  const text = fs.readFileSync(configPath, "utf8");
  expect(text).toMatch(/^version:\s*2\s*$/m);
});

for (const ecosystem of ["npm", "github-actions"]) {
  test(`Dependabot updates ${ecosystem} at / on a schedule`, () => {
    expect(fs.existsSync(configPath), ".github/dependabot.yml is missing").toBe(true);
    const entries = updateEntries(fs.readFileSync(configPath, "utf8"));
    const entry = entries.find((e) => e.ecosystem === ecosystem);
    expect(entry, `no update entry for ${ecosystem}`).toBeDefined();
    expect(entry?.directory).toBe("/");
    expect(entry?.interval).toMatch(/^(daily|weekly|monthly)$/);
  });
}
