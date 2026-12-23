# Privacy before going public

## What usually leaks

| Leak | Where it hides | Fix |
|---|---|---|
| Real notes, tasks, balances, tokens | `data.json` | Add it to `.gitignore`; `git rm --cached data.json` |
| API keys and OAuth secrets | `DEFAULT_SETTINGS`, `main.js`, `.env` | Empty string by default; the user supplies their own |
| Real name, school, employer | Sample data, placeholders, screenshots | Neutral placeholders such as "Student" or "My University" |
| Computer user name | Absolute paths in build scripts and docs | Relative paths |

A bundled `main.js` contains everything in the source, including default settings. Scan it too: the preflight does.

## Bring your own credentials

A client secret shipped in a plugin is public: anyone can read `main.js`. Leave the fields empty and explain in the README how to create credentials.

```ts
const DEFAULT_SETTINGS: MySettings = { clientId: "", clientSecret: "" };
```

`data.json` is plain text inside the vault, so it travels with any sync or backup the user has. Say so next to the field.

## If something was already pushed

1. Rotate or revoke the secret now. Assume it was copied.
2. Remove the file from the current tree and commit.
3. With the user's approval, rewrite history with [`git filter-repo`](https://github.com/newren/git-filter-repo) and force-push. Forks and cached views can keep old commits.
4. Run the preflight again. It also looks for private files in past commits.

It does not scan the *contents* of past commits. Use a dedicated scanner such as [Gitleaks](https://github.com/gitleaks/gitleaks) for that.
