# Backend security and public caching

Django enforces authentication, active editor/owner permissions, publication status, HTML sanitation, upload validation and administrative write origins. Frontend checks are only usability controls. Hiding an API address, CORS, and a frontend role label are not authorization.

Public browsers use a read-only Next.js route that allowlists public paths and sends no cookies or Authorization upstream. Public server rendering calls `/api/public/` directly. These backend endpoints ignore authentication credentials and always require published stories/media, even if someone calls Django directly with an owner session. Admin continues using authenticated session APIs with CSRF enforcement. Public pages cannot proxy login, profile, uploads or account operations. API responses and document pages use no-store so private data and withdrawn stories are not retained in frontend/CDN caches.

Django caches only public responses under a separate cache namespace. Content changes rotate that namespace after database commit. This covers stories, publish/unpublish/delete, categories, attachments, About/contact settings, and author profile/photo changes. Failed or rolled-back transactions do not invalidate. Cached article lists contain summaries and media metadata rather than full bodies/layouts, and article queries prefetch media.

On Vercel with `DEBUG=false`, Django automatically uses Vercel Runtime Cache through the official standalone `vercel-cache` package (`vercel.cache`). Redis, separate cache credentials, and the umbrella SDK's workflow dependencies are not needed. Local development uses process-local memory. Production outside Vercel disables content caching rather than relying on independent worker memory. `PUBLIC_CACHE_NAMESPACE` includes the backend project ID when available so unrelated projects do not share application keys or purge tags.

Sessions, login counters and request throttles remain in PostgreSQL/the existing database cache. Runtime Cache is evictable and does not provide the atomic counter behavior those controls need. A content cache hit avoids article/media database queries and repeated object-storage downloads, but security counters may still access the database. Keep the `application_cache` table created with `python manage.py createcachetable`.

Public entries expire after 60 seconds. The generation marker and content entries have the same project-specific tag; committed edits purge that tag across Vercel regions. Invalidation has a short propagation delay. A slow request that started before a purge can only populate an obsolete generation, preventing later requests from reusing its old response. Marker eviction creates a new generation and reloads current data. Failed or rolled-back transactions do not purge published entries.

If Runtime Cache is unavailable or the Hobby allowance is exhausted, reads fall back to current published data. The Vercel client uses strict mode to avoid a silent fallback to inconsistent worker-local caches. If a reported post-commit invalidation fails, the save returns an explicit 503 saying that the edit was saved but cache refresh failed. The SDK/platform may not surface every rejected purge, so entries also have the short 60-second expiry as a backstop. Retry saving after recovery. No cache can recall copies already downloaded by readers. Direct SQL/bulk updates that bypass Django signals rely on expiry; use application writes for normal editing.

Runtime Cache accepts JSON with a maximum item size of 2 MB. The backend encodes binary photos/files as base64 within a typed JSON envelope and skips caching entries over 1.9 MB including this overhead. These large responses are still served normally. Hobby cache usage is shared across projects and has a free allowance; it may be paused when exhausted. Caching is an optimization, not a requirement for authorization or availability of published data.

Production configuration:

- Use `DEBUG=false`, a strong backend-only `DJANGO_SECRET_KEY`, exact `ALLOWED_HOSTS`, and HTTPS on all three services. The application runtime requires PostgreSQL and fails to start when no PostgreSQL URL is configured; only isolated test settings use in-memory SQLite.
- Set one strong, shared `BACKEND_PROXY_SECRET` on backend, admin, and public. Both frontend server proxies attach it alongside Vercel's client IP; Django trusts that IP only when the secret matches. Never expose this value with a `NEXT_PUBLIC_` variable.
- Configure Resend with backend-only `RESEND_API_KEY` and a verified `EMAIL_FROM`; set `ADMIN_URL` to the admin origin. Set backend-only `TURNSTILE_SECRET_KEY` and `TURNSTILE_ALLOWED_HOSTNAMES`, plus `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in both frontend projects. Production startup fails if the backend mail or Turnstile settings are absent.
- Set `ADMIN_ORIGINS` to exact admin origins, including any approved preview deployments. Public origins are not administrative write origins.
- Set `TRUST_HTTPS_PROXY=true` only if the deployment ingress strips untrusted forwarded headers and sets `X-Forwarded-Proto` itself. Otherwise configure native HTTPS; do not blindly trust client forwarding headers. Django redirects HTTP to HTTPS in production.
- Keep Supabase buckets private and storage/database credentials backend-only. Both frontends need only `BACKEND_URL`; public additionally uses `SITE_URL`.
- Use platform edge rate limits and request-size limits as well as application throttling. Django does not trust arbitrary forwarded-IP headers; it accepts the client IP only from the two server-side proxies after shared-secret validation.
- Run `python manage.py check --deploy` with production settings before deployment. HSTS includeSubDomains and preload are deliberately not enabled until every affected subdomain is confirmed HTTPS-only; deployment checks report these two optional settings. This code change does not configure your DNS, firewall, hosting ingress, backups, or monitoring.

Both Next.js apps use a fresh script nonce per document request, blocking unapproved inline scripts and external scripts. Dynamic rendering is required for these nonces; caching stays in Django. Inline styles remain allowed for existing layout/editor styling. Other headers block framing, content-type sniffing and unnecessary camera/microphone/location capabilities. Development allows eval and WebSocket connections for Next.js tooling; production does not.

Rich HTML is allowlisted at save and response time, including legacy database content. The Tiptap document schema parses pasted formatting into supported nodes and marks; event handlers and arbitrary HTML are not retained. Pasted/dropped image files use the backend upload validation. Stored rich text permits only selected formatting styles and internal media URLs, and article saves verify embedded media ownership. Author images and article images are decoded, pixel-limited and re-encoded with metadata stripped; SVG/HTML and fake image headers are rejected. PDFs are served as downloads with restrictive headers. Existing uploaded files are not rewritten automatically. Storage keys cannot escape the local media directory.

Invitation tokens are random, stored as SHA-256 digests, single-use, and expire after seven days. Password-reset links use Django's token generator and expire after 30 minutes. Reset requests use a generic response to avoid email enumeration. Contact submissions are length-limited, sanitized as plain text, sent to the configured publication contact address, and not stored in the database. Login, account completion, reset, comments, and contact submissions require server-verified Turnstile tokens. Do not accept a client-side widget result without Siteverify; test keys must never be used in production.

Validation commands:

```sh
backend/.venv/bin/python backend/manage.py test publication --settings=config.test_settings
node --test tests/*.test.cjs
npm run build
npm audit
```

`config.test_settings` uses an isolated in-memory SQLite database and isolated memory caches. Never run integration tests against the publication database.

Dependency review on 22/12/2026: Django REST Framework was upgraded from 3.16.1 to the patched 3.18 series. Pillow 13.0.0 still has advisory GHSA-rr9w-vmjp-9cg9 with no stable fixed release available in the package index at review time. The advisory concerns ImageMath integer division/modulo; this application does not import ImageMath or evaluate image expressions. Uploads only decode PNG/JPEG/WebP and re-encode pixels. Keep this advisory tracked and install a patched stable release when available; do not describe the Python dependency audit as clean.

Reference: https://github.com/python-pillow/Pillow/security/advisories/GHSA-rr9w-vmjp-9cg9

Vercel cache references:

- https://vercel.com/docs/functions/functions-api-reference/vercel-sdk-python#runtimecache
- https://vercel.com/docs/runtime-cache

Runtime Cache adapter tests use a JSON-compatible SDK test double, including generation eviction, in-flight invalidation races, cross-project isolation, size limits, outage behavior and committed unpublishing. A live Vercel cache can only be checked after deployment; local checks do not claim to exercise the hosted service.
