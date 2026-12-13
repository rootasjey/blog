# Corpinot

**Corpinot is the personal blog of Jérémie Corpinot.** This repository contains the blog and Énéide, the engine that powers it. Énéide is the underlying platform; it is not the blog itself.

Visit [corpinot.cc](https://corpinot.cc) or browse the [source repository](https://github.com/rootasjey/blog).

## The blog and its engine

The Nuxt application in `app/` renders the blog: its home page, posts, projects, tags, author pages, and other public sections. The server and shared types live alongside it. Énéide’s API is implemented in `server/`, with its TypeScript SDK and CLI in `packages/`.

```text
app/                  Blog website and public pages
server/               Nuxt server, API, database schema, and migrations
packages/sdk/         @eneide/sdk
packages/cli/         @eneide/cli
shared/               Types shared by the app and server
```

## Screenshots

The desktop capture shows Jérémie’s French introduction. The mobile capture shows the English article “Crafting a Tiptap Video Node.”

| Home page intro · desktop | Tiptap article · mobile (English) |
| --- | --- |
| ![Corpinot home page showing Jérémie’s French introduction on desktop](./screenshots/corpinot-home-intro-desktop.png) | ![Mobile view of the English article “Crafting a Tiptap Video Node”](./screenshots/corpinot-tiptap-article-mobile.png) |

## Develop locally

You need [Bun](https://bun.sh/).

```bash
git clone https://github.com/rootasjey/blog.git
cd blog
bun install
bun run dev
```

### Email verification

Account verification email is sent through the Cloudflare Email Sending Worker binding (`EMAIL`), currently in beta. Onboard a sending domain with Cloudflare and set `EMAIL_FROM` to an address on that domain in both production and staging. The Wrangler configuration provides the binding in both environments. The Workers Free plan can send only to verified destination addresses; sending verification links to arbitrary users requires Workers Paid (3,000 emails are included monthly, then $0.35 per 1,000). The regular Node `bun run dev` server has no Cloudflare email binding. To exercise the Worker binding locally, build the app and run `wrangler dev`; it simulates email delivery and logs the message without sending it. Do not enable a remote binding for tests that must not send real email. The verification link uses `NUXT_PUBLIC_SITE_URL` and expires after 24 hours. Registration remains available when the binding or sender address is absent, and the profile shows an actionable delivery error until they are configured.

The development server is available at [http://localhost:3000](http://localhost:3000).

## Stack

The blog uses Nuxt 4 and TypeScript, with Una UI and UnoCSS for the interface and TipTap for rich-text editing. The server uses Drizzle ORM with SQLite and NuxtHub integrations; deployment targets Cloudflare Workers. Énéide’s SDK and CLI are TypeScript packages in this monorepo.

To run the checks or build the SDK and CLI:

```bash
bun run test
bun run typecheck
bun run sdk:build
bun run cli:build
```

## Contributing

Open an issue or pull request in the [blog repository](https://github.com/rootasjey/blog). Please include the affected page or package and steps to reproduce for bug reports.
