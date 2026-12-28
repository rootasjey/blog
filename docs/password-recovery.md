# Password recovery

Disabled by default. Configure `NUXT_PUBLIC_PASSWORD_RECOVERY_ORIGIN` to an exact HTTPS origin on the intended Worker only, not a path and not a value derived from incoming requests. Apply D1 migration 028 to that Worker's own database before enabling. Keep the existing transactional `EMAIL` binding and `EMAIL_FROM`. Do not reuse another site's database or email binding.

The fragment in the recovery link is not sent to the server when opened. Only submitting a new password uses the link. Links expire after 30 minutes; another link may be issued after two minutes and supersedes the old one. Delivery is deferred when the runtime supports it; the response never confirms that a given address exists. Old user sessions are rejected after a successful reset. Keep the origin configured after enabling the feature so session revocation remains enforced.

Before enabling in production, configure a Workers Rate Limiting binding named `PASSWORD_RECOVERY_RATE_LIMIT` using a distinct namespace per site (for example 10 requests per 60 seconds per connecting IP), and verify the full flow with a disposable account on the intended host. Verify that the correct site's sender can deliver to the test inbox, opening the link does not consume it, the old password and old session no longer work after submission, and the same link cannot be used twice. Never send a temporary password or log a reset URL.

## Deployment profiles

The default Wrangler config preserves Corpinot's existing production recovery binding and origin. Pull request previews and staging leave recovery disabled. The journal Worker uses its own Wrangler configuration: preserve its existing sender, secrets, database, the exact active site origin and the separate recovery rate-limiting namespace. Do not copy the default Corpinot config to the journal Worker. Apply pending D1 migrations with that site's existing migration ledger; do not re-run migrations that are already recorded.
