"""Cache only anonymous, published content with targeted invalidation."""
import logging
import uuid
from django.core.cache import caches
from django.conf import settings

logger=logging.getLogger(__name__)
GENERATION_KEY='publication:generation'
DEFAULT_TAG='all'

def _tag_key(tag):
 return GENERATION_KEY if tag==DEFAULT_TAG else f'{GENERATION_KEY}:{tag}'

class LocalPublicCache:
 def __init__(self):self.cache=caches['public']
 def generation(self,tag=DEFAULT_TAG):
  key=_tag_key(tag);value=self.cache.get(key)
  if value is None:
   self.cache.add(key,uuid.uuid4().hex,timeout=None)
   value=self.cache.get(key)
  return value
 def get(self,key):return self.cache.get(key)
 def set(self,key,value,tags):self.cache.set(key,value,timeout=settings.PUBLIC_CACHE_SECONDS)
 def invalidate(self,tags):
  for tag in tags:self.cache.set(_tag_key(tag),uuid.uuid4().hex,timeout=None)

def public_cache():
 if settings.PUBLIC_CACHE_MODE=='vercel':
  from .runtime_cache import VercelPublicCache
  return VercelPublicCache()
 return LocalPublicCache()

def cached_public(key,load,tags=()):
 """Read through a cache key tied to each content tag's generation."""
 tags=tuple(sorted({DEFAULT_TAG,*tags}))
 try:
  cache=public_cache()
  generations=':'.join(cache.generation(tag) for tag in tags)
  cache_key=f'publication:v4:{generations}:{key}'
  value=cache.get(cache_key)
 except Exception:
  logger.exception('Public cache unavailable; loading current published content')
  return load()
 if value is not None:return value
 value=load() # Errors and missing/private objects must never populate the cache.
 try:cache.set(cache_key,value,tags)
 except Exception:logger.exception('Unable to cache published content')
 return value

def invalidate_public(tags=None):
 """Invalidate all public data, or only entries associated with these tags."""
 tags=(DEFAULT_TAG,) if tags is None else tuple(sorted(set(tags)))
 if not tags:return
 try:public_cache().invalidate(tags)
 except Exception:
  logger.exception('Published content was saved, but its public cache could not be invalidated')
  from rest_framework.exceptions import APIException
  error=APIException('Changes were saved, but the public cache could not be refreshed. Retry saving once the cache is available.');error.status_code=503
  raise error from None
