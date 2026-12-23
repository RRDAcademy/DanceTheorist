# DanceTheorist

Independent publication. Next.js frontends in admin/ and public/, Django API in backend/.

## Local setup

Run `npm install` at the repository root. Copy each frontend .env.example to .env.local.
Create backend/.venv with `python -m venv backend/.venv`, then install backend/requirements.txt into it.
Copy backend/.env.example to backend/.env, set a PostgreSQL connection URL and replace DJANGO_SECRET_KEY with a securely generated random value. SQLite is disabled for the application runtime. Keep DEBUG=true only locally.
From backend/, run `python manage.py migrate`, `python manage.py createcachetable`, `python manage.py seed_categories`, `python manage.py create_owner`, and `python manage.py runserver 0.0.0.0:8002` using the virtual environment.
Run `npm run dev:public` and `npm run dev:admin` in separate terminals. Public uses port 3000 and admin uses 3001.

Frontends proxy /api to BACKEND_URL. This keeps session cookies on each frontend origin. CSRF remains enforced for all writes and login. Add exact admin origins to ADMIN_ORIGINS. Production requires HTTPS and DEBUG=false.

## Deployment

Create separate Vercel projects rooted in public/, admin/, and backend/. Set BACKEND_URL and the same strong BACKEND_PROXY_SECRET on each frontend and backend project. Configure the backend PostgreSQL DATABASE_URL, RESEND_API_KEY, verified EMAIL_FROM address, ADMIN_URL, TURNSTILE_SECRET_KEY, and TURNSTILE_ALLOWED_HOSTNAMES. Set NEXT_PUBLIC_TURNSTILE_SITE_KEY on both frontend projects. Configure ALLOWED_HOSTS with the backend hostname, ADMIN_ORIGINS with exact admin origins, and a strong DJANGO_SECRET_KEY. Use a direct or session pooler connection for migrations. Do not run migrations inside request handlers.
Do not deploy SQLite on Vercel. Runtime data must use PostgreSQL. Run `python manage.py createcachetable` against PostgreSQL to initialise the shared database cache used by throttling. Domain configuration comes after functional testing.

## Storage

Create a private Supabase Storage bucket. Set STORAGE_BACKEND=supabase, SUPABASE_URL, SUPABASE_SECRET_KEY and STORAGE_BUCKET on the backend only. Local development defaults to filesystem storage. File records retain provider and object key. To migrate providers, copy objects preserving their keys and update their provider identifiers after verifying the transfer. Downloads go through backend permission checks. PDF links download files.

## Current implementation

Session login, owner/admin roles, owner-managed email invitations, password recovery, Cloudflare Turnstile verification, Resend transactional email, public contact form, immediate publication, drafts and archives, categories, tags, saved-draft preview, public stories/search, About/contact settings, HTML sanitisation, rich text formatting, category pages, slug routes, sitemap, password change, local/Supabase private storage adapters and environment templates.

## Remaining work

Inline image positioning, social sharing image configuration, account recovery workflow, production Vercel deployment verification and comprehensive UI testing. Media are currently displayed as a gallery before article text. Password recovery can use Django management commands until the recovery workflow is implemented. Uploads are limited to 4 MB to fit the standard Vercel request limit. Supabase integration has not been tested against a live project. No credentials or default accounts are included. No deployment has been made.

## Article layouts and administration

Admin sections have dedicated routes: `/stories`, `/categories`, `/publication`, `/accounts` (owners only), and `/profile` (personal password changes). Article rows open a reading preview at `/stories/{id}` before editing at `/stories/{id}/edit`. New documents use `/stories/new`. Saved article selection and mode persist on refresh. Saves and uploads show a result dialog.

Stories use a single rich HTML document edited with Tiptap. Insert images at the cursor using upload, paste, drop, or the image library. Select an image to adjust its width, text wrapping, caption, description, or cover designation. New images and PDFs stay local until the article or publication is saved. The server stores attachments in the same save operation as the document text. A document with attachments needs body text, while text-only saves are allowed. Text formatting includes font size and family, colours, highlighting, alignment, lists, quotes, links, and undo/redo. Line spacing and paragraph space before/after apply to the current paragraph or selected paragraphs. Tighten removes empty paragraphs and repeated line breaks without changing text, and can be undone. Automatic links support websites, email, phone numbers, and hashtags. Hashtags open a filtered public journal. Both frontends use shared document styling. Backend sanitization restricts image sources to stored media and checks that embedded media belong to the article. Publication’s About editor supports the same inline uploads and image library. Publication images become publicly downloadable after they are included in the saved About content; its upload library stays private. Migration 0007 adds the publication media relationship with an exactly-one-parent constraint. PDF attachments remain separate. Migration 0006 converts legacy body, layouts, and images into the document before removing the old blocks column. Historical migrations are retained for existing installations.

The backend accepts Supabase-exported `POSTGRES_URL_NON_POOLING` or `POSTGRES_URL` when `DATABASE_URL` is unset, and `NEXT_PUBLIC_SUPABASE_URL` when `SUPABASE_URL` is unset. Secret keys belong exclusively in the backend environment. Both modern Supabase secret keys and legacy service-role keys are supported by the storage adapter.

## Public story links

Public links use `/stories/<article-id>/<slug>`. Stories are looked up by their database ID, so changing a title or slug keeps these links working. An outdated slug redirects permanently to the current URL. Homepage links, category links and sitemap entries use this format. Draft and archived stories remain unavailable publicly. Existing `/stories/<slug>` links redirect while that slug still belongs to the article, and `/stories/<id>` links also redirect to the current story URL. Slug-only links whose slugs were already changed cannot be recovered from the ID because those URLs contain no ID or saved slug history.

## Author profiles and dates

Authors edit their title, first name, optional second name, surname, email and phone in My account. Phone country selection uses international calling codes; the backend validates and stores numbers in international format. Profile photos accept PNG, JPEG or WebP under 4 MB and are resized to at most 512 pixels with upload metadata removed. A person avatar appears when no image is set. Article responses expose the author display name and photo, while email and phone remain private. Run migrations when deploying the new profile fields.

The backend uses Africa/Johannesburg for display dates and times. Article API responses provide `published_date` as `dd/mm/yyyy` and `published_time` as 24-hour Johannesburg time; both frontends use these values directly. Machine-readable timestamps retain ISO 8601 for API interoperability and sitemaps. Publication timestamps are assigned by the backend.

## Backend security and caching

Public access uses read-only `/api/public/` endpoints; Django enforces publication status regardless of frontend credentials. Published content is cached in Django and invalidated after committed edits. On Vercel with `DEBUG=false`, Django automatically uses Vercel Runtime Cache with no Redis setup. Sessions and rate limits keep using the database. Local development uses memory; content cache failures fall back to fresh reads. Both frontends enforce nonce-based script policies and never cache private API responses. See [security and caching](docs/security-and-caching.md) for deployment variables, cache failure behavior, tests and the remaining Pillow advisory.

Editor verification uses `npm run test:editor` against the local admin server. The browser tests require a local owner account and the running backend for server-side route checks. Temporary test sessions are created and deleted. Browser content requests are intercepted, so no real stories are created. Install Playwright Chromium on systems without Chrome, or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. Renderer tests run with `npm run test:renderers`.
