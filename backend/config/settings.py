import os
from pathlib import Path
import dj_database_url
from dotenv import load_dotenv
BASE_DIR=Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR/'.env')
DEBUG=os.getenv('DEBUG','false').lower()=='true'
SECRET_KEY=os.environ.get('DJANGO_SECRET_KEY','')
if not SECRET_KEY: raise RuntimeError('Set DJANGO_SECRET_KEY in backend/.env')
ALLOWED_HOSTS=[host.strip() for host in os.getenv('ALLOWED_HOSTS','localhost,127.0.0.1').split(',') if host.strip()]
if os.getenv('VERCEL'):
 for host in [os.getenv('VERCEL_URL'),os.getenv('VERCEL_PROJECT_PRODUCTION_URL'),os.getenv('VERCEL_BRANCH_URL'),'dance-theorist.vercel.app']:
  if host and host not in ALLOWED_HOSTS:ALLOWED_HOSTS.append(host)

INSTALLED_APPS=['django.contrib.auth','django.contrib.contenttypes','django.contrib.sessions','corsheaders','rest_framework','publication.apps.PublicationConfig']
MIDDLEWARE=['django.middleware.security.SecurityMiddleware','publication.security.APISecurityMiddleware','corsheaders.middleware.CorsMiddleware','django.contrib.sessions.middleware.SessionMiddleware','django.middleware.common.CommonMiddleware','django.middleware.csrf.CsrfViewMiddleware','django.contrib.auth.middleware.AuthenticationMiddleware','publication.security.DailyAdminSessionMiddleware','django.middleware.clickjacking.XFrameOptionsMiddleware']
ROOT_URLCONF='config.urls'
DATABASE_URL=os.getenv('DATABASE_URL') or os.getenv('POSTGRES_URL_NON_POOLING') or os.getenv('POSTGRES_URL')
if not DATABASE_URL:raise RuntimeError('Set DATABASE_URL (or POSTGRES_URL_NON_POOLING / POSTGRES_URL) in backend/.env.')
if not DATABASE_URL.lower().startswith(('postgres://','postgresql://')):raise RuntimeError('The application database must be PostgreSQL. SQLite is disabled.')
DATABASES={'default':dj_database_url.parse(DATABASE_URL,conn_max_age=0)}
DATABASES['default']['DISABLE_SERVER_SIDE_CURSORS']=True
AUTH_USER_MODEL='publication.User'
AUTH_PASSWORD_VALIDATORS=[{'NAME':'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},{'NAME':'django.contrib.auth.password_validation.MinimumLengthValidator'},{'NAME':'django.contrib.auth.password_validation.CommonPasswordValidator'},{'NAME':'django.contrib.auth.password_validation.NumericPasswordValidator'}]
ADMIN_ORIGINS=[origin.strip().rstrip('/') for origin in os.getenv('ADMIN_ORIGINS','http://localhost:3001,https://studio.dancetheorist.co.za').split(',') if origin.strip()]
CORS_ALLOWED_ORIGINS=ADMIN_ORIGINS
CSRF_TRUSTED_ORIGINS=ADMIN_ORIGINS
CORS_ALLOW_CREDENTIALS=True
SESSION_COOKIE_HTTPONLY=True
SESSION_COOKIE_SECURE=not DEBUG
CSRF_COOKIE_SECURE=not DEBUG
SESSION_COOKIE_SAMESITE='Lax'
SECURE_CONTENT_TYPE_NOSNIFF=True
X_FRAME_OPTIONS='DENY'
REST_FRAMEWORK={'NUM_PROXIES':0,'DEFAULT_AUTHENTICATION_CLASSES':['rest_framework.authentication.SessionAuthentication'],'DEFAULT_PERMISSION_CLASSES':['publication.security.ActiveEditor'],'DEFAULT_THROTTLE_CLASSES':['rest_framework.throttling.AnonRateThrottle','rest_framework.throttling.UserRateThrottle'],'DEFAULT_THROTTLE_RATES':{'anon':'100/hour','user':'2000/hour','login':'10/hour','public':'1000/minute','interaction':'30/hour','comment':'5/hour','public_form':'10/hour','contact':'5/hour','password':'10/hour','upload':'100/hour'}}
BACKEND_PROXY_SECRET=os.getenv('BACKEND_PROXY_SECRET','')
if os.getenv('VERCEL') and not DEBUG and not BACKEND_PROXY_SECRET:raise RuntimeError('Set BACKEND_PROXY_SECRET on the backend and both frontend projects.')
PASSWORD_RESET_TIMEOUT=1800
TURNSTILE_SECRET_KEY=os.getenv('TURNSTILE_SECRET_KEY','')
TURNSTILE_ALLOWED_HOSTNAMES=[host.strip().lower() for host in os.getenv('TURNSTILE_ALLOWED_HOSTNAMES','').split(',') if host.strip()]
RESEND_API_KEY=os.getenv('RESEND_API_KEY','')
EMAIL_FROM=os.getenv('EMAIL_FROM','')
ADMIN_URL=os.getenv('ADMIN_URL','')
if os.getenv('VERCEL') and not DEBUG:
 missing=[name for name,value in [('RESEND_API_KEY',RESEND_API_KEY),('EMAIL_FROM',EMAIL_FROM),('ADMIN_URL',ADMIN_URL),('TURNSTILE_SECRET_KEY',TURNSTILE_SECRET_KEY),('TURNSTILE_ALLOWED_HOSTNAMES',TURNSTILE_ALLOWED_HOSTNAMES)] if not value]
 if missing:raise RuntimeError('Set required backend environment variables: '+', '.join(missing))
TIME_ZONE='Africa/Johannesburg'
USE_TZ=True
DEFAULT_AUTO_FIELD='django.db.models.BigAutoField'

STORAGE_BACKEND=os.getenv('STORAGE_BACKEND','local' if DEBUG else 'supabase')
CACHES={'default':{'BACKEND':'django.core.cache.backends.db.DatabaseCache','LOCATION':'application_cache'}}

# Runtime Cache is provided by Vercel; no separate cache service is required.
# Sessions and rate limits stay database-backed; only public content uses Runtime Cache.
PUBLIC_CACHE_SECONDS=3600
PUBLIC_SITE_URL=os.getenv('PUBLIC_SITE_URL','https://dancetheorist.co.za').rstrip('/')
PUBLIC_CACHE_MODE='vercel' if os.getenv('VERCEL') and not DEBUG else ('local' if DEBUG else 'off')
PUBLIC_CACHE_NAMESPACE='dancetheorist:'+os.getenv('VERCEL_PROJECT_ID','backend')+':public:v6'
CACHES['public']={'BACKEND':'django.core.cache.backends.locmem.LocMemCache' if DEBUG else 'django.core.cache.backends.dummy.DummyCache','LOCATION':'published-content'}
CSRF_COOKIE_HTTPONLY=True
SESSION_COOKIE_AGE=86400
SESSION_EXPIRE_AT_BROWSER_CLOSE=True
DATA_UPLOAD_MAX_MEMORY_SIZE=4_500_000
DATA_UPLOAD_MAX_NUMBER_FIELDS=200
DATA_UPLOAD_MAX_NUMBER_FILES=5
SECURE_REFERRER_POLICY='strict-origin-when-cross-origin'
SECURE_CROSS_ORIGIN_OPENER_POLICY='same-origin'
SECURE_HSTS_SECONDS=31536000 if not DEBUG else 0
# Enable only when the deployment proxy strips untrusted forwarded headers.
if os.getenv('TRUST_HTTPS_PROXY','false').lower()=='true':
 SECURE_PROXY_SSL_HEADER=('HTTP_X_FORWARDED_PROTO','https')
SECURE_SSL_REDIRECT=not DEBUG

REST_FRAMEWORK['DEFAULT_RENDERER_CLASSES']=['rest_framework.renderers.JSONRenderer']
