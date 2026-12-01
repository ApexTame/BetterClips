# Better Clips

Better Clips is a web interface for browsing and watching clips for Twitch and Kick. It is designed to help users find older clips easily with a better experience.

## Working here

Use only skills matched to the task, and tell the user which are in use:

- [frontend-design](.agents/skills/frontend-design/SKILL.md): new interfaces and substantial layout changes.
- [anti-ui-slop](.agents/skills/anti-ui-slop/SKILL.md): product-specific design and required states.
- [scss-best-practices](.agents/skills/scss-best-practices/SKILL.md): stylesheet work; use modern `@use` and shallow selectors.
- [vercel-react-best-practices](.agents/skills/vercel-react-best-practices/SKILL.md): React fetching, rendering, and bundle choices. Next.js rules apply only if that framework is introduced deliberately.
- [codebase-design](.agents/skills/codebase-design/SKILL.md): platform adapters and shared interfaces.
- [commit](.agents/skills/commit/SKILL.md): when a commit is authorized.

## Code style

- Use clear TypeScript types at interfaces and validate `unknown` input. Prefer useful inference for locals; do not escape type problems with `any` or broad casts.
- Compose small views with explicit props and children. Give repeated UI a focused named component. Avoid generic UI schemas, pass-through hooks, wrapper-only components, and abstractions with one trivial caller.
- Keep navigation, persistence, subscriptions, and interaction cleanup with their owner. Keep state updaters pure; write in event handlers or existing persistence hooks.
- Preserve slider preview/commit behavior and refs/animation frames for dragging and player volume. Do not send every pointer update through React state.
- Use Kick React helpers for discovery and mounting. Do not add DOM polling or selector mounts when a React-owned host exists. Native-only behavior needs a cleanup function, not an empty React view.
- Kick renders some native views and icons with its own React instance. Preserve their compiler exclusions and do not introduce ZenX hooks into those views.
- Import shared controls directly from their files. Reuse their behavior and editor framing instead of repeating markup.
- Use existing icon sources. Keep the source copyright/license comment on new icons and do not add an icon library.
- Explain constraints and browser quirks in comments. Remove narration, stale history, and commented-out dead code.
- Remove imports, helpers, styles, files, and artifacts made unused by the change. Clean adjacent dead code when removal is clearly safe; avoid an unrelated cleanup sweep.

## Development and verification

| Command           | Purpose                                    |
| ----------------- | ------------------------------------------ |
| `npm ci`          | Install dependencies from the lockfile.    |
| `npm run dev`     | Run Vite and the local Twitch API handler. |
| `npm run check`   | TypeScript and ESLint validation.          |
| `npm run build`   | Type-check and build the website.          |
| `npm run preview` | Preview the production website.            |
