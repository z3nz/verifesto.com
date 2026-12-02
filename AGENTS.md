# verifesto.com

Verifesto Studios site. `frontend/`: Vue 3 + Vite + Tailwind (Cloudflare Pages). `backend/`: Django + DRF (Railway; SQLite locally, PostgreSQL in production via `DATABASE_URL`). See README.md.

## Commands

- install: `cd frontend && npm ci && cd ../backend && uv venv -q && uv pip install -q -r requirements.txt`
- test: `cd backend && .venv/bin/python manage.py check && .venv/bin/python manage.py test && cd ../frontend && npm run build`
- preview: `cd frontend && npm run dev -- --host 127.0.0.1 --port $PORT`
- previewReady: `Local`

## Conventions

- Backend settings come from environment variables (see `backend/config/settings.py`); never hard-code secrets.
- Add Django tests under each app when changing backend behaviour (there are none yet).

## Notes for agents

- Paloma runs `install`, `test` and `lint` from a clean checkout in a Linux container (Node 24 with corepack, Python 3 with uv) before a PR is marked ready. Keep them passing there.
- Don't commit secrets or `.env` files. Don't deploy; deployment stays manual.
