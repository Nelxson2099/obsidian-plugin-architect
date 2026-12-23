#!/usr/bin/env node
// Preflight for Obsidian community plugins. Zero dependencies, read-only, offline.
// Usage: node preflight.mjs [plugin-dir] [--deny "Real Name,My School"] [--json] [--strict]
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, relative, extname, basename, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const SKIP = new Set(["node_modules", ".git", "dist", "build", "coverage"]);
const TEXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".css", ".md", ".yml", ".yaml", ".txt", ".html", ".svelte", ".vue", ".env", ""]);
const CODE = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".svelte", ".vue"]);
const PRIVATE_FILE = /(^|\/)(data\.json|\.env(\.(?!example$|sample$|template$)[^/]*)?|[^/]*\.local)$/;
const EMOJI = /\p{Extended_Pictographic}/u;

const SECRETS = [
  ["Google API key", /AIza[0-9A-Za-z_-]{35}/],
  ["Google OAuth client secret", /GOCSPX-[A-Za-z0-9_-]{20,}/],
  ["OpenAI/Anthropic style key", /\bsk-[A-Za-z0-9_-]{20,}/],
  ["GitHub token", /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,})/],
  ["Telegram bot token", /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["Slack token", /\bxox[abpr]-[\w-]{20,}/],
  ["JWT", /\beyJ[\w-]{20,}\.eyJ[\w-]{20,}/],
  ["Private key", /BEGIN [A-Z ]*PRIVATE KEY/],
  ["Hard-coded secret", /\b(?:client_?secret|api_?key|access_?token|refresh_?token|password)["'`]?\s*[:=]\s*["'`][A-Za-z0-9_\-./+]{16,}["'`]/i],
];

const CODE_RULES = [
  ["no-var", "warn", /(?:^|[;{(]\s*|^\s+)var\s+[\w${[]/, "Use const or let instead of var."],
  ["static-html", "warn", /\.(?:innerHTML|outerHTML)\s*=\s*(?:""|''|``|"[^"]*"|'[^']*'|`[^`$]*`)\s*(?:;|$)/, "Build DOM with createEl/createDiv/createSpan; clear it with el.empty()."],
  ["unsafe-html", "error", /\.(?:innerHTML|outerHTML)\s*\+?=(?!=)(?!\s*(?:""|''|``|"[^"]*"|'[^']*'|`[^`$]*`)\s*(?:;|$))|\.insertAdjacentHTML\s*\(/, "Dynamic HTML can run code hidden in a note. Build DOM with createEl/createDiv/createSpan."],
  ["no-eval", "error", /\beval\s*\(|\bnew\s+Function\s*\(/, "Do not evaluate code at runtime."],
  ["static-styles", "warn", /\.style\.(?!setProperty\b|getPropertyValue\b|removeProperty\b)\w+\s*=(?!=)|\.style\.cssText\b/, "Use CSS classes, or CSS custom properties through setCssProps."],
  ["require-obsidian", "warn", /require\(\s*["']obsidian["']\s*\)/, "Use a typed ESM import from \"obsidian\"."],
  ["no-local-storage", "warn", /\blocalStorage\b/, "Use loadData/saveData; use getLanguage() to detect the language."],
  ["window-timers", "warn", /(?<![\w.$])(?:setTimeout|setInterval|clearTimeout|clearInterval)\s*\(/, "Use window.setTimeout and friends (popout windows)."],
  ["prefer-create-el", "warn", /\bdocument\.createElement(?:NS)?\s*\(/, "Use Obsidian's createEl helpers."],
  ["console-log", "warn", /\bconsole\.(?:log|debug|info)\s*\(/, "The console should only show errors by default."],
  ["config-path", "warn", /["'`/]\.obsidian(?:["'`/])/, "Use vault.configDir: users can rename that folder."],
  ["default-hotkey", "warn", /\bhotkeys\s*:\s*\[\s*\{/, "Avoid default hotkeys: they clash with the user's own."],
  ["global-app", "warn", /\bwindow\.app\b/, "Use this.app."],
  ["deprecated-substr", "warn", /\.substr\s*\(/, "Use slice()."],
];
const NODE_MODULE = /(?:from\s+|require\(\s*|import\(\s*)["'](?:node:)?(?:fs|path|os|crypto|child_process|http|https|net|electron)(?:\/promises)?["']/;

const read = (p) => { try { return readFileSync(p, "utf8").replace(/^\uFEFF/, ""); } catch { return null; } };
const git = (dir, ...a) => { try { return execFileSync("git", ["-C", dir, ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 28 }); } catch { return null; } };
const lines = (s) => (s ?? "").split("\0").filter(Boolean);

function walk(dir, root = dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(join(dir, e.name), root, out); }
    else if (e.isFile()) out.push(relative(root, join(dir, e.name)).replaceAll("\\", "/"));
  }
  return out;
}

/** Blank out comments, keeping strings and line numbers. */
export function stripComments(src) {
  return src.replace(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`)|\/\*[\s\S]*?\*\/|(^|[^:\\])\/\/[^\n]*/g,
    (m, str, pre) => str !== undefined ? str : pre !== undefined ? pre : m.replace(/[^\n]/g, " "));
}

export function check(target, { deny = [] } = {}) {
  const root = resolve(target), found = [];
  const add = (level, group, rule, message, file = "", line = 0) => found.push({ level, group, rule, message, file, line });
  const has = (f) => existsSync(join(root, f));
  const json = (f) => { const t = read(join(root, f)); if (t === null) return null; try { return JSON.parse(t); } catch { add("error", "manifest", "invalid-json", `${f} is not valid JSON.`, f); return null; } };

  // ── Manifest and repository ────────────────────────────────────────────
  const m = json("manifest.json");
  if (!has("manifest.json")) add("error", "manifest", "missing-manifest", "manifest.json must be in the repository root.");
  if (m) {
    const e = (r, t) => add("error", "manifest", r, t, "manifest.json"), w = (r, t) => add("warn", "manifest", r, t, "manifest.json");
    for (const k of ["id", "name", "version", "minAppVersion", "description", "author"]) if (typeof m[k] !== "string" || !m[k].trim()) e("missing-field", `"${k}" is required.`);
    if (typeof m.isDesktopOnly !== "boolean") e("missing-field", "\"isDesktopOnly\" must be true or false.");
    const id = String(m.id ?? ""), name = String(m.name ?? ""), d = String(m.description ?? "");
    if (id && !/^[a-z0-9-]+$/.test(id)) e("id-format", "\"id\" allows lowercase letters and hyphens only.");
    if (/obsidian/i.test(id)) e("id-obsidian", "\"id\" cannot contain \"obsidian\".");
    if (/plugin$/i.test(id)) e("id-plugin", "\"id\" cannot end with \"plugin\".");
    if (/obsidian/i.test(name)) e("name-obsidian", "\"name\" cannot contain \"Obsidian\".");
    if (/\bplugin\b/i.test(name)) e("name-plugin", "\"name\" cannot contain \"Plugin\".");
    if (d.length > 250) e("description-length", `"description" has ${d.length} characters; the limit is 250.`);
    if (d && !d.trim().endsWith(".")) e("description-period", "\"description\" must end with a period.");
    if (EMOJI.test(d) || EMOJI.test(name)) e("emoji", "No emoji in \"name\" or \"description\".");
    if (/obsidian/i.test(d)) w("description-obsidian", "\"description\" mentions Obsidian. The docs do not forbid it, but the review bot has flagged it as redundant.");
    if (m.version && !/^\d+\.\d+\.\d+$/.test(m.version)) e("version-format", "\"version\" must be x.y.z.");
    const pkg = json("package.json"), vs = json("versions.json");
    if (pkg?.version && pkg.version !== m.version) e("version-mismatch", `package.json is ${pkg.version} but manifest.json is ${m.version}.`);
    if (vs && !vs[m.version]) w("versions-json", `versions.json has no entry for ${m.version}.`);
    else if (vs && vs[m.version] !== m.minAppVersion) w("versions-json", `versions.json maps ${m.version} to ${vs[m.version]}, but minAppVersion is ${m.minAppVersion}.`);
    if (pkg && !["package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock", "bun.lockb"].some(has)) w("lockfile", "No lockfile: builds cannot be reproduced.");
  }
  const top = readdirSync(root);
  if (!top.some((f) => /^readme(\.md)?$/i.test(f))) add("error", "manifest", "missing-readme", "README.md is required in the root.");
  if (!top.some((f) => /^licen[cs]e(\.\w+)?$/i.test(f))) add("error", "manifest", "missing-license", "LICENSE is required in the root.");

  // ── Privacy ────────────────────────────────────────────────────────────
  const isRepo = git(root, "rev-parse", "--is-inside-work-tree")?.trim() === "true";
  const tracked = isRepo ? lines(git(root, "ls-files", "-z")) : [];
  const shipped = isRepo ? [...new Set([...tracked, ...lines(git(root, "ls-files", "-o", "--exclude-standard", "-z"))])] : walk(root);
  const files = shipped.filter((f) => !f.split("/").some((p) => SKIP.has(p)) && existsSync(join(root, f)));
  for (const f of tracked) if (PRIVATE_FILE.test(f)) add("error", "privacy", "private-file-tracked", "This file is committed. Run: git rm --cached <file>", f);
  if (!/^\/?(\*\*\/)?data\.json\s*$/m.test(read(join(root, ".gitignore")) ?? "")) add("error", "privacy", "gitignore-data", "Add data.json to .gitignore: it holds the user's real data.", ".gitignore");
  if (isRepo) {
    const past = new Set(lines(git(root, "log", "--all", "--diff-filter=A", "--name-only", "--format=", "-z")).map((s) => s.trim()).filter((f) => PRIVATE_FILE.test(f)));
    for (const f of past) if (!tracked.includes(f)) add("error", "privacy", "private-file-in-history", "Deleted, but still readable in git history. Rotate its secrets and rewrite history before going public.", f);
  }
  const words = deny.map((s) => s.trim()).filter(Boolean);
  for (const f of files) {
    if (!TEXT.has(extname(f)) || /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lock)$/.test(f)) continue;
    const p = join(root, f); if (statSync(p).size > 5e6) continue;
    const bundle = basename(f) === "main.js";
    read(p).split("\n").forEach((l, i) => {
      for (const [n, rx] of SECRETS) if (rx.test(l)) add("error", "privacy", "secret", `Possible ${n}. The value is hidden on purpose.`, f, i + 1);
      for (const [k, x] of words.entries()) if (l.toLowerCase().includes(x.toLowerCase())) add("error", "privacy", "denied-word", `Contains entry #${k + 1} of your --deny list.`, f, i + 1);
      if (/(?:[A-Za-z]:\\+Users\\+|\/Users\/|\/home\/)(?!(?:you|user|username|name|runner|me|<)\b)[\w.-]+[\\/]/.test(l)) add("warn", "privacy", "home-path", "Absolute path from your computer.", f, i + 1);
      if (!bundle && CODE.has(extname(f)) && /["'`][\w.+-]+@(?!example\.)[\w-]+\.[a-z]{2,}["'`]/i.test(l)) add("warn", "privacy", "email", "Hard-coded email address.", f, i + 1);
    });
  }

  // ── Code and CSS ───────────────────────────────────────────────────────
  let src = files.filter((f) => CODE.has(extname(f)) && (f.startsWith("src/") || /^main\.tsx?$/.test(f)) && !/\.(test|spec|d)\.\w+$/.test(f));
  if (!src.length) src = files.filter((f) => f === "main.js");
  for (const f of src) stripComments(read(join(root, f))).split("\n").forEach((l, i) => {
    for (const [rule, level, rx, msg] of CODE_RULES) if (rx.test(l)) add(level, "code", rule, msg, f, i + 1);
    if (m?.isDesktopOnly === false && NODE_MODULE.test(l)) add("error", "code", "node-on-mobile", "Node/Electron module, but isDesktopOnly is false.", f, i + 1);
  });
  for (const f of files.filter((x) => extname(x) === ".css")) read(join(root, f)).replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " ")).split("\n").forEach((l, i) => {
    if (/!important/.test(l)) add("warn", "css", "no-important", "Raise selector specificity instead of using !important.", f, i + 1);
  });

  // ── Translations (locale folders with en.json) ─────────────────────────
  const flat = (o, p = "") => Object.entries(o ?? {}).flatMap(([k, v]) => v && typeof v === "object" ? flat(v, `${p}${k}.`) : [`${p}${k}`]);
  for (const en of files.filter((f) => /(^|\/)(locales?|lang|langs|i18n|translations)\/en\.json$/.test(f))) {
    const dir = en.slice(0, -"en.json".length), base = json(en); if (!base) continue;
    for (const f of files.filter((x) => x.startsWith(dir) && /^[\w-]+\.json$/.test(x.slice(dir.length)) && x !== en)) {
      const o = json(f); if (!o) continue; const keys = new Set(flat(o)), miss = flat(base).filter((k) => !keys.has(k));
      if (miss.length) add("warn", "i18n", "missing-translation", `${miss.length} key(s) missing: ${miss.slice(0, 5).join(", ")}${miss.length > 5 ? "…" : ""}`, f);
    }
  }
  const errors = found.filter((x) => x.level === "error").length;
  return { plugin: m?.id ?? null, version: m?.version ?? null, files: files.length, errors, warnings: found.length - errors, findings: found };
}

function main(argv) {
  const opt = { deny: [] }; let dir = ".", asJson = false, strict = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--deny") opt.deny = (argv[++i] ?? "").split(",");
    else if (a === "--json") asJson = true;
    else if (a === "--strict") strict = true;
    else if (a === "-h" || a === "--help") { console.log("node preflight.mjs [plugin-dir] [--deny \"word,word\"] [--json] [--strict]"); return 0; }
    else if (a.startsWith("--")) { console.error(`Unknown option: ${a}`); return 2; }
    else dir = a;
  }
  if (!existsSync(dir) || !statSync(dir).isDirectory()) { console.error(`Not a folder: ${dir}`); return 2; }
  const r = check(dir, opt);
  if (asJson) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(`\nObsidian preflight · ${r.plugin ?? "unknown plugin"} ${r.version ?? ""} · ${r.files} files\n`);
    for (const g of ["privacy", "manifest", "code", "css", "i18n"]) {
      const by = new Map(); for (const x of r.findings.filter((y) => y.group === g)) by.set(x.rule + x.message, [...(by.get(x.rule + x.message) ?? []), x]);
      if (!by.size) { console.log(`  ok    ${g}`); continue; }
      for (const xs of by.values()) {
        const at = xs.filter((x) => x.file).map((x) => x.file + (x.line ? `:${x.line}` : ""));
        console.log(`  ${xs[0].level === "error" ? "FAIL" : "warn"}  ${g}/${xs[0].rule}${xs.length > 1 ? ` ×${xs.length}` : ""}  ${xs[0].message}`);
        if (at.length) console.log(`        ${at.slice(0, 4).join("  ")}${at.length > 4 ? `  +${at.length - 4} more` : ""}`);
      }
    }
    console.log(`\n${r.errors} error(s), ${r.warnings} warning(s). ${r.errors ? "Not ready to publish." : "No blocking problems found."}\n`);
  }
  return r.errors || (strict && r.warnings) ? 1 : 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = main(process.argv.slice(2));
