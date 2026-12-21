# verifesto.com

Verifesto Studios' public site and client portal. The plan and every decision are in `PRD.md`; read it first.

## How it fits

| Project | Job |
| --- | --- |
| **verifesto.com** (this repo) | Public site (storybook intake, portfolio, privacy), the inquiry API, and the lead demo portal. One Cloudflare Worker, `verifesto-com`, in `frontend/`. |
| **paloma-lead-gen** (`~/Projects/paloma-lead-gen`) | The lead workspace and contact book. Puts demos into this portal and reads visits, removals and inquiries back, through the admin API (`frontend/worker/api/admin.js`). The do-not-contact list is shared both ways. |
| **paloma2** (`~/Projects/paloma2`) | The engine that runs night jobs (lead gen first) on any worker. Doesn't touch this repo directly. |

## Working here

- Commands: see `README.md` (`pnpm dev`, `pnpm dev:api`, `pnpm test`, `pnpm test:e2e`, `pnpm lead`, `pnpm deploy`), all in `frontend/`.
- **Deploying:** pushing to `main` does not deploy (Workers Builds stopped triggering). Deploy with `pnpm build && pnpm exec wrangler deploy` in `frontend/`, apply new D1 migrations first (`pnpm db:migrate:remote`), then check the live site in a real browser.
- **Pushing:** SSH push fails in Claude's sandbox; push over HTTPS with `gh`'s credentials.
- **Copy needs Adam's approval:** portfolio write-ups (one project at a time), Services and Privacy text. Drafts use `draft: true` and never appear in a production build.
- **Privacy promises are real:** no analytics or tracking scripts. Every response carries `Cache-Control: no-transform` because Cloudflare otherwise injects its analytics beacon; check injections with a real browser, not curl.
- Email goes out through Google Workspace SMTP from adam@verifesto.com (secret `SMTP_PASSWORD`); the admin token is the secret `ADMIN_TOKEN`, with a copy in `~/.config/verifesto/admin-token`.
