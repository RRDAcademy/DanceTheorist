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

INSTALLED_APPS=['django.contrib.auth','django.contrib.contenttypes','django.contrib.sessions','corsheaders','rest_framework','publication']
MIDDLEWARE=['django.middleware.security.SecurityMiddleware','corsheaders.middleware.CorsMiddleware','django.contrib.sessions.middleware.SessionMiddleware','django.middleware.common.CommonMiddleware','django.middleware.csrf.CsrfViewMiddleware','django.contrib.auth.middleware.AuthenticationMiddleware','django.middleware.clickjacking.XFrameOptionsMiddleware']
ROOT_URLCONF='config.urls'
DATABASES={'default':dj_database_url.parse(os.getenv('DATABASE_URL') or os.getenv('POSTGRES_URL_NON_POOLING') or os.getenv('POSTGRES_URL') or 'sqlite:///'+str(BASE_DIR/'db.sqlite3'),conn_max_age=0)}
DATABASES['default']['DISABLE_SERVER_SIDE_CURSORS']=True
AUTH_USER_MODEL='publication.User'
AUTH_PASSWORD_VALIDATORS=[{'NAME':'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},{'NAME':'django.contrib.auth.password_validation.MinimumLengthValidator'},{'NAME':'django.contrib.auth.password_validation.CommonPasswordValidator'},{'NAME':'django.contrib.auth.password_validation.NumericPasswordValidator'}]
CORS_ALLOWED_ORIGINS=[origin.strip().rstrip('/') for origin in os.getenv('FRONTEND_ORIGINS','http://localhost:3000,http://localhost:3001').split(',') if origin.strip()]
if os.getenv('VERCEL'):
 for origin in ['https://studio.dancetheorist.co.za','https://dancetheorist.co.za']:
  if origin not in CORS_ALLOWED_ORIGINS:CORS_ALLOWED_ORIGINS.append(origin)

CSRF_TRUSTED_ORIGINS=CORS_ALLOWED_ORIGINS
CORS_ALLOW_CREDENTIALS=True
SESSION_COOKIE_HTTPONLY=True
SESSION_COOKIE_SECURE=not DEBUG
CSRF_COOKIE_SECURE=not DEBUG
SESSION_COOKIE_SAMESITE='Lax'
SECURE_CONTENT_TYPE_NOSNIFF=True
X_FRAME_OPTIONS='DENY'
REST_FRAMEWORK={'DEFAULT_AUTHENTICATION_CLASSES':['rest_framework.authentication.SessionAuthentication'],'DEFAULT_PERMISSION_CLASSES':['rest_framework.permissions.IsAuthenticated'],'DEFAULT_THROTTLE_CLASSES':['rest_framework.throttling.AnonRateThrottle','rest_framework.throttling.UserRateThrottle'],'DEFAULT_THROTTLE_RATES':{'anon':'100/hour','user':'2000/hour','login':'10/hour'}}
USE_TZ=True
DEFAULT_AUTO_FIELD='django.db.models.BigAutoField'

STORAGE_BACKEND=os.getenv('STORAGE_BACKEND','local' if DEBUG else 'supabase')
CACHES={'default':{'BACKEND':'django.core.cache.backends.db.DatabaseCache','LOCATION':'application_cache'}}
