import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { check, stripComments } from "../skills/obsidian-plugin-architect/scripts/preflight.mjs";

const CLI = fileURLToPath(new URL("../skills/obsidian-plugin-architect/scripts/preflight.mjs", import.meta.url));
const manifest = { id: "weekly-notes", name: "Weekly Notes", version: "1.0.0", minAppVersion: "1.8.7", description: "Collect your week in one note.", author: "Someone", isDesktopOnly: false };
const good = { "manifest.json": manifest, "package.json": { version: "1.0.0" }, "package-lock.json": {}, "versions.json": { "1.0.0": "1.8.7" }, "README.md": "# Weekly", LICENSE: "MIT", ".gitignore": "node_modules/\ndata.json\n", "src/main.ts": "const a = 1;\n", "styles.css": ".weekly { color: red; }\n" };

function plugin(t, extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), "preflight-")); t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [f, c] of Object.entries({ ...good, ...extra })) { if (c === null) continue; mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), typeof c === "string" ? c : JSON.stringify(c)); }
  return dir;
}
const rules = (dir, opt) => check(dir, opt).findings.map((x) => x.rule);
const git = (dir, ...a) => execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...a], { stdio: "pipe" });

test("a clean plugin has no findings", (t) => assert.deepEqual(check(plugin(t)).findings, []));

test("manifest rules", (t) => {
  const r = rules(plugin(t, { "manifest.json": { ...manifest, id: "Obsidian-plugin", name: "Obsidian Plugin", description: "🚀 No period", version: "v1", isDesktopOnly: undefined } }));
  for (const x of ["id-format", "id-obsidian", "id-plugin", "name-obsidian", "name-plugin", "description-period", "emoji", "version-format", "version-mismatch", "missing-field"]) assert.ok(r.includes(x), x);
});

test("missing repository files", (t) => {
  const r = rules(plugin(t, { "README.md": null, LICENSE: null, "package-lock.json": null, ".gitignore": null }));
  assert.deepEqual(r.sort(), ["gitignore-data", "lockfile", "missing-license", "missing-readme"]);
});

test("secrets are reported without their value", (t) => {
  const secret = "AIza" + "b".repeat(35), r = check(plugin(t, { "src/main.ts": `\nconst k = "${secret}";\n` }));
  assert.equal(r.findings[0].rule, "secret"); assert.equal(r.findings[0].line, 2); assert.ok(!JSON.stringify(r).includes(secret));
});

test("denied words are reported without the word", (t) => {
  const r = check(plugin(t, { "src/main.ts": "const school = 'Hogwarts';\n" }), { deny: ["hogwarts"] });
  assert.equal(r.findings[0].rule, "denied-word"); assert.ok(!/hogwarts/i.test(JSON.stringify(r)));
});

test("data.json: ignored is fine, tracked fails, deleted stays in history", (t) => {
  const dir = plugin(t, { "data.json": { token: "x" } });
  git(dir, "init", "-q"); git(dir, "add", "."); git(dir, "commit", "-qm", "one"); assert.deepEqual(rules(dir), []);
  git(dir, "add", "-f", "data.json"); git(dir, "commit", "-qm", "two"); assert.deepEqual(rules(dir), ["private-file-tracked"]);
  git(dir, "rm", "-q", "--cached", "data.json"); git(dir, "commit", "-qm", "three"); assert.deepEqual(rules(dir), ["private-file-in-history"]);
});

test("code rules, and comments are ignored", (t) => {
  const code = ["var a = 1;", "el.innerHTML = note;", "el.innerHTML = '';", "el.style.color = 'red';", "setTimeout(f, 1);", "window.setTimeout(f, 1);", "// var b; el.innerHTML = x", "/* localStorage */", "const u = 'https://a.b/c'; localStorage.x;", "import fs from 'fs';", "if (el.innerHTML === x) {}"].join("\n");
  const r = check(plugin(t, { "src/main.ts": code })).findings.map((x) => `${x.line}:${x.rule}`).sort();
  assert.deepEqual(r, ["10:node-on-mobile", "1:no-var", "2:unsafe-html", "3:static-html", "4:static-styles", "5:window-timers", "9:no-local-storage"].sort());
});

test("css, translations and local paths", (t) => {
  const r = rules(plugin(t, { "styles.css": "/* !important */\n.a { color: red !important; }", "locales/en.json": { a: "A", b: { c: "C" } }, "locales/es.json": { a: "A" }, "build.mjs": "const p = 'C:\\\\Users\\\\someone\\\\vault';" }));
  assert.deepEqual(r.sort(), ["home-path", "missing-translation", "no-important"]);
});

test("comments keep line numbers", () => assert.equal(stripComments("a\n/* b\nc */\nd").split("\n").length, 4));

test("exit codes", (t) => {
  const run = (...a) => spawnSync(process.execPath, [CLI, ...a]).status, warn = plugin(t, { "src/main.ts": "var a = 1;" });
  assert.equal(run(plugin(t)), 0); assert.equal(run(warn), 0); assert.equal(run(warn, "--strict"), 1); assert.equal(run(plugin(t, { LICENSE: null })), 1); assert.equal(run("no-such-dir"), 2); assert.equal(run("--nope"), 2);
});
