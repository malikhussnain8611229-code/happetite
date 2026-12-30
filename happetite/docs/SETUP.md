# Setup

Requires Python 3.13 (3.12 works), PostgreSQL 14+, Redis 6+.

```bash
python -m venv venv && . venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env            # edit secrets
createuser -P happetite && createdb -O happetite happetite   # or use your own credentials in .env
python manage.py migrate
python manage.py createsuperuser        # the owner admin
daphne -p 8000 config.asgi:application  # HTTP + WebSockets
```
Swagger UI: http://localhost:8000/api/docs/  Schema: `/api/schema/`.
Development settings print emails and SMS codes to the server console.

## Tests
```bash
pytest          # needs PostgreSQL (test DB is created automatically; user needs CREATEDB)
```
Redis is not needed for tests (in-memory layers), but concurrency tests need real PostgreSQL.

## Live end-to-end check
Start a server on an empty migrated database with output in a file, then
`python scripts/e2e_demo.py --server-log server.log --record docs/EXAMPLES.md`.

## Periodic jobs
`python manage.py publish_announcements` (every minute), `purge_locations` and `clearsessions` (daily). `deploy/scheduler.sh` does all three.

## Production
Set real environment variables (see `.env.example`; `DJANGO_SECRET_KEY`, `FIELD_ENCRYPTION_KEY`, `IDENTITY_HASH_KEY` are mandatory with `config.settings.prod`). Put TLS in front (`deploy/nginx.conf`), set `NUM_PROXIES=1`, keep `private_media` outside any web root, back up that directory and the encryption key (lost key = unreadable documents). `docker-compose.yml` shows a full stack.

## Frontend integration
* Same site or sibling subdomain recommended (`COOKIE_DOMAIN`). For a different site set `COOKIE_SAMESITE=None` (requires HTTPS).
* Call `GET /api/v1/auth/csrf/` once; send the token as `X-CSRFToken` on every unsafe request; use `credentials: "include"`.
* Checkout needs an `Idempotency-Key` header (a UUID per attempt; reuse on retry).
* GPS: rider app uses `navigator.geolocation.watchPosition` and sends `{"type":"location","latitude","longitude","accuracy"}` over `wss://HOST/ws/tracking/<order_number>/` every few seconds; reconnect with backoff and use the HTTP `location` endpoint as fallback. Customers open the same URL (read-only).
* Notifications: `wss://HOST/ws/notifications/`.
* Close codes: 4401 not logged in, 4403 forbidden/ended, 4429 rate limit.
