// @ts-check
const fs = require("node:fs");
const path = require("node:path");
const { test, expect } = require("@playwright/test");

const configPath = path.join(__dirname, "..", ".github", "dependabot.yml");

const indentOf = (line) => line.length - line.trimStart().length;
const stripComment = (line) => line.replace(/\s+#.*$/, "").replace(/^\s*#.*$/, "");
const scalar = (value) => value?.trim().replace(/^["']|["']$/g, "");

// The lines nested under the first `key:` line in `lines` (deeper indentation than the key).
function childLines(lines, key) {
  const start = lines.findIndex((l) => new RegExp(`^\\s*${key}:`).test(l));
  if (start < 0) return [];
  const own = indentOf(lines[start]);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => l.trim() && indentOf(l) <= own);
  return end < 0 ? rest : rest.slice(0, end);
}

// Parses the `updates:` list into one object per entry, using indentation only (no YAML library).
// List-item dashes are turned into spaces so every key of an entry sits at the same indentation.
function updateEntries(text) {
  const lines = text.split("\n").map(stripComment);
  const updates = childLines(lines, "updates").filter((l) => l.trim());
  const itemIndent = updates.length ? indentOf(updates[0]) : 0;
  const entries = [];
  for (const line of updates) {
    if (indentOf(line) === itemIndent && line.trimStart().startsWith("- ")) entries.push([]);
    entries.at(-1)?.push(indentOf(line) === itemIndent ? line.replace("- ", "  ") : line);
  }
  return entries.map((entry) => {
    const valueIn = (lines, key, indent) =>
      scalar(lines.find((l) => indentOf(l) === indent && l.trim().startsWith(`${key}:`))?.split(/:(.*)/)[1]);
    const schedule = childLines(entry, "schedule");
    const groups = childLines(entry, "groups").join("\n") + "\n";
    // `patterns: ["*", ...]` inline, or a block list with a `- "*"` item.
    const wildcard = /patterns:\s*(\[[^\]]*["']\*["'][^\]]*\]|\n(\s*-.*\n)*?\s*-\s*["']\*["'])/;
    return {
      ecosystem: valueIn(entry, "package-ecosystem", itemIndent + 2),
      directory: valueIn(entry, "directory", itemIndent + 2),
      interval: valueIn(schedule, "interval", schedule.length ? indentOf(schedule[0]) : 0),
      wildcardGroup: wildcard.test(groups),
    };
  });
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
    "  - directory: \"/\"",
    "    package-ecosystem: npm # comment",
    "    schedule:",
    "      interval: weekly",
    "    groups:",
    "      all:",
    "        patterns:",
    "          - \"*\"",
    "  - package-ecosystem: \"github-actions\"",
    "    directory: /",
    "    schedule:",
    "      interval: \"monthly\"",
    "",
  ].join("\n");
  expect(updateEntries(text)).toEqual([
    { ecosystem: "npm", directory: "/", interval: "weekly", wildcardGroup: true },
    { ecosystem: "github-actions", directory: "/", interval: "monthly", wildcardGroup: false },
  ]);
});

test("the Dependabot parser rejects groups without a * pattern", () => {
  const entry = (groups) =>
    updateEntries(
      ["updates:", "  - package-ecosystem: npm", "    directory: /", ...groups, ""].join("\n"),
    )[0];
  expect(entry(["    groups:", "      all:", "        patterns: []"]).wildcardGroup).toBe(false);
  expect(entry(["    groups:", "      all:", '        patterns: ["@playwright/*"]']).wildcardGroup).toBe(false);
  expect(entry(["    groups:", "      all:", '        patterns: ["*"]']).wildcardGroup).toBe(true);
  expect(
    entry(["    groups:", "      all:", '        patterns: ["@playwright/*"]', '        exclude-patterns: ["*"]']).wildcardGroup,
  ).toBe(false);
  expect(entry(["    commit-message:", "      prefix: deps"]).wildcardGroup).toBe(false);
});
