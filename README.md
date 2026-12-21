# Verifesto Studios

The studio's site at [verifesto.com](https://verifesto.com): the storybook intake form, the portfolio, and the client portal. The plan is in [PRD.md](PRD.md).

Related projects: **paloma-lead-gen** (the lead workspace, which puts demos into the portal and reads visits back) and **paloma2** (the engine that runs its night jobs). See `CLAUDE.md` for how they connect.

## Stack

Everything runs on one Cloudflare Worker, `verifesto-com`, in `frontend/`:

- **Site:** Vue 3, Vue Router, Vite and Tailwind 4, built to `frontend/dist/` and served as static assets.
- **API:** `frontend/worker/`, at `verifesto.com/api/*` on the same origin. Data in Cloudflare D1 (`frontend/migrations/`).
- **Content:** one markdown file per portfolio project in `frontend/src/content/projects/`, and per page in `frontend/src/content/pages/`, turned into data at build time.
- `workers/www-redirect/`: a tiny Worker that redirects www.verifesto.com to verifesto.com.
- Demo files for leads: Cloudflare R2 (`verifesto-demos`), only ever read through the Worker.

## Development

```bash
cd frontend
pnpm install
pnpm dev        # the site on http://localhost:5173 (drafts included)
pnpm dev:api    # in another terminal: the Worker API on http://localhost:8787, with a local D1
```

`pnpm dev` proxies `/api` to `pnpm dev:api`.

| Command | What it does |
|---|---|
| `pnpm test` | Unit tests (Vitest): API client, auth, intake store, content, Worker |
| `pnpm test:e2e` | Browser tests (Playwright) at 360px and 1440px, plus the full stack through `wrangler dev` |
| `pnpm shots [slug]` | Refresh portfolio screenshots and Open Graph images from each project's `shots` front matter |
| `pnpm db:migrate:local` / `pnpm db:migrate:remote` | Apply D1 migrations |
| `pnpm deploy` | Build and deploy the Worker to production |

### Portfolio projects

Add `frontend/src/content/projects/<slug>.md` (copy an existing one), run `pnpm shots <slug>`, and check it with `pnpm dev`. A project with `draft: true` shows in `pnpm dev` and in tests, never in a production build.

### Leads and demos

`pnpm lead` creates lead accounts and uploads their demos through the admin API. The admin token is read from `~/.config/verifesto/admin-token` (or `VERIFESTO_ADMIN_TOKEN`), never from the repo.

```bash
pnpm lead create --business "Joe's Diner" --email joe@example.com --source "joesdiner.com contact page" \
  --town "Salem, MA" --demo ../demos/joes-a --name "Concept A: warm and classic" --description "One line"
pnpm lead add-demo joe@example.com --demo ../demos/joes-b --name "Concept B: modern"
pnpm lead list            # leads, their demos and last visit
pnpm lead visits          # sign-ins and demos opened in the last 24 hours (--json for Paloma)
pnpm lead extend <demo id> --days 30
```

A demo is a folder with an `index.html`. If it has no `cover.webp`/`cover.png`, a cover screenshot is made. Each demo expires 30 days after it is added. Run `pnpm lead` for every command.

### Email

The site sends two emails for each inquiry: a "new inquiry" notification to `NOTIFY_TO`, and a "we've received your vision" confirmation to the person who wrote in (turn it off with `SEND_CONFIRMATION: "false"`). Both go out through Google Workspace, from adam@verifesto.com, over SMTP (`frontend/worker/lib/smtp.js`), using a Google app password stored as a Worker secret:

```bash
cd frontend && pnpm exec wrangler secret put SMTP_PASSWORD
```

Without it, inquiries are still saved and their email status is recorded as `off`. Inquiries are kept; nothing deletes them automatically. The settings are in `frontend/wrangler.jsonc`.

## Deployment

Pushing to `main` does **not** deploy at the moment: the Worker's Git connection in Cloudflare (Workers Builds) stopped triggering in May 2026. Until it is reconnected, deploy by hand with `pnpm deploy` from `frontend/`. Roll back with `pnpm exec wrangler rollback`.
