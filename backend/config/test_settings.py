"""Isolated test databases and cache; never touch the configured publication DB."""
from .settings import *
DATABASES={'default':{'ENGINE':'django.db.backends.sqlite3','NAME':':memory:'}}
CACHES={
 'default':{'BACKEND':'django.core.cache.backends.locmem.LocMemCache','LOCATION':'test-controls'},
 'public':{'BACKEND':'django.core.cache.backends.locmem.LocMemCache','LOCATION':'test-content'},
}
PUBLIC_CACHE_MODE='local'
TURNSTILE_TEST_MODE=True
DEBUG=False
SECURE_SSL_REDIRECT=False
ALLOWED_HOSTS=['testserver','localhost','127.0.0.1']
