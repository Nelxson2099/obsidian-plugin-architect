# Review findings and how to fix them

Official sources: [plugin guidelines](https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines) and [`eslint-plugin-obsidianmd`](https://github.com/obsidianmd/eslint-plugin). When this file and those disagree, they win.

| Preflight rule | Fix |
|---|---|
| `unsafe-html` | Build with `createEl`, `createDiv`, `createSpan`. Note content is untrusted input |
| `static-html` | `el.empty()` to clear; `createEl` for markup |
| `static-styles` | CSS class, or a custom property (below) |
| `prefer-create-el` | `parent.createEl("button", { text, cls })` |
| `window-timers` | `window.setTimeout`; wrap intervals in `this.registerInterval` |
| `no-local-storage` | `this.loadData()` and `this.saveData()` |
| `config-path` | `this.app.vault.configDir` |
| `default-hotkey` | Remove it; the user assigns hotkeys |
| `node-on-mobile` | Web API, or `isDesktopOnly: true` |
| `no-important` | More specific selector |
| `console-log` | Remove it. Keep `console.error` for real failures |

## Dynamic styles

```ts
badge.addClass("my-plugin-badge");
badge.setCssProps({ "--my-plugin-badge-color": category.color });
```

```css
.my-plugin-badge { color: var(--my-plugin-badge-color); }
```

Prefix every class with the plugin id so it cannot collide with themes or other plugins.

## Promises in callbacks

An unhandled promise hides errors. Mark the intent or handle the failure:

```ts
button.onclick = () => { void this.activateView(); };
this.save().catch((error) => { console.error(error); new Notice(t("saveFailed")); });
```

## What pattern matching cannot see

Check these by reading the code:

- Everything opened in `onload` closes on unload: use `registerEvent`, `registerDomEvent`, `registerInterval`.
- `onunload` does not detach leaves.
- The plugin does not keep references to its views.
- Frontmatter changes go through `fileManager.processFrontMatter`, and other background edits through `vault.process`.
- User-provided paths go through `normalizePath`.
- Deletions use `fileManager.trashFile`, so they respect the user's trash setting.
- Every control works with the keyboard, and icon-only buttons have an `aria-label`.
