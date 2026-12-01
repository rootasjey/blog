You are an experienced, pragmatic software engineering AI agent. Do not over-engineer a solution when a simple one is possible. Keep edits minimal. If you want an exception to ANY rule, you MUST stop and get permission first.

# AGENTS.md — corpinot

## Project Overview

**corpinot** is a bilingual (FR/EN) blog CMS built with Nuxt 4 + Cloudflare (D1, R2, Workers). It features a Tiptap-based editor with custom extensions, AI-powered content generation via OpenRouter, responsive image galleries, and a live lightbox viewer. Deployed globally on Cloudflare's edge network.

## Version Bump Rules

Update the version in `package.json` for every commit that changes application code, dependencies, or build/runtime/deployment behavior, using the appropriate script. Purely documentary commits do not bump the version.

| Change type | Script | Example |
|---|---|---|
| Documentation-only change with no code, dependency, build, runtime, or deployment configuration changes | No version bump | `README.md`, `AGENTS.md`, `DESIGN.md` |
| Bug fix, internal optimization, or refactor without visible UX impact | `bun run bump:fix` | `0.42.0` → `0.42.1` |
| User-visible feature or significant UX improvement | `bun run bump:minor` | `0.42.0` → `0.43.0` |
| Major architectural change, breaking change, or visual overhaul | `bun run bump:major` | `0.42.0` → `1.0.0` |

**Quick decision rule:**
- If a commit changes documentation only → no version bump
- If the user sees a new feature or notable UX improvement → **minor**
- If it is a fix, performance optimization, or internal refactor → **patch**
- If the API, DB schema, or UI changes incompatibly → **major**

For application, dependency, build, runtime, or deployment changes, bump the version first then stage both files together:
```bash
bun run bump:fix   # or bump:minor / bump:major
git add package.json <changed-files>
git commit -m "<emoji> <type>(<scope>): <description>"
```

## Documentation-only changes and Cloudflare builds

- Keep `package.json` included in Cloudflare Workers Build watch paths so dependency, script, and build-configuration changes still trigger builds. Purely documentary commits do not bump its version, so the manifest remains unchanged for those commits.
- Exclude Markdown files with `*.md` and `*.mdx` from both production and preview build watch paths. Keep the Include path `*` so all other changes remain watched. These settings live in Cloudflare and must be checked in both production and Preview Base build settings after changes.
- Do not use `[skip ci]` for documentation-only changes: it also skips GitHub Actions `push` and `pull_request` workflows, including the required `test` check. Let GitHub checks run while Cloudflare skips the excluded Markdown paths.
- When changing dependencies, update `bun.lock` together with `package.json`.

## Commit Convention

Follow the **gitmoji + conventional commits** format observed in the git history:

```
<emoji> <type>(<scope>): <short description>
```

Common gitmojis:
- `🐛` fix
- `✨` feat
- `♻️` refactor
- `🔧` chore
- `💄` tweak/style
- `📝` docs

Keep the title concise. Add a body with rationale if needed, separated by a blank line.

## Tagging

For releases, also create an annotated git tag:
```bash
bun run version <patch|minor|major>
git push origin v<version>
```

## Browser verification

- For visual verification, choose a browser and automation tool that are available and suitable in the current execution environment. First inspect the repository guidance and available browser, automation, and server tooling; do not assume a specific browser integration or local port.
- If an attempted tool is unavailable, check for another suitable option before concluding that verification is blocked. Diagnose browser availability and application-server availability separately. Reuse an existing development server when appropriate and follow repository server instructions.
- For authenticated routes, use an authorized session available through the selected tool. If no suitable authorized session or browser path is available, report exactly what was attempted and what could not be verified.

## CSS cascade and visual regression checks

- Treat the global CSS layer order as an explicit project contract. Do not remove, relocate, or reorder its declaration or change how global styles are injected without documenting why the change is intentional and checking the resulting cascade.
- Preserve the single layered imports for UnoCSS reset and UnaUI. Changes to the Nuxt CSS filter or stylesheet injection must keep these styles from being injected a second time outside their intended layers.
- For CSS-layer or global-style changes, run the targeted stylesheet-injection unit test and `bun run visual:check` against the existing local server on port 3000. Review the generated screenshots and computed style checks; do not treat passing unit tests or a CSS value alone as proof that the rendered page is correct.
- For visual changes, show the user a screenshot of the rendered result with the route, theme, viewport, and relevant interaction represented. If an authenticated view cannot be checked, state that limitation instead of claiming it was verified.
