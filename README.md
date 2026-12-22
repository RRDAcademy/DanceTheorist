# DanceTheorist

Independent publication. Next.js frontends in admin/ and public/, Django API in backend/.

## Local setup

Run `npm install` at the repository root. Copy each frontend .env.example to .env.local.
Create backend/.venv with `python -m venv backend/.venv`, then install backend/requirements.txt into it.
Copy backend/.env.example to backend/.env and replace DJANGO_SECRET_KEY with a securely generated random value. Keep DEBUG=true only locally.
From backend/, run `python manage.py migrate`, `python manage.py createcachetable`, `python manage.py seed_categories`, `python manage.py create_owner`, and `python manage.py runserver 0.0.0.0:8002` using the virtual environment.
Run `npm run dev:public` and `npm run dev:admin` in separate terminals. Public uses port 3000 and admin uses 3001.

Frontends proxy /api to BACKEND_URL. This keeps session cookies on each frontend origin. CSRF remains enforced for all writes and login. Add exact admin origins to ADMIN_ORIGINS. Production requires HTTPS and DEBUG=false.

## Deployment

Create separate Vercel projects rooted in public/, admin/, and backend/. Set BACKEND_URL on each frontend. Configure backend DATABASE_URL with Supabase transaction pooler connection, ALLOWED_HOSTS with the backend hostname, ADMIN_ORIGINS with exact admin origins, and a strong DJANGO_SECRET_KEY. Use a direct or session pooler connection for migrations. Do not run migrations inside request handlers.
Do not deploy SQLite on Vercel. Runtime data must use PostgreSQL. Run `python manage.py createcachetable` against PostgreSQL to initialise the shared database cache used by throttling. Domain configuration comes after functional testing.

## Storage

Create a private Supabase Storage bucket. Set STORAGE_BACKEND=supabase, SUPABASE_URL, SUPABASE_SECRET_KEY and STORAGE_BUCKET on the backend only. Local development defaults to filesystem storage. File records retain provider and object key. To migrate providers, copy objects preserving their keys and update their provider identifiers after verifying the transfer. Downloads go through backend permission checks. PDF links download files.

## Current implementation

Session login, approved users only, owner/admin roles, immediate publication, drafts and archives, categories, tags, saved-draft preview, public articles/search, About/contact settings, owner-managed accounts, HTML sanitisation, rich text formatting, category pages, slug routes, sitemap, password change, local/Supabase private storage adapters and environment templates.

## Remaining work

Inline image positioning, social sharing image configuration, account recovery workflow, production Vercel deployment verification and comprehensive UI testing. Media are currently displayed as a gallery before article text. Password recovery can use Django management commands until the recovery workflow is implemented. Uploads are limited to 4 MB to fit the standard Vercel request limit. Supabase integration has not been tested against a live project. No credentials or default accounts are included. No deployment has been made.

## Article layouts and administration

Admin sections have dedicated routes: `/articles`, `/categories`, `/publication`, `/accounts` (owners only), and `/profile` (personal password changes). Article rows open a reading preview before editing. Saves and uploads show a result dialog.

Articles support an optional ordered layout of text, images, image-beside-text sections, quotations, and highlighted sections. Save an article before uploading its images, then select uploaded images in its layout sections. Sections containing text replace the classic article body. Layouts containing only images or empty text sections retain the article body above the sections. Articles without sections retain the original rendering. Cover images appear in public journal listings. Run migrations to add the article layout field.

The backend accepts Supabase-exported `POSTGRES_URL_NON_POOLING` or `POSTGRES_URL` when `DATABASE_URL` is unset, and `NEXT_PUBLIC_SUPABASE_URL` when `SUPABASE_URL` is unset. Secret keys belong exclusively in the backend environment. Both modern Supabase secret keys and legacy service-role keys are supported by the storage adapter.

## Public story links

Public links use `/stories/<article-id>/<slug>`. Articles are looked up by their database ID, so changing a title or slug keeps these links working. An outdated slug redirects permanently to the current URL. Homepage links, category links and sitemap entries use this format. Draft and archived articles remain unavailable publicly. Existing `/stories/<slug>` links redirect while that slug still belongs to the article, and `/articles/<id>` links also redirect to the current story URL. Slug-only links whose slugs were already changed cannot be recovered from the ID because those URLs contain no ID or saved slug history.

## Author profiles and dates

Authors edit their title, first name, optional second name, surname, email and phone in My account. Phone country selection uses international calling codes; the backend validates and stores numbers in international format. Profile photos accept PNG, JPEG or WebP under 4 MB and are resized to at most 512 pixels with upload metadata removed. A person avatar appears when no image is set. Article responses expose the author display name and photo, while email and phone remain private. Run migrations when deploying the new profile fields.

The backend uses Africa/Johannesburg for display dates and times. Article API responses provide `published_date` as `dd/mm/yyyy` and `published_time` as 24-hour Johannesburg time; both frontends use these values directly. Machine-readable timestamps retain ISO 8601 for API interoperability and sitemaps. Publication timestamps are assigned by the backend.

## Backend security and caching

Public access uses read-only `/api/public/` endpoints; Django enforces publication status regardless of frontend credentials. Published content is cached in Django and invalidated after committed edits. On Vercel with `DEBUG=false`, Django automatically uses Vercel Runtime Cache with no Redis setup. Sessions and rate limits keep using the database. Local development uses memory; content cache failures fall back to fresh reads. Both frontends enforce nonce-based script policies and never cache private API responses. See [security and caching](docs/security-and-caching.md) for deployment variables, cache failure behavior, tests and the remaining Pillow advisory.
