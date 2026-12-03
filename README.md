# Vault Markdown Linter Pro

Vault Markdown Linter Pro keeps your Markdown notes and YAML frontmatter clean with customizable style rules, broken wikilink checks, and batch dry-run diff previews. Everything runs locally inside Obsidian so your vault stays tidy without external scripts or cloud formatters.

<img src="docs/vault-markdown-linter-pro.gif" alt="Vault Markdown Linter Pro walkthrough">

Long-lived vaults accumulate trailing spaces, inconsistent list markers, unsorted YAML properties, and stale wikilinks. Vault Markdown Linter Pro inspects every note against your chosen rules and shows exact line-by-line diffs before changing a single character.

## Features

### Customizable Markdown and YAML frontmatter rules

<img src="docs/linter-rules-dashboard.png" alt="Customizable Markdown and YAML frontmatter lint dashboard">

Toggle each formatting rule directly in settings, including trailing whitespace removal, heading spacing (`##Heading` to `## Heading`), consecutive blank line collapsing, list marker normalization (`*` and `+` to `-`), alphabetical YAML key sorting, missing YAML `title` insertion, and final newline enforcement.

The parser tracks fenced code blocks automatically so code samples inside triple backticks are never altered. Run `Auto-fix active Markdown note` from the command palette whenever you want to clean the current note on demand.

### Batch dry-run diff preview and broken wikilink checks

<img src="docs/linter-diff-preview.png" alt="Batch dry-run diff preview and broken wikilink checker">

Open the linter studio from the ribbon icon or command palette, or embed a `vault-markdown-linter-pro` code block in your vault maintenance note. Every flagged file shows its issue count, fixable count, broken link count, and an inline unified diff preview (`-` and `+` lines) before you apply changes.

The wikilink checker verifies every `[[Target]]` reference against your vault note index, flags unresolved targets, and simplifies redundant aliases such as `[[Project|Project]]` into `[[Project]]`.

### Pro folder-wide auto-fix and lint audit export

<img src="docs/linter-pro-audit-export.png" alt="Pro folder-wide auto-fix and lint audit export">

The free MIT core handles single-note auto-fix, customizable rules, broken wikilink detection, dry-run diff previews, and batch scans up to 25 notes with no account required. NoteMods Pro raises batch scanning to 5,000 notes and unlocks one-click folder-wide auto-fix across your vault.

Pro also writes two audit files straight into your vault. A Markdown audit report breaks down issues by note, while an RFC-4180 CSV lists every path, line number, rule ID, severity, and message for team quality checks.

## Install

Install from Obsidian Community Plugins once listed, or install now with BRAT.

1. Install the BRAT community plugin in Obsidian if it isn't installed yet.
2. Open BRAT settings and click Add Beta plugin.
3. Enter `theluckystrike/vault-markdown-linter-pro` and confirm.
4. Turn on Vault Markdown Linter Pro inside Obsidian Settings under Community plugins.

To install manually, download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release and copy them into `<vault>/.obsidian/plugins/vault-markdown-linter-pro/`. Reload Obsidian and enable the plugin.

## Usage

Run `Open Markdown linter studio` from the command palette to inspect issues and dry-run diffs across your vault, or run `Auto-fix active Markdown note` to clean the open file immediately.

Embed a live lint status view inside a vault maintenance note using a `vault-markdown-linter-pro` code block with an optional folder path.

```vault-markdown-linter-pro
Notes/Engineering
```

## Settings

Open Settings and select Vault Markdown Linter Pro to configure scope and rules.

- Scope folder limits batch scanning and folder-wide auto-fix to a specific vault directory.
- Export folder chooses where Pro writes Markdown and CSV audit reports (default `Lint-Reports`).
- Markdown rules toggle trailing whitespace, heading spaces, blank-line collapsing, and list markers.
- YAML frontmatter rules toggle alphabetical key sorting and automatic missing title insertion.
- Link checks toggle broken wikilink detection and redundant alias cleanup.

## FAQ

### Will the linter touch code inside fenced code blocks

No. Lines inside triple-backtick code fences are preserved verbatim during both dry-run scans and auto-fix runs.

### Does Vault Markdown Linter Pro send my notes to an external service

No. All Markdown parsing, YAML sorting, wikilink indexing, diff generation, and CSV exports run locally on your device.

## NoteMods Pro

The free MIT core handles customizable rules, single-note auto-fix, dry-run diff previews, broken wikilink detection, and batch scans up to 25 notes with no account required. NoteMods Pro raises batch scanning to 5,000 notes, unlocks folder-wide auto-fix, and exports RFC-4180 lint audit CSV and Markdown reports into your vault.

NoteMods Pro costs $29 once (Tier 2, next $49, final $79) or $9 a month, and one sponsorship activates Pro across every NoteMods plugin.

- [Sponsor $29 once on GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565) for lifetime Tier 2 Pro access.
- [Sponsor $9 a month on GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564) for monthly Pro access.

## Payment, account and network

The core features are free. Pro features need a GitHub Sponsors sponsorship of theluckystrike: $9 a month or more, or $29 once. A total payment of $29 meets the payment requirement for Pro without further payment. Sign-in and the checks below still apply. Your notes stay readable and editable with or without Pro.

[One payment turns on Pro in every NoteMods plugin](https://notemods.com/pro/).

GitHub handles the payment. Sponsor at https://notemods.com/pro/go?p=vault-markdown-linter-pro&s=readme. You need no account for the free features. Pro needs the GitHub account that sponsors.

Until you select "Sign in with GitHub" in the settings, Vault Markdown Linter Pro makes no network requests. Sign in uses the GitHub device flow. Vault Markdown Linter Pro sends its public client ID and the scope `read:user` to `https://github.com/login/device/code` and shows you a code. While you enter the code at https://github.com/login/device, it asks `https://github.com/login/oauth/access_token` every few seconds to check the sign-in status. The scope permits profile reads only. GitHub needs this access to show the sponsorship tier. It grants no repository scope and no write access.

After sign in, Vault Markdown Linter Pro sends one query to `https://api.github.com/graphql`. It checks if the signed-in account sponsors theluckystrike. It asks for the tier and the total payment to theluckystrike. The plugin reuses a successful check for 7 days. Failed checks can retry after 6 hours. Select Refresh to request an earlier check. It sends no note content, file names or other vault data, and it has no telemetry.

After a successful check, Pro can work offline for up to 14 days. Sign out or a negative sponsorship answer turns Pro off. The plugin stores the GitHub token through the secret storage API of Obsidian. It does not put the token in its saved settings or its local sponsorship data. The local storage of this device keeps your GitHub login, the tier and the time of the last check. Sign out clears the token. You can also revoke the access in your GitHub settings, under Applications.

## Support

Report bugs or request features in the GitHub repository issues.
