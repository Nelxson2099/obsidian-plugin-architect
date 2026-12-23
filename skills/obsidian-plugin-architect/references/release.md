# Manifest, release and submission

Official sources: [manifest](https://docs.obsidian.md/Reference/Manifest), [submission requirements](https://docs.obsidian.md/community-directory/submission-requirements-for-plugins) and [submit your plugin](https://docs.obsidian.md/plugins/releasing/submit-plugin). Read them again before submitting: these rules change.

## Manifest

- `id`: lowercase letters and hyphens, unique, without "obsidian", not ending in "plugin". **Never change it after publishing.**
- `name`: short, without "Obsidian" or "Plugin".
- `description`: 250 characters at most, ends with a period, no emoji. Start with a verb: "Track expenses from your daily notes."
- `version`: `x.y.z`, the same in `package.json`.
- `minAppVersion`: the oldest version with every API you use. Test it there.
- `isDesktopOnly`: `true` if you use Node.js or Electron APIs.

From experience, not from the docs: the review bot has flagged descriptions that mention Obsidian, and build verification has failed without a committed lockfile.

## Release

1. Update `manifest.json`, `package.json` and `versions.json`.
2. Run the build, the preflight and ESLint. Install the built files in a test vault.
3. Commit. With the user's approval, tag with the exact version, without a `v`:

```bash
git tag 1.2.3
git push origin 1.2.3
```

`assets/release.yml` builds the tag on GitHub and attaches the files with a provenance attestation, so users can check that the download came from that source.

Release attachments: `main.js` and `manifest.json` are required; `styles.css` only if the plugin has styles.

## README

The directory shows it, so answer in this order: what it does (with a screenshot or GIF), how to install it, how to use it. State network use, accounts, payments and any access outside the vault. Use made-up data in screenshots.
