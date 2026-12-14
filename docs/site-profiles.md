# Enéid site profiles

The default build still serves Corpinot. Use `ENEID_SITE_PROFILE=journal` at build time for the second site's identity and initial theme. The profile only selects defaults; existing editorial settings in that site's database still take precedence. Each site runs a separate Worker, D1 database, R2 bucket, KV/cache and session secret.

For a local test, use a fresh checkout with its own NuxtHub `.data` directory and run `ENEID_SITE_PROFILE=journal bun run dev`. Never point this development server at the production bindings.

For the private Cloudflare pilot, build with `ENEID_SITE_PROFILE=journal NITRO_PRESET=cloudflare_module bun run build` and explicitly select the **separate** Worker config when deploying. Start from [the separate Worker config example](examples/wrangler.journal.jsonc), copied to the repository root with its own filename. Do not deploy the journal build with the repository's default Wrangler config. The pilot has no custom domain, scheduled tasks or outgoing email. Require Cloudflare Access on any reachable endpoint; the robots tag is only an indexing hint, not an access control.

Initialize a fresh remote D1 database with the numbered top-level SQL migrations. Copy the numbered top-level SQL files to the separate config’s `.journal-migrations` directory. Do not copy the nested SQLite baseline, which duplicates the schema.
