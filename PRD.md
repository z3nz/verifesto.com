# Verifesto Studios website: PRD

Drafted 2026-12-20. Status: draft for review. Nothing in here is built yet.

## 1. Why

Verifesto Studios is the name Adam sells web work under. Starting now, Paloma will find local businesses with broken or dated websites, build each one a demo of a better site, and draft an email that invites the owner to log in and see it. Two things need verifesto.com to work for that:

1. **A portfolio** that shows a stranger, in under a minute, that the studio ships real products.
2. **A demo portal** where a lead logs in with the email and password from their email and sees the demo built for them.

Today the site does neither. It is blank.

## 2. Current state (checked 2026-12-20)

| What | Finding |
|---|---|
| verifesto.com | Returns 200, but **every page renders blank**, on desktop and phone. |
| Cause | `router.beforeEach` awaits `useAuth().ensureLoaded()`, which calls `GET https://api.verifesto.com/api/portal/me/`. The API is gone, so the fetch fails. `refresh()` in `frontend/src/composables/useAuth.js` rethrows any error that is not a 401 or 403, so the first navigation never resolves and nothing mounts. |
| api.verifesto.com | Railway answers `404 {"message":"Application not found"}`: Adam shut Railway off. The intake form, emails and portal login all depend on it. |
| Deployed frontend | Same build as `main` (`index-PRZsLIJM.js`), so this is not a stale deploy. Last commit 2026-05-22. |
| Frontend packages | Vue 3.5.30, Vue Router 4.6.4, Vite 6.4.1, Tailwind 4.2.2, all a few releases behind (Vite 8 and Vue Router 5 are out). Build passes. |
| Backend | Django 5.1.6 + DRF, Postgres via `DATABASE_URL`, Gmail SMTP for email, `DEBUG` defaults to `True` and `SECRET_KEY` has an insecure default. |
| Content | The home page is the "storybook" intake form only. There is no portfolio, about, services or pricing page. |
| Portal | `Project` model has one `demo_url` shown in an iframe. Accounts are created by hand in Django admin. |

## 3. Goals

1. The site loads and works even when any API is down. A failed login check means "logged out", never a blank page.
2. An elegant portfolio at `/portfolio` and a detail page per project at `/portfolio/<slug>`.
3. A demo portal that is private: a demo is only visible after login, is hidden from search engines and expires.
4. Costs $0 a month at current scale.
5. Paloma can create a lead's portal account and demo without Adam opening an admin screen, and Adam can see who logged in.

### Non-goals (for now)
- Client billing or invoices.
- The full client feedback system from the February 2026 demo-portal plan (annotations, AI triage, digests). The portal stays the MVP: log in, view demo, leave one message.
- A blog or CMS.

## 4. Pages

| Path | What it is |
|---|---|
| `/` | Unchanged for now: the existing storybook intake form stays the home page (decided 2026-12-20). Add only a small link to `/portfolio`. |
| `/portfolio` | Every project as a card: name, one-line pitch, hero image, "Visit site" and "Read more". |
| `/portfolio/<slug>` | Detail page (section 5). |
| `/services` | **On hold** (decided 2026-12-20): Adam will research it further and build it alongside the first lead demo. Scope so far: website rebuilds and monthly care for small businesses; web and mobile apps. No Vue 2 to 3 upgrades (too specific). No prices yet: pricing needs research and may be case by case, so the page ends in "Get a quote". |
| `/portal/login`, `/portal`, `/portal/project/:id` | Existing portal, rebuilt per section 6. |
| `/privacy` | Required once we email leads and store their logins. |

All pages work at 360px wide, meet WCAG 2.2 AA contrast, and have their own title, description and Open Graph image so links look good when pasted into email or social.

## 5. Portfolio

### Projects (decided 2026-12-20)

| Slug | Project | Live link | Stack |
|---|---|---|---|
| `shoutking` | ShoutKing: pray the Rosary aloud, iOS | shoutking.com, App Store | React Native, Expo, Swift |
| `screencrabme` | Screencrab: bug reports with screenshots and video, Chrome extension and web app | screencrab.me | Vue 3, Django, Chrome extension |
| `booksor` | Booksor: free Bible reader with full-text search | booksor.com | Astro, Svelte, TypeScript, Cloudflare |

### Card (on `/portfolio`)
Hero image or phone mockup, name, one-line pitch, status ("Live", "On the App Store", "In progress"), buttons "Visit" (external) and "Read more" (detail page).

### Detail page (`/portfolio/<slug>`)
1. Hero: name, pitch, primary button to the live product, App Store badge if relevant.
2. Screenshots: desktop and phone, in a gallery that works by swipe on phones.
3. The problem and who it is for (2 to 3 sentences).
4. What was built: 3 to 5 highlights (for ShoutKing: on-device speech recognition that follows each spoken word).
5. Stack and architecture in plain words.
6. Results, only if true and checkable (App Store rating, users). Leave it out otherwise.
7. Next and previous project, and "Start a project".

### Content source
One file per project in `frontend/src/content/projects/<slug>.md` (front matter for fields, body for the write-up), images in `frontend/public/portfolio/<slug>/`. Adding a project means adding a file; no database. Paloma can draft new entries from each repo's README and live site, for Adam to approve.

Screenshots are taken with Playwright from the live sites at fixed sizes (1440x900 and 390x844) so they stay consistent and can be refreshed by a script: `pnpm shots`.

## 6. Demo portal for leads

### Flow
1. Paloma finds and researches a lead (see the paloma-lead-gen project). Adam and Claude then build the demo together in a focused session; demos are not generated automatically for now.
2. Paloma runs `create-lead` with the business name, its published email and one or more demo folders, each with a short name ("Concept A: warm and classic"). This creates a portal account, uploads the demos, and prints the login and a one-time password. `add-demo` adds another concept to an existing lead later.
3. Paloma puts a draft email in Adam's Gmail drafts (sent from adam@verifesto.com, or Adam's personal address) with the login link, email and password, plus a screenshot of the demo (and of the current site only if something on it is visibly broken). **Adam reads and sends it.** Nothing is sent automatically.
4. The lead logs in. With one demo, it opens straight away; with several, they first see the concepts side by side (name, screenshot, one line each) and pick one, and can switch between them without going back. Each demo shows full screen, with a slim Verifesto bar: "A concept by Verifesto Studios for <Business>", a "Reply to Adam" button and a "Remove this demo" link.
5. Adam sees in the morning digest who logged in and when, so Adam can follow up.

### Rules
- **Demos are private.** Demo files are served only to a logged-in account that owns them. No public URLs; the iframe must not point at a public link.
- Every portal and demo response sends `X-Robots-Tag: noindex, nofollow`, and `robots.txt` disallows `/portal`.
- A lead can have several demos (concepts). Each demo expires 30 days after it was added (the login still works and shows "This demo has expired, reply to see it again").
- "Remove this demo" offers two choices: remove only this concept, or remove all of them and the account. Removing everything deletes the files and account within a day and adds the business to Paloma's never-contact list.
- Passwords: random, 4 words, stored hashed. The lead can change it. Login is rate limited.
- The demo uses the business's own public information (name, menu, hours, photos from their site) and says clearly that it is a concept, not affiliated with or endorsed by them.
- Log only: account id, login time, demo viewed. No tracking scripts.

### Data
`Lead` (business name, email, source of the email, town, created), `Demo` (lead, name, one-line description, cover screenshot, files location, sort order, created, expires, removed; many per lead), `Visit` (lead, demo, time). Clients who sign later reuse the same account.

## 7. Overhaul and fixes

### Must fix first (site is down)
1. Treat any failure of the login check as logged out (`useAuth.refresh`), and do not block public routes on it at all: only `/portal/*` routes wait for auth.
2. Show a friendly error state in the portal when the API is unreachable.
3. Replace the backend with Cloudflare (section 8), then point the intake form at it again and test the confirmation and notification emails.

### Bring up to date
- Switch the frontend from npm to pnpm (as in booksor.com).
- Update Vue, Vue Router, Vite, Tailwind and `@vitejs/plugin-vue` to current releases, one at a time, with the build and tests passing after each.
- Retire the Django backend once its features run on Cloudflare: move `backend/` out of the repo (or to `legacy/`) and drop the Railway `Procfile`. Export any intake submissions from the old Postgres first, if it still exists.
- Add tests, which the repo has none of: unit tests for auth and the intake store (Vitest), and Playwright tests that load every public page at 360px and 1440px and fail on console errors, plus the portal login and demo flow.
- Add a GitHub Action that runs the build and tests on each push.
- Self-host the two fonts (Fraunces, Inter) instead of loading them from Google, for speed and privacy.

## 8. Architecture

Decided 2026-12-20: **everything on Cloudflare, $0 a month at current scale.** Railway is off and the Django backend is retired.
- Site: the `verifesto-com` Cloudflare Worker (static assets), as today. It is built and deployed by Workers Builds on each push to `main` (found 2026-12-20; it is not a Pages project).
- API: the same Worker serves `verifesto.com/api/*`, same origin, so no CORS and simpler cookies.
- Data: Cloudflare D1 (SQLite) for accounts, leads, demos, visits and intake submissions.
- Demo files: Cloudflare R2, read only through the API after checking the session.
- Email: Workers cannot use Gmail SMTP easily, so the two intake emails go through an email API: Cloudflare's own email sending if it is available on the account, otherwise a free tier provider (to be checked in V3). Outreach email is never sent by the site.

Why: one provider for hosting, data, files and automation; free tiers cover this site many times over; and Cloudflare has official MCP servers and an API that Paloma can drive for overnight work. The only likely cost is Workers Paid ($5 a month) if usage ever outgrows the free tier.

Lead and demo creation (`pnpm lead create`, built in V4) is a small Node script that calls the API with an admin token kept outside the repo, so Paloma can run it without a browser.

## 9. Verification gates

1. Every public page renders content with the API turned off.
2. Playwright passes on all public pages at 360px and 1440px with zero console errors.
3. `/portfolio` lists every project; each detail page has a working live link and at least 2 screenshots.
4. A lead created with `create-lead` can log in, see all of their demos and only theirs, switch between them, and cannot fetch another lead's demo files (tested).
5. Demo and portal responses carry `noindex`; an expired demo shows the expired message; "Remove this demo" removes files and account.
6. Intake form submission stores the inquiry and sends both emails.
7. Lighthouse on phone: performance 90+, accessibility 95+ for `/portfolio` and one detail page.

## 10. Milestones

1. **V1: Back online.** Fix the auth blocking, error states (intake falls back to a prefilled email) and tests. Site renders without an API.
2. **V2: Portfolio.** `/portfolio`, detail pages for the three projects, screenshots script, privacy, and a small portfolio link on the existing home page.
3. **V3: Backend on Cloudflare.** Worker API, D1 and R2; intake form and its emails work again; Django retired.
4. **V4: Lead demo portal.** Accounts, private hosting for one or more demos per lead, `create-lead`, visit log, expiry and removal.
5. **V5: Up to date.** Package upgrades, CI, font self-hosting, Lighthouse targets.

V1 and V2 do not need any backend and can ship first.

## 11. Decisions and open questions

Decided 2026-12-20:
- Backend: Cloudflare.
- Portfolio: ShoutKing, Screencrab and Booksor. Not CartStretch or Paloma. Fairway Rivals is left out: it was not built under Verifesto Studios.
- Home page: leave as is for now.
- Slug for Screencrab: `/portfolio/screencrabme`. The others use their names: `shoutking`, `booksor`.
- Lead emails are sent by Adam from adam@verifesto.com (or a personal address).
- Pricing: not set; needs research and may be case by case.
- Services page is on hold until Adam has researched it and the first lead demo is being built; it will not mention Vue 2 to 3 upgrades.
- Mailing address for the footer of lead emails: Adam's Brunswick address for now (2026-12-20), kept in paloma-lead-gen's `outreach/sender.json` and filled in at publish time. A virtual mailbox could replace it later.
- Portfolio cards have no stack chips; the stack shows only on the detail page (decided 2026-12-20).

- Until the V3 backend is live, a failed intake submission opens a prefilled email to adam@verifesto.com instead (decided 2026-12-20).
- No daily uptime check: the outage came from turning Railway off, and moving everything to Cloudflare removes that dependency.
- Portfolio write-ups: Claude drafts each one from the project's repo and live site; Adam approves them one at a time. No "Results" section for now.
- Portfolio and new pages match the existing storybook style (Fraunces, Inter, cream surface, verity blue).
- No old intake data to export: the Railway Postgres never held any.
- Tooling: pnpm, Vitest and Playwright, on current releases.
- A lead can be shown several concepts (demos), not just one.
- Never-contact list: the source of truth is the `do_not_contact` table in D1. "Remove everything" adds to it, `create-lead` refuses anyone on it, and Paloma reads and adds to it through the admin API (`GET`/`POST /api/admin/do-not-contact/`). paloma-lead-gen should check it before drafting any email (built 2026-12-20).
- Demos are served to a sandboxed frame through a personal view link (`/d/<token>/`) that works for one demo for 2 hours and is only issued to the signed-in owner. The sandbox stops a demo's scripts from acting as the lead on verifesto.com (built 2026-12-20).
- paloma-lead-gen is connected (2026-12-20, private repo z3nz/paloma-lead-gen): its lead page's "Put in the portal" publishes `demos/<slug>/<concept>/` folders through the admin API (account by published email, or by username for Facebook-only leads; ref = Paloma's slug), and its sync brings back visits, removals and inquiries, keeps never-contact in step both ways, and reads what Adam sent from adam@verifesto.com (read-only IMAP) to learn from his edits (`outreach/LESSONS.md`). Outreach drafts stay copy-and-paste; automatic Gmail drafts are a later nice-to-have.
- Lead tooling: `pnpm lead` (create, add-demo, list, visits, inquiries, extend, reset-password, delete, dnc) over the admin API; the admin token lives in `~/.config/verifesto/admin-token`. `--json` output is for Paloma's morning digest (`pnpm lead visits --json`, `pnpm lead inquiries --json`).

Open:
1. Pricing research: what local rivals charge for builds and monthly care, and what to quote per job.
