---
name: obsidian-plugin-architect
description: Build, audit, translate and publish Obsidian community plugins. Use when creating or refactoring an Obsidian plugin, adding English/Spanish (or any) translations, checking a plugin for leaked private data before pushing it to a public repository, fixing automated review warnings, or preparing a GitHub release for the community directory.
license: MIT
---

# Obsidian Plugin Architect

Take a plugin from idea to the community directory without leaking the author's private data and without a list of review warnings.

## Always start with the preflight

`scripts/preflight.mjs` is read-only, offline and has no dependencies. Run it before changing an existing plugin, and again before any push or release:

```bash
node <skill-dir>/scripts/preflight.mjs <plugin-dir> --deny "Real Name,School,Employer"
```

- Ask the user which words must never be published (real name, school, employer, client names) and pass them with `--deny`. Do not write that list into the repository.
- Exit code 0 means no errors, 1 means errors (`--strict` also fails on warnings), 2 means wrong usage. `--json` prints machine-readable findings.
- It uses pattern matching. Read each finding in context before editing, and never present a clean run as proof that the plugin is safe or that it will be approved.
- For typed checks, also run the official [`eslint-plugin-obsidianmd`](https://github.com/obsidianmd/eslint-plugin).

Fix findings in this order: privacy, manifest, code errors, warnings.

## Pick the reference you need

| Task | Read |
|---|---|
| Making a repository public, or a privacy finding | [references/privacy.md](references/privacy.md) |
| Adding or fixing translations | [references/i18n.md](references/i18n.md) |
| Review warnings, code or CSS findings | [references/review.md](references/review.md) |
| Manifest, version bump, release, submission | [references/release.md](references/release.md) |

Copy `assets/release.yml` to `.github/workflows/release.yml` and merge `assets/gitignore` into the plugin's `.gitignore`.

## Rules that do not bend

1. **`data.json` never reaches git.** Obsidian stores the user's real settings and tokens there.
2. **A deleted secret is still public.** If it was ever pushed, rotate it first; rewriting history comes second.
3. **Never print a secret** in chat, logs, commits or issues. Refer to it by file and line.
4. **Ask before anything public or irreversible:** making a repository public, pushing a tag, publishing a release, rewriting history.
5. **English is the fallback language.** A missing translation must show English, never a raw key.
6. **The interface follows the user's theme.** Use Obsidian's CSS variables; do not force colors.

## Workflow for a new plugin

1. Agree on one sentence: who it is for and what it saves them. That sentence becomes the manifest description.
2. Start from the official [sample plugin](https://github.com/obsidianmd/obsidian-sample-plugin). Rename its sample classes and remove its sample code.
3. Add the `.gitignore` entries before the first commit.
4. Add the translation helper before the first visible string.
5. Build the smallest version that delivers the sentence from step 1. Try it in a test vault, never in the user's real one.
6. Test light and dark themes, a narrow sidebar, a popout window, and mobile unless `isDesktopOnly` is true.
7. Run the preflight and ESLint, then follow [references/release.md](references/release.md).
