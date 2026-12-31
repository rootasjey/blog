# Énéide site profiles

The default build still serves Corpinot. Use `ENEID_SITE_PROFILE=journal` at build time for the second site's identity and initial theme. The profile only selects defaults; existing editorial settings in that site's database still take precedence. Each site runs a separate Worker, D1 database, R2 bucket, KV/cache and session secret.

For a local test, use a fresh checkout with its own NuxtHub `.data` directory and run `ENEID_SITE_PROFILE=journal bun run dev`. Never point this development server at the production bindings.

For the private Cloudflare pilot, build with `ENEID_SITE_PROFILE=journal NITRO_PRESET=cloudflare_module bun run build` and explicitly select the **separate** Worker config when deploying. Start from [the separate Worker config example](examples/wrangler.journal.jsonc), copied to the repository root with its own filename. Do not deploy the journal build with the repository's default Wrangler config. The pilot has no custom domain, scheduled tasks or outgoing email. Require Cloudflare Access on any reachable endpoint; the robots tag is only an indexing hint, not an access control.

Initialize a fresh remote D1 database with the numbered top-level SQL migrations. Copy the numbered top-level SQL files to the separate config’s `.journal-migrations` directory. The numbered files in `server/db/migrations/` are the only installation sequence. NuxtHub also discovers SQL in the `sqlite/` subdirectory. Keep the historical full schema in `server/db/archive/sqlite/` so it cannot run after the numbered migrations. The Drizzle metadata stays in place for schema comparisons. Existing databases can retain their old baseline ledger entry.

## Adding a site

Add a typed public profile in `sites/<id>.ts` and register it in `shared/site-profiles.ts`. Keep the file name and id identical. The existing `journal` id selects Meriwellness. An unset or unrecognized id selects Corpinot. Check the selected profile before deploying.

Nuxt resolves `#site-profile` to the selected module at build time. Components and server handlers read its feature flags directly. Keep credentials, private content and media out of profile files. Themes can evolve separately from feature availability. A site with newsletters disabled hides the form and returns 404 from both subscription endpoints.
