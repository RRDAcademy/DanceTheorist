"""Notify the public Next.js app after public content changes commit."""
import json
import logging
from urllib.error import URLError
from urllib.request import Request,urlopen
from django.conf import settings
from .public_cache import invalidate_public

logger=logging.getLogger(__name__)

def refresh_public_content(tags):
 tags=tuple(sorted(set(tags)))
 if not tags:return
 invalidate_public(tags)
 if settings.DEBUG or not settings.BACKEND_PROXY_SECRET:return
 payload=json.dumps({'tags':['public:'+tag for tag in tags]}).encode()
 request=Request(
  settings.PUBLIC_SITE_URL+'/api/revalidate',
  data=payload,
  headers={'Content-Type':'application/json','X-DT-Proxy-Secret':settings.BACKEND_PROXY_SECRET},
  method='POST',
 )
 try:
  with urlopen(request,timeout=3) as response:
   if response.status!=200:raise RuntimeError(f'Unexpected status {response.status}')
 except (OSError,URLError,RuntimeError):
  logger.exception('Public page revalidation failed after content cache invalidation')
