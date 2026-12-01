// @ts-check
// Checks this repo's own .github/dependabot.yml with plain regexes (no YAML library). It expects ordinary
// block-style YAML: `updates:` at column 0, its entries as indented `- ` list items, one key per line.
// Other layouts (column-0 list items, flow style) are not supported; keep the config in that style.
const fs = require("node:fs");
const path = require("node:path");
const { test, expect } = require("@playwright/test");

const configPath = path.join(__dirname, "..", ".github", "dependabot.yml");

// One object per `updates:` entry. Entries are split at `- ` items with the first item's indentation,
// so nested lists (such as `patterns:` items) stay inside their entry; keys may come in any order.
function updateEntries(text) {
  const updates = text.replace(/\s+#.*$|^\s*#.*$/gm, "").split(/^updates:[ \t]*$/m)[1] ?? "";
  const indent = updates.match(/^( *)-\s/m)?.[1] ?? "";
  const value = (entry, key) => entry.match(new RegExp(`^\\s*${key}:[ \\t]*["']?([^"'\\s]+)`, "m"))?.[1];
  return updates
    .split(new RegExp(`^${indent}-\\s`, "m"))
    .slice(1)
    .map((entry) => ({
      ecosystem: value(entry, "package-ecosystem"),
      directory: value(entry, "directory"),
      interval: value(entry, "interval"),
      // `patterns:` (not `exclude-patterns:`) with "*" inline or as a `- "*"` item below it.
      wildcardGroup: /^\s*patterns:[ \t]*(\[[^\]\n]*["']\*["'][^\]\n]*\]|\n(\s*-.*\n)*?\s*-\s*["']\*["'])/m.test(entry),
    }));
}

test("Dependabot config exists and declares version 2", () => {
  expect(fs.existsSync(configPath), ".github/dependabot.yml is missing").toBe(true);
  const text = fs.readFileSync(configPath, "utf8");
  expect(text).toMatch(/^version:\s*2\s*(#.*)?$/m);
});

for (const ecosystem of ["npm", "github-actions"]) {
  test(`Dependabot updates ${ecosystem} at / weekly, grouped into one PR`, () => {
    expect(fs.existsSync(configPath), ".github/dependabot.yml is missing").toBe(true);
    const entries = updateEntries(fs.readFileSync(configPath, "utf8"));
    const entry = entries.find((e) => e.ecosystem === ecosystem);
    expect(entry, `no update entry for ${ecosystem}`).toBeDefined();
    expect(entry?.directory).toBe("/");
    expect(entry?.interval).toBe("weekly");
    expect(entry?.wildcardGroup, `no group with patterns ["*"] for ${ecosystem}`).toBe(true);
  });
}

test("the Dependabot parser copes with comments and key order", () => {
  const text = [
    "version: 2 # comment",
    "updates:  # comment",
    '  - directory: "/"',
    "    package-ecosystem: npm # comment",
    "    schedule:",
    "      interval: weekly",
    "    groups:",
    "      all:",
    "        patterns:",
    '          - "*"',
    '  - package-ecosystem: "github-actions"',
    "    directory: /",
    "    schedule:",
    '      interval: "monthly"',
    "",
  ].join("\n");
  expect(updateEntries(text)).toEqual([
    { ecosystem: "npm", directory: "/", interval: "weekly", wildcardGroup: true },
    { ecosystem: "github-actions", directory: "/", interval: "monthly", wildcardGroup: false },
  ]);
});

test("the Dependabot parser rejects groups without a * pattern", () => {
  const entry = (groups) =>
    updateEntries(["updates:", "  - package-ecosystem: npm", "    directory: /", ...groups, ""].join("\n"))[0];
  const group = (...lines) => entry(["    groups:", "      all:", ...lines.map((l) => `        ${l}`)]).wildcardGroup;
  expect(group("patterns: []")).toBe(false);
  expect(group('patterns: ["@playwright/*"]')).toBe(false);
  expect(group('patterns: ["@playwright/*"]', 'exclude-patterns: ["*"]')).toBe(false);
  expect(group('patterns: ["*"]')).toBe(true);
  expect(entry(["    commit-message:", "      prefix: deps"]).wildcardGroup).toBe(false);
});
