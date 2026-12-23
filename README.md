# Obsidian Plugin Architect

**Find out what your Obsidian plugin leaks before you publish it.**

An agent skill for building, translating and publishing Obsidian community plugins, with a preflight checker you can also run on its own. No dependencies, no network, no changes to your files.

[Leer en español](README.es.md)

```text
Obsidian preflight · weekly-notes 1.0.0 · 11 files

  FAIL  privacy/private-file-in-history  Deleted, but still readable in git history. Rotate its secrets and rewrite history before going public.
        data.json
  FAIL  privacy/secret  Possible Google API key. The value is hidden on purpose.
        src/main.ts:42
  FAIL  manifest/description-period  "description" must end with a period.
        manifest.json
  warn  code/window-timers ×3  Use window.setTimeout and friends (popout windows).
        src/main.ts:88  src/main.ts:120  src/view.ts:31
  ok    css
  ok    i18n

3 error(s), 3 warning(s). Not ready to publish.
```

## Why

Obsidian saves each user's settings in `data.json`, next to the plugin's code. During development that file holds *your* notes, tokens and account data. One `git add .` and it is public, and deleting it later leaves it in the history.

This skill checks that first, then the rest of the way to the community directory.

## Install

For Claude Code, Codex, Cursor and other agents that read `SKILL.md`:

```bash
npx skills add Nelxson2099/obsidian-plugin-architect
```

Or copy `skills/obsidian-plugin-architect` into your agent's skills folder (`~/.claude/skills` for Claude Code). Then ask:

> Check my plugin before I make the repository public.

> Add Spanish to this plugin.

> Prepare version 1.2.0 for release.

## Use only the checker

Needs Node.js 20 or later.

```bash
git clone https://github.com/Nelxson2099/obsidian-plugin-architect
node obsidian-plugin-architect/skills/obsidian-plugin-architect/scripts/preflight.mjs path/to/your-plugin --deny "Your Name,Your School"
```

| Option | What it does |
|---|---|
| `--deny "a,b"` | Fails if any of these words would be published. The words are never printed |
| `--strict` | Exits with 1 on warnings too, useful in CI |
| `--json` | Machine-readable output |

## What it checks

| Group | Examples |
|---|---|
| Privacy | `data.json` or `.env` committed now or in the past, API keys and tokens, your own word list, paths from your computer |
| Manifest | id, name and description rules, versions that do not match, missing README, license or lockfile |
| Code | dynamic HTML, Node.js modules in a mobile plugin, bare timers, inline styles, default hotkeys, leftover logs |
| CSS | `!important` |
| Translations | keys missing from your locale files |

The skill also includes guides for [privacy](skills/obsidian-plugin-architect/references/privacy.md), [translations](skills/obsidian-plugin-architect/references/i18n.md), [review fixes](skills/obsidian-plugin-architect/references/review.md) and [releases](skills/obsidian-plugin-architect/references/release.md), plus a GitHub Actions workflow that builds and attests each release.

## Limits

It matches patterns; it does not understand your code. It can miss a leak or flag something harmless, and it does not scan the contents of old commits. A clean run does not guarantee approval. Use it next to the official [`eslint-plugin-obsidianmd`](https://github.com/obsidianmd/eslint-plugin), which does typed checks.

## Contributing

Did the review reject your plugin for something this did not catch? [Open an issue](https://github.com/Nelxson2099/obsidian-plugin-architect/issues) with the message you got. That is how the checker improves.

Run the tests with `node --test`.

## License

[MIT](LICENSE). Not affiliated with Obsidian.
