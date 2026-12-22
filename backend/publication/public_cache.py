"""Only anonymous, published responses belong in this cache."""
import logging
import uuid
from django.core.cache import caches
from django.conf import settings

logger=logging.getLogger(__name__)
GENERATION_KEY='publication:generation'

class LocalPublicCache:
 def __init__(self):self.cache=caches['public']
 def generation(self):
  value=self.cache.get(GENERATION_KEY)
  if value is None:
   self.cache.add(GENERATION_KEY,uuid.uuid4().hex,timeout=None)
   value=self.cache.get(GENERATION_KEY)
  return value
 def get(self,key):return self.cache.get(key)
 def set(self,key,value):self.cache.set(key,value,timeout=settings.PUBLIC_CACHE_SECONDS)
 def invalidate(self):self.cache.set(GENERATION_KEY,uuid.uuid4().hex,timeout=None)

def public_cache():
 if settings.PUBLIC_CACHE_MODE=='vercel':
  from .runtime_cache import VercelPublicCache
  return VercelPublicCache()
 return LocalPublicCache()

def cached_public(key,load):
 try:
  cache=public_cache()
  generation=cache.generation()
  cache_key=f'publication:v3:{generation}:{key}' if generation is not None else None
  value=cache.get(cache_key) if cache_key is not None else None
 except Exception:
  logger.exception('Public cache unavailable; loading current published content')
  return load()
 if generation is None:return load()
 if value is not None:return value
 value=load() # Errors and missing/private objects must never populate the cache.
 try:cache.set(cache_key,value)
 except Exception:logger.exception('Unable to cache published content')
 return value

def invalidate_public():
 try:public_cache().invalidate()
 except Exception:
  logger.exception('Published content saved, but cache invalidation failed')
  from rest_framework.exceptions import APIException
  error=APIException('Changes were saved, but the public cache could not be refreshed. Retry saving once the cache is available.');error.status_code=503
  raise error from None
